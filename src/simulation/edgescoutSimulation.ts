import {
  BlockchainEvent,
  NansenSignalEvent,
  NansenSignalSummary,
  OracleResult,
  ScanNodeState,
  SmartMoneyCategory,
} from "../types";

export const THRESHOLD_USD = 25000;
export const WARNING_OUTFLOW_USD = 17500;
export const WHALE_TRIGGER_LIMIT = 3;
export const ETH_PRICE_USD = 3400;
export const NETFLOW_SLIDER_STEP = 100;

export const SIM_STATE_STORAGE_KEY = "edgescout_sim_state_v1";
export const LEARNING_LOG_STORAGE_KEY = "edgescout_risk_learning_log_v1";
export const SIM_STORAGE_VERSION = 1;

export type PresetKey = "safe" | "warning" | "breach";

export type LearningScenarioKey =
  | "preset_safe"
  | "preset_warning"
  | "preset_breach"
  | "inflow_sweep"
  | "whale_dump"
  | "manual_trip"
  | "manual_reset"
  | "floor_shift"
  | "slider_adjust";

export type LearningFeedback = "accurate" | "inaccurate" | null;

export interface RiskLearningEntry {
  id: string;
  createdAt: number;
  timestamp: string;
  scenario: LearningScenarioKey;
  actionLabel: string;
  inputs: {
    netflowUSD: number;
    whaleClusterCount: number;
    floorPriceEth?: number;
  };
  predictedRisk: "SAFE" | "WARNING" | "CRITICAL";
  predictedBias: NansenSignalSummary["signalStrength"];
  actualOutcome: {
    breakerState: "TRIPPED" | "OPERATIONAL" | "RESET_BLOCKED";
    bufferUSD: number;
    percentUsed: number;
    buyEnabled: boolean;
    reason: string;
  };
  feedback: LearningFeedback;
  note: string;
}

export interface ScenarioAccuracyStat {
  scenario: LearningScenarioKey;
  label: string;
  total: number;
  accurate: number;
  inaccurate: number;
  unrated: number;
  accuracyPct: number | null;
}

export interface LearningSummary {
  total: number;
  rated: number;
  accurate: number;
  inaccurate: number;
  unrated: number;
  accuracyPct: number | null;
  confidenceLabel: string;
  byScenario: ScenarioAccuracyStat[];
}

export interface VisionChainResult {
  success: boolean;
  floorPrice: number;
  maxBid: number;
  discountEth: number;
  modelChain: string[];
  modelUsed: string;
  reasoning: string;
  verifiedDiscount: string;
}

export interface ExecutionMessage {
  type: "success" | "error" | "info";
  text: string;
}

export interface DerivedRiskMetrics {
  netflowUSD: number;
  thresholdUSD: number;
  whaleClusterCount: number;
  isOutflow: boolean;
  outflowMagnitude: number;
  percentUsed: number;
  safetyBuffer: number;
  isNetflowExceeded: boolean;
  isWhaleClusterTriggered: boolean;
  isBreached: boolean;
  isApproachingThreshold: boolean;
  predictedRisk: "SAFE" | "WARNING" | "CRITICAL";
  signalStrength: NansenSignalSummary["signalStrength"];
  dumpAlertActive: boolean;
}

export interface SimulationState {
  version: number;
  activePreset: PresetKey | "custom";
  netflowUSD: number;
  thresholdUSD: number;
  whaleClusterCount: number;
  circuitBreakerActive: boolean;
  manualBreakerTripped: boolean;
  breakerBlockedReason: string | null;
  floorPriceEth: number;
  floorLiveJitter: number;
  floorTicksCount: number;
  floorLastSyncTime: string;
  simulatedFailures: number;
  contractTargetPriceEth: number;
  contractTargetPriceWei: string;
  acquisitionCompleted: boolean;
  executionMessage: ExecutionMessage | null;
  oracleResult: OracleResult | null;
  visionChainResult: VisionChainResult | null;
  scanState: ScanNodeState;
  events: BlockchainEvent[];
  nansenSummary: NansenSignalSummary;
  nansenEvents: NansenSignalEvent[];
  riskRadarStreaming: boolean;
  riskRadarLastSyncTime: string;
  riskRadarUpdateCount: number;
  nansenSubscribed: boolean;
  nansenPollIntervalSec: number;
  nansenLastHeartbeat: number;
  floorChartStreaming: boolean;
  categoryFilter: "all" | SmartMoneyCategory;
  typeFilter: "all" | "inflow" | "outflow";
  minUsdFilter: number;
  isAutoScoutActive: boolean;
  autoScoutInterval: number;
  cycleCount: number;
  lastCycleTime: string | null;
  relayerLogs: string[];
}

export const PRESET_CONFIGS: Record<
  PresetKey,
  { netflowUSD: number; whaleClusterCount: number; label: string; scenario: LearningScenarioKey }
> = {
  safe: {
    netflowUSD: -8000,
    whaleClusterCount: 1,
    label: "Preset: Safe (-$8k, 1 whale)",
    scenario: "preset_safe",
  },
  warning: {
    netflowUSD: -21500,
    whaleClusterCount: 2,
    label: "Preset: Warning (-$21.5k, 2 whales)",
    scenario: "preset_warning",
  },
  breach: {
    netflowUSD: -142500,
    whaleClusterCount: 3,
    label: "Preset: Breach (-$142.5k, 3 whales)",
    scenario: "preset_breach",
  },
};

export const SCENARIO_LABELS: Record<LearningScenarioKey, string> = {
  preset_safe: "Safe Preset",
  preset_warning: "Warning Preset",
  preset_breach: "Breach Preset",
  inflow_sweep: "+Inflow Sweep",
  whale_dump: "-Whale Dump",
  manual_trip: "Manual Trip",
  manual_reset: "Reset Breaker",
  floor_shift: "Floor Shift",
  slider_adjust: "Slider Adjust",
};

export interface ActorTemplate {
  label: string;
  category: SmartMoneyCategory;
  walletAddress: string;
}

export const INFLOW_SWEEP_ACTORS: ActorTemplate[] = [
  {
    label: "Top 1% Smart DEX Arbitrageur",
    category: "smart_dex",
    walletAddress: "0x44B19028F3091029384019204910293840192840",
  },
  {
    label: "Paradigm-Affiliated Alpha Wallet",
    category: "fund",
    walletAddress: "0x71cA84B4231Ea5796280455B1B8544d673410E82",
  },
  {
    label: "LostLayer Genesis Holder (Diamond Hands)",
    category: "early_holder",
    walletAddress: "0x9183021948192049102938401928401928401928",
  },
  {
    label: "Layer404 Whale Accumulator",
    category: "whale",
    walletAddress: "0x9b42F0134421b8E3294101902f481028301901b9",
  },
];

