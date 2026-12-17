import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import {
  getFirestore,
  doc,
  getDocFromServer,
  collection,
  addDoc,
  getDocs,
  query,
  where,
  limit,
} from "firebase/firestore";

// Resolve Firebase config: dynamically check local config file or fallback to environment variables
const configModules = import.meta.glob("../../firebase-applet-config.json", { eager: true });
const localConfig = (configModules["../../firebase-applet-config.json"] as { default?: Record<string, string> })?.default;

const firebaseConfig = {
  projectId: localConfig?.projectId || import.meta.env.VITE_FIREBASE_PROJECT_ID || "gen-lang-client-0593936359",
  appId: localConfig?.appId || import.meta.env.VITE_FIREBASE_APP_ID || "",
  apiKey: localConfig?.apiKey || import.meta.env.VITE_FIREBASE_API_KEY || "",
  authDomain: localConfig?.authDomain || import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "gen-lang-client-0593936359.firebaseapp.com",
  firestoreDatabaseId: localConfig?.firestoreDatabaseId || import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID || "ai-studio-edgescoutv2auton-32c7e276-44b0-4aa9-92d8-b9cfd658a012",
  storageBucket: localConfig?.storageBucket || import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "gen-lang-client-0593936359.firebasestorage.app",
  messagingSenderId: localConfig?.messagingSenderId || import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
  measurementId: localConfig?.measurementId || "",
  oAuthClientId: localConfig?.oAuthClientId || "",
  recaptchaSiteKey: localConfig?.recaptchaSiteKey || "",
};

// Initialize Firebase App singleton
export const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

// Blueprint constraints synchronized with firebase-blueprint.json & firestore.rules
const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

function sanitizeSafeId(raw: string, prefix: string, maxLength = 64): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, maxLength);
  if (cleaned.length > 0 && ID_PATTERN.test(cleaned)) {
    return cleaned;
  }
  return `${prefix}-${Date.now()}`.slice(0, maxLength);
}

function clampString(raw: string, maxLength: number, fallback = "N/A"): string {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLength);
}

// Test connection on boot
export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const code = (error as { code?: string } | null)?.code || "";
    if (message.includes("the client is offline") || code === "unavailable") {
      console.warn("Firestore client is offline. Verify configuration.");
      return false;
    }
    return code === "permission-denied" || message.toLowerCase().includes("insufficient permissions");
  }
}

// Run startup connection validation check once in browser
if (typeof window !== "undefined") {
  void testConnection();
}

// Structured error handler conforming to FirestoreErrorInfo
export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map((provider) => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error:", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export type AuditEventType =
  | "CircuitBreakerTripped"
  | "AcquisitionExecuted"
  | "OracleSync"
  | "SecurityRedaction"
  | "NansenSignalAlert"
  | "RelayerCycleExecuted";

// Helpers for EdgeScout persistence
export async function saveAuditLogToFirestore(data: {
  logId: string;
  eventType: AuditEventType;
  summary: string;
  details?: string;
}) {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return null;

  const path = "audit_logs";
  const payload: Record<string, string> = {
    logId: sanitizeSafeId(data.logId, "log", 64),
    userId: user.uid,
    eventType: data.eventType,
    summary: clampString(data.summary, 512, "EdgeScout event"),
    createdAt: new Date().toISOString().slice(0, 64),
  };

  if (typeof data.details === "string" && data.details.trim().length > 0) {
    payload.details = clampString(data.details, 4096);
  }

  try {
    return await addDoc(collection(db, path), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchRecentAuditLogs() {
  const user = auth.currentUser;
  if (!user) return [];

  const path = "audit_logs";
  try {
    const q = query(
      collection(db, path),
      where("userId", "==", user.uid),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a: any, b: any) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveWorkspaceSyncRecord(data: {
  syncId: string;
  service: "drive" | "sheets" | "gmail";
  title: string;
  externalId?: string;
  status: string;
}) {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return null;

  const path = "workspace_syncs";
  const payload: Record<string, string> = {
    syncId: sanitizeSafeId(data.syncId, "sync", 64),
    userId: user.uid,
    service: data.service,
    title: clampString(data.title, 256, "Workspace Sync"),
    status: clampString(data.status, 64, "Completed"),
    createdAt: new Date().toISOString().slice(0, 64),
  };

  if (typeof data.externalId === "string" && data.externalId.trim().length > 0) {
    payload.externalId = clampString(data.externalId, 256);
  }

  try {
    return await addDoc(collection(db, path), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}
