export interface AssetProvenance {
  artist: string;
  collectionName: string;
  visualSpec: string;
  launchTimestamp: number;
  isVerified: boolean;
}

export interface OracleModelAttempt {
  model: string;
  status: "success" | "failed" | "skipped";
  error?: string;
}

export interface OracleResult {
  success: boolean;
  liveFloorEth: number;
  maxBidEth: number;
  floorWei: string;
  maxBidWei: string;
  discountBps: number;
  discountPercentage: string;
  modelUsed: string;
  attempts: OracleModelAttempt[];
  aiExplanation: string;
  sanitizationVerified: string;
  payloadHash: string;
}

export interface ScanNodeState {
  netflowUSD: number;
  thresholdUSD: number;
  whaleClusterCount: number;
  isNetflowExceeded: boolean;
  isWhaleClusterTriggered: boolean;
  circuitBreakerTripped: boolean;
  reason: string;
  timestamp: number;
}

export interface BlockchainEvent {
  id: string;
  eventName: "MarketSignalArchived" | "CircuitBreakerTripped" | "AcquisitionExecuted" | "SecuritySanitizationVerified" | "RelayerCycleExecuted";
  data: Record<string, any>;
  timestamp: string;
  txHash: string;
}

export interface PineconeEntry {
  id: string;
  vectorPreview: number[];
  metadata: Record<string, any>;
  createdAt: string;
}

export interface PineconeState {
  dimension: number;
  namespaces: {
    identity: PineconeEntry[];
    strategies: PineconeEntry[];
    market_signals: PineconeEntry[];
  };
}

export type SmartMoneyCategory = "fund" | "whale" | "smart_dex" | "early_holder";

export interface NansenSignalEvent {
  id: string;
  tokenId: number;
  type: "inflow" | "outflow";
  action: "BUY" | "SELL" | "SWEEP" | "TRANSFER" | "LP_ADD" | "LP_REMOVE";
  walletAddress: string;
  walletLabel: string;
  category: SmartMoneyCategory;
  amountToken: number;
  amountEth: number;
  amountUSD: number;
  txHash: string;
  timestamp: number;
  blockNumber: number;
  gasGwei: number;
  confidenceScore: number;
}

export interface NansenSignalSummary {
  tokenId: number;
  tokenName: string;
  chain: string;
  netflowUSD24h: number;
  netflowEth24h: number;
  inflowUSD24h: number;
  outflowUSD24h: number;
  smartMoneyHoldersCount: number;
  smartMoneyOwnershipPct: number;
  whaleClusterCount: number;
  signalStrength: "STRONG_BULLISH" | "ACCUMULATION" | "NEUTRAL" | "WARNING_OUTFLOW" | "HIGH_RISK_OUTFLOW" | "CRITICAL_DUMP";
  lastUpdated: number;
  activeKeyMasked: string;
  poolKeyIndex: number;
}

export interface NansenSubscriptionConfig {
  autoRefresh: boolean;
  refreshIntervalSec: number;
  minUsdThreshold: number;
  categoryFilter: "all" | SmartMoneyCategory;
  audioAlerts: boolean;
}