export const WHALE_DUMP_ACTORS: Array<ActorTemplate & { category: "whale" }> = [
  {
    label: "Whale Cluster #1 Massive Netflow Exit",
    category: "whale",
    walletAddress: "0x892aF0134421b8E3294101902f481028301901a1",
  },
  {
    label: "Whale Cluster #2 (Top 5 OP Collector)",
    category: "whale",
    walletAddress: "0x3cD81F029A44e19028F3091029384019204910a2",
  },
  {
    label: "OP Mega-Whale Vault Outflow",
    category: "whale",
    walletAddress: "0x5eA94B77120C91830219481920491029384019c3",
  },
];

export function formatSignedUSD(
  amount: number,
  options: { plusForPositive?: boolean } = { plusForPositive: true }
): string {
  const rounded = Math.round(amount);
  if (rounded === 0) return "$0";
  if (rounded < 0) return `-$${Math.abs(rounded).toLocaleString("en-US")}`;
  const prefix = options.plusForPositive === false ? "" : "+";
  return `${prefix}$${rounded.toLocaleString("en-US")}`;
}

export function snapNetflowStep(value: number, step = NETFLOW_SLIDER_STEP): number {
  if (!Number.isFinite(value)) return 0;
  const snapped = Math.round(value / step) * step;
  return snapped === 0 ? 0 : snapped;
}

export function computeMaxBidEth(floorEth: number): number {
  return Number((floorEth * 0.8).toFixed(4));
}

export function computeMaxBidWei(maxBidEth: number): string {
  return BigInt(Math.round(maxBidEth * 1e18)).toString();
}

export function deriveRiskMetrics(
  netflowUSD: number,
  whaleClusterCount: number,
  thresholdUSD = THRESHOLD_USD
): DerivedRiskMetrics {
  const normalizedNetflow = Math.round(netflowUSD);
  const normalizedWhales = Math.max(0, Math.round(whaleClusterCount));
  const isOutflow = normalizedNetflow < 0;
  const outflowMagnitude = isOutflow ? Math.abs(normalizedNetflow) : 0;
  const percentUsed = Math.round((outflowMagnitude / thresholdUSD) * 100);
  const safetyBuffer = thresholdUSD - outflowMagnitude;
  const isNetflowExceeded = outflowMagnitude > thresholdUSD;
  const isWhaleClusterTriggered = normalizedWhales >= WHALE_TRIGGER_LIMIT;
  const isBreached = isNetflowExceeded || isWhaleClusterTriggered;
  const isApproachingThreshold =
    !isBreached && (outflowMagnitude >= WARNING_OUTFLOW_USD || normalizedWhales >= 2);

  let predictedRisk: DerivedRiskMetrics["predictedRisk"] = "SAFE";
  if (isBreached) {
    predictedRisk = "CRITICAL";
  } else if (isApproachingThreshold) {
    predictedRisk = "WARNING";
  }

  let signalStrength: NansenSignalSummary["signalStrength"] = "NEUTRAL";
  if (isBreached) {
    signalStrength =
      outflowMagnitude >= 100000 || normalizedWhales >= WHALE_TRIGGER_LIMIT
        ? "CRITICAL_DUMP"
        : "HIGH_RISK_OUTFLOW";
  } else if (isApproachingThreshold) {
    signalStrength = "WARNING_OUTFLOW";
  } else if (normalizedNetflow >= 25000) {
    signalStrength = "STRONG_BULLISH";
  } else if (normalizedNetflow >= 10000) {
    signalStrength = "ACCUMULATION";
  }

  return {
    netflowUSD: normalizedNetflow,
    thresholdUSD,
    whaleClusterCount: normalizedWhales,
    isOutflow,
    outflowMagnitude,
    percentUsed,
    safetyBuffer,
    isNetflowExceeded,
    isWhaleClusterTriggered,
    isBreached,
    isApproachingThreshold,
    predictedRisk,
    signalStrength,
    dumpAlertActive: isBreached,
  };
}

export function formatBreakerReason(
  netflowUSD: number,
  whaleClusterCount: number,
  thresholdUSD = THRESHOLD_USD,
  manualTripped = false
): string {
  const metrics = deriveRiskMetrics(netflowUSD, whaleClusterCount, thresholdUSD);
  const triggers: string[] = [];

  if (metrics.isNetflowExceeded) {
    triggers.push(
      `Outflow $${metrics.outflowMagnitude.toLocaleString("en-US")} exceeds $${thresholdUSD.toLocaleString("en-US")} limit`
    );
  }
  if (metrics.isWhaleClusterTriggered) {
    triggers.push(`Whale deposits ${metrics.whaleClusterCount} >= ${WHALE_TRIGGER_LIMIT}`);
  }
  if (triggers.length === 0 && manualTripped) {
    return "Manual Emergency Interlock Triggered by SCAN Node Relayer";
  }
  if (triggers.length > 0) {
    return triggers.join(" and ");
  }
  return `Market flows stable. Outflow within $${thresholdUSD.toLocaleString("en-US")} limit and whale deposits below ${WHALE_TRIGGER_LIMIT}.`;
}

export function formatResetBlockedReason(
  netflowUSD: number,
  whaleClusterCount: number,
  thresholdUSD = THRESHOLD_USD
): string {
  const activeCondition = formatBreakerReason(netflowUSD, whaleClusterCount, thresholdUSD, false);
  return `Reset blocked: breach conditions remain active (${activeCondition}). Reduce outflow to <= $${thresholdUSD.toLocaleString("en-US")} and whale deposits < ${WHALE_TRIGGER_LIMIT} (or apply Safe/Warning preset) before resetting.`;
}

function buildFlowSplit(netflowUSD: number, baselineVolume = 240000): {
  inflowUSD24h: number;
  outflowUSD24h: number;
} {
  const net = Math.round(netflowUSD);
  if (net < 0) {
    const outflow = Math.abs(net) + baselineVolume;
    const inflow = baselineVolume;
    return { inflowUSD24h: inflow, outflowUSD24h: outflow };
  }
  const inflow = net + baselineVolume;
  const outflow = baselineVolume;
  return { inflowUSD24h: inflow, outflowUSD24h: outflow };
}

