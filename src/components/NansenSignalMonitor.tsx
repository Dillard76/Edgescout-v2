import React, { useState, useEffect } from "react";
import {
  Radio,
  ArrowUpRight,
  ArrowDownRight,
  ShieldAlert,
  ShieldCheck,
  Activity,
  Key,
  RefreshCw,
  Play,
  Pause,
  Flame,
  Coins,
  Copy,
  Check,
  TrendingDown,
  TrendingUp,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import {
  NansenSignalEvent,
  NansenSignalSummary,
  SmartMoneyCategory,
} from "../types";
import {
  DerivedRiskMetrics,
  formatSignedUSD,
} from "../simulation/edgescoutSimulation";
import { keyManager } from "../utils/apiManager";

interface NansenSignalMonitorProps {
  beginnerMode?: boolean;
  summary: NansenSignalSummary;
  events: NansenSignalEvent[];
  metrics: DerivedRiskMetrics;
  circuitBreakerActive: boolean;
  newSignalFlash: string | null;
  isSubscribed: boolean;
  onToggleSubscribed: () => void;
  pollIntervalSec: number;
  onChangePollInterval: (sec: number) => void;
  lastHeartbeatMs: number;
  onTouchHeartbeat: () => void;
  categoryFilter: "all" | SmartMoneyCategory;
  onChangeCategoryFilter: (cat: "all" | SmartMoneyCategory) => void;
  typeFilter: "all" | "inflow" | "outflow";
  onChangeTypeFilter: (t: "all" | "inflow" | "outflow") => void;
  minUsdFilter: number;
  onSimulateEvent: (type: "inflow" | "outflow") => void;
  onSyncScanNode?: (netflowUSD: number, whaleCount: number) => void;
}

export const NansenSignalMonitor: React.FC<NansenSignalMonitorProps> = ({
  beginnerMode = false,
  summary,
  events,
  metrics,
  circuitBreakerActive,
  newSignalFlash,
  isSubscribed,
  onToggleSubscribed,
  pollIntervalSec,
  onChangePollInterval,
  lastHeartbeatMs,
  onTouchHeartbeat,
  categoryFilter,
  onChangeCategoryFilter,
  typeFilter,
  onChangeTypeFilter,
  minUsdFilter,
  onSimulateEvent,
  onSyncScanNode,
}) => {
  const [latencyMs, setLatencyMs] = useState<number>(38);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeKeyIndex, setActiveKeyIndex] = useState<number>(keyManager.currentIndexValue);
  const [maskedKey, setMaskedKey] = useState<string>(keyManager.maskedCurrentKey);

  useEffect(() => {
    const unsub = keyManager.onRotate(() => {
      setActiveKeyIndex(keyManager.currentIndexValue);
      setMaskedKey(keyManager.maskedCurrentKey);
    });
    return () => unsub();
  }, []);

  // Local simulated heartbeat when subscribed (does NOT overwrite telemetry with stale server fixtures)
  useEffect(() => {
    if (!isSubscribed) return;
    const timer = setInterval(() => {
      onTouchHeartbeat();
      setLatencyMs(24 + Math.floor(Math.random() * 25));
    }, pollIntervalSec * 1000);

    return () => clearInterval(timer);
  }, [isSubscribed, pollIntervalSec, onTouchHeartbeat]);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const formatRelativeTime = (timestamp: number) => {
    const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
    if (diffSec < 10) return "just now";
    if (diffSec < 60) return `${diffSec}s ago`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    return `${Math.floor(diffMin / 60)}h ago`;
  };

  const filteredEvents = events.filter((ev) => {
    if (categoryFilter !== "all" && ev.category !== categoryFilter) return false;
    if (typeFilter !== "all" && ev.type !== typeFilter) return false;
    if (minUsdFilter > 0 && ev.amountUSD < minUsdFilter) return false;
    return true;
  });

  const totalVolumeUSD = summary.inflowUSD24h + summary.outflowUSD24h;
  const inflowPct = totalVolumeUSD > 0 ? (summary.inflowUSD24h / totalVolumeUSD) * 100 : 50;
  const outflowPct = totalVolumeUSD > 0 ? (summary.outflowUSD24h / totalVolumeUSD) * 100 : 50;

  const isDumpAlert = metrics.dumpAlertActive;
  const isWarningBias = metrics.isApproachingThreshold && !isDumpAlert;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-xl space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-start sm:items-center space-x-3">
          <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 shrink-0">
            <Radio className={`w-5 h-5 ${isSubscribed ? "animate-pulse text-emerald-400" : "text-slate-400"}`} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-white font-bold text-base tracking-tight">Nansen Signal Monitor</h3>
              <span className="font-mono text-xs text-indigo-300 font-semibold">
                TOKEN #4041 · Optimism OP Stack
              </span>
              <span
                data-testid="nansen-bias-badge"
                className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold uppercase tracking-wider flex items-center space-x-1 ${
                  isDumpAlert || summary.signalStrength === "CRITICAL_DUMP" || summary.signalStrength === "HIGH_RISK_OUTFLOW"
                    ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                    : isWarningBias || summary.signalStrength === "WARNING_OUTFLOW"
                    ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                    : summary.signalStrength === "STRONG_BULLISH" || summary.signalStrength === "ACCUMULATION"
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                    : "bg-slate-800 text-slate-300 border border-slate-700"
                }`}
              >
                <span>BIAS: {summary.signalStrength.replace(/_/g, " ")}</span>
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Synchronized smart money telemetry for Ry Hawthorne <code className="text-slate-200">_404/LostLayer #4041</code>
            </p>
          </div>
        </div>

        {/* Subscription & Stream Controls */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={onToggleSubscribed}
            aria-label={isSubscribed ? "Pause Live Nansen Feed" : "Resume Live Nansen Feed"}
            className={`px-3 py-1.5 rounded-lg font-medium flex items-center space-x-1.5 border transition-all whitespace-nowrap shrink-0 ${
              isSubscribed
                ? "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                : "bg-slate-800 hover:bg-slate-700 text-slate-400 border-slate-700"
            }`}
          >
            {isSubscribed ? (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping mr-0.5" />
                <Pause className="w-3.5 h-3.5" />
                <span>Live Feed Active</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>Feed Paused (Resume)</span>
              </>
            )}
          </button>

          <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 space-x-1 text-slate-300">
            <Activity className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-[11px] text-slate-400">Stream:</span>
            <select
              value={pollIntervalSec}
              onChange={(e) => onChangePollInterval(Number(e.target.value))}
              className="bg-transparent text-slate-200 text-xs font-mono focus:outline-none cursor-pointer"
            >
              <option value={3} className="bg-slate-900">3s</option>
              <option value={5} className="bg-slate-900">5s (Optimal)</option>
              <option value={10} className="bg-slate-900">10s</option>
              <option value={30} className="bg-slate-900">30s</option>
            </select>
          </div>

          <div className="flex items-center space-x-1 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1">
            <Key className="w-3 h-3 text-amber-400" />
            <span className="text-[11px] font-mono text-slate-300">
              Pool {activeKeyIndex + 1}/{keyManager.totalKeys}
            </span>
            <span className="text-[10px] font-mono text-slate-500 hidden sm:inline">
              ({maskedKey})
            </span>
          </div>

          <button
            type="button"
            onClick={() => onTouchHeartbeat()}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
            title="Refresh local simulation heartbeat"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {beginnerMode && (
        <div className="bg-indigo-500/10 border border-indigo-500/30 rounded-xl p-3.5 text-xs text-indigo-200 space-y-1">
          <p className="font-semibold text-indigo-300 flex items-center space-x-1.5">
            <Sparkles className="w-4 h-4 text-indigo-400" />
            <span>How the Nansen Smart Money Monitor protects your trades for Token #4041:</span>
          </p>
          <p className="text-indigo-200/90 leading-relaxed text-[11px]">
            This panel shares the same simulation source of truth as Risk Radar and the SCAN Node Relayer. Clicking +Inflow Sweep or -Whale Dump updates 24h netflow, whale deposits, bias, and circuit breaker status everywhere simultaneously.
          </p>
        </div>
      )}

      {/* Primary Telemetry Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* Metric 1: Netflow 24h */}
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>24h Smart Money Netflow</span>
            {summary.netflowUSD24h >= 0 ? (
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <TrendingDown className="w-3.5 h-3.5 text-rose-400" />
            )}
          </div>
          <div
            data-testid="nansen-netflow-value"
            className={`text-lg font-bold font-mono tabular-nums ${
              isDumpAlert
                ? "text-rose-400"
                : isWarningBias
                ? "text-amber-400"
                : summary.netflowUSD24h >= 0
                ? "text-emerald-400"
                : "text-emerald-400"
            }`}
          >
            {formatSignedUSD(summary.netflowUSD24h)} USD
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono tabular-nums">
            <span>
              {summary.netflowEth24h >= 0 ? "+" : "-"}
              {Math.abs(summary.netflowEth24h).toFixed(2)} ETH
            </span>
            <span>{metrics.percentUsed}% limit</span>
          </div>
        </div>

        {/* Metric 2: Inflow vs Outflow Ratio */}
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Flow Split (24h)</span>
            <span className="text-[11px] font-mono tabular-nums text-slate-300">
              ${(totalVolumeUSD / 1000).toFixed(1)}k Vol
            </span>
          </div>
          <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden flex">
            <div
              style={{ width: `${inflowPct}%` }}
              className="bg-emerald-500 h-full transition-all duration-500"
              title={`Inflow: $${summary.inflowUSD24h.toLocaleString("en-US")} (${inflowPct.toFixed(1)}%)`}
            />
            <div
              style={{ width: `${outflowPct}%` }}
              className="bg-rose-500 h-full transition-all duration-500"
              title={`Outflow: $${summary.outflowUSD24h.toLocaleString("en-US")} (${outflowPct.toFixed(1)}%)`}
            />
          </div>
          <div className="flex justify-between text-[10px] font-mono tabular-nums">
            <span className="text-emerald-400">+{inflowPct.toFixed(0)}% In</span>
            <span className="text-rose-400">-{outflowPct.toFixed(0)}% Out</span>
          </div>
        </div>

        {/* Metric 3: Whale Outflow Clusters */}
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Whale Clusters Alert</span>
            <Flame className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div
            data-testid="nansen-whale-count"
            className="text-lg font-bold font-mono tabular-nums text-white flex items-baseline space-x-1.5"
          >
            <span
              className={
                summary.whaleClusterCount >= 3
                  ? "text-rose-400"
                  : summary.whaleClusterCount === 2
                  ? "text-amber-400"
                  : "text-white"
              }
            >
              {summary.whaleClusterCount}
            </span>
            <span className="text-xs text-slate-500 font-normal">/ 3 Max Safe</span>
          </div>
          <div className="text-[11px] font-mono">
            {summary.whaleClusterCount >= 3 ? (
              <span className="text-rose-400 font-semibold flex items-center space-x-1">
                <AlertCircle className="w-3 h-3" />
                <span>Interlock Triggered</span>
              </span>
            ) : summary.whaleClusterCount === 2 ? (
              <span className="text-amber-400">Caution Zone (2/3)</span>
            ) : (
              <span className="text-emerald-400">Within Safe Limits</span>
            )}
          </div>
        </div>

        {/* Metric 4: Smart Money Ownership & Buffer */}
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Safety Buffer</span>
            <Coins className="w-3.5 h-3.5 text-indigo-400" />
          </div>
          <div
            className={`text-lg font-bold font-mono tabular-nums ${
              metrics.safetyBuffer < 0
                ? "text-rose-400"
                : isWarningBias
                ? "text-amber-400"
                : "text-emerald-400"
            }`}
          >
            {formatSignedUSD(metrics.safetyBuffer, { plusForPositive: false })} USD
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            {summary.smartMoneyOwnershipPct}% Smart Money Supply
          </div>
        </div>
      </div>

      {/* Threshold / Circuit Breaker Bridge Action Bar */}
      <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center space-x-2.5">
          {isDumpAlert || circuitBreakerActive ? (
            <div className="p-1.5 rounded-md bg-rose-500/20 text-rose-300 border border-rose-500/30 shrink-0">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
            </div>
          ) : isWarningBias ? (
            <div className="p-1.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/30 shrink-0">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
            </div>
          ) : (
            <div className="p-1.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
            </div>
          )}
          <div data-testid="nansen-dump-alert-status">
            <span className="font-semibold text-white">Emergency Threshold ($25k USD): </span>
            <span className="text-slate-300">
              {isDumpAlert
                ? `DUMP ALERT: Outflow (${formatSignedUSD(metrics.netflowUSD)}) or whale deposits (${metrics.whaleClusterCount}/3) breach the $25,000 limit.`
                : circuitBreakerActive
                ? "LOCKED: Circuit breaker is manually latched while flow conditions remain safe."
                : isWarningBias
                ? `WARNING: Approaching $25,000 limit (${metrics.percentUsed}% used, ${formatSignedUSD(metrics.safetyBuffer, { plusForPositive: false })} buffer).`
                : "STABLE: Smart money flows are within safe bounds."}
            </span>
          </div>
        </div>

        <div className="flex items-center space-x-2 shrink-0">
          {onSyncScanNode && (
            <button
              type="button"
              onClick={() => onSyncScanNode(summary.netflowUSD24h, summary.whaleClusterCount)}
              className="px-2.5 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-medium transition-colors flex items-center space-x-1 whitespace-nowrap shrink-0"
            >
              <span>Sync Scan Node</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onSimulateEvent("inflow")}
            className="px-2.5 py-1.5 rounded bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border border-emerald-800/60 font-medium transition-colors flex items-center space-x-1 whitespace-nowrap shrink-0"
            title="Simulate a real-time Smart Money Buy sweep"
          >
            <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
            <span>+Inflow Sweep</span>
          </button>
          <button
            type="button"
            onClick={() => onSimulateEvent("outflow")}
            className="px-2.5 py-1.5 rounded bg-rose-950/80 hover:bg-rose-900 text-rose-300 border border-rose-800/60 font-medium transition-colors flex items-center space-x-1 whitespace-nowrap shrink-0"
            title="Simulate a real-time Whale Outflow dump"
          >
            <ArrowDownRight className="w-3.5 h-3.5 text-rose-400" />
            <span>-Whale Dump</span>
          </button>
        </div>
      </div>

      {/* Live Transaction Feed Filters */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <Activity className="w-4 h-4 text-indigo-400" />
            <h4 className="text-white font-semibold text-sm">Real-Time Smart Money Transaction Feed</h4>
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              ({filteredEvents.length} transactions)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <div className="flex bg-slate-950 border border-slate-800 rounded-lg p-0.5">
              {(["all", "whale", "fund", "smart_dex", "early_holder"] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onChangeCategoryFilter(cat)}
                  className={`px-2 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === cat
                      ? "bg-indigo-600 text-white"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {cat === "all" ? "All Wallets" : cat.replace("_", " ").toUpperCase()}
                </button>
              ))}
            </div>

            <div className="flex bg-slate-950 border border-slate-800 rounded-lg p-0.5">
              {(["all", "inflow", "outflow"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onChangeTypeFilter(t)}
                  className={`px-2 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    typeFilter === t
                      ? t === "inflow"
                        ? "bg-emerald-600 text-white"
                        : t === "outflow"
                        ? "bg-rose-600 text-white"
                        : "bg-slate-700 text-white"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {t === "all" ? "Both" : t === "inflow" ? "Inflows Only" : "Outflows Only"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live Event Stream List */}
        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {filteredEvents.length === 0 ? (
            <div className="text-center py-8 text-slate-500 text-xs bg-slate-950 rounded-lg border border-slate-800">
              No transactions match the selected filter criteria.
            </div>
          ) : (
            filteredEvents.map((ev) => {
              const isFlash = newSignalFlash === ev.id;
              const isInflow = ev.type === "inflow";

              return (
                <div
                  key={ev.id}
                  className={`p-3 rounded-lg border transition-all duration-300 font-mono text-xs ${
                    isFlash
                      ? "bg-indigo-500/20 border-indigo-500 ring-2 ring-indigo-500/50 shadow-lg"
                      : "bg-slate-950/80 border-slate-800/80 hover:border-slate-700"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-[11px]">
                    <div className="flex items-center space-x-2">
                      <span
                        className={`p-1 rounded ${
                          isInflow
                            ? "bg-emerald-500/20 text-emerald-400"
                            : "bg-rose-500/20 text-rose-400"
                        }`}
                      >
                        {isInflow ? (
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        ) : (
                          <ArrowDownRight className="w-3.5 h-3.5" />
                        )}
                      </span>
                      <span
                        className={`font-bold px-1.5 py-0.5 rounded text-[10px] uppercase ${
                          isInflow
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                            : "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                        }`}
                      >
                        {ev.action}
                      </span>
                      <span className="font-semibold text-slate-200">{ev.walletLabel}</span>
                    </div>

                    <div className="flex items-center space-x-2 text-slate-400">
                      <span className="text-[10px] bg-slate-800 px-1.5 py-0.5 rounded text-slate-300">
                        {ev.category.replace("_", " ").toUpperCase()}
                      </span>
                      <span>{formatRelativeTime(ev.timestamp)}</span>
                    </div>
                  </div>

                  <div className="mt-2 pt-2 border-t border-slate-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
                      <span className="text-slate-400">
                        Amount:{" "}
                        <strong className={isInflow ? "text-emerald-400" : "text-rose-400"}>
                          {isInflow ? "+" : "-"}
                          {ev.amountEth} ETH
                        </strong>{" "}
                        <span className="text-slate-500">
                          (${ev.amountUSD.toLocaleString("en-US")})
                        </span>
                      </span>
                      <span className="text-slate-400">
                        Token Units: <strong className="text-slate-300">{ev.amountToken}x #4041</strong>
                      </span>
                    </div>

                    <div className="flex items-center space-x-2 text-[10px] text-slate-500">
                      <span className="truncate max-w-[120px] text-slate-400" title={ev.walletAddress}>
                        {ev.walletAddress.slice(0, 6)}...{ev.walletAddress.slice(-4)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(ev.walletAddress, `addr-${ev.id}`)}
                        className="text-slate-400 hover:text-white p-0.5 transition-colors"
                        title="Copy wallet address"
                      >
                        {copiedId === `addr-${ev.id}` ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                      <span>·</span>
                      <span className="text-indigo-400">
                        Score: {(ev.confidenceScore * 100).toFixed(0)}%
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Footer Status Telemetry */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-800/80 font-mono tabular-nums">
        <div className="flex items-center space-x-3">
          <span>Heartbeat: {new Date(lastHeartbeatMs).toLocaleTimeString()}</span>
          <span>·</span>
          <span>Simulated Latency: {latencyMs}ms</span>
          <span>·</span>
          <span>Pool Index: #{activeKeyIndex}</span>
        </div>
        <div className="mt-1 sm:mt-0 text-slate-400">
          Target Token ID 4041 · Synchronized Simulation Engine
        </div>
      </div>
    </div>
  );
};
