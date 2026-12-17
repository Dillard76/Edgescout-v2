import React, { useState, useEffect, useRef } from "react";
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
  Filter,
  Flame,
  Coins,
  Copy,
  Check,
  TrendingDown,
  TrendingUp,
  SlidersHorizontal,
  ChevronDown,
  Eye,
  Layers,
  Sparkles,
  AlertCircle
} from "lucide-react";
import { NansenSignalEvent, NansenSignalSummary, SmartMoneyCategory } from "../types";
import { keyManager, fetchWithRetry } from "../utils/apiManager";

interface NansenSignalMonitorProps {
  beginnerMode?: boolean;
  onSyncScanNode?: (netflowUSD: number, whaleCount: number) => void;
  circuitBreakerActive?: boolean;
}

export const NansenSignalMonitor: React.FC<NansenSignalMonitorProps> = ({
  beginnerMode = false,
  onSyncScanNode,
  circuitBreakerActive = false,
}) => {
  // Subscription state
  const [isSubscribed, setIsSubscribed] = useState<boolean>(true);
  const [pollIntervalSec, setPollIntervalSec] = useState<number>(5);
  const [lastHeartbeat, setLastHeartbeat] = useState<Date>(new Date());
  const [latencyMs, setLatencyMs] = useState<number>(142);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Filter state
  const [categoryFilter, setCategoryFilter] = useState<"all" | SmartMoneyCategory>("all");
  const [typeFilter, setTypeFilter] = useState<"all" | "inflow" | "outflow">("all");
  const [minUsdFilter, setMinUsdFilter] = useState<number>(0);

  // Key Manager state
  const [activeKeyIndex, setActiveKeyIndex] = useState<number>(keyManager.currentIndexValue);
  const [maskedKey, setMaskedKey] = useState<string>(keyManager.maskedCurrentKey);
  const [isRotating, setIsRotating] = useState<boolean>(false);

  // Summary & Signal state for Token ID 4041
  const [summary, setSummary] = useState<NansenSignalSummary>({
    tokenId: 4041,
    tokenName: "Ry Hawthorne _404/LostLayer #4041",
    chain: "Optimism OP Stack (Chain ID: 10)",
    netflowUSD24h: -142500,
    netflowEth24h: -41.91,
    inflowUSD24h: 312400,
    outflowUSD24h: 454900,
    smartMoneyHoldersCount: 14,
    smartMoneyOwnershipPct: 18.4,
    whaleClusterCount: 3,
    signalStrength: "HIGH_RISK_OUTFLOW",
    lastUpdated: Date.now(),
    activeKeyMasked: keyManager.maskedCurrentKey,
    poolKeyIndex: keyManager.currentIndexValue,
  });

  const [events, setEvents] = useState<NansenSignalEvent[]>([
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
      timestamp: Date.now() - 1000 * 60 * 2,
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
      walletLabel: "Whale 🐋 Cluster #2 (Top 5 OP Collector)",
      category: "whale",
      amountToken: 8,
      amountEth: 27.2,
      amountUSD: 92480,
      txHash: "0x12a9e8f409182390192084019284019284019284019284019284019284019284",
      timestamp: Date.now() - 1000 * 60 * 7,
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
      walletLabel: "Smart DEX Arbitrageur (98% Win Rate)",
      category: "smart_dex",
      amountToken: 2,
      amountEth: 6.8,
      amountUSD: 23120,
      txHash: "0x43b2a19082048102948012984012948012948012948012948012948012948012",
      timestamp: Date.now() - 1000 * 60 * 14,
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
      timestamp: Date.now() - 1000 * 60 * 22,
      blockNumber: 118491680,
      gasGwei: 0.0016,
      confidenceScore: 0.89,
    },
  ]);

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [newSignalFlash, setNewSignalFlash] = useState<string | null>(null);

  // Sync key rotation events
  useEffect(() => {
    const unsub = keyManager.onRotate(() => {
      setActiveKeyIndex(keyManager.currentIndexValue);
      setMaskedKey(keyManager.maskedCurrentKey);
    });
    return () => unsub();
  }, []);

  // Fetch telemetry from server endpoint
  const fetchTokenSignals = async (showLoading = false) => {
    if (showLoading) setIsLoading(true);
    const start = performance.now();
    try {
      const res = await fetchWithRetry("/api/nansen/token-signals/4041");
      if (res.ok) {
        const data = await res.json();
        if (data.summary) {
          setSummary(data.summary);
        }
        if (Array.isArray(data.events)) {
          setEvents(data.events);
        }
        setLastHeartbeat(new Date());
        setLatencyMs(Math.round(performance.now() - start));
      }
    } catch {
      // Graceful local telemetry fallback
      setLastHeartbeat(new Date());
      setLatencyMs(Math.round(performance.now() - start));
    } finally {
      if (showLoading) setIsLoading(false);
    }
  };

  // Live Subscription polling loop
  useEffect(() => {
    if (!isSubscribed) return;

    fetchTokenSignals(false);
    const timer = setInterval(() => {
      fetchTokenSignals(false);
    }, pollIntervalSec * 1000);

    return () => clearInterval(timer);
  }, [isSubscribed, pollIntervalSec]);

  // Handle Manual Key Rotation
  const handleRotateKey = async () => {
    setIsRotating(true);
    try {
      await fetchWithRetry("/api/nansen/rotate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Manual operator rotation from NansenSignalMonitor" }),
      });
      keyManager.rotate();
      setActiveKeyIndex(keyManager.currentIndexValue);
      setMaskedKey(keyManager.maskedCurrentKey);
    } catch {
      keyManager.rotate();
      setActiveKeyIndex(keyManager.currentIndexValue);
      setMaskedKey(keyManager.maskedCurrentKey);
    } finally {
      setIsRotating(false);
    }
  };

  // Simulate Smart Money Event (Inflow or Outflow)
  const handleSimulateEvent = async (type: "inflow" | "outflow") => {
    const isSweep = type === "inflow";
    const amountEth = isSweep ? Number((12 + Math.random() * 20).toFixed(2)) : Number((15 + Math.random() * 30).toFixed(2));
    const labels = isSweep
      ? [
          "Paradigm-Affiliated Alpha Wallet",
          "Top 1% Smart DEX Arbitrageur",
          "Layer404 Whale Accumulator",
        ]
      : [
          "0xVentures Liquidating Tier-1 Fund",
          "Whale Cluster #1 Massive Netflow Exit",
          "High-Frequency NFT Arbitrage Desk",
        ];
    const categories: SmartMoneyCategory[] = isSweep
      ? ["smart_dex", "early_holder", "whale"]
      : ["whale", "fund", "smart_dex"];

    const chosenLabel = labels[Math.floor(Math.random() * labels.length)];
    const chosenCategory = categories[Math.floor(Math.random() * categories.length)];

    try {
      const res = await fetchWithRetry("/api/nansen/token-signals/4041/event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          action: isSweep ? "SWEEP" : "SELL",
          walletLabel: chosenLabel,
          category: chosenCategory,
          amountEth,
          amountUSD: amountEth * 3400,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.event) {
          setNewSignalFlash(data.event.id);
          setTimeout(() => setNewSignalFlash(null), 3000);
          fetchTokenSignals(false);

          // If linked with Command Center scan node, update it
          if (onSyncScanNode) {
            const updatedNetflow = type === "inflow" ? summary.netflowUSD24h + data.event.amountUSD : summary.netflowUSD24h - data.event.amountUSD;
            const updatedWhales = type === "outflow" ? summary.whaleClusterCount + 1 : summary.whaleClusterCount;
            onSyncScanNode(updatedNetflow, updatedWhales);
          }
        }
      }
    } catch {
      // Local fallback simulation
      const fallbackEvent: NansenSignalEvent = {
        id: `sig-4041-local-${Date.now()}`,
        tokenId: 4041,
        type,
        action: isSweep ? "SWEEP" : "SELL",
        walletAddress: "0x" + Array.from({ length: 40 }, () => Math.floor(Math.random() * 16).toString(16)).join(""),
        walletLabel: chosenLabel,
        category: chosenCategory,
        amountToken: Math.max(1, Math.round(amountEth / 3.4)),
        amountEth,
        amountUSD: Math.round(amountEth * 3400),
        txHash: "0x" + Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join(""),
        timestamp: Date.now(),
        blockNumber: 118492300,
        gasGwei: 0.0019,
        confidenceScore: 0.95,
      };

      setEvents((prev) => [fallbackEvent, ...prev].slice(0, 50));
      setNewSignalFlash(fallbackEvent.id);
      setTimeout(() => setNewSignalFlash(null), 3000);

      const deltaUSD = isSweep ? fallbackEvent.amountUSD : -fallbackEvent.amountUSD;
      const newNetflow = summary.netflowUSD24h + deltaUSD;
      const newWhaleCount = type === "outflow" ? summary.whaleClusterCount + 1 : summary.whaleClusterCount;

      setSummary((prev) => ({
        ...prev,
        netflowUSD24h: newNetflow,
        netflowEth24h: Number((newNetflow / 3400).toFixed(2)),
        inflowUSD24h: isSweep ? prev.inflowUSD24h + fallbackEvent.amountUSD : prev.inflowUSD24h,
        outflowUSD24h: !isSweep ? prev.outflowUSD24h + fallbackEvent.amountUSD : prev.outflowUSD24h,
        whaleClusterCount: newWhaleCount,
        signalStrength: newNetflow < -25000 ? "HIGH_RISK_OUTFLOW" : newNetflow > 25000 ? "ACCUMULATION" : "NEUTRAL",
      }));

      if (onSyncScanNode) {
        onSyncScanNode(newNetflow, newWhaleCount);
      }
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Format relative timestamp
  const formatRelativeTime = (timestamp: number) => {
    const diffSec = Math.floor((Date.now() - timestamp) / 1000);
    if (diffSec < 10) return "just now";
    if (diffSec < 60) return `${diffSec}s ago`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    return `${Math.floor(diffMin / 60)}h ago`;
  };

  // Filtered events
  const filteredEvents = events.filter((ev) => {
    if (categoryFilter !== "all" && ev.category !== categoryFilter) return false;
    if (typeFilter !== "all" && ev.type !== typeFilter) return false;
    if (minUsdFilter > 0 && ev.amountUSD < minUsdFilter) return false;
    return true;
  });

  const totalVolumeUSD = summary.inflowUSD24h + summary.outflowUSD24h;
  const inflowPct = totalVolumeUSD > 0 ? (summary.inflowUSD24h / totalVolumeUSD) * 100 : 50;
  const outflowPct = totalVolumeUSD > 0 ? (summary.outflowUSD24h / totalVolumeUSD) * 100 : 50;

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
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-semibold">
                TOKEN ID: 4041
              </span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                Optimism OP Stack
              </span>
              <span
                className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold uppercase tracking-wider flex items-center space-x-1 ${
                  summary.signalStrength === "CRITICAL_DUMP" || summary.signalStrength === "HIGH_RISK_OUTFLOW"
                    ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                    : summary.signalStrength === "STRONG_BULLISH" || summary.signalStrength === "ACCUMULATION"
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                    : "bg-slate-800 text-slate-300 border border-slate-700"
                }`}
              >
                <span>BIAS: {summary.signalStrength.replace(/_/g, " ")}</span>
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Live subscription to institutional &amp; whale smart money telemetry for Ry Hawthorne <code className="text-slate-200">_404/LostLayer #4041</code>
            </p>
          </div>
        </div>

        {/* Subscription & Pool Controls */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Live Subscription Status Toggle */}
          <button
            onClick={() => setIsSubscribed(!isSubscribed)}
            className={`px-3 py-1.5 rounded-lg font-medium flex items-center space-x-1.5 border transition-all ${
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
                <span>Resume Feed</span>
              </>
            )}
          </button>

          {/* Polling Interval Selector */}
          <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 space-x-1 text-slate-300">
            <Activity className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-[11px] text-slate-400">Stream:</span>
            <select
              value={pollIntervalSec}
              onChange={(e) => setPollIntervalSec(Number(e.target.value))}
              className="bg-transparent text-slate-200 text-xs font-mono focus:outline-none cursor-pointer"
            >
              <option value={3} className="bg-slate-900">3s</option>
              <option value={5} className="bg-slate-900">5s (Optimal)</option>
              <option value={10} className="bg-slate-900">10s</option>
              <option value={30} className="bg-slate-900">30s</option>
            </select>
          </div>

          {/* KeyManager Pool Badge */}
          <div className="flex items-center space-x-1 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1">
            <Key className="w-3 h-3 text-amber-400" />
            <span className="text-[11px] font-mono text-slate-300">
              Key {activeKeyIndex + 1}/{keyManager.totalKeys}
            </span>
            <span className="text-[10px] font-mono text-slate-500 hidden sm:inline">
              ({maskedKey})
            </span>
            <button
              onClick={handleRotateKey}
              disabled={isRotating}
              title="Rotate Nansen API Key from KeyManager Pool"
              className="ml-1 text-amber-400 hover:text-amber-300 p-0.5 rounded transition-transform active:rotate-180"
            >
              <RefreshCw className={`w-3 h-3 ${isRotating ? "animate-spin" : ""}`} />
            </button>
          </div>

          {/* Manual Refresh */}
          <button
            onClick={() => fetchTokenSignals(true)}
            disabled={isLoading}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
            title="Force telemetry refresh"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin text-indigo-400" : ""}`} />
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
            Nansen tracks blockchain wallets owned by venture funds, high-conviction whales, and top-tier traders.
            When smart money begins dumping Token #4041 (netflow drops below -$25,000 USD), the Relayer activates its
            Circuit Breaker to stop you from buying at the top before an impending market crash.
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
            className={`text-lg font-bold font-mono ${
              summary.netflowUSD24h >= 0 ? "text-emerald-400" : "text-rose-400"
            }`}
          >
            {summary.netflowUSD24h >= 0 ? "+" : ""}${summary.netflowUSD24h.toLocaleString()} USD
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            {summary.netflowEth24h >= 0 ? "+" : ""}{summary.netflowEth24h} ETH
          </div>
        </div>

        {/* Metric 2: Inflow vs Outflow Ratio */}
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Flow Split (24h)</span>
            <span className="text-[11px] font-mono text-slate-300">
              ${(totalVolumeUSD / 1000).toFixed(1)}k Vol
            </span>
          </div>
          {/* Progress bar */}
          <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden flex">
            <div
              style={{ width: `${inflowPct}%` }}
              className="bg-emerald-500 h-full transition-all duration-500"
              title={`Inflow: $${summary.inflowUSD24h.toLocaleString()} (${inflowPct.toFixed(1)}%)`}
            />
            <div
              style={{ width: `${outflowPct}%` }}
              className="bg-rose-500 h-full transition-all duration-500"
              title={`Outflow: $${summary.outflowUSD24h.toLocaleString()} (${outflowPct.toFixed(1)}%)`}
            />
          </div>
          <div className="flex justify-between text-[10px] font-mono">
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
          <div className="text-lg font-bold font-mono text-white flex items-baseline space-x-1.5">
            <span className={summary.whaleClusterCount >= 3 ? "text-rose-400" : "text-white"}>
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
            ) : (
              <span className="text-emerald-400">Within Safe Limits</span>
            )}
          </div>
        </div>

        {/* Metric 4: Smart Money Ownership */}
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Smart Money Supply</span>
            <Coins className="w-3.5 h-3.5 text-indigo-400" />
          </div>
          <div className="text-lg font-bold font-mono text-indigo-300">
            {summary.smartMoneyOwnershipPct}%
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            {summary.smartMoneyHoldersCount} Identified Wallets
          </div>
        </div>
      </div>

      {/* Threshold / Circuit Breaker Bridge Action Bar */}
      <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center space-x-2.5">
          {Math.abs(summary.netflowUSD24h) > 25000 || summary.whaleClusterCount >= 3 ? (
            <div className="p-1.5 rounded-md bg-rose-500/20 text-rose-300 border border-rose-500/30 shrink-0">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
            </div>
          ) : (
            <div className="p-1.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
            </div>
          )}
          <div>
            <span className="font-semibold text-white">Emergency Threshold ($25k USD): </span>
            <span className="text-slate-300">
              {Math.abs(summary.netflowUSD24h) > 25000 || summary.whaleClusterCount >= 3
                ? "DUMP ALERT: Inflows/Outflows breach the $25,000 defense limit."
                : "STABLE: Smart money flows are within safe bounds."}
            </span>
          </div>
        </div>

        <div className="flex items-center space-x-2 shrink-0">
          {onSyncScanNode && (
            <button
              onClick={() => onSyncScanNode(summary.netflowUSD24h, summary.whaleClusterCount)}
              className="px-2.5 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-medium transition-colors flex items-center space-x-1"
            >
              <span>Sync Scan Node</span>
            </button>
          )}

          {/* Quick Simulation Buttons */}
          <button
            onClick={() => handleSimulateEvent("inflow")}
            className="px-2.5 py-1.5 rounded bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border border-emerald-800/60 font-medium transition-colors flex items-center space-x-1"
            title="Simulate a real-time Smart Money Buy sweep"
          >
            <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
            <span>+Inflow Sweep</span>
          </button>
          <button
            onClick={() => handleSimulateEvent("outflow")}
            className="px-2.5 py-1.5 rounded bg-rose-950/80 hover:bg-rose-900 text-rose-300 border border-rose-800/60 font-medium transition-colors flex items-center space-x-1"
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
            <span className="text-xs text-slate-400 font-mono">
              ({filteredEvents.length} transactions)
            </span>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {/* Category filter */}
            <div className="flex bg-slate-950 border border-slate-800 rounded-lg p-0.5">
              {(["all", "whale", "fund", "smart_dex", "early_holder"] as const).map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                    categoryFilter === cat
                      ? "bg-indigo-600 text-white"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {cat === "all" ? "All Wallets" : cat.replace("_", " ").toUpperCase()}
                </button>
              ))}
            </div>

            {/* Inflow/Outflow Filter */}
            <div className="flex bg-slate-950 border border-slate-800 rounded-lg p-0.5">
              {(["all", "inflow", "outflow"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTypeFilter(t)}
                  className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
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
                      ? "bg-indigo-500/20 border-indigo-500 ring-2 ring-indigo-500/50 shadow-lg scale-[1.01]"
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
                        {ev.category.toUpperCase()}
                      </span>
                      <span>{formatRelativeTime(ev.timestamp)}</span>
                    </div>
                  </div>

                  <div className="mt-2 pt-2 border-t border-slate-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="text-slate-400">
                        Amount:{" "}
                        <strong
                          className={isInflow ? "text-emerald-400" : "text-rose-400"}
                        >
                          {isInflow ? "+" : "-"}{ev.amountEth} ETH
                        </strong>{" "}
                        <span className="text-slate-500">(${ev.amountUSD.toLocaleString()})</span>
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
                      <span>•</span>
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-800/80 font-mono">
        <div className="flex items-center space-x-3">
          <span>Heartbeat: {lastHeartbeat.toLocaleTimeString()}</span>
          <span>•</span>
          <span>Nansen Latency: {latencyMs}ms</span>
          <span>•</span>
          <span>Key Index: #{activeKeyIndex}</span>
        </div>
        <div className="mt-1 sm:mt-0 text-slate-400">
          Target Token ID 4041 Stream • Continuous Inflow/Outflow Engine
        </div>
      </div>
    </div>
  );
};
