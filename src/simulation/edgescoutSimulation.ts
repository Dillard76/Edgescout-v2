import {
  BlockchainEvent,
  NansenSignalEvent,
  NansenSignalSummary,
  OracleResult,
  ScanNodeState,
  SmartMoneyCategory,
} from "../types";

export const THRESHOLD_USD = 25000;
export const BASELINE_WARNING_PCT = 70;
export const MIN_WARNING_PCT = 55;
export const MAX_WARNING_PCT = 85;
export const WARNING_OUTFLOW_USD = Math.round((BASELINE_WARNING_PCT / 100) * THRESHOLD_USD); // 17500
export const MIN_SCORED_FOR_ADAPTATION = 5;
export const MAX_ADAPT_STEP_PCT = 2;

export const WHALE_TRIGGER_LIMIT = 3;
export const ETH_PRICE_USD = 3400;
export const NETFLOW_SLIDER_STEP = 100;

export const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
export const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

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
export type PredictionOutcomeStatus = "confirmed" | "not_confirmed" | "pending";
export type ConfidenceLevel = "Low" | "Medium" | "High";

export interface ConfidenceAssessment {
  confidencePct: number;
  level: ConfidenceLevel;
  insufficientData: boolean;
  label: string;
  rationale: string;
}

export interface RiskLearningEntry {
  id: string;
  createdAt: number;
  timestamp: string;
  scenario: LearningScenarioKey;
  actionLabel: string;
  inputs: {
    netflowUSD: number;
    percentOfLimit: number;
    whaleClusterCount: number;
    bias: NansenSignalSummary["signalStrength"];
    floorPriceEth?: number;
  };
  predictedRisk: "SAFE" | "WARNING" | "CRITICAL";
  predictedDirection: "NORMAL_FLOW" | "CAUTION_OUTFLOW" | "ADVERSE_BREACH";
  predictedBias: NansenSignalSummary["signalStrength"];
  predictedProbability: number; // 0..1 probability of adverse / elevated risk
  confidencePct: number;
  confidenceLevel: ConfidenceLevel;
  confidenceRationale: string;
  actualOutcome: {
    breakerState: "TRIPPED" | "OPERATIONAL" | "RESET_BLOCKED";
    bufferUSD: number;
    percentUsed: number;
    buyEnabled: boolean;
    reason: string;
  };
  feedback: LearningFeedback;
  autoOutcome: PredictionOutcomeStatus | null;
  outcome: PredictionOutcomeStatus;
  outcomeReason: string;
  brierScore: number | null;
  predictionScore: number | null; // 1 - brierScore (higher is better, 0..1)
  note: string;
}

export interface ScenarioAccuracyStat {
  scenario: LearningScenarioKey;
  label: string;
  total: number;
  scored: number;
  pending: number;
  accurate: number;
  inaccurate: number;
  unrated: number;
  accuracyPct: number | null;
  avgBrierScore: number | null;
}

export interface LearningSummary {
  total: number;
  scoredCount: number;
  pendingCount: number;
  confirmedCount: number;
  notConfirmedCount: number;
  falseAlarmCount: number;
  falseAlarmRatePct: number | null;
  hitRatePct: number | null;
  avgBrierScore: number | null;
  avgPredictionScore: number | null;
  feedbackAgreementPct: number | null;
  rated: number;
  accurate: number;
  inaccurate: number;
  unrated: number;
  accuracyPct: number | null;
  confidenceLabel: string;
  byScenario: ScenarioAccuracyStat[];
}

export interface WeeklyScorecard {
  windowDays: number;
  predictionsCount: number;
  scoredCount: number;
  pendingCount: number;
  confirmedCount: number;
  falseAlarmCount: number;
  accuracyPct: number | null;
  brierScore: number | null;
  helpfulRatePct: number | null;
  avgConfidencePct: number | null;
  warningThresholdPct: number;
  warningThresholdUSD: number;
  baselineWarningPct: number;
  priorWeekPredictionsCount: number;
  priorWeekScoredCount: number;
  priorWeekAccuracyPct: number | null;
  trendDeltaPts: number | null;
  trendDirection: "improving" | "declining" | "steady" | "insufficient";
  trendLabel: string;
}

export interface AdaptiveWarningState {
  warningThresholdPct: number;
  warningThresholdUSD: number;
  baselineWarningPct: number;
  baselineWarningUSD: number;
  adjustmentPts: number;
  scoredSampleCount: number;
  helpfulCount: number;
  notHelpfulCount: number;
  falseAlarmCount: number;
  minSampleRequired: number;
  isAdapted: boolean;
  explanation: string;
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
  warningThresholdPct: number;
  warningOutflowUSD: number;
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
  predictedDirection: "NORMAL_FLOW" | "CAUTION_OUTFLOW" | "ADVERSE_BREACH";
  predictedProbability: number;
  signalStrength: NansenSignalSummary["signalStrength"];
  dumpAlertActive: boolean;
}

