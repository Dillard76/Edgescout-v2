import React, { useEffect, useMemo } from "react";
import {
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  Activity,
  Gauge,
  Info,
  ArrowDownRight,
  ArrowUpRight,
  LineChart as LineChartIcon,
  Play,
  Pause,
  Key,
  RotateCcw,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid,
} from "recharts";
import {
  AdaptiveWarningState,
  ConfidenceAssessment,
  DerivedRiskMetrics,
  PresetKey,
  WeeklyScorecard,
  deriveRiskMetrics,
  formatSignedUSD,
  snapNetflowStep,
} from "../simulation/edgescoutSimulation";
import { keyManager } from "../utils/apiManager";

interface RiskDashboardProps {
  netflowUSD: number;
  thresholdUSD?: number;
  whaleClusterCount: number;
  circuitBreakerActive: boolean;
  manualBreakerTripped?: boolean;
  beginnerMode: boolean;
  isLiveStreaming: boolean;
  onToggleLiveStreaming: () => void;
  lastSyncTime: string;
  updateCount: number;
  metrics?: DerivedRiskMetrics;
  weeklyScorecard: WeeklyScorecard;
  adaptiveWarning: AdaptiveWarningState;
  confidence: ConfidenceAssessment;
  onResetWarningBaseline: () => void;
  onSelectPreset: (preset: PresetKey) => void;
  onUpdateNetflow?: (netflow: number, whales: number) => void;
}