export function buildPresetNansenEvents(preset: PresetKey, nowMs = Date.now()): NansenSignalEvent[] {
  if (preset === "safe") {
    return [
      {
        id: `sig-4041-safe-1`,
        tokenId: 4041,
        type: "inflow",
        action: "BUY",
        walletAddress: "0x44B19028F3091029384019204910293840192840",
        walletLabel: "Top 1% Smart DEX Arbitrageur",
        category: "smart_dex",
        amountToken: 3,
        amountEth: 10.2,
        amountUSD: 34700,
        txHash: "0x43b2a19082048102948012984012948012948012948012948012948012948012",
        timestamp: nowMs - 1000 * 60 * 3,
        blockNumber: 118492140,
        gasGwei: 0.0015,
        confidenceScore: 0.93,
      },
      {
        id: `sig-4041-safe-2`,
        tokenId: 4041,
        type: "outflow",
        action: "SELL",
        walletAddress: "0x892aF0134421b8E3294101902f481028301901a1",
        walletLabel: "Whale Cluster #1 (Minor Rebalance)",
        category: "whale",
        amountToken: 4,
        amountEth: 12.56,
        amountUSD: 42700,
        txHash: "0x12a9e8f409182390192084019284019284019284019284019284019284019284",
        timestamp: nowMs - 1000 * 60 * 9,
        blockNumber: 118492080,
        gasGwei: 0.0018,
        confidenceScore: 0.91,
      },
    ];
  }

  if (preset === "warning") {
    return [
      {
        id: `sig-4041-warn-1`,
        tokenId: 4041,
        type: "outflow",
        action: "SELL",
        walletAddress: "0x892aF0134421b8E3294101902f481028301901a1",
        walletLabel: "Whale Cluster #2 (Top 5 OP Collector)",
        category: "whale",
        amountToken: 5,
        amountEth: 16.5,
        amountUSD: 56100,
        txHash: "0x9812fbc44091a182048f10298a09192410a0129480129a8f4019284019284012",
        timestamp: nowMs - 1000 * 60 * 2,
        blockNumber: 118492210,
        gasGwei: 0.0019,
        confidenceScore: 0.94,
      },
      {
        id: `sig-4041-warn-2`,
        tokenId: 4041,
        type: "inflow",
        action: "SWEEP",
        walletAddress: "0x9183021948192049102938401928401928401928",
        walletLabel: "LostLayer Genesis Holder (Diamond Hands)",
        category: "early_holder",
        amountToken: 3,
        amountEth: 10.18,
        amountUSD: 34600,
        txHash: "0x77c1284019284019284019284019284019284019284019284019284019284019",
        timestamp: nowMs - 1000 * 60 * 8,
        blockNumber: 118492120,
        gasGwei: 0.0016,
        confidenceScore: 0.9,
      },
    ];
  }

  return [
    {
      id: "sig-4041-001",
      tokenId: 4041,
      type: "outflow",
      action: "SELL",
      walletAddress: "0x71cA84B4231Ea5796280455B1B8544d673410E82",
      walletLabel: "0xVentures Alpha Fund (Tier 1 Smart Money)",
      category: "fund",
      amountToken: 4,
      amountEth: 13.6,
      amountUSD: 46240,
      txHash: "0x9812fbc44091a182048f10298a09192410a0129480129a8f4019284019284012",
      timestamp: nowMs - 1000 * 60 * 2,
      blockNumber: 118492014,
      gasGwei: 0.0018,
      confidenceScore: 0.96,
    },
    {
      id: "sig-4041-002",
      tokenId: 4041,
      type: "outflow",
      action: "SELL",
      walletAddress: "0x892aF0134421b8E3294101902f481028301901a1",
      walletLabel: "Whale Cluster #2 (Top 5 OP Collector)",
      category: "whale",
      amountToken: 8,
      amountEth: 27.2,
      amountUSD: 92480,
      txHash: "0x12a9e8f409182390192084019284019284019284019284019284019284019284",
      timestamp: nowMs - 1000 * 60 * 7,
      blockNumber: 118491950,
      gasGwei: 0.0021,
      confidenceScore: 0.94,
    },
    {
      id: "sig-4041-003",
      tokenId: 4041,
      type: "inflow",
      action: "BUY",
      walletAddress: "0x44B19028F3091029384019204910293840192840",
      walletLabel: "Top 1% Smart DEX Arbitrageur",
      category: "smart_dex",
      amountToken: 2,
      amountEth: 6.8,
      amountUSD: 23120,
      txHash: "0x43b2a19082048102948012984012948012948012948012948012948012948012",
      timestamp: nowMs - 1000 * 60 * 14,
      blockNumber: 118491820,
      gasGwei: 0.0015,
      confidenceScore: 0.91,
    },
    {
      id: "sig-4041-004",
      tokenId: 4041,
      type: "inflow",
      action: "SWEEP",
      walletAddress: "0x9183021948192049102938401928401928401928",
      walletLabel: "LostLayer Genesis Holder (Diamond Hands)",
      category: "early_holder",
      amountToken: 3,
      amountEth: 10.2,
      amountUSD: 34680,
      txHash: "0x77c1284019284019284019284019284019284019284019284019284019284019",
      timestamp: nowMs - 1000 * 60 * 22,
      blockNumber: 118491680,
      gasGwei: 0.0016,
      confidenceScore: 0.89,
    },
  ];
}

function makeTxHash(): string {
  return (
    "0x" +
    Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join("")
  );
}

export function buildScanState(
  netflowUSD: number,
  whaleClusterCount: number,
  thresholdUSD = THRESHOLD_USD,
  manualTripped = false,
  latchedBreaker?: boolean,
  nowMs = Date.now()
): ScanNodeState {
  const metrics = deriveRiskMetrics(netflowUSD, whaleClusterCount, thresholdUSD);
  const tripped = latchedBreaker !== undefined ? latchedBreaker : metrics.isBreached || manualTripped;
  return {
    netflowUSD: metrics.netflowUSD,
    thresholdUSD,
    whaleClusterCount: metrics.whaleClusterCount,
    isNetflowExceeded: metrics.isNetflowExceeded,
    isWhaleClusterTriggered: metrics.isWhaleClusterTriggered,
    circuitBreakerTripped: tripped,
    reason: formatBreakerReason(metrics.netflowUSD, metrics.whaleClusterCount, thresholdUSD, manualTripped),
    timestamp: nowMs,
  };
}

export function buildNansenSummary(
  netflowUSD: number,
  whaleClusterCount: number,
  inflowUSD24h: number,
  outflowUSD24h: number,
  prev?: NansenSignalSummary,
  nowMs = Date.now()
): NansenSignalSummary {
  const metrics = deriveRiskMetrics(netflowUSD, whaleClusterCount, THRESHOLD_USD);
  return {
    tokenId: 4041,
    tokenName: "Ry Hawthorne _404/LostLayer #4041",
    chain: "Optimism OP Stack (Chain ID: 10)",
    netflowUSD24h: metrics.netflowUSD,
    netflowEth24h: Number((metrics.netflowUSD / ETH_PRICE_USD).toFixed(2)),
    inflowUSD24h,
    outflowUSD24h,
    smartMoneyHoldersCount: prev?.smartMoneyHoldersCount ?? 14,
    smartMoneyOwnershipPct: prev?.smartMoneyOwnershipPct ?? 18.4,
    whaleClusterCount: metrics.whaleClusterCount,
    signalStrength: metrics.signalStrength,
    lastUpdated: nowMs,
    activeKeyMasked: prev?.activeKeyMasked ?? "demo_...y_v1",
    poolKeyIndex: prev?.poolKeyIndex ?? 0,
  };
}