export interface SimulationState {
  version: number;
  activePreset: PresetKey | "custom";
  netflowUSD: number;
  thresholdUSD: number;
  warningThresholdPct: number;
  warningBaselinePct: number;
  warningResetAt: number;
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

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function clampWarningThresholdPct(pct: number): number {
  if (!Number.isFinite(pct)) return BASELINE_WARNING_PCT;
  return clamp(Math.round(pct), MIN_WARNING_PCT, MAX_WARNING_PCT);
}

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

export function computePredictedRiskProbability(params: {
  netflowUSD: number;
  outflowMagnitude: number;
  thresholdUSD: number;
  warningThresholdPct: number;
  whaleClusterCount: number;
  isBreached: boolean;
  isApproachingThreshold: boolean;
}): number {
  const ratio = params.outflowMagnitude / Math.max(1, params.thresholdUSD);
  const warnRatio = clampWarningThresholdPct(params.warningThresholdPct) / 100;

  if (params.isBreached) {
    const excessRatio = Math.max(0, ratio - 1);
    const whaleBoost = params.whaleClusterCount >= WHALE_TRIGGER_LIMIT ? 0.05 : 0;
    return Number(clamp(0.88 + Math.min(0.08, excessRatio * 0.02) + whaleBoost, 0.88, 0.98).toFixed(4));
  }

  if (params.isApproachingThreshold) {
    const progress =
      ratio >= warnRatio
        ? clamp((ratio - warnRatio) / Math.max(0.05, 1 - warnRatio), 0, 1)
        : 0.25;
    const whaleBoost = params.whaleClusterCount >= 2 ? 0.06 : 0;
    return Number(clamp(0.56 + progress * 0.20 + whaleBoost, 0.56, 0.84).toFixed(4));
  }

  const inflowDiscount = params.netflowUSD > 0 ? -0.05 : 0;
  const ratioContribution = clamp(ratio / Math.max(0.1, warnRatio), 0, 1) * 0.24;
  const whaleContribution = params.whaleClusterCount * 0.06;
  return Number(clamp(0.08 + ratioContribution + whaleContribution + inflowDiscount, 0.06, 0.42).toFixed(4));
}

export function deriveRiskMetrics(
  netflowUSD: number,
  whaleClusterCount: number,
  thresholdUSD = THRESHOLD_USD,
  warningThresholdPct = BASELINE_WARNING_PCT
): DerivedRiskMetrics {
  const normalizedNetflow = Math.round(netflowUSD);
  const normalizedWhales = Math.max(0, Math.round(whaleClusterCount));
  const clampedWarningPct = clampWarningThresholdPct(warningThresholdPct);
  const warningOutflowUSD = Math.round((clampedWarningPct / 100) * thresholdUSD);

  const isOutflow = normalizedNetflow < 0;
  const outflowMagnitude = isOutflow ? Math.abs(normalizedNetflow) : 0;
  const percentUsed = Math.round((outflowMagnitude / thresholdUSD) * 100);
  const safetyBuffer = thresholdUSD - outflowMagnitude;

  // Hard circuit breaker safety limits NEVER adapt
  const isNetflowExceeded = outflowMagnitude > thresholdUSD;
  const isWhaleClusterTriggered = normalizedWhales >= WHALE_TRIGGER_LIMIT;
  const isBreached = isNetflowExceeded || isWhaleClusterTriggered;

  // Adaptive warning threshold drives warning sensitivity cleanly below the hard limit
  const isApproachingThreshold =
    !isBreached && (outflowMagnitude >= warningOutflowUSD || normalizedWhales >= 2);

  let predictedRisk: DerivedRiskMetrics["predictedRisk"] = "SAFE";
  let predictedDirection: DerivedRiskMetrics["predictedDirection"] = "NORMAL_FLOW";
  if (isBreached) {
    predictedRisk = "CRITICAL";
    predictedDirection = "ADVERSE_BREACH";
  } else if (isApproachingThreshold) {
    predictedRisk = "WARNING";
    predictedDirection = "CAUTION_OUTFLOW";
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

  const predictedProbability = computePredictedRiskProbability({
    netflowUSD: normalizedNetflow,
    outflowMagnitude,
    thresholdUSD,
    warningThresholdPct: clampedWarningPct,
    whaleClusterCount: normalizedWhales,
    isBreached,
    isApproachingThreshold,
  });

  return {
    netflowUSD: normalizedNetflow,
    thresholdUSD,
    warningThresholdPct: clampedWarningPct,
    warningOutflowUSD,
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
    predictedDirection,
    predictedProbability,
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

export function computeEntryBrierAndScore(
  predictedRisk: RiskLearningEntry["predictedRisk"],
  predictedProbability: number,
  outcome: PredictionOutcomeStatus
): { brierScore: number | null; predictionScore: number | null } {
  if (outcome === "pending") {
    return { brierScore: null, predictionScore: null };
  }
  const p = clamp(predictedProbability, 0, 1);
  const isElevatedPrediction = predictedRisk !== "SAFE";
  const actualAdverse = isElevatedPrediction
    ? outcome === "confirmed"
      ? 1
      : 0
    : outcome === "confirmed"
    ? 0
    : 1;

  const brier = Number(((p - actualAdverse) ** 2).toFixed(4));
  const predictionScore = Number((1 - brier).toFixed(4));
  return { brierScore: brier, predictionScore };
}

export function resolveEffectiveOutcome(
  feedback: LearningFeedback,
  autoOutcome: PredictionOutcomeStatus | null
): PredictionOutcomeStatus {
  if (feedback === "accurate") return "confirmed";
  if (feedback === "inaccurate") return "not_confirmed";
  return autoOutcome ?? "pending";
}

export function finalizeEntryScoring(entry: RiskLearningEntry): RiskLearningEntry {
  const outcome = resolveEffectiveOutcome(entry.feedback, entry.autoOutcome);
  const { brierScore, predictionScore } = computeEntryBrierAndScore(
    entry.predictedRisk,
    entry.predictedProbability,
    outcome
  );
  return {
    ...entry,
    outcome,
    brierScore,
    predictionScore,
  };
}

export function resolvePendingFromNextStep(
  log: RiskLearningEntry[],
  nextScenario: LearningScenarioKey,
  nextMetrics: DerivedRiskMetrics,
  nextState: SimulationState
): RiskLearningEntry[] {
  const continuousScenarios = new Set<LearningScenarioKey>([
    "inflow_sweep",
    "whale_dump",
    "slider_adjust",
    "manual_reset",
    "manual_trip",
  ]);
  if (!continuousScenarios.has(nextScenario) || log.length === 0) {
    return log;
  }

  const latest = log[0];
  if (latest.feedback !== null || latest.outcome !== "pending") {
    return log;
  }

  let derivedAuto: PredictionOutcomeStatus | null = null;
  let derivedReason = latest.outcomeReason;

  if (latest.predictedRisk === "WARNING") {
    if (nextMetrics.isBreached) {
      derivedAuto = "confirmed";
      derivedReason = "Subsequent simulation escalated from Warning into Breach.";
    } else if (nextMetrics.predictedRisk === "SAFE" && !nextState.circuitBreakerActive) {
      derivedAuto = "not_confirmed";
      derivedReason = "Flows returned safely without reaching breach (warning cleared without trip).";
    }
  } else if (latest.predictedRisk === "SAFE") {
    if (nextMetrics.isBreached) {
      derivedAuto = "not_confirmed";
      derivedReason = "Subsequent market move immediately breached risk limits after Safe reading.";
    } else if (nextMetrics.predictedRisk === "SAFE") {
      derivedAuto = "confirmed";
      derivedReason = "Subsequent simulation step remained safely within limits.";
    }
  } else if (latest.predictedRisk === "CRITICAL") {
    if (nextMetrics.isBreached && (nextScenario === "manual_reset" || nextState.circuitBreakerActive)) {
      derivedAuto = "confirmed";
      derivedReason = "Subsequent step confirmed breach conditions remained active.";
    }
  }

  if (!derivedAuto) {
    return log;
  }

  const updatedFirst = finalizeEntryScoring({
    ...latest,
    autoOutcome: derivedAuto,
    outcomeReason: derivedReason,
  });

  return [updatedFirst, ...log.slice(1)];
}

export function computeLearningSummary(log: RiskLearningEntry[]): LearningSummary {
  const total = log.length;
  let scoredCount = 0;
  let pendingCount = 0;
  let confirmedCount = 0;
  let notConfirmedCount = 0;
  let falseAlarmCount = 0;
  let elevatedScoredCount = 0;
  let brierSum = 0;
  let scoreSum = 0;

  let accurate = 0;
  let inaccurate = 0;
  let unrated = 0;
  let bothAutoAndFeedbackCount = 0;
  let agreementMatchesCount = 0;

  const map = new Map<LearningScenarioKey, ScenarioAccuracyStat & { brierSum: number }>();

  for (const rawEntry of log) {
    const entry = finalizeEntryScoring(rawEntry);

    if (entry.feedback === "accurate") accurate += 1;
    else if (entry.feedback === "inaccurate") inaccurate += 1;
    else unrated += 1;

    if (entry.feedback && entry.autoOutcome && entry.autoOutcome !== "pending") {
      bothAutoAndFeedbackCount += 1;
      const fbOutcome: PredictionOutcomeStatus =
        entry.feedback === "accurate" ? "confirmed" : "not_confirmed";
      if (fbOutcome === entry.autoOutcome) {
        agreementMatchesCount += 1;
      }
    }

    const current = map.get(entry.scenario) ?? {
      scenario: entry.scenario,
      label: SCENARIO_LABELS[entry.scenario] ?? entry.scenario,
      total: 0,
      scored: 0,
      pending: 0,
      accurate: 0,
      inaccurate: 0,
      unrated: 0,
      accuracyPct: null,
      avgBrierScore: null,
      brierSum: 0,
    };

    current.total += 1;
    if (entry.feedback === "accurate") current.accurate += 1;
    else if (entry.feedback === "inaccurate") current.inaccurate += 1;
    else current.unrated += 1;

    if (entry.outcome === "confirmed" || entry.outcome === "not_confirmed") {
      scoredCount += 1;
      current.scored += 1;

      if (entry.outcome === "confirmed") {
        confirmedCount += 1;
      } else {
        notConfirmedCount += 1;
      }

      if (entry.predictedRisk !== "SAFE") {
        elevatedScoredCount += 1;
        if (entry.outcome === "not_confirmed") {
          falseAlarmCount += 1;
        }
      }

      if (typeof entry.brierScore === "number") {
        brierSum += entry.brierScore;
        current.brierSum += entry.brierScore;
      }
      if (typeof entry.predictionScore === "number") {
        scoreSum += entry.predictionScore;
      }
    } else {
      pendingCount += 1;
      current.pending += 1;
    }

    map.set(entry.scenario, current);
  }

  const hitRatePct = scoredCount > 0 ? Math.round((confirmedCount / scoredCount) * 100) : null;
  const falseAlarmRatePct =
    elevatedScoredCount > 0
      ? Math.round((falseAlarmCount / elevatedScoredCount) * 100)
      : scoredCount > 0
      ? 0
      : null;
  const avgBrierScore = scoredCount > 0 ? Number((brierSum / scoredCount).toFixed(4)) : null;
  const avgPredictionScore = scoredCount > 0 ? Number((scoreSum / scoredCount).toFixed(4)) : null;
  const rated = accurate + inaccurate;
  const feedbackAgreementPct =
    bothAutoAndFeedbackCount > 0
      ? Math.round((agreementMatchesCount / bothAutoAndFeedbackCount) * 100)
      : rated > 0 && scoredCount > 0
      ? Math.round((accurate / rated) * 100)
      : null;

  const byScenario: ScenarioAccuracyStat[] = Array.from(map.values()).map((stat) => {
    const scenarioConfirmed = log
      .filter((e) => e.scenario === stat.scenario)
      .map(finalizeEntryScoring)
      .filter((e) => e.outcome === "confirmed").length;
    return {
      scenario: stat.scenario,
      label: stat.label,
      total: stat.total,
      scored: stat.scored,
      pending: stat.pending,
      accurate: stat.accurate,
      inaccurate: stat.inaccurate,
      unrated: stat.unrated,
      accuracyPct: stat.scored > 0 ? Math.round((scenarioConfirmed / stat.scored) * 100) : null,
      avgBrierScore: stat.scored > 0 ? Number((stat.brierSum / stat.scored).toFixed(4)) : null,
    };
  });

  let confidenceLabel = "Limited history (score outcomes below)";
  if (scoredCount >= 3 && hitRatePct !== null && avgBrierScore !== null) {
    if (hitRatePct >= 80 && avgBrierScore <= 0.2) {
      confidenceLabel = `High Calibration (${hitRatePct}% accuracy · Brier ${avgBrierScore.toFixed(3)})`;
    } else if (hitRatePct >= 55) {
      confidenceLabel = `Moderate Calibration (${hitRatePct}% accuracy · Brier ${avgBrierScore.toFixed(3)})`;
    } else {
      confidenceLabel = `Low Calibration (${hitRatePct}% accuracy · Brier ${avgBrierScore.toFixed(3)})`;
    }
  }

  return {
    total,
    scoredCount,
    pendingCount,
    confirmedCount,
    notConfirmedCount,
    falseAlarmCount,
    falseAlarmRatePct,
    hitRatePct,
    avgBrierScore,
    avgPredictionScore,
    feedbackAgreementPct,
    rated,
    accurate,
    inaccurate,
    unrated,
    accuracyPct: hitRatePct,
    confidenceLabel,
    byScenario,
  };
}

export function computeWeeklyScorecard(
  log: RiskLearningEntry[],
  warningThresholdPct: number,
  baselineWarningPct = BASELINE_WARNING_PCT,
  nowMs = Date.now()
): WeeklyScorecard {
  const normalized = log.map(finalizeEntryScoring);

  const currentWeek = normalized.filter((e) => {
    const age = nowMs - e.createdAt;
    return age >= 0 && age <= SEVEN_DAYS_MS;
  });

  const priorWeek = normalized.filter((e) => {
    const age = nowMs - e.createdAt;
    return age > SEVEN_DAYS_MS && age <= FOURTEEN_DAYS_MS;
  });

  const currentScored = currentWeek.filter(
    (e) => e.outcome === "confirmed" || e.outcome === "not_confirmed"
  );
  const currentConfirmed = currentScored.filter((e) => e.outcome === "confirmed").length;
  const currentFalseAlarms = currentScored.filter(
    (e) => e.predictedRisk !== "SAFE" && e.outcome === "not_confirmed"
  ).length;
  const currentRated = currentWeek.filter(
    (e) => e.feedback === "accurate" || e.feedback === "inaccurate"
  );
  const currentHelpful = currentRated.filter((e) => e.feedback === "accurate").length;

  const accuracyPct =
    currentScored.length > 0
      ? Math.round((currentConfirmed / currentScored.length) * 100)
      : null;

  const brierScore =
    currentScored.length > 0
      ? Number(
          (
            currentScored.reduce((acc, e) => acc + (e.brierScore ?? 0), 0) /
            currentScored.length
          ).toFixed(4)
        )
      : null;

  const helpfulRatePct =
    currentRated.length > 0
      ? Math.round((currentHelpful / currentRated.length) * 100)
      : null;

  const avgConfidencePct =
    currentWeek.length > 0
      ? Math.round(
          currentWeek.reduce((acc, e) => acc + e.confidencePct, 0) / currentWeek.length
        )
      : null;

  const priorScored = priorWeek.filter(
    (e) => e.outcome === "confirmed" || e.outcome === "not_confirmed"
  );
  const priorConfirmed = priorScored.filter((e) => e.outcome === "confirmed").length;
  const priorWeekAccuracyPct =
    priorScored.length > 0
      ? Math.round((priorConfirmed / priorScored.length) * 100)
      : null;

  let trendDeltaPts: number | null = null;
  let trendDirection: WeeklyScorecard["trendDirection"] = "insufficient";
  let trendLabel = "not enough prior-week data";

  if (accuracyPct !== null && priorWeekAccuracyPct !== null) {
    trendDeltaPts = accuracyPct - priorWeekAccuracyPct;
    if (trendDeltaPts > 2) {
      trendDirection = "improving";
      trendLabel = `Improving (+${trendDeltaPts} pts vs prior 7d at ${priorWeekAccuracyPct}%)`;
    } else if (trendDeltaPts < -2) {
      trendDirection = "declining";
      trendLabel = `Declining (${trendDeltaPts} pts vs prior 7d at ${priorWeekAccuracyPct}%)`;
    } else {
      trendDirection = "steady";
      trendLabel = `Steady (${trendDeltaPts >= 0 ? "+" : ""}${trendDeltaPts} pts vs prior 7d at ${priorWeekAccuracyPct}%)`;
    }
  }

  const clampedWarn = clampWarningThresholdPct(warningThresholdPct);

  return {
    windowDays: 7,
    predictionsCount: currentWeek.length,
    scoredCount: currentScored.length,
    pendingCount: currentWeek.length - currentScored.length,
    confirmedCount: currentConfirmed,
    falseAlarmCount: currentFalseAlarms,
    accuracyPct,
    brierScore,
    helpfulRatePct,
    avgConfidencePct,
    warningThresholdPct: clampedWarn,
    warningThresholdUSD: Math.round((clampedWarn / 100) * THRESHOLD_USD),
    baselineWarningPct,
    priorWeekPredictionsCount: priorWeek.length,
    priorWeekScoredCount: priorScored.length,
    priorWeekAccuracyPct,
    trendDeltaPts,
    trendDirection,
    trendLabel,
  };
}

function summarizeAdaptiveWarningSamples(
  log: RiskLearningEntry[],
  warningResetAt: number,
  thresholdUSD: number
) {
  const relevantScored = log
    .filter((e) => e.createdAt >= warningResetAt)
    .map(finalizeEntryScoring)
    .filter((e) => e.outcome === "confirmed" || e.outcome === "not_confirmed");

  const helpfulCount = relevantScored.filter((e) => e.outcome === "confirmed").length;
  const notHelpfulCount = relevantScored.filter((e) => e.outcome === "not_confirmed").length;
  const falseAlarmCount = relevantScored.filter(
    (e) => e.predictedRisk !== "SAFE" && e.outcome === "not_confirmed"
  ).length;
  const missedRiskCount = relevantScored.filter(
    (e) => e.predictedRisk === "SAFE" && e.outcome === "not_confirmed"
  ).length;
  const confirmedElevatedCount = relevantScored.filter(
    (e) => e.predictedRisk !== "SAFE" && e.outcome === "confirmed"
  ).length;
  const baselineUSD = Math.round((BASELINE_WARNING_PCT / 100) * thresholdUSD);

  return {
    relevantScored,
    helpfulCount,
    notHelpfulCount,
    falseAlarmCount,
    missedRiskCount,
    confirmedElevatedCount,
    baselineUSD,
  };
}

export function formatAppliedAdaptiveWarningState(
  log: RiskLearningEntry[],
  appliedWarningPct: number,
  warningResetAt = 0,
  thresholdUSD = THRESHOLD_USD,
  weeklyScorecard?: WeeklyScorecard
): AdaptiveWarningState {
  const {
    relevantScored,
    helpfulCount,
    notHelpfulCount,
    falseAlarmCount,
    missedRiskCount,
    confirmedElevatedCount,
    baselineUSD,
  } = summarizeAdaptiveWarningSamples(log, warningResetAt, thresholdUSD);

  const clampedApplied = clampWarningThresholdPct(appliedWarningPct);
  const appliedUSD = Math.round((clampedApplied / 100) * thresholdUSD);

  if (relevantScored.length < MIN_SCORED_FOR_ADAPTATION && clampedApplied === BASELINE_WARNING_PCT) {
    return {
      warningThresholdPct: BASELINE_WARNING_PCT,
      warningThresholdUSD: baselineUSD,
      baselineWarningPct: BASELINE_WARNING_PCT,
      baselineWarningUSD: baselineUSD,
      adjustmentPts: 0,
      scoredSampleCount: relevantScored.length,
      helpfulCount,
      notHelpfulCount,
      falseAlarmCount,
      minSampleRequired: MIN_SCORED_FOR_ADAPTATION,
      isAdapted: false,
      explanation: `Warning threshold ${BASELINE_WARNING_PCT}% of limit ($${baselineUSD.toLocaleString("en-US")} USD), baseline ${BASELINE_WARNING_PCT}%, awaiting ${MIN_SCORED_FOR_ADAPTATION} scored predictions (${relevantScored.length}/${MIN_SCORED_FOR_ADAPTATION} scored). Hard $25k breaker stays fixed.`,
    };
  }

  const adjustmentPts = clampedApplied - BASELINE_WARNING_PCT;
  const signedPts = adjustmentPts > 0 ? `+${adjustmentPts}` : `${adjustmentPts}`;

  const weeklySuffix =
    weeklyScorecard && weeklyScorecard.accuracyPct !== null
      ? ` · 7d weekly accuracy ${weeklyScorecard.accuracyPct}% (Brier ${weeklyScorecard.brierScore?.toFixed(3) ?? "--"})`
      : "";

  const detailSuffix =
    falseAlarmCount > 0 || missedRiskCount > 0 || confirmedElevatedCount > 0
      ? `, ${falseAlarmCount} false alarm${falseAlarmCount === 1 ? "" : "s"}`
      : "";

  return {
    warningThresholdPct: clampedApplied,
    warningThresholdUSD: appliedUSD,
    baselineWarningPct: BASELINE_WARNING_PCT,
    baselineWarningUSD: baselineUSD,
    adjustmentPts,
    scoredSampleCount: relevantScored.length,
    helpfulCount,
    notHelpfulCount,
    falseAlarmCount,
    minSampleRequired: MIN_SCORED_FOR_ADAPTATION,
    isAdapted: adjustmentPts !== 0,
    explanation: `Warning threshold ${clampedApplied}% of limit ($${appliedUSD.toLocaleString("en-US")} USD), baseline ${BASELINE_WARNING_PCT}%, adjusted ${signedPts} pts from ${relevantScored.length} scored predictions (${helpfulCount} helpful / ${notHelpfulCount} not helpful${detailSuffix})${weeklySuffix}.`,
  };
}

export function computeAdaptiveWarningState(
  log: RiskLearningEntry[],
  currentWarningPct: number,
  warningResetAt = 0,
  thresholdUSD = THRESHOLD_USD,
  weeklyScorecard?: WeeklyScorecard
): AdaptiveWarningState {
  const { relevantScored } = summarizeAdaptiveWarningSamples(log, warningResetAt, thresholdUSD);
  const clampedCurrent = clampWarningThresholdPct(currentWarningPct);

  if (relevantScored.length < MIN_SCORED_FOR_ADAPTATION) {
    return formatAppliedAdaptiveWarningState(
      log,
      BASELINE_WARNING_PCT,
      warningResetAt,
      thresholdUSD,
      weeklyScorecard
    );
  }

  // Recent window up to latest 20 scored entries since baseline reset
  const recentWindow = relevantScored.slice(0, 20);
  const wFalseAlarms = recentWindow.filter(
    (e) => e.predictedRisk !== "SAFE" && e.outcome === "not_confirmed"
  ).length;
  const wMissedRisks = recentWindow.filter(
    (e) => e.predictedRisk === "SAFE" && e.outcome === "not_confirmed"
  ).length;
  const wConfirmedElevated = recentWindow.filter(
    (e) => e.predictedRisk !== "SAFE" && e.outcome === "confirmed"
  ).length;

  // False alarms relax warning threshold up (+2 each); missed risks & confirmed elevated warnings tighten sensitivity down
  const rawDelta = wFalseAlarms * 2 - wMissedRisks * 2 - wConfirmedElevated * 1;
  const targetPct = clampWarningThresholdPct(BASELINE_WARNING_PCT + rawDelta);
  const boundedStep = clamp(targetPct - clampedCurrent, -MAX_ADAPT_STEP_PCT, MAX_ADAPT_STEP_PCT);
  const nextPct = clampWarningThresholdPct(clampedCurrent + boundedStep);

  return formatAppliedAdaptiveWarningState(
    log,
    nextPct,
    warningResetAt,
    thresholdUSD,
    weeklyScorecard
  );
}

export function computeCalibratedConfidence(params: {
  metrics: DerivedRiskMetrics;
  learningSummary: LearningSummary;
  weeklyScorecard: WeeklyScorecard;
}): ConfidenceAssessment {
  const { metrics, learningSummary, weeklyScorecard } = params;

  // Signal clarity: stronger when decisively inside SAFE (< 40%) or BREACH (> 115% or 3+ whales)
  const ratio = metrics.outflowMagnitude / Math.max(1, metrics.thresholdUSD);
  const warnRatio = metrics.warningThresholdPct / 100;
  let signalClarity = 0.65;
  if (metrics.isBreached) {
    signalClarity = clamp(0.75 + Math.max(0, ratio - 1) * 0.1 + (metrics.whaleClusterCount >= 3 ? 0.1 : 0), 0.75, 0.96);
  } else if (metrics.isApproachingThreshold) {
    const distFromWarn = Math.abs(ratio - warnRatio);
    signalClarity = clamp(0.55 + distFromWarn * 0.6 + (metrics.whaleClusterCount >= 2 ? 0.08 : 0), 0.55, 0.84);
  } else {
    signalClarity = clamp(0.88 - ratio * 0.45 - metrics.whaleClusterCount * 0.08, 0.48, 0.92);
  }

  const scored = learningSummary.scoredCount;
  if (scored < 3) {
    const limitedPct = Math.round(24 + signalClarity * 12 + scored * 3); // 30..42%
    return {
      confidencePct: clamp(limitedPct, 25, 42),
      level: "Low",
      insufficientData: true,
      label: "Low (Limited History)",
      rationale: `Limited history (${scored}/3 min scored predictions) — confidence capped at ${clamp(limitedPct, 25, 42)}% until more outcomes are scored.`,
    };
  }

  const sampleMaturity = clamp(scored / 12, 0.25, 1);
  const overallAcc = (learningSummary.hitRatePct ?? 50) / 100;
  const weeklyAcc =
    weeklyScorecard.scoredCount > 0 && weeklyScorecard.accuracyPct !== null
      ? weeklyScorecard.accuracyPct / 100
      : overallAcc;
  const blendedAcc = overallAcc * 0.6 + weeklyAcc * 0.4;

  const overallBrierQuality =
    learningSummary.avgBrierScore !== null ? clamp(1 - learningSummary.avgBrierScore, 0, 1) : 0.5;
  const weeklyBrierQuality =
    weeklyScorecard.brierScore !== null
      ? clamp(1 - weeklyScorecard.brierScore, 0, 1)
      : overallBrierQuality;
  const blendedBrierQuality = overallBrierQuality * 0.6 + weeklyBrierQuality * 0.4;

  const agreementFactor =
    learningSummary.feedbackAgreementPct !== null
      ? learningSummary.feedbackAgreementPct / 100
      : blendedAcc;

  const rawConfidence =
    100 *
    (0.18 * signalClarity +
      0.24 * sampleMaturity +
      0.28 * blendedAcc +
      0.20 * blendedBrierQuality +
      0.10 * agreementFactor);

  const confidencePct = clamp(Math.round(rawConfidence), 18, 95);
  let level: ConfidenceLevel = "Low";
  if (
    confidencePct >= 75 &&
    scored >= 5 &&
    (learningSummary.avgBrierScore ?? 1) <= 0.25
  ) {
    level = "High";
  } else if (confidencePct >= 50) {
    level = "Medium";
  }

  const weeklyText =
    weeklyScorecard.scoredCount > 0 && weeklyScorecard.accuracyPct !== null
      ? `7d weekly ${weeklyScorecard.accuracyPct}%`
      : "no 7d scored";

  return {
    confidencePct,
    level,
    insufficientData: false,
    label: `${level} Confidence`,
    rationale: `${level} (${confidencePct}%): ${scored} scored predictions (${learningSummary.hitRatePct ?? 0}% accuracy, Brier ${learningSummary.avgBrierScore?.toFixed(3) ?? "--"}, ${weeklyText}), signal clarity ${Math.round(signalClarity * 100)}%.`,
  };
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
  nowMs = Date.now(),
  warningThresholdPct = BASELINE_WARNING_PCT
): ScanNodeState {
  const metrics = deriveRiskMetrics(netflowUSD, whaleClusterCount, thresholdUSD, warningThresholdPct);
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
  nowMs = Date.now(),
  warningThresholdPct = BASELINE_WARNING_PCT
): NansenSignalSummary {
  const metrics = deriveRiskMetrics(netflowUSD, whaleClusterCount, THRESHOLD_USD, warningThresholdPct);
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
  const metrics = deriveRiskMetrics(
    preset.netflowUSD,
    preset.whaleClusterCount,
    THRESHOLD_USD,
    BASELINE_WARNING_PCT
  );
  const reason = formatBreakerReason(preset.netflowUSD, preset.whaleClusterCount, THRESHOLD_USD, false);

  return {
    version: SIM_STORAGE_VERSION,
    activePreset: "breach",
    netflowUSD: preset.netflowUSD,
    thresholdUSD: THRESHOLD_USD,
    warningThresholdPct: BASELINE_WARNING_PCT,
    warningBaselinePct: BASELINE_WARNING_PCT,
    warningResetAt: 0,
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
      nowMs,
      BASELINE_WARNING_PCT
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
      nowMs,
      BASELINE_WARNING_PCT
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

function buildEntryConfidence(
  metrics: DerivedRiskMetrics,
  existingLog: RiskLearningEntry[],
  warningThresholdPct: number,
  nowMs: number
): ConfidenceAssessment {
  const summary = computeLearningSummary(existingLog);
  const weekly = computeWeeklyScorecard(
    existingLog,
    warningThresholdPct,
    BASELINE_WARNING_PCT,
    nowMs
  );
  return computeCalibratedConfidence({ metrics, learningSummary: summary, weeklyScorecard: weekly });
}

export function applyPresetAction(
  state: SimulationState,
  preset: PresetKey,
  nowMs = Date.now(),
  existingLog: RiskLearningEntry[] = []
): { nextState: SimulationState; learningEntry: RiskLearningEntry } {
  const cfg = PRESET_CONFIGS[preset];
  const metrics = deriveRiskMetrics(
    cfg.netflowUSD,
    cfg.whaleClusterCount,
    state.thresholdUSD,
    state.warningThresholdPct
  );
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
      nowMs,
      state.warningThresholdPct
    ),
    nansenSummary: buildNansenSummary(
      cfg.netflowUSD,
      cfg.whaleClusterCount,
      split.inflowUSD24h,
      split.outflowUSD24h,
      state.nansenSummary,
      nowMs,
      state.warningThresholdPct
    ),
    nansenEvents: buildPresetNansenEvents(preset, nowMs),
    events: nextEvents,
    riskRadarLastSyncTime: timeStr,
  };

  const confidence = buildEntryConfidence(
    metrics,
    existingLog,
    state.warningThresholdPct,
    nowMs
  );

  const learningEntry = createLearningEntry({
    nowMs,
    scenario: cfg.scenario,
    actionLabel: cfg.label,
    netflowUSD: cfg.netflowUSD,
    whaleClusterCount: cfg.whaleClusterCount,
    floorPriceEth: state.floorPriceEth,
    metrics,
    confidence,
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
  options: { isJitterTick?: boolean; nowMs?: number; existingLog?: RiskLearningEntry[] } = {}
): { nextState: SimulationState; learningEntry?: RiskLearningEntry } {
  const nowMs = options.nowMs ?? Date.now();
  const netflowUSD = snapNetflowStep(rawNetflowUSD);
  const whaleClusterCount = Math.max(0, Math.round(rawWhales));
  const metrics = deriveRiskMetrics(
    netflowUSD,
    whaleClusterCount,
    state.thresholdUSD,
    state.warningThresholdPct
  );

  const delta = netflowUSD - state.netflowUSD;
  const inflowUSD24h =
    delta > 0 ? state.nansenSummary.inflowUSD24h + delta : state.nansenSummary.inflowUSD24h;
  const outflowUSD24h =
    delta < 0
      ? state.nansenSummary.outflowUSD24h + Math.abs(delta)
      : state.nansenSummary.outflowUSD24h;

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
      nowMs,
      state.warningThresholdPct
    ),
    nansenSummary: buildNansenSummary(
      netflowUSD,
      whaleClusterCount,
      inflowUSD24h,
      outflowUSD24h,
      state.nansenSummary,
      nowMs,
      state.warningThresholdPct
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

  const confidence = buildEntryConfidence(
    metrics,
    options.existingLog ?? [],
    state.warningThresholdPct,
    nowMs
  );

  const learningEntry = createLearningEntry({
    nowMs,
    scenario: "slider_adjust",
    actionLabel: `Slider Adjust (${formatSignedUSD(netflowUSD)}, ${whaleClusterCount} whales)`,
    netflowUSD,
    whaleClusterCount,
    floorPriceEth: state.floorPriceEth,
    metrics,
    confidence,
    breakerState: nextBreakerActive ? "TRIPPED" : "OPERATIONAL",
    buyEnabled: !nextBreakerActive && !state.acquisitionCompleted,
    reason,
  });

  return { nextState, learningEntry };
}

export function simulateNansenFlowEventAction(
  state: SimulationState,
  type: "inflow" | "outflow",
  options: {
    actorIndex?: number;
    amountEth?: number;
    nowMs?: number;
    existingLog?: RiskLearningEntry[];
  } = {}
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

  const metrics = deriveRiskMetrics(
    nextNetflow,
    nextWhales,
    state.thresholdUSD,
    state.warningThresholdPct
  );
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
      nowMs,
      state.warningThresholdPct
    ),
    scanState: buildScanState(
      nextNetflow,
      nextWhales,
      state.thresholdUSD,
      state.manualBreakerTripped,
      nextBreakerActive,
      nowMs,
      state.warningThresholdPct
    ),
    events: nextEvents,
  };

  const scenario: LearningScenarioKey = isSweep ? "inflow_sweep" : "whale_dump";
  const confidence = buildEntryConfidence(
    metrics,
    options.existingLog ?? [],
    state.warningThresholdPct,
    nowMs
  );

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
    confidence,
    breakerState: nextBreakerActive ? "TRIPPED" : "OPERATIONAL",
    buyEnabled: !nextBreakerActive && !state.acquisitionCompleted,
    reason,
  });

  return { nextState, createdEvent, learningEntry };
}

export function tripBreakerManuallyAction(
  state: SimulationState,
  nowMs = Date.now(),
  existingLog: RiskLearningEntry[] = []
): { nextState: SimulationState; learningEntry?: RiskLearningEntry } {
  if (state.circuitBreakerActive) {
    return { nextState: state };
  }

  const timeStr = new Date(nowMs).toLocaleTimeString();
  const reason = "Manual Emergency Interlock Triggered by SCAN Node Relayer";
  const metrics = deriveRiskMetrics(
    state.netflowUSD,
    state.whaleClusterCount,
    state.thresholdUSD,
    state.warningThresholdPct
  );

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
        nowMs,
        state.warningThresholdPct
      ),
      reason,
    },
    events: [breakerEvent, ...state.events].slice(0, 100),
  };

  const confidence = buildEntryConfidence(metrics, existingLog, state.warningThresholdPct, nowMs);

  const learningEntry = createLearningEntry({
    nowMs,
    scenario: "manual_trip",
    actionLabel: "Manual Trip Breaker",
    netflowUSD: state.netflowUSD,
    whaleClusterCount: state.whaleClusterCount,
    floorPriceEth: state.floorPriceEth,
    metrics,
    confidence,
    breakerState: "TRIPPED",
    buyEnabled: false,
    reason,
  });

  return { nextState, learningEntry };
}