export const RiskDashboard: React.FC<RiskDashboardProps> = ({
  netflowUSD,
  thresholdUSD = 25000,
  whaleClusterCount,
  circuitBreakerActive,
  manualBreakerTripped = false,
  beginnerMode,
  isLiveStreaming,
  onToggleLiveStreaming,
  lastSyncTime,
  updateCount,
  metrics: providedMetrics,
  weeklyScorecard,
  adaptiveWarning,
  confidence,
  onResetWarningBaseline,
  onSelectPreset,
  onUpdateNetflow,
}) => {
  const metrics = useMemo(
    () =>
      providedMetrics ??
      deriveRiskMetrics(
        netflowUSD,
        whaleClusterCount,
        thresholdUSD,
        adaptiveWarning.warningThresholdPct
      ),
    [
      providedMetrics,
      netflowUSD,
      whaleClusterCount,
      thresholdUSD,
      adaptiveWarning.warningThresholdPct,
    ]
  );

  const {
    isOutflow,
    outflowMagnitude,
    percentUsed,
    safetyBuffer,
    isApproachingThreshold,
    isBreached,
    warningThresholdPct,
    warningOutflowUSD,
  } = metrics;

  const isLocked = isBreached || circuitBreakerActive;
  const warnKLabel = `-$${(warningOutflowUSD / 1000).toFixed(1)}k`;
  const warningZonePctWidth = Math.max(0, 100 - warningThresholdPct);

  // Periodic live simulation jitter (preserves lifted pause state across tab navigation)
  useEffect(() => {
    if (!isLiveStreaming || !onUpdateNetflow) return;

    const timer = setInterval(() => {
      const stepOffset = (Math.floor(Math.random() * 10) - 5) * 100;
      const updatedNetflow = snapNetflowStep(netflowUSD + stepOffset);
      onUpdateNetflow(updatedNetflow, whaleClusterCount);
    }, 4000);

    return () => clearInterval(timer);
  }, [isLiveStreaming, netflowUSD, whaleClusterCount, onUpdateNetflow]);

  let statusBadge = {
    color: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
    label: "FLOWS NORMAL (SAFE)",
    icon: ShieldCheck,
    barColor: "bg-emerald-500",
    lineColor: "#10b981",
  };

  if (isLocked) {
    statusBadge = {
      color: "bg-rose-500/20 text-rose-300 border-rose-500/40",
      label: isBreached
        ? "CRITICAL: THRESHOLD BREACHED (EMERGENCY FREEZE)"
        : "CRITICAL: MANUAL BREAKER TRIPPED (CONTRACT LOCKED)",
      icon: ShieldAlert,
      barColor: "bg-rose-500",
      lineColor: "#f43f5e",
    };
  } else if (isApproachingThreshold) {
    statusBadge = {
      color: "bg-amber-500/20 text-amber-300 border-amber-500/40",
      label: `WARNING: OUTFLOW >= ${warningThresholdPct}% WARN THRESHOLD`,
      icon: AlertTriangle,
      barColor: "bg-amber-500",
      lineColor: "#f59e0b",
    };
  }

  const hours24Data = useMemo(() => {
    const historicalOffsets = [
      8500, 6200, 9400, 4100, 1500, -1800, -3200, -2100, 3400, 5800,
      4100, 1200, -2500, -4800, -6200, -8400, -9800, -12100, -13500,
      -15200, -17400, -19800, -21200,
    ];

    const data = [];
    for (let i = 0; i < 23; i++) {
      const hoursAgo = 23 - i;
      const progress = i / 22;
      const blendedValue = Math.round(
        historicalOffsets[i] * (1 - progress * 0.7) + netflowUSD * 0.85 * (progress * 0.85)
      );

      data.push({
        time: `${hoursAgo}h ago`,
        netflow: blendedValue,
      });
    }

    data.push({
      time: "Now",
      netflow: netflowUSD,
      current: true,
    });

    return data;
  }, [netflowUSD]);

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const val = Number(payload[0].value ?? 0);
      const outMag = val < 0 ? Math.abs(val) : 0;

      return (
        <div className="bg-slate-950 border border-slate-800 p-2.5 rounded-lg shadow-xl text-xs font-mono tabular-nums space-y-1">
          <div className="text-slate-400 font-semibold flex items-center justify-between">
            <span>{label}</span>
            <span className="text-[10px] text-slate-500 font-normal">24h Netflow</span>
          </div>
          <div
            className={`text-sm font-bold ${
              outMag > thresholdUSD
                ? "text-rose-400"
                : outMag >= warningOutflowUSD
                ? "text-amber-400"
                : "text-emerald-400"
            }`}
          >
            {formatSignedUSD(val)} USD
          </div>
          <div className="text-[10px] text-slate-400 pt-1 border-t border-slate-800">
            {outMag > thresholdUSD ? (
              <span className="text-rose-400 font-semibold">Trip Zone (Exceeds -$25k)</span>
            ) : outMag >= warningOutflowUSD ? (
              <span className="text-amber-400 font-semibold">
                Warning Zone (&gt;= {warningThresholdPct}% / -{`$${warningOutflowUSD.toLocaleString("en-US")}`})
              </span>
            ) : (
              <span className="text-emerald-400 font-semibold">Safe Zone</span>
            )}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-5">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
        <div className="flex items-center space-x-3">
          <div
            className={`p-2.5 rounded-xl border ${
              isLocked
                ? "bg-rose-500/10 text-rose-400 border-rose-500/30"
                : isApproachingThreshold
                ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
                : "bg-indigo-500/10 text-indigo-400 border-indigo-500/30"
            }`}
          >
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-white font-bold text-sm tracking-tight">
                Smart Money Netflow Risk Radar
              </h3>
              <span className="text-[11px] font-mono text-slate-400">
                · Simulation Telemetry
              </span>
            </div>
            <p className="text-xs text-slate-400">
              $25,000 USD Outflow &amp; 3-Whale Cluster Circuit Breaker Telemetry
            </p>
          </div>
        </div>

        {/* Live Telemetry Controls & Status Badge */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-mono text-slate-300">
            <Key className="w-3 h-3 text-amber-400" />
            <span className="text-amber-300 font-semibold">
              Pool Key {keyManager.currentIndexValue + 1}/{keyManager.totalKeys}
            </span>
          </div>

          <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-mono">
            <span
              className={`w-2 h-2 rounded-full ${
                isLiveStreaming ? "bg-emerald-400 animate-ping" : "bg-slate-600"
              }`}
            />
            <span className={isLiveStreaming ? "text-emerald-400 font-semibold" : "text-slate-400"}>
              {isLiveStreaming ? "LIVE (4s)" : "PAUSED"}
            </span>
            <button
              type="button"
              onClick={onToggleLiveStreaming}
              aria-label={isLiveStreaming ? "Pause Risk Radar Live Stream" : "Resume Risk Radar Live Stream"}
              className="ml-1 text-slate-400 hover:text-white p-0.5 rounded transition-colors whitespace-nowrap shrink-0"
              title={isLiveStreaming ? "Pause Live Periodic Updates" : "Resume Live Periodic Updates"}
            >
              {isLiveStreaming ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 text-emerald-400" />}
            </button>
          </div>

          <div className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center space-x-2 ${statusBadge.color}`}>
            <statusBadge.icon className="w-4 h-4 shrink-0" />
            <span>{statusBadge.label}</span>
          </div>
        </div>
      </div>

      {/* Beginner Guide Tip */}
      {beginnerMode && (
        <div className="bg-slate-800/80 p-3 rounded-lg border border-slate-700/70 text-xs text-slate-300 leading-relaxed flex items-start space-x-2.5">
          <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-amber-300 block mb-0.5">
              Live Telemetry &amp; Circuit Breaker Simulation
            </span>
            <span>
              Safe (-$8,000, 1 whale) and Warning (-$21,500, 2 whales) keep flows below the $25,000 outflow / 3-whale trip ceiling and clear a latched breaker. Breach (-$142,500, 3 whales) trips the emergency breaker and locks the contract. Adaptive learning adjusts only the early Warning sensitivity (55%–85%), never the hard $25,000 breaker limit.
            </span>
          </div>
        </div>
      )}

      {/* Primary Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Metric 1: Current Netflow Value */}
        <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Current Netflow</span>
            {isOutflow ? (
              <span className="text-rose-400 flex items-center text-[11px] font-medium">
                <ArrowDownRight className="w-3.5 h-3.5 mr-0.5" /> Outflow
              </span>
            ) : (
              <span className="text-emerald-400 flex items-center text-[11px] font-medium">
                <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" /> Inflow
              </span>
            )}
          </div>
          <div
            data-testid="radar-netflow-value"
            className={`text-xl font-bold font-mono tabular-nums ${
              isLocked
                ? "text-rose-400"
                : isApproachingThreshold
                ? "text-amber-400"
                : "text-emerald-400"
            }`}
          >
            {formatSignedUSD(netflowUSD)} USD
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono tabular-nums">
            <span data-testid="radar-percent-used">
              {outflowMagnitude > 0 ? `${percentUsed}% limit used` : "0% limit used (inflow)"}
            </span>
            <span className="text-[10px] text-slate-500">Sync: {lastSyncTime}</span>
          </div>
        </div>

        {/* Metric 2: Hard Circuit Breaker Limit */}
        <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Hard Safety Limit</span>
            <span className="text-rose-300 text-[11px] font-mono">Fixed</span>
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-white">
            ${thresholdUSD.toLocaleString("en-US")} USD
          </div>
          <span className="text-[11px] text-slate-500 block">
            Outflow &gt; $25,000 or 3+ whales (immutable)
          </span>
        </div>

        {/* Metric 3: Safety Cushion / Buffer Remaining */}
        <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Safety Buffer</span>
            <span className="text-slate-400 text-[11px]">Before Freeze</span>
          </div>
          <div
            data-testid="radar-safety-buffer"
            className={`text-xl font-bold font-mono tabular-nums ${
              safetyBuffer < 0
                ? "text-rose-400"
                : isApproachingThreshold
                ? "text-amber-400"
                : "text-emerald-400"
            }`}
          >
            {formatSignedUSD(safetyBuffer, { plusForPositive: false })} USD
          </div>
          <span className="text-[11px] text-slate-500 block">
            {safetyBuffer < 0
              ? `Exceeded limit by $${Math.abs(safetyBuffer).toLocaleString("en-US")}`
              : safetyBuffer === 0
              ? "At $25,000 outflow ceiling"
              : "Headroom before emergency lock"}
          </span>
        </div>

        {/* Metric 4: Whale Wallet Cluster Activity */}
        <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Whale Exchange Deposits</span>
            <span
              className={`text-[11px] font-semibold ${
                whaleClusterCount >= 3
                  ? "text-rose-400"
                  : whaleClusterCount === 2
                  ? "text-amber-400"
                  : "text-slate-400"
              }`}
            >
              {whaleClusterCount >= 3 ? "TRIGGERED (3+)" : whaleClusterCount === 2 ? "Caution (2/3)" : "Normal"}
            </span>
          </div>
          <div
            data-testid="radar-whale-count"
            className={`text-xl font-bold font-mono tabular-nums ${
              whaleClusterCount >= 3 ? "text-rose-400" : whaleClusterCount === 2 ? "text-amber-400" : "text-white"
            }`}
          >
            {whaleClusterCount} / 3 Wallets
          </div>
          <span className="text-[11px] text-slate-500 block">
            Top-50 exchange cluster alert
          </span>
        </div>
      </div>

      {/* Integrated Weekly Risk Radar Score, Calibrated Confidence & Adaptive Warning */}
      <div
        data-testid="weekly-risk-radar-scorecard"
        className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <h4 className="font-semibold text-white">Weekly Risk Radar Score</h4>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-400 font-mono text-[11px]">Rolling Last 7 Days</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span
                data-testid="weekly-trend-label"
                className={`font-mono text-[11px] font-medium ${
                  weeklyScorecard.trendDirection === "improving"
                    ? "text-emerald-400"
                    : weeklyScorecard.trendDirection === "declining"
                    ? "text-rose-400"
                    : weeklyScorecard.trendDirection === "steady"
                    ? "text-indigo-300"
                    : "text-slate-400"
                }`}
              >
                Trend: {weeklyScorecard.trendLabel}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Weekly scoring calibrates current Risk Radar confidence and early-warning sensitivity without altering the fixed $25,000 circuit breaker.
            </p>
          </div>

          <button
            type="button"
            data-testid="reset-warning-baseline-btn"
            onClick={onResetWarningBaseline}
            disabled={!adaptiveWarning.isAdapted}
            aria-disabled={!adaptiveWarning.isAdapted}
            title={
              adaptiveWarning.isAdapted
                ? `Reset warning threshold back to ${adaptiveWarning.baselineWarningPct}% baseline`
                : `Warning threshold is already at ${adaptiveWarning.baselineWarningPct}% baseline`
            }
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium inline-flex items-center space-x-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
            <span>Reset Warning to Baseline ({adaptiveWarning.baselineWarningPct}%)</span>
          </button>
        </div>

        {/* Scorecard KPIs (Clean Hairline Grid — No Card Sandwich) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4 font-mono tabular-nums text-xs">
          <div>
            <span className="text-[11px] font-sans text-slate-400 block">7d Predictions</span>
            <span data-testid="weekly-predictions-count" className="text-base font-bold text-white block mt-0.5">
              {weeklyScorecard.predictionsCount}
            </span>
            <span className="text-[10px] font-sans text-slate-500">
              {weeklyScorecard.scoredCount} scored · {weeklyScorecard.pendingCount} pending
            </span>
          </div>

          <div>
            <span className="text-[11px] font-sans text-slate-400 block">7d Accuracy</span>
            <span data-testid="weekly-accuracy" className="text-base font-bold text-emerald-400 block mt-0.5">
              {weeklyScorecard.accuracyPct !== null ? `${weeklyScorecard.accuracyPct}%` : "N/A"}
            </span>
            <span className="text-[10px] font-sans text-slate-500">
              {weeklyScorecard.confirmedCount}/{weeklyScorecard.scoredCount} confirmed
            </span>
          </div>

          <div>
            <span className="text-[11px] font-sans text-slate-400 block">7d Brier Score</span>
            <span data-testid="weekly-brier" className="text-base font-bold text-indigo-300 block mt-0.5">
              {weeklyScorecard.brierScore !== null ? weeklyScorecard.brierScore.toFixed(3) : "N/A"}
            </span>
            <span className="text-[10px] font-sans text-slate-500">Lower is better (0.000 best)</span>
          </div>

          <div>
            <span className="text-[11px] font-sans text-slate-400 block">7d Helpful Rate</span>
            <span className="text-base font-bold text-slate-100 block mt-0.5">
              {weeklyScorecard.helpfulRatePct !== null ? `${weeklyScorecard.helpfulRatePct}%` : "N/A"}
            </span>
            <span className="text-[10px] font-sans text-slate-500">Operator feedback</span>
          </div>

          <div>
            <span className="text-[11px] font-sans text-slate-400 block">7d Avg Confidence</span>
            <span className="text-base font-bold text-slate-100 block mt-0.5">
              {weeklyScorecard.avgConfidencePct !== null ? `${weeklyScorecard.avgConfidencePct}%` : "N/A"}
            </span>
            <span className="text-[10px] font-sans text-slate-500">Logged predictions</span>
          </div>

          <div>
            <span className="text-[11px] font-sans text-slate-400 block">Warning Threshold</span>
            <span
              data-testid="adaptive-warning-pct"
              className={`text-base font-bold block mt-0.5 ${
                adaptiveWarning.isAdapted ? "text-amber-400" : "text-white"
              }`}
            >
              {adaptiveWarning.warningThresholdPct}%
            </span>
            <span className="text-[10px] font-sans text-slate-500">
              ${adaptiveWarning.warningThresholdUSD.toLocaleString("en-US")} vs {adaptiveWarning.baselineWarningPct}% base
            </span>
          </div>

          <div>
            <span className="text-[11px] font-sans text-slate-400 block">Current Confidence</span>
            <span
              data-testid="radar-confidence-value"
              className={`text-base font-bold block mt-0.5 ${
                confidence.insufficientData
                  ? "text-amber-300"
                  : confidence.level === "High"
                  ? "text-emerald-400"
                  : confidence.level === "Medium"
                  ? "text-indigo-300"
                  : "text-rose-400"
              }`}
            >
              {confidence.confidencePct}% · {confidence.level}
            </span>
            <span className="text-[10px] font-sans text-slate-500">
              {confidence.insufficientData ? "Limited data" : "Calibrated signal"}
            </span>
          </div>
        </div>

        {/* Plain-language Confidence & Adaptive Warning Rationales */}
        <div className="pt-3 border-t border-slate-800/80 grid grid-cols-1 lg:grid-cols-2 gap-3 text-[11px] text-slate-300 leading-relaxed">
          <div data-testid="radar-confidence-rationale">
            <span className="text-slate-400 font-semibold">Confidence Rationale: </span>
            <span>{confidence.rationale}</span>
          </div>
          <div data-testid="adaptive-warning-explanation">
            <span className="text-amber-300 font-semibold">Warning Sensitivity: </span>
            <span>{adaptiveWarning.explanation}</span>
          </div>
        </div>
      </div>

      {/* 24-Hour Netflow Trend Line Chart */}
      <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <LineChartIcon className="w-4 h-4 text-indigo-400" />
            <h4 className="text-xs font-semibold text-white">24-Hour Smart Money Netflow Trend</h4>
            <span className="text-[10px] font-mono text-slate-400">
              · Hourly Telemetry · {updateCount} Live Updates
            </span>
          </div>
          <div className="flex items-center space-x-3 text-[11px] font-mono tabular-nums">
            <span className="flex items-center space-x-1.5 text-amber-400">
              <span className="w-2 h-0.5 border-b border-dashed border-amber-400 inline-block" />
              <span>Warn ({warnKLabel} · {warningThresholdPct}%)</span>
            </span>
            <span className="flex items-center space-x-1.5 text-rose-400">
              <span className="w-2 h-0.5 border-b border-dashed border-rose-400 inline-block" />
              <span>Trip (-$25k Fixed)</span>
            </span>
          </div>
        </div>

        <div className="w-full h-44 pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={hours24Data} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
              <XAxis dataKey="time" stroke="#64748b" fontSize={10} tickLine={false} interval={4} />
              <YAxis
                stroke="#64748b"
                fontSize={10}
                tickLine={false}
                tickFormatter={(val) => `${Math.round(val / 1000)}k`}
                domain={["dataMin - 5000", "dataMax + 5000"]}
              />
              <Tooltip content={<CustomTooltip />} />
              <ReferenceLine
                y={-thresholdUSD}
                stroke="#f43f5e"
                strokeDasharray="4 4"
                label={{
                  value: "-$25k LIMIT",
                  fill: "#f43f5e",
                  fontSize: 9,
                  position: "insideBottomRight",
                }}
              />
              <ReferenceLine
                y={-warningOutflowUSD}
                stroke="#f59e0b"
                strokeDasharray="3 3"
                label={{
                  value: `${warnKLabel} WARN`,
                  fill: "#f59e0b",
                  fontSize: 9,
                  position: "insideTopRight",
                }}
              />
              <Line
                type="monotone"
                dataKey="netflow"
                stroke={statusBadge.lineColor}
                strokeWidth={2.5}
                dot={{ r: 2, fill: "#fff" }}
                activeDot={{ r: 5, stroke: statusBadge.lineColor, strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Visual Threshold Gauge / Progress Bar */}
      <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-300 font-medium flex items-center space-x-1.5">
            <Gauge className="w-3.5 h-3.5 text-indigo-400" />
            <span>Outflow Threshold Proximity Gauge</span>
          </span>
          <span className="font-mono tabular-nums text-slate-400">
            Current Outflow:{" "}
            <strong className="text-white">${outflowMagnitude.toLocaleString("en-US")} USD</strong> / $
            {thresholdUSD.toLocaleString("en-US")} USD ({percentUsed}%)
          </span>
        </div>

        <div className="relative w-full h-4 bg-slate-800 rounded-full overflow-hidden flex">
          <div
            className="h-full border-r border-slate-700/60 relative"
            style={{ width: `${warningThresholdPct}%` }}
            title={`Safe Zone ($0 - $${warningOutflowUSD.toLocaleString("en-US")})`}
          />
          <div
            className="h-full bg-amber-500/10 relative"
            style={{ width: `${warningZonePctWidth}%` }}
            title={`Warning Zone ($${warningOutflowUSD.toLocaleString("en-US")} - $${thresholdUSD.toLocaleString("en-US")})`}
          />
          <div
            className={`absolute top-0 left-0 h-full transition-all duration-300 ${statusBadge.barColor}`}
            style={{ width: `${Math.min(100, percentUsed)}%` }}
          />
        </div>

        <div className="flex justify-between text-[10px] font-mono text-slate-500 tabular-nums">
          <span>$0 (Inflow/Neutral)</span>
          <span className="text-emerald-500/80">$10,000 (Safe)</span>
          <span className="text-amber-400 font-bold">
            ${warningOutflowUSD.toLocaleString("en-US")} (Warning {warningThresholdPct}%)
          </span>
          <span className="text-rose-400 font-bold">$25,000 (Hard Breaker Limit)</span>
        </div>
      </div>

      {/* Warning Alert Banner */}
      {!isLocked && isApproachingThreshold && (
        <div
          data-testid="radar-warning-banner"
          className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/40 text-amber-200 text-xs flex items-start space-x-3"
        >
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold text-amber-300 block text-sm">
              WARNING STATUS: Outflow Reached {warningThresholdPct}% Warning Threshold ($
              {warningOutflowUSD.toLocaleString("en-US")} USD)
            </span>
            <p className="text-amber-200/90 leading-relaxed">
              Smart money netflows are at <strong>{formatSignedUSD(netflowUSD)} USD</strong> ({percentUsed}% of $25,000 hard limit), leaving{" "}
              <strong>${Math.max(0, safetyBuffer).toLocaleString("en-US")} USD</strong> buffer before tripping the emergency circuit breaker.
            </p>
          </div>
        </div>
      )}

      {/* Critical Alert Banner */}
      {isLocked && (
        <div
          data-testid="radar-critical-banner"
          className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/40 text-rose-200 text-xs flex items-start space-x-3"
        >
          <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold text-rose-300 block text-sm">
              CRITICAL ALERT: Emergency Circuit Breaker Active (Contract LOCKED)
            </span>
            <p className="text-rose-200/90 leading-relaxed">
              {isBreached ? (
                <>
                  Outflow is at <strong>{formatSignedUSD(netflowUSD)} USD</strong> ({percentUsed}% of limit, buffer{" "}
                  <strong>{formatSignedUSD(safetyBuffer)} USD</strong>) with{" "}
                  <strong>{whaleClusterCount} / 3</strong> whale deposits.
                </>
              ) : manualBreakerTripped ? (
                <>
                  Manual Emergency Interlock is engaged while telemetry is within safe bounds (
                  <strong>{formatSignedUSD(netflowUSD)} USD</strong>, {whaleClusterCount} / 3 whales). Click Reset Breaker or apply Safe/Warning preset to resume.
                </>
              ) : (
                <>
                  Latched breaker remains engaged while conditions recover ({formatSignedUSD(netflowUSD)} USD, {whaleClusterCount} / 3 whales). Click Reset Breaker or apply Safe/Warning preset to clear.
                </>
              )}
              <code className="block mt-1 p-1.5 rounded bg-rose-950/80 border border-rose-900 font-mono text-[11px] text-rose-300">
                "EdgeScout: Circuit Breaker active due to SCAN Node Risk Alert"
              </code>
            </p>
          </div>
        </div>
      )}

      {/* Quick Simulation Presets */}
      <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-300">
          <span className="font-medium">Test Risk Threshold Scenarios:</span>
          <span className="text-[10px] text-slate-500">Live stream updates every 4s when active</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => onSelectPreset("safe")}
            className="py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/30 text-xs font-medium transition-colors text-center whitespace-nowrap shrink-0"
          >
            Safe (-$8k · 1 whale)
          </button>
          <button
            type="button"
            onClick={() => onSelectPreset("warning")}
            className="py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40 text-xs font-medium transition-colors text-center whitespace-nowrap shrink-0"
          >
            Warning (-$21.5k · 2 whales)
          </button>
          <button
            type="button"
            onClick={() => onSelectPreset("breach")}
            className="py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-rose-300 border border-rose-500/40 text-xs font-medium transition-colors text-center whitespace-nowrap shrink-0"
          >
            Breach (-$142.5k · 3 whales)
          </button>
        </div>
        <p className="text-[10px] text-slate-500 text-center">
          Safe &amp; Warning atomically update all panels and clear any latched breaker. Breach trips &amp; locks the contract.
        </p>
      </div>
    </div>
  );
};