export function createDefaultSimulationState(nowMs = Date.now()): SimulationState {
  const preset = PRESET_CONFIGS.breach;
  const floorEth = 3.4;
  const maxBidEth = computeMaxBidEth(floorEth);
  const metrics = deriveRiskMetrics(preset.netflowUSD, preset.whaleClusterCount, THRESHOLD_USD);
  const reason = formatBreakerReason(preset.netflowUSD, preset.whaleClusterCount, THRESHOLD_USD, false);

  return {
    version: SIM_STORAGE_VERSION,
    activePreset: "breach",
    netflowUSD: preset.netflowUSD,
    thresholdUSD: THRESHOLD_USD,
    whaleClusterCount: preset.whaleClusterCount,
    circuitBreakerActive: metrics.isBreached,
    manualBreakerTripped: false,
    breakerBlockedReason: null,
    floorPriceEth: floorEth,
    floorLiveJitter: 0,
    floorTicksCount: 0,
    floorLastSyncTime: "Just now",
    simulatedFailures: 0,
    contractTargetPriceEth: maxBidEth,
    contractTargetPriceWei: computeMaxBidWei(maxBidEth),
    acquisitionCompleted: false,
    executionMessage: null,
    oracleResult: null,
    visionChainResult: null,
    scanState: buildScanState(
      preset.netflowUSD,
      preset.whaleClusterCount,
      THRESHOLD_USD,
      false,
      metrics.isBreached,
      nowMs
    ),
    events: [
      {
        id: "evt-init-breaker",
        eventName: "CircuitBreakerTripped",
        data: {
          reason,
          triggeredBy: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8 (SCAN Node Relayer)",
          netflowUSD: preset.netflowUSD,
          whaleClusterCount: preset.whaleClusterCount,
        },
        timestamp: "12:00:02 PM",
        txHash: "0xc912840192840192840192840192840192840192840192840192840192840192",
      },
      {
        id: "evt-init-2",
        eventName: "MarketSignalArchived",
        data: {
          namespace: "market_signals",
          tokenId: 4041,
          floorPriceWei: "3400000000000000000",
          maxBidWei: "2720000000000000000",
          discountEnforced: "20.00% (8000 BPS)",
        },
        timestamp: "12:00:01 PM",
        txHash: "0xb791240185918239014819481902481092840912481902840192840192840192",
      },
      {
        id: "evt-init-1",
        eventName: "SecuritySanitizationVerified",
        data: {
          payloadHash: "0x8fae9680327f2fbe8e469399996e3927f91753767f40176df2314a51e592fcfb",
          status: "Option A Regex Redaction Verified",
        },
        timestamp: "12:00:00 PM",
        txHash: "0xa1e7492c10bdfa338290e21bc5991492040182410bc441094892041284910248",
      },
    ],
    nansenSummary: buildNansenSummary(
      preset.netflowUSD,
      preset.whaleClusterCount,
      312400,
      454900,
      undefined,
      nowMs
    ),
    nansenEvents: buildPresetNansenEvents("breach", nowMs),
    riskRadarStreaming: true,
    riskRadarLastSyncTime: "Just now",
    riskRadarUpdateCount: 0,
    nansenSubscribed: true,
    nansenPollIntervalSec: 5,
    nansenLastHeartbeat: nowMs,
    floorChartStreaming: true,
    categoryFilter: "all",
    typeFilter: "all",
    minUsdFilter: 0,
    isAutoScoutActive: false,
    autoScoutInterval: 15,
    cycleCount: 0,
    lastCycleTime: null,
    relayerLogs: [
      `[System Initialized] EdgeScout v2 24/7 Headless Relayer ready for continuous monitoring.`,
      `[Target Asset] Ry Hawthorne '_404/LostLayer' #4041 on Optimism OP Stack (ID: 10)`,
      `[Scheduled Runner] GitHub Actions workflow 'ci/relayer-cron.yml' active on */30 cron.`,
    ],
  };
}

export function applyPresetAction(
  state: SimulationState,
  preset: PresetKey,
  nowMs = Date.now()
): { nextState: SimulationState; learningEntry: RiskLearningEntry } {
  const cfg = PRESET_CONFIGS[preset];
  const metrics = deriveRiskMetrics(cfg.netflowUSD, cfg.whaleClusterCount, state.thresholdUSD);
  const split = buildFlowSplit(cfg.netflowUSD);
  const shouldTrip = metrics.isBreached;
  const timeStr = new Date(nowMs).toLocaleTimeString();

  const reason = formatBreakerReason(
    cfg.netflowUSD,
    cfg.whaleClusterCount,
    state.thresholdUSD,
    false
  );

  let nextEvents: BlockchainEvent[] = state.events;
  if (shouldTrip && !state.circuitBreakerActive) {
    nextEvents = [
      {
        id: `evt-${nowMs}-breaker`,
        eventName: "CircuitBreakerTripped" as const,
        data: {
          reason,
          triggeredBy: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8 (SCAN Node Relayer)",
          netflowUSD: cfg.netflowUSD,
          whaleClusterCount: cfg.whaleClusterCount,
        },
        timestamp: timeStr,
        txHash: makeTxHash(),
      },
      ...state.events,
    ].slice(0, 100);
  }

  const nextState: SimulationState = {
    ...state,
    activePreset: preset,
    netflowUSD: cfg.netflowUSD,
    whaleClusterCount: cfg.whaleClusterCount,
    manualBreakerTripped: false,
    circuitBreakerActive: shouldTrip,
    breakerBlockedReason: null,
    executionMessage:
      !shouldTrip && state.circuitBreakerActive
        ? {
            type: "info",
            text: `Preset '${preset === "safe" ? "Safe" : "Warning"}' applied (${formatSignedUSD(cfg.netflowUSD)}, ${cfg.whaleClusterCount} whale${cfg.whaleClusterCount === 1 ? "" : "s"}). Below trip thresholds — latched circuit breaker cleared and contract is OPERATIONAL.`,
          }
        : shouldTrip
        ? null
        : state.executionMessage?.type === "error"
        ? null
        : state.executionMessage,
    scanState: buildScanState(
      cfg.netflowUSD,
      cfg.whaleClusterCount,
      state.thresholdUSD,
      false,
      shouldTrip,
      nowMs
    ),
    nansenSummary: buildNansenSummary(
      cfg.netflowUSD,
      cfg.whaleClusterCount,
      split.inflowUSD24h,
      split.outflowUSD24h,
      state.nansenSummary,
      nowMs
    ),
    nansenEvents: buildPresetNansenEvents(preset, nowMs),
    events: nextEvents,
    riskRadarLastSyncTime: timeStr,
  };

  const learningEntry = createLearningEntry({
    nowMs,
    scenario: cfg.scenario,
    actionLabel: cfg.label,
    netflowUSD: cfg.netflowUSD,
    whaleClusterCount: cfg.whaleClusterCount,
    floorPriceEth: state.floorPriceEth,
    metrics,
    breakerState: shouldTrip ? "TRIPPED" : "OPERATIONAL",
    buyEnabled: !shouldTrip && !state.acquisitionCompleted,
    reason,
  });

  return { nextState, learningEntry };
}