export function resetBreakerSafelyAction(
  state: SimulationState,
  nowMs = Date.now(),
  existingLog: RiskLearningEntry[] = []
): { nextState: SimulationState; cleared: boolean; learningEntry?: RiskLearningEntry } {
  if (!state.circuitBreakerActive) {
    return { nextState: state, cleared: false };
  }

  const metrics = deriveRiskMetrics(
    state.netflowUSD,
    state.whaleClusterCount,
    state.thresholdUSD,
    state.warningThresholdPct
  );
  const confidence = buildEntryConfidence(metrics, existingLog, state.warningThresholdPct, nowMs);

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
        nowMs,
        state.warningThresholdPct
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
      confidence,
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
      nowMs,
      state.warningThresholdPct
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
    confidence,
    breakerState: "OPERATIONAL",
    buyEnabled: !state.acquisitionCompleted,
    reason: clearedMsg,
  });

  return { nextState, cleared: true, learningEntry };
}

export function updateFloorPriceAction(
  state: SimulationState,
  rawFloorEth: number,
  options: { recordLearning?: boolean; nowMs?: number; existingLog?: RiskLearningEntry[] } = {}
): { nextState: SimulationState; learningEntry?: RiskLearningEntry } {
  const nowMs = options.nowMs ?? Date.now();
  const floorPriceEth = Number(Math.max(0.5, rawFloorEth).toFixed(2));
  const maxBidEth = computeMaxBidEth(floorPriceEth);
  const maxBidWei = computeMaxBidWei(maxBidEth);
  const metrics = deriveRiskMetrics(
    state.netflowUSD,
    state.whaleClusterCount,
    state.thresholdUSD,
    state.warningThresholdPct
  );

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

  const confidence = buildEntryConfidence(
    metrics,
    options.existingLog ?? [],
    state.warningThresholdPct,
    nowMs
  );

  const learningEntry = createLearningEntry({
    nowMs,
    scenario: "floor_shift",
    actionLabel: `Floor Shift to ${floorPriceEth.toFixed(2)} ETH (80% Ceiling ${maxBidEth.toFixed(4)} ETH)`,
    netflowUSD: state.netflowUSD,
    whaleClusterCount: state.whaleClusterCount,
    floorPriceEth,
    metrics,
    confidence,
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
  confidence?: ConfidenceAssessment;
  breakerState: "TRIPPED" | "OPERATIONAL" | "RESET_BLOCKED";
  buyEnabled: boolean;
  reason: string;
  feedback?: LearningFeedback;
  autoOutcome?: PredictionOutcomeStatus | null;
}): RiskLearningEntry {
  const nowMs = params.nowMs ?? Date.now();
  const feedback = params.feedback ?? null;
  const autoOutcome = params.autoOutcome ?? null;
  const outcome = resolveEffectiveOutcome(feedback, autoOutcome);
  const { brierScore, predictionScore } = computeEntryBrierAndScore(
    params.metrics.predictedRisk,
    params.metrics.predictedProbability,
    outcome
  );

  const conf =
    params.confidence ??
    ({
      confidencePct: 32,
      level: "Low",
      insufficientData: true,
      label: "Low (Limited History)",
      rationale: "Limited history (0/3 min scored predictions) — awaiting scored outcomes.",
    } satisfies ConfidenceAssessment);

  return {
    id: `learn-${nowMs}-${Math.floor(Math.random() * 100000)}`,
    createdAt: nowMs,
    timestamp: new Date(nowMs).toLocaleTimeString(),
    scenario: params.scenario,
    actionLabel: params.actionLabel,
    inputs: {
      netflowUSD: params.netflowUSD,
      percentOfLimit: params.metrics.percentUsed,
      whaleClusterCount: params.whaleClusterCount,
      bias: params.metrics.signalStrength,
      floorPriceEth: params.floorPriceEth,
    },
    predictedRisk: params.metrics.predictedRisk,
    predictedDirection: params.metrics.predictedDirection,
    predictedBias: params.metrics.signalStrength,
    predictedProbability: params.metrics.predictedProbability,
    confidencePct: conf.confidencePct,
    confidenceLevel: conf.level,
    confidenceRationale: conf.rationale,
    actualOutcome: {
      breakerState: params.breakerState,
      bufferUSD: params.metrics.safetyBuffer,
      percentUsed: params.metrics.percentUsed,
      buyEnabled: params.buyEnabled,
      reason: params.reason,
    },
    feedback,
    autoOutcome,
    outcome,
    outcomeReason:
      outcome === "pending"
        ? "Pending subsequent simulation outcome or operator feedback."
        : "Scored from simulation feedback.",
    brierScore,
    predictionScore,
    note: "",
  };
}

export function appendLearningEntry(
  log: RiskLearningEntry[],
  entry: RiskLearningEntry,
  maxEntries = 100
): RiskLearningEntry[] {
  return [finalizeEntryScoring(entry), ...log].slice(0, maxEntries);
}

export function updateLearningEntryFeedback(
  log: RiskLearningEntry[],
  entryId: string,
  feedback: LearningFeedback,
  note?: string
): RiskLearningEntry[] {
  return log.map((item) => {
    if (item.id !== entryId) return item;
    const outcome = resolveEffectiveOutcome(feedback, item.autoOutcome);
    const { brierScore, predictionScore } = computeEntryBrierAndScore(
      item.predictedRisk,
      item.predictedProbability,
      outcome
    );
    const outcomeReason =
      feedback === "accurate"
        ? "Confirmed by operator feedback (Helpful/Accurate)."
        : feedback === "inaccurate"
        ? "Marked Not Confirmed by operator feedback (Inaccurate)."
        : item.autoOutcome
        ? item.outcomeReason
        : "Pending subsequent simulation outcome or operator feedback.";

    return {
      ...item,
      feedback,
      outcome,
      outcomeReason,
      brierScore,
      predictionScore,
      note: note !== undefined ? note.slice(0, 140) : item.note,
    };
  });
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
    const warningThresholdPct =
      typeof parsed.warningThresholdPct === "number"
        ? clampWarningThresholdPct(parsed.warningThresholdPct)
        : BASELINE_WARNING_PCT;
    const warningResetAt =
      typeof parsed.warningResetAt === "number" ? parsed.warningResetAt : 0;
    const floorPriceEth =
      typeof parsed.floorPriceEth === "number" ? parsed.floorPriceEth : defaults.floorPriceEth;
    const manualBreakerTripped = Boolean(parsed.manualBreakerTripped);
    const metrics = deriveRiskMetrics(netflowUSD, whaleClusterCount, thresholdUSD, warningThresholdPct);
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
      warningThresholdPct,
      warningBaselinePct: BASELINE_WARNING_PCT,
      warningResetAt,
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
        circuitBreakerActive,
        Date.now(),
        warningThresholdPct
      ),
      events: Array.isArray(parsed.events) ? parsed.events : defaults.events,
      nansenSummary: buildNansenSummary(
        netflowUSD,
        whaleClusterCount,
        inflowUSD24h,
        outflowUSD24h,
        parsed.nansenSummary,
        Date.now(),
        warningThresholdPct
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

export function migrateLegacyLearningEntry(raw: any): RiskLearningEntry {
  const createdAt = typeof raw?.createdAt === "number" ? raw.createdAt : Date.now();
  const netflowUSD = typeof raw?.inputs?.netflowUSD === "number" ? raw.inputs.netflowUSD : -8000;
  const whaleClusterCount =
    typeof raw?.inputs?.whaleClusterCount === "number" ? raw.inputs.whaleClusterCount : 1;
  const derived = deriveRiskMetrics(netflowUSD, whaleClusterCount, THRESHOLD_USD, BASELINE_WARNING_PCT);

  const predictedRisk: RiskLearningEntry["predictedRisk"] =
    raw?.predictedRisk === "CRITICAL" || raw?.predictedRisk === "WARNING" || raw?.predictedRisk === "SAFE"
      ? raw.predictedRisk
      : derived.predictedRisk;

  const predictedDirection: RiskLearningEntry["predictedDirection"] =
    raw?.predictedDirection ??
    (predictedRisk === "CRITICAL"
      ? "ADVERSE_BREACH"
      : predictedRisk === "WARNING"
      ? "CAUTION_OUTFLOW"
      : "NORMAL_FLOW");

  const predictedBias = raw?.predictedBias ?? raw?.inputs?.bias ?? derived.signalStrength;
  const predictedProbability =
    typeof raw?.predictedProbability === "number"
      ? clamp(raw.predictedProbability, 0, 1)
      : derived.predictedProbability;

  const feedback: LearningFeedback =
    raw?.feedback === "accurate" || raw?.feedback === "inaccurate" ? raw.feedback : null;
  const autoOutcome: PredictionOutcomeStatus | null =
    raw?.autoOutcome === "confirmed" ||
    raw?.autoOutcome === "not_confirmed" ||
    raw?.autoOutcome === "pending"
      ? raw.autoOutcome
      : null;

  const confidencePct =
    typeof raw?.confidencePct === "number" ? clamp(raw.confidencePct, 0, 100) : 32;
  const confidenceLevel: ConfidenceLevel =
    raw?.confidenceLevel === "High" || raw?.confidenceLevel === "Medium" || raw?.confidenceLevel === "Low"
      ? raw.confidenceLevel
      : confidencePct >= 75
      ? "High"
      : confidencePct >= 50
      ? "Medium"
      : "Low";

  const entry: RiskLearningEntry = {
    id: typeof raw?.id === "string" ? raw.id : `learn-${createdAt}-migrated`,
    createdAt,
    timestamp:
      typeof raw?.timestamp === "string" ? raw.timestamp : new Date(createdAt).toLocaleTimeString(),
    scenario: raw?.scenario ?? "preset_safe",
    actionLabel: typeof raw?.actionLabel === "string" ? raw.actionLabel : "Simulated Outcome",
    inputs: {
      netflowUSD,
      percentOfLimit:
        typeof raw?.inputs?.percentOfLimit === "number"
          ? raw.inputs.percentOfLimit
          : derived.percentUsed,
      whaleClusterCount,
      bias: predictedBias,
      floorPriceEth:
        typeof raw?.inputs?.floorPriceEth === "number" ? raw.inputs.floorPriceEth : undefined,
    },
    predictedRisk,
    predictedDirection,
    predictedBias,
    predictedProbability,
    confidencePct,
    confidenceLevel,
    confidenceRationale:
      typeof raw?.confidenceRationale === "string"
        ? raw.confidenceRationale
        : "Migrated entry (limited prior calibration data).",
    actualOutcome: {
      breakerState:
        raw?.actualOutcome?.breakerState === "TRIPPED" ||
        raw?.actualOutcome?.breakerState === "OPERATIONAL" ||
        raw?.actualOutcome?.breakerState === "RESET_BLOCKED"
          ? raw.actualOutcome.breakerState
          : "OPERATIONAL",
      bufferUSD:
        typeof raw?.actualOutcome?.bufferUSD === "number"
          ? raw.actualOutcome.bufferUSD
          : derived.safetyBuffer,
      percentUsed:
        typeof raw?.actualOutcome?.percentUsed === "number"
          ? raw.actualOutcome.percentUsed
          : derived.percentUsed,
      buyEnabled:
        typeof raw?.actualOutcome?.buyEnabled === "boolean"
          ? raw.actualOutcome.buyEnabled
          : true,
      reason: typeof raw?.actualOutcome?.reason === "string" ? raw.actualOutcome.reason : "",
    },
    feedback,
    autoOutcome,
    outcome: "pending",
    outcomeReason:
      typeof raw?.outcomeReason === "string"
        ? raw.outcomeReason
        : feedback
        ? "Scored from saved operator feedback."
        : "Pending subsequent simulation outcome or operator feedback.",
    brierScore: null,
    predictionScore: null,
    note: typeof raw?.note === "string" ? raw.note.slice(0, 140) : "",
  };

  return finalizeEntryScoring(entry);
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
    return parsed.entries.map(migrateLegacyLearningEntry);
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