export function updateTelemetryAction(
  state: SimulationState,
  rawNetflowUSD: number,
  rawWhales: number,
  options: { isJitterTick?: boolean; nowMs?: number } = {}
): { nextState: SimulationState; learningEntry?: RiskLearningEntry } {
  const nowMs = options.nowMs ?? Date.now();
  const netflowUSD = snapNetflowStep(rawNetflowUSD);
  const whaleClusterCount = Math.max(0, Math.round(rawWhales));
  const metrics = deriveRiskMetrics(netflowUSD, whaleClusterCount, state.thresholdUSD);

  const delta = netflowUSD - state.netflowUSD;
  const inflowUSD24h =
    delta > 0 ? state.nansenSummary.inflowUSD24h + delta : state.nansenSummary.inflowUSD24h;
  const outflowUSD24h =
    delta < 0
      ? state.nansenSummary.outflowUSD24h + Math.abs(delta)
      : state.nansenSummary.outflowUSD24h;

  // Latch stays active if previously tripped (threshold or manual), or trips if newly breached
  const nextBreakerActive = state.circuitBreakerActive || metrics.isBreached;
  const newlyTripped = nextBreakerActive && !state.circuitBreakerActive;
  const timeStr = new Date(nowMs).toLocaleTimeString();

  const reason = formatBreakerReason(
    netflowUSD,
    whaleClusterCount,
    state.thresholdUSD,
    state.manualBreakerTripped
  );

  let nextEvents: BlockchainEvent[] = state.events;
  if (newlyTripped) {
    nextEvents = [
      {
        id: `evt-${nowMs}-breaker`,
        eventName: "CircuitBreakerTripped" as const,
        data: {
          reason,
          triggeredBy: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8 (SCAN Node Relayer)",
          netflowUSD,
          whaleClusterCount,
        },
        timestamp: timeStr,
        txHash: makeTxHash(),
      },
      ...state.events,
    ].slice(0, 100);
  }

  const nextState: SimulationState = {
    ...state,
    activePreset: "custom",
    netflowUSD,
    whaleClusterCount,
    circuitBreakerActive: nextBreakerActive,
    breakerBlockedReason: null,
    scanState: buildScanState(
      netflowUSD,
      whaleClusterCount,
      state.thresholdUSD,
      state.manualBreakerTripped,
      nextBreakerActive,
      nowMs
    ),
    nansenSummary: buildNansenSummary(
      netflowUSD,
      whaleClusterCount,
      inflowUSD24h,
      outflowUSD24h,
      state.nansenSummary,
      nowMs
    ),
    events: nextEvents,
    riskRadarLastSyncTime: timeStr,
    riskRadarUpdateCount: options.isJitterTick
      ? state.riskRadarUpdateCount + 1
      : state.riskRadarUpdateCount,
  };

  if (options.isJitterTick) {
    return { nextState };
  }

  const learningEntry = createLearningEntry({
    nowMs,
    scenario: "slider_adjust",
    actionLabel: `Slider Adjust (${formatSignedUSD(netflowUSD)}, ${whaleClusterCount} whales)`,
    netflowUSD,
    whaleClusterCount,
    floorPriceEth: state.floorPriceEth,
    metrics,
    breakerState: nextBreakerActive ? "TRIPPED" : "OPERATIONAL",
    buyEnabled: !nextBreakerActive && !state.acquisitionCompleted,
    reason,
  });

  return { nextState, learningEntry };
}

export function simulateNansenFlowEventAction(
  state: SimulationState,
  type: "inflow" | "outflow",
  options: { actorIndex?: number; amountEth?: number; nowMs?: number } = {}
): {
  nextState: SimulationState;
  createdEvent: NansenSignalEvent;
  learningEntry: RiskLearningEntry;
} {
  const nowMs = options.nowMs ?? Date.now();
  const isSweep = type === "inflow";

  const rawEth =
    options.amountEth ??
    (isSweep ? Number((12 + Math.random() * 18).toFixed(2)) : Number((15 + Math.random() * 25).toFixed(2)));

  // Snap USD amount cleanly to $100 step so slider stays in lockstep with displayed netflow
  const amountUSD = Math.max(100, snapNetflowStep(rawEth * ETH_PRICE_USD));
  const amountEth = Number((amountUSD / ETH_PRICE_USD).toFixed(2));

  const pool = isSweep ? INFLOW_SWEEP_ACTORS : WHALE_DUMP_ACTORS;
  const idx =
    typeof options.actorIndex === "number"
      ? ((options.actorIndex % pool.length) + pool.length) % pool.length
      : Math.floor(Math.random() * pool.length);
  const chosenActor = pool[idx];

  const createdEvent: NansenSignalEvent = {
    id: `sig-4041-sim-${nowMs}-${Math.floor(Math.random() * 1000)}`,
    tokenId: 4041,
    type,
    action: isSweep ? "SWEEP" : "SELL",
    walletAddress: chosenActor.walletAddress,
    walletLabel: chosenActor.label,
    category: chosenActor.category,
    amountToken: Math.max(1, Math.round(amountEth / Math.max(state.floorPriceEth, 0.5))),
    amountEth,
    amountUSD,
    txHash: makeTxHash(),
    timestamp: nowMs,
    blockNumber: 118492300 + state.nansenEvents.length,
    gasGwei: 0.0019,
    confidenceScore: 0.95,
  };

  const nextNetflow = snapNetflowStep(
    isSweep ? state.netflowUSD + amountUSD : state.netflowUSD - amountUSD
  );
  const nextWhales = isSweep ? state.whaleClusterCount : state.whaleClusterCount + 1;

  const inflowUSD24h = isSweep
    ? state.nansenSummary.inflowUSD24h + amountUSD
    : state.nansenSummary.inflowUSD24h;
  const outflowUSD24h = !isSweep
    ? state.nansenSummary.outflowUSD24h + amountUSD
    : state.nansenSummary.outflowUSD24h;

  const metrics = deriveRiskMetrics(nextNetflow, nextWhales, state.thresholdUSD);
  const nextBreakerActive = state.circuitBreakerActive || metrics.isBreached;
  const newlyTripped = nextBreakerActive && !state.circuitBreakerActive;
  const timeStr = new Date(nowMs).toLocaleTimeString();

  const reason = formatBreakerReason(
    nextNetflow,
    nextWhales,
    state.thresholdUSD,
    state.manualBreakerTripped
  );

  let nextEvents: BlockchainEvent[] = state.events;
  if (newlyTripped) {
    nextEvents = [
      {
        id: `evt-${nowMs}-breaker`,
        eventName: "CircuitBreakerTripped" as const,
        data: {
          reason,
          triggeredBy: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8 (SCAN Node Relayer)",
          netflowUSD: nextNetflow,
          whaleClusterCount: nextWhales,
        },
        timestamp: timeStr,
        txHash: makeTxHash(),
      },
      ...state.events,
    ].slice(0, 100);
  }

  const nextState: SimulationState = {
    ...state,
    activePreset: "custom",
    netflowUSD: nextNetflow,
    whaleClusterCount: nextWhales,
    circuitBreakerActive: nextBreakerActive,
    breakerBlockedReason: null,
    nansenLastHeartbeat: nowMs,
    riskRadarLastSyncTime: timeStr,
    nansenEvents: [createdEvent, ...state.nansenEvents].slice(0, 50),
    nansenSummary: buildNansenSummary(
      nextNetflow,
      nextWhales,
      inflowUSD24h,
      outflowUSD24h,
      state.nansenSummary,
      nowMs
    ),
    scanState: buildScanState(
      nextNetflow,
      nextWhales,
      state.thresholdUSD,
      state.manualBreakerTripped,
      nextBreakerActive,
      nowMs
    ),
    events: nextEvents,
  };

  const scenario: LearningScenarioKey = isSweep ? "inflow_sweep" : "whale_dump";
  const learningEntry = createLearningEntry({
    nowMs,
    scenario,
    actionLabel: isSweep
      ? `+Inflow Sweep (${chosenActor.label}, +$${amountUSD.toLocaleString("en-US")})`
      : `-Whale Dump (${chosenActor.label}, -$${amountUSD.toLocaleString("en-US")})`,
    netflowUSD: nextNetflow,
    whaleClusterCount: nextWhales,
    floorPriceEth: state.floorPriceEth,
    metrics,
    breakerState: nextBreakerActive ? "TRIPPED" : "OPERATIONAL",
    buyEnabled: !nextBreakerActive && !state.acquisitionCompleted,
    reason,
  });

  return { nextState, createdEvent, learningEntry };
}

export function tripBreakerManuallyAction(
  state: SimulationState,
  nowMs = Date.now()
): { nextState: SimulationState; learningEntry?: RiskLearningEntry } {
  if (state.circuitBreakerActive) {
    return { nextState: state };
  }

  const timeStr = new Date(nowMs).toLocaleTimeString();
  const reason = "Manual Emergency Interlock Triggered by SCAN Node Relayer";
  const metrics = deriveRiskMetrics(state.netflowUSD, state.whaleClusterCount, state.thresholdUSD);

  const breakerEvent: BlockchainEvent = {
    id: `evt-${nowMs}-manual`,
    eventName: "CircuitBreakerTripped",
    data: {
      reason,
      triggeredBy: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
      netflowUSD: state.netflowUSD,
      whaleClusterCount: state.whaleClusterCount,
    },
    timestamp: timeStr,
    txHash: makeTxHash(),
  };

  const nextState: SimulationState = {
    ...state,
    circuitBreakerActive: true,
    manualBreakerTripped: true,
    breakerBlockedReason: null,
    executionMessage: null,
    scanState: {
      ...buildScanState(
        state.netflowUSD,
        state.whaleClusterCount,
        state.thresholdUSD,
        true,
        true,
        nowMs
      ),
      reason,
    },
    events: [breakerEvent, ...state.events].slice(0, 100),
  };

  const learningEntry = createLearningEntry({
    nowMs,
    scenario: "manual_trip",
    actionLabel: "Manual Trip Breaker",
    netflowUSD: state.netflowUSD,
    whaleClusterCount: state.whaleClusterCount,
    floorPriceEth: state.floorPriceEth,
    metrics,
    breakerState: "TRIPPED",
    buyEnabled: false,
    reason,
  });

  return { nextState, learningEntry };
}

export function resetBreakerSafelyAction(
  state: SimulationState,
  nowMs = Date.now()
): { nextState: SimulationState; cleared: boolean; learningEntry?: RiskLearningEntry } {
  if (!state.circuitBreakerActive) {
    return { nextState: state, cleared: false };
  }

  const metrics = deriveRiskMetrics(state.netflowUSD, state.whaleClusterCount, state.thresholdUSD);

  if (metrics.isBreached) {
    const blockedMsg = formatResetBlockedReason(
      state.netflowUSD,
      state.whaleClusterCount,
      state.thresholdUSD
    );

    const nextState: SimulationState = {
      ...state,
      circuitBreakerActive: true,
      breakerBlockedReason: blockedMsg,
      executionMessage: {
        type: "error",
        text: blockedMsg,
      },
      scanState: buildScanState(
        state.netflowUSD,
        state.whaleClusterCount,
        state.thresholdUSD,
        state.manualBreakerTripped,
        true,
        nowMs
      ),
    };

    const learningEntry = createLearningEntry({
      nowMs,
      scenario: "manual_reset",
      actionLabel: "Reset Breaker (Blocked — Breach Remains)",
      netflowUSD: state.netflowUSD,
      whaleClusterCount: state.whaleClusterCount,
      floorPriceEth: state.floorPriceEth,
      metrics,
      breakerState: "RESET_BLOCKED",
      buyEnabled: false,
      reason: blockedMsg,
    });

    return { nextState, cleared: false, learningEntry };
  }

  const clearedMsg =
    "Circuit Breaker successfully reset by Contract Owner. Flows are within safe limits and the contract is OPERATIONAL.";
  const nextState: SimulationState = {
    ...state,
    circuitBreakerActive: false,
    manualBreakerTripped: false,
    breakerBlockedReason: null,
    executionMessage: {
      type: "success",
      text: clearedMsg,
    },
    scanState: buildScanState(
      state.netflowUSD,
      state.whaleClusterCount,
      state.thresholdUSD,
      false,
      false,
      nowMs
    ),
  };

  const learningEntry = createLearningEntry({
    nowMs,
    scenario: "manual_reset",
    actionLabel: "Reset Breaker (Cleared)",
    netflowUSD: state.netflowUSD,
    whaleClusterCount: state.whaleClusterCount,
    floorPriceEth: state.floorPriceEth,
    metrics,
    breakerState: "OPERATIONAL",
    buyEnabled: !state.acquisitionCompleted,
    reason: clearedMsg,
  });

  return { nextState, cleared: true, learningEntry };
}

export function updateFloorPriceAction(
  state: SimulationState,
  rawFloorEth: number,
  options: { recordLearning?: boolean; nowMs?: number } = {}
): { nextState: SimulationState; learningEntry?: RiskLearningEntry } {
  const nowMs = options.nowMs ?? Date.now();
  const floorPriceEth = Number(Math.max(0.5, rawFloorEth).toFixed(2));
  const maxBidEth = computeMaxBidEth(floorPriceEth);
  const maxBidWei = computeMaxBidWei(maxBidEth);
  const metrics = deriveRiskMetrics(state.netflowUSD, state.whaleClusterCount, state.thresholdUSD);

  const nextState: SimulationState = {
    ...state,
    floorPriceEth,
    contractTargetPriceEth: maxBidEth,
    contractTargetPriceWei: maxBidWei,
    floorLastSyncTime: new Date(nowMs).toLocaleTimeString(),
  };

  if (!options.recordLearning) {
    return { nextState };
  }

  const learningEntry = createLearningEntry({
    nowMs,
    scenario: "floor_shift",
    actionLabel: `Floor Shift to ${floorPriceEth.toFixed(2)} ETH (80% Ceiling ${maxBidEth.toFixed(4)} ETH)`,
    netflowUSD: state.netflowUSD,
    whaleClusterCount: state.whaleClusterCount,
    floorPriceEth,
    metrics,
    breakerState: state.circuitBreakerActive ? "TRIPPED" : "OPERATIONAL",
    buyEnabled: !state.circuitBreakerActive && !state.acquisitionCompleted,
    reason: state.circuitBreakerActive
      ? "Contract remains LOCKED due to active circuit breaker"
      : `Valuation ceiling updated to ${maxBidEth.toFixed(4)} ETH (8000 BPS)`,
  });

  return { nextState, learningEntry };
}

export function executeSimulatedAcquisitionAction(
  state: SimulationState,
  bidPriceEth: number,
  nowMs = Date.now()
): { nextState: SimulationState; executed: boolean; emittedEvent?: BlockchainEvent } {
  if (state.circuitBreakerActive) {
    return {
      executed: false,
      nextState: {
        ...state,
        executionMessage: {
          type: "error",
          text: "Blocked by Circuit Breaker: 'EdgeScout: Circuit Breaker active due to SCAN Node Risk Alert'",
        },
      },
    };
  }

  if (state.contractTargetPriceEth <= 0) {
    return {
      executed: false,
      nextState: {
        ...state,
        executionMessage: {
          type: "error",
          text: "Transaction Reverted: 'EdgeScout: Valuation not set by Vision Pricer'",
        },
      },
    };
  }

  if (bidPriceEth > state.contractTargetPriceEth) {
    return {
      executed: false,
      nextState: {
        ...state,
        executionMessage: {
          type: "error",
          text: `Transaction Reverted: 'EdgeScout: Executed price (${bidPriceEth.toFixed(2)} ETH) exceeds 80% valuation ceiling (${state.contractTargetPriceEth.toFixed(2)} ETH)'`,
        },
      },
    };
  }

  if (state.acquisitionCompleted) {
    return {
      executed: false,
      nextState: {
        ...state,
        executionMessage: {
          type: "error",
          text: "Transaction Reverted: 'EdgeScout: Acquisition already finalized'",
        },
      },
    };
  }

  const emittedEvent: BlockchainEvent = {
    id: `evt-${nowMs}-acq`,
    eventName: "AcquisitionExecuted",
    data: {
      tokenId: 4041,
      artist: "Ry Hawthorne",
      collection: "_404/LostLayer",
      purchasePriceEth: `${bidPriceEth} ETH`,
      purchasePriceWei: `${BigInt(Math.round(bidPriceEth * 1e18))}`,
      seller: "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65",
      buyerOwner: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
    },
    timestamp: new Date(nowMs).toLocaleTimeString(),
    txHash: makeTxHash(),
  };

  return {
    executed: true,
    emittedEvent,
    nextState: {
      ...state,
      acquisitionCompleted: true,
      executionMessage: {
        type: "success",
        text: `Acquisition Finalized! Ry Hawthorne '_404/LostLayer' #4041 acquired for ${bidPriceEth.toFixed(2)} ETH (20% discount secured against ${state.floorPriceEth.toFixed(2)} ETH floor).`,
      },
      events: [emittedEvent, ...state.events].slice(0, 100),
    },
  };
}

export function createLearningEntry(params: {
  nowMs?: number;
  scenario: LearningScenarioKey;
  actionLabel: string;
  netflowUSD: number;
  whaleClusterCount: number;
  floorPriceEth?: number;
  metrics: DerivedRiskMetrics;
  breakerState: "TRIPPED" | "OPERATIONAL" | "RESET_BLOCKED";
  buyEnabled: boolean;
  reason: string;
}): RiskLearningEntry {
  const nowMs = params.nowMs ?? Date.now();
  return {
    id: `learn-${nowMs}-${Math.floor(Math.random() * 100000)}`,
    createdAt: nowMs,
    timestamp: new Date(nowMs).toLocaleTimeString(),
    scenario: params.scenario,
    actionLabel: params.actionLabel,
    inputs: {
      netflowUSD: params.netflowUSD,
      whaleClusterCount: params.whaleClusterCount,
      floorPriceEth: params.floorPriceEth,
    },
    predictedRisk: params.metrics.predictedRisk,
    predictedBias: params.metrics.signalStrength,
    actualOutcome: {
      breakerState: params.breakerState,
      bufferUSD: params.metrics.safetyBuffer,
      percentUsed: params.metrics.percentUsed,
      buyEnabled: params.buyEnabled,
      reason: params.reason,
    },
    feedback: null,
    note: "",
  };
}

export function appendLearningEntry(
  log: RiskLearningEntry[],
  entry: RiskLearningEntry,
  maxEntries = 60
): RiskLearningEntry[] {
  return [entry, ...log].slice(0, maxEntries);
}

export function updateLearningEntryFeedback(
  log: RiskLearningEntry[],
  entryId: string,
  feedback: LearningFeedback,
  note?: string
): RiskLearningEntry[] {
  return log.map((item) => {
    if (item.id !== entryId) return item;
    return {
      ...item,
      feedback,
      note: note !== undefined ? note.slice(0, 140) : item.note,
    };
  });
}

export function computeLearningSummary(log: RiskLearningEntry[]): LearningSummary {
  const total = log.length;
  let accurate = 0;
  let inaccurate = 0;
  let unrated = 0;

  const map = new Map<LearningScenarioKey, ScenarioAccuracyStat>();

  for (const entry of log) {
    if (entry.feedback === "accurate") accurate += 1;
    else if (entry.feedback === "inaccurate") inaccurate += 1;
    else unrated += 1;

    const current = map.get(entry.scenario) ?? {
      scenario: entry.scenario,
      label: SCENARIO_LABELS[entry.scenario] ?? entry.scenario,
      total: 0,
      accurate: 0,
      inaccurate: 0,
      unrated: 0,
      accuracyPct: null,
    };

    current.total += 1;
    if (entry.feedback === "accurate") current.accurate += 1;
    else if (entry.feedback === "inaccurate") current.inaccurate += 1;
    else current.unrated += 1;

    const ratedScenario = current.accurate + current.inaccurate;
    current.accuracyPct = ratedScenario > 0 ? Math.round((current.accurate / ratedScenario) * 100) : null;
    map.set(entry.scenario, current);
  }

  const rated = accurate + inaccurate;
  const accuracyPct = rated > 0 ? Math.round((accurate / rated) * 100) : null;

  let confidenceLabel = "Calibrating (rate outcomes below)";
  if (rated > 0 && accuracyPct !== null) {
    if (accuracyPct >= 85) confidenceLabel = `High Simulation Alignment (${accuracyPct}%)`;
    else if (accuracyPct >= 60) confidenceLabel = `Moderate Simulation Alignment (${accuracyPct}%)`;
    else confidenceLabel = `Needs Review (${accuracyPct}% accurate)`;
  }

  return {
    total,
    rated,
    accurate,
    inaccurate,
    unrated,
    accuracyPct,
    confidenceLabel,
    byScenario: Array.from(map.values()),
  };
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getSafeStorage(storage?: StorageLike): StorageLike | null {
  if (storage) return storage;
  try {
    if (typeof globalThis !== "undefined" && "localStorage" in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function saveSimulationStateToStorage(state: SimulationState, storage?: StorageLike): void {
  const target = getSafeStorage(storage);
  if (!target) return;
  try {
    target.setItem(SIM_STATE_STORAGE_KEY, JSON.stringify({ ...state, version: SIM_STORAGE_VERSION }));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSimulationStateFromStorage(storage?: StorageLike): SimulationState {
  const defaults = createDefaultSimulationState();
  const target = getSafeStorage(storage);
  if (!target) return defaults;

  try {
    const raw = target.getItem(SIM_STATE_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== SIM_STORAGE_VERSION) return defaults;

    const netflowUSD =
      typeof parsed.netflowUSD === "number" ? snapNetflowStep(parsed.netflowUSD) : defaults.netflowUSD;
    const whaleClusterCount =
      typeof parsed.whaleClusterCount === "number"
        ? Math.max(0, Math.round(parsed.whaleClusterCount))
        : defaults.whaleClusterCount;
    const thresholdUSD =
      typeof parsed.thresholdUSD === "number" ? parsed.thresholdUSD : THRESHOLD_USD;
    const floorPriceEth =
      typeof parsed.floorPriceEth === "number" ? parsed.floorPriceEth : defaults.floorPriceEth;
    const manualBreakerTripped = Boolean(parsed.manualBreakerTripped);
    const metrics = deriveRiskMetrics(netflowUSD, whaleClusterCount, thresholdUSD);
    const circuitBreakerActive =
      typeof parsed.circuitBreakerActive === "boolean"
        ? parsed.circuitBreakerActive || metrics.isBreached
        : metrics.isBreached || manualBreakerTripped;
    const maxBidEth = computeMaxBidEth(floorPriceEth);

    const inflowUSD24h =
      typeof parsed.nansenSummary?.inflowUSD24h === "number"
        ? parsed.nansenSummary.inflowUSD24h
        : buildFlowSplit(netflowUSD).inflowUSD24h;
    const outflowUSD24h =
      typeof parsed.nansenSummary?.outflowUSD24h === "number"
        ? parsed.nansenSummary.outflowUSD24h
        : buildFlowSplit(netflowUSD).outflowUSD24h;

    return {
      ...defaults,
      activePreset:
        parsed.activePreset === "safe" ||
        parsed.activePreset === "warning" ||
        parsed.activePreset === "breach" ||
        parsed.activePreset === "custom"
          ? parsed.activePreset
          : defaults.activePreset,
      netflowUSD,
      thresholdUSD,
      whaleClusterCount,
      circuitBreakerActive,
      manualBreakerTripped,
      breakerBlockedReason:
        typeof parsed.breakerBlockedReason === "string" ? parsed.breakerBlockedReason : null,
      floorPriceEth,
      floorLiveJitter: typeof parsed.floorLiveJitter === "number" ? parsed.floorLiveJitter : 0,
      floorTicksCount: typeof parsed.floorTicksCount === "number" ? parsed.floorTicksCount : 0,
      floorLastSyncTime:
        typeof parsed.floorLastSyncTime === "string"
          ? parsed.floorLastSyncTime
          : defaults.floorLastSyncTime,
      simulatedFailures:
        typeof parsed.simulatedFailures === "number" ? parsed.simulatedFailures : 0,
      contractTargetPriceEth: maxBidEth,
      contractTargetPriceWei: computeMaxBidWei(maxBidEth),
      acquisitionCompleted: Boolean(parsed.acquisitionCompleted),
      executionMessage:
        parsed.executionMessage && typeof parsed.executionMessage.text === "string"
          ? parsed.executionMessage
          : null,
      oracleResult: parsed.oracleResult ?? null,
      visionChainResult: parsed.visionChainResult ?? null,
      scanState: buildScanState(
        netflowUSD,
        whaleClusterCount,
        thresholdUSD,
        manualBreakerTripped,
        circuitBreakerActive
      ),
      events: Array.isArray(parsed.events) ? parsed.events : defaults.events,
      nansenSummary: buildNansenSummary(
        netflowUSD,
        whaleClusterCount,
        inflowUSD24h,
        outflowUSD24h,
        parsed.nansenSummary
      ),
      nansenEvents: Array.isArray(parsed.nansenEvents) ? parsed.nansenEvents : defaults.nansenEvents,
      riskRadarStreaming:
        typeof parsed.riskRadarStreaming === "boolean" ? parsed.riskRadarStreaming : true,
      riskRadarLastSyncTime:
        typeof parsed.riskRadarLastSyncTime === "string"
          ? parsed.riskRadarLastSyncTime
          : defaults.riskRadarLastSyncTime,
      riskRadarUpdateCount:
        typeof parsed.riskRadarUpdateCount === "number" ? parsed.riskRadarUpdateCount : 0,
      nansenSubscribed:
        typeof parsed.nansenSubscribed === "boolean" ? parsed.nansenSubscribed : true,
      nansenPollIntervalSec:
        typeof parsed.nansenPollIntervalSec === "number" ? parsed.nansenPollIntervalSec : 5,
      nansenLastHeartbeat:
        typeof parsed.nansenLastHeartbeat === "number" ? parsed.nansenLastHeartbeat : Date.now(),
      floorChartStreaming:
        typeof parsed.floorChartStreaming === "boolean" ? parsed.floorChartStreaming : true,
      categoryFilter:
        parsed.categoryFilter === "all" ||
        parsed.categoryFilter === "fund" ||
        parsed.categoryFilter === "whale" ||
        parsed.categoryFilter === "smart_dex" ||
        parsed.categoryFilter === "early_holder"
          ? parsed.categoryFilter
          : "all",
      typeFilter:
        parsed.typeFilter === "all" ||
        parsed.typeFilter === "inflow" ||
        parsed.typeFilter === "outflow"
          ? parsed.typeFilter
          : "all",
      minUsdFilter: typeof parsed.minUsdFilter === "number" ? parsed.minUsdFilter : 0,
      isAutoScoutActive: Boolean(parsed.isAutoScoutActive),
      autoScoutInterval:
        typeof parsed.autoScoutInterval === "number" ? parsed.autoScoutInterval : 15,
      cycleCount: typeof parsed.cycleCount === "number" ? parsed.cycleCount : 0,
      lastCycleTime: typeof parsed.lastCycleTime === "string" ? parsed.lastCycleTime : null,
      relayerLogs: Array.isArray(parsed.relayerLogs) ? parsed.relayerLogs : defaults.relayerLogs,
    };
  } catch {
    return defaults;
  }
}

export function loadLearningLogFromStorage(storage?: StorageLike): RiskLearningEntry[] {
  const target = getSafeStorage(storage);
  if (!target) return [];
  try {
    const raw = target.getItem(LEARNING_LOG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== SIM_STORAGE_VERSION || !Array.isArray(parsed.entries)) {
      return [];
    }
    return parsed.entries;
  } catch {
    return [];
  }
}

export function saveLearningLogToStorage(
  entries: RiskLearningEntry[],
  storage?: StorageLike
): void {
  const target = getSafeStorage(storage);
  if (!target) return;
  try {
    target.setItem(
      LEARNING_LOG_STORAGE_KEY,
      JSON.stringify({ version: SIM_STORAGE_VERSION, entries })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function clearLearningLogFromStorage(storage?: StorageLike): void {
  const target = getSafeStorage(storage);
  if (!target) return;
  try {
    target.removeItem(LEARNING_LOG_STORAGE_KEY);
  } catch {
    // Ignore storage quota errors
  }
}
