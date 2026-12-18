import React, { useState, useEffect } from "react";
import {
  Sparkles,
  Shield,
  ShieldAlert,
  AlertTriangle,
  Play,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Database,
  Info,
  Key,
  RefreshCw,
  Clock,
  Activity,
  Terminal,
  Layers,
} from "lucide-react";
import { OracleResult } from "../types";
import { RiskDashboard } from "./RiskDashboard";
import { RiskRadarLearningLog } from "./RiskRadarLearningLog";
import { FloorPriceTrendChart } from "./FloorPriceTrendChart";
import { NansenSignalMonitor } from "./NansenSignalMonitor";
import { useSimulation } from "../simulation/SimulationContext";
import {
  NETFLOW_SLIDER_STEP,
  computeMaxBidEth,
  computeMaxBidWei,
  formatSignedUSD,
} from "../simulation/edgescoutSimulation";
import { keyManager } from "../utils/apiManager";

interface CommandCenterProps {
  beginnerMode: boolean;
}

export const CommandCenter: React.FC<CommandCenterProps> = ({ beginnerMode }) => {
  const {
    state,
    metrics,
    learningLog,
    learningSummary,
    weeklyScorecard,
    adaptiveWarning,
    confidence,
    newSignalFlash,
    applyPreset,
    updateNetflowAndWhales,
    recordSliderOutcome,
    simulateNansenEvent,
    tripBreakerManually,
    resetBreakerSafely,
    resetWarningThresholdToBaseline,
    setFloorPrice,
    tickFloorJitter,
    setRiskRadarStreaming,
    setNansenSubscribed,
    setNansenPollIntervalSec,
    touchNansenHeartbeat,
    setFloorChartStreaming,
    setCategoryFilter,
    setTypeFilter,
    setSimulatedFailures,
    setOracleResult,
    setVisionChainResult,
    setContractTarget,
    setExecutionMessage,
    executeAcquisition,
    emitBlockchainEvent,
    setAutoScoutActive,
    setAutoScoutInterval,
    recordRelayerCycleResult,
    rateLearningOutcome,
    clearLearningLog,
  } = useSimulation();

  const [oracleLoading, setOracleLoading] = useState<boolean>(false);
  const [visionChainTesting, setVisionChainTesting] = useState<boolean>(false);
  const [isCycleRunning, setIsCycleRunning] = useState<boolean>(false);

  const handleTriggerRelayerCycle = () => {
    if (isCycleRunning) return;
    setIsCycleRunning(true);
    const nowTime = new Date().toLocaleTimeString();
    const maxBidEth = computeMaxBidEth(state.floorPriceEth);
    const txHash =
      "0x" + Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join("");

    const cycleNumber = state.cycleCount + 1;
    const logs = [
      `[${nowTime}] [Cycle #${cycleNumber}] Spot Floor: ${state.floorPriceEth.toFixed(2)} ETH · 80% Max Bid: ${maxBidEth.toFixed(4)} ETH`,
      `[${nowTime}] [Cycle #${cycleNumber}] Netflow: ${formatSignedUSD(state.netflowUSD)} USD (${metrics.percentUsed}% limit) · Whales: ${state.whaleClusterCount}/3 · Breaker: ${state.circuitBreakerActive ? "TRIPPED (LOCKED)" : "OPERATIONAL (SAFE)"}`,
    ];

    recordRelayerCycleResult({
      logs,
      tripped: state.circuitBreakerActive || metrics.isBreached,
      timeStr: nowTime,
      event: {
        id: `evt-${Date.now()}-cycle`,
        eventName: "RelayerCycleExecuted",
        data: {
          cycleId: `sim-cycle-${cycleNumber}`,
          floorPriceEth: `${state.floorPriceEth.toFixed(2)} ETH`,
          maxBidEth: `${maxBidEth.toFixed(4)} ETH`,
          discountEnforced: "20.00% (8000 BPS)",
          netflowUSD: formatSignedUSD(state.netflowUSD),
          whaleClusterCount: state.whaleClusterCount,
          circuitBreakerTripped: state.circuitBreakerActive || metrics.isBreached,
        },
        timestamp: nowTime,
        txHash,
      },
    });

    setIsCycleRunning(false);
  };

  // 24/7 Continuous Auto-Scout Timer Loop (simulated locally)
  useEffect(() => {
    if (!state.isAutoScoutActive) return;

    const intervalTimer = setInterval(() => {
      handleTriggerRelayerCycle();
    }, state.autoScoutInterval * 1000);

    return () => clearInterval(intervalTimer);
  }, [state.isAutoScoutActive, state.autoScoutInterval, state.floorPriceEth, state.netflowUSD, state.whaleClusterCount, state.circuitBreakerActive]);

  const handleTestVisionChain = () => {
    setVisionChainTesting(true);
    const testFloor = state.floorPriceEth;
    const maxBid = computeMaxBidEth(testFloor);
    const discount = Number((testFloor * 0.2).toFixed(4));
    const modelNames = ["gemini-3.8-flash", "gemini-3.5-flash", "gemini-3-flash-preview"];
    const selectedModel = modelNames[Math.min(state.simulatedFailures, modelNames.length - 1)];

    setVisionChainResult({
      success: true,
      floorPrice: testFloor,
      maxBid,
      discountEth: discount,
      modelChain: modelNames,
      modelUsed: `${selectedModel} (Simulated Cognitive Oracle)`,
      reasoning: `Spot floor evaluated at ${testFloor.toFixed(2)} ETH on Optimism. Strictly locked 80% bid ceiling at ${maxBid.toFixed(4)} ETH (saving ${discount.toFixed(4)} ETH).`,
      verifiedDiscount: "20.00% (MAX_BID_CEILING_BPS = 8000)",
    });
    setVisionChainTesting(false);
  };

  const runOracleSync = (floor = state.floorPriceEth, failCount = state.simulatedFailures) => {
    setOracleLoading(true);
    setExecutionMessage(null);

    const calculatedMaxBid = computeMaxBidEth(floor);
    const floorWei = computeMaxBidWei(floor);
    const maxBidWei = computeMaxBidWei(calculatedMaxBid);
    const modelNames = ["gemini-3.8-flash", "gemini-3.5-flash", "gemini-3-flash-preview"];
    const selectedModel = modelNames[Math.min(failCount, modelNames.length - 1)];
    const payloadHash =
      "0x" + Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join("");

    const data: OracleResult = {
      success: true,
      liveFloorEth: floor,
      maxBidEth: calculatedMaxBid,
      floorWei,
      maxBidWei,
      discountBps: 8000,
      discountPercentage: "20.00%",
      modelUsed: selectedModel,
      attempts: [{ model: selectedModel, status: "success" }],
      aiExplanation: `Simulated cognitive appraisal verified for Ry Hawthorne '_404/LostLayer' #4041. Spot floor is ${floor.toFixed(2)} ETH; 80% ceiling strictly caps maximum bid at ${calculatedMaxBid.toFixed(4)} ETH (protecting 20% margin).`,
      sanitizationVerified: "Option A Regex Redaction Verified",
      payloadHash,
    };

    setOracleResult(data);

    if (!state.circuitBreakerActive) {
      setContractTarget(data.maxBidEth, data.maxBidWei);
      const nowTime = new Date().toLocaleTimeString();

      emitBlockchainEvent({
        id: `evt-${Date.now()}-1`,
        eventName: "SecuritySanitizationVerified",
        data: {
          payloadHash: data.payloadHash,
          status: "Option A Regex Redaction Verified",
        },
        timestamp: nowTime,
        txHash:
          "0x" + Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join(""),
      });

      emitBlockchainEvent({
        id: `evt-${Date.now()}-2`,
        eventName: "MarketSignalArchived",
        data: {
          namespace: "market_signals",
          tokenId: 4041,
          floorPriceWei: data.floorWei,
          maxBidWei: data.maxBidWei,
          discountEnforced: "20.00% (8000 BPS)",
        },
        timestamp: nowTime,
        txHash:
          "0x" + Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join(""),
      });
    } else {
      setExecutionMessage({
        type: "error",
        text: "Reverted: EdgeScout: Circuit Breaker active due to SCAN Node Risk Alert",
      });
    }

    setOracleLoading(false);
  };

  return (
    <div className="space-y-6">
      {/* Beginner Welcome Banner */}
      {beginnerMode && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 text-amber-200 text-sm flex items-start space-x-3 shadow-sm">
          <Info className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-amber-300">
              Beginner Mode is Active: What am I looking at?
            </p>
            <p className="text-amber-200/90 text-xs leading-relaxed">
              This is the interactive simulation of EdgeScout v2. All telemetry cards, sliders, feeds, and the contract interlock share a single consistent source of truth and persist while you browse other tabs.
            </p>
          </div>
        </div>
      )}

      {/* Risk Dashboard: Smart Money Netflow Proximity Radar & Warning Status */}
      <RiskDashboard
        netflowUSD={state.netflowUSD}
        thresholdUSD={state.thresholdUSD}
        whaleClusterCount={state.whaleClusterCount}
        circuitBreakerActive={state.circuitBreakerActive}
        manualBreakerTripped={state.manualBreakerTripped}
        beginnerMode={beginnerMode}
        isLiveStreaming={state.riskRadarStreaming}
        onToggleLiveStreaming={() => setRiskRadarStreaming(!state.riskRadarStreaming)}
        lastSyncTime={state.riskRadarLastSyncTime}
        updateCount={state.riskRadarUpdateCount}
        metrics={metrics}
        weeklyScorecard={weeklyScorecard}
        adaptiveWarning={adaptiveWarning}
        confidence={confidence}
        onResetWarningBaseline={resetWarningThresholdToBaseline}
        onSelectPreset={applyPreset}
        onUpdateNetflow={(flow, whales) =>
          updateNetflowAndWhales(flow, whales, { isJitterTick: true })
        }
      />

      {/* Simulation-Only Risk Radar Learning Log & Accuracy Feedback */}
      <RiskRadarLearningLog
        entries={learningLog}
        summary={learningSummary}
        adaptiveWarning={adaptiveWarning}
        onResetWarningBaseline={resetWarningThresholdToBaseline}
        beginnerMode={beginnerMode}
        onRateOutcome={rateLearningOutcome}
        onClearLog={clearLearningLog}
      />

      {/* Real-time Nansen Smart Money Signal Monitor for Token ID 4041 */}
      <NansenSignalMonitor
        beginnerMode={beginnerMode}
        summary={state.nansenSummary}
        events={state.nansenEvents}
        metrics={metrics}
        circuitBreakerActive={state.circuitBreakerActive}
        newSignalFlash={newSignalFlash}
        isSubscribed={state.nansenSubscribed}
        onToggleSubscribed={() => setNansenSubscribed(!state.nansenSubscribed)}
        pollIntervalSec={state.nansenPollIntervalSec}
        onChangePollInterval={setNansenPollIntervalSec}
        lastHeartbeatMs={state.nansenLastHeartbeat}
        onTouchHeartbeat={touchNansenHeartbeat}
        categoryFilter={state.categoryFilter}
        onChangeCategoryFilter={setCategoryFilter}
        typeFilter={state.typeFilter}
        onChangeTypeFilter={setTypeFilter}
        minUsdFilter={state.minUsdFilter}
        onSimulateEvent={(type) => simulateNansenEvent(type)}
        onSyncScanNode={(flow, whales) =>
          updateNetflowAndWhales(flow, whales, { recordLearning: true })
        }
      />

      {/* Real-time 24-Hour Price Trend Visualization for #4041 */}
      <FloorPriceTrendChart
        currentFloorEth={state.floorPriceEth}
        onFloorChange={(newFloor, recordLearning) =>
          setFloorPrice(newFloor, { recordLearning })
        }
        beginnerMode={beginnerMode}
        isLiveStreaming={state.floorChartStreaming}
        onToggleLiveStreaming={() => setFloorChartStreaming(!state.floorChartStreaming)}
        liveJitter={state.floorLiveJitter}
        onTickJitter={tickFloorJitter}
        lastSyncTime={state.floorLastSyncTime}
      />

      {/* Top Grid: Three Interactive Modules */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Module 1: Vision Pricer Oracle */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between shadow-md">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-white font-semibold text-sm">Vision Pricer Oracle</h3>
                  <p className="text-xs text-slate-400">80% Valuation Ceiling Engine</p>
                </div>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                8000 BPS (80%)
              </span>
            </div>

            {beginnerMode && (
              <div className="bg-slate-800/80 p-2.5 rounded-lg border border-slate-700/60 text-[11px] text-slate-300 leading-normal">
                <strong>How it works:</strong> Evaluates the current marketplace floor price, enforces a mandatory 20% discount (80% ceiling), and prepares the simulated ceiling parameters.
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="text-xs text-slate-300 font-medium flex justify-between">
                  <span>Live Floor Price (ETH)</span>
                  <span className="text-indigo-400 font-mono tabular-nums">
                    {state.floorPriceEth.toFixed(2)} ETH
                  </span>
                </label>
                <input
                  type="range"
                  min="1.0"
                  max="10.0"
                  step="0.05"
                  value={state.floorPriceEth}
                  onChange={(e) => setFloorPrice(parseFloat(e.target.value))}
                  onPointerUp={() => setFloorPrice(state.floorPriceEth, { recordLearning: true })}
                  onKeyUp={() => setFloorPrice(state.floorPriceEth, { recordLearning: true })}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500 mt-2"
                />
              </div>

              <div>
                <label className="text-xs text-slate-300 font-medium block">
                  Simulate Model Fallback Sequence:
                </label>
                <select
                  value={state.simulatedFailures}
                  onChange={(e) => setSimulatedFailures(parseInt(e.target.value, 10))}
                  className="mt-1 w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                >
                  <option value={0}>Primary: gemini-3.8-flash (Standard)</option>
                  <option value={1}>Fallback 1: gemini-3.5-flash (Simulate 1st failure)</option>
                  <option value={2}>Fallback 2: gemini-3-flash-preview (Simulate 2 failures)</option>
                </select>
              </div>

              <div className="p-3 rounded-lg bg-slate-800/60 border border-slate-700/50 flex justify-between items-center text-xs font-mono tabular-nums">
                <div>
                  <span className="text-slate-400 block font-sans text-[11px]">80% Max Target Ceiling</span>
                  <span className="text-emerald-400 font-bold text-sm">
                    {computeMaxBidEth(state.floorPriceEth).toFixed(4)} ETH
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-slate-400 block font-sans text-[11px]">Enforced Discount</span>
                  <span className="text-indigo-400 font-semibold text-xs">
                    20.00% (Save {(state.floorPriceEth * 0.2).toFixed(4)} ETH)
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-800 space-y-2">
            <button
              type="button"
              onClick={() => runOracleSync()}
              disabled={oracleLoading}
              className="w-full flex items-center justify-center space-x-2 py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs transition-colors shadow-md disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{oracleLoading ? "Querying Model Chain..." : "Run Vision Pricer Oracle"}</span>
            </button>

            <button
              type="button"
              onClick={handleTestVisionChain}
              disabled={visionChainTesting}
              className="w-full flex items-center justify-center space-x-2 py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-indigo-300 border border-indigo-500/40 font-medium text-xs transition-colors disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              <span>Test AI Vision Chain (20% Discount)</span>
            </button>

            {state.visionChainResult && (
              <div className="p-2.5 rounded bg-indigo-950/40 border border-indigo-500/30 text-[11px] font-mono tabular-nums text-indigo-200 space-y-1.5">
                <div className="flex items-center justify-between text-indigo-300 font-bold border-b border-indigo-500/20 pb-1">
                  <span className="flex items-center space-x-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>80% Ceiling Verified</span>
                  </span>
                  <span className="text-[10px] text-emerald-400">20% Discount</span>
                </div>
                <div className="text-[10px] space-y-0.5">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Spot Floor:</span>
                    <span className="text-slate-200">{state.visionChainResult.floorPrice.toFixed(2)} ETH</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Max Bid (80%):</span>
                    <span className="text-emerald-300 font-bold">{state.visionChainResult.maxBid.toFixed(4)} ETH</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Margin Discount:</span>
                    <span className="text-indigo-300 font-bold">-{state.visionChainResult.discountEth.toFixed(4)} ETH</span>
                  </div>
                </div>
              </div>
            )}

            {state.oracleResult && (
              <div className="p-2.5 rounded bg-slate-950 border border-slate-800 text-[11px] font-mono text-slate-300 space-y-1">
                <div className="flex justify-between text-indigo-300 font-semibold">
                  <span>Model Used:</span>
                  <span>{state.oracleResult.modelUsed}</span>
                </div>
                <div className="truncate text-slate-400">
                  <span>Hash: {state.oracleResult.payloadHash}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Module 2: SCAN Node Relayer & Netflow Monitor */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between shadow-md">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-white font-semibold text-sm">SCAN Node Relayer</h3>
                  <p className="text-xs text-slate-400">Single-Source Risk Interlock</p>
                </div>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                -$25,000 Limit
              </span>
            </div>

            {beginnerMode && (
              <div className="bg-slate-800/80 p-2.5 rounded-lg border border-slate-700/60 text-[11px] text-slate-300 leading-normal">
                <strong>How it works:</strong> Trip Breaker engages the lock immediately. Reset Breaker clears the lock only when outflow is within $25,000 and whale deposits are below 3.
              </div>
            )}

            <div className="space-y-3">
              {/* Slider 1: Netflow (synchronized step & display) */}
              <div>
                <label className="text-xs text-slate-300 font-medium flex justify-between items-center gap-2">
                  <span>Smart Money Netflow (USD)</span>
                  <span
                    data-testid="relayer-netflow-value"
                    className={`font-mono tabular-nums font-semibold ${
                      metrics.isNetflowExceeded
                        ? "text-rose-400"
                        : metrics.isApproachingThreshold
                        ? "text-amber-400"
                        : "text-emerald-400"
                    }`}
                  >
                    {formatSignedUSD(state.netflowUSD)} USD
                  </span>
                </label>
                <input
                  type="range"
                  aria-label="Smart Money Netflow (USD)"
                  min={Math.min(-200000, state.netflowUSD)}
                  max={Math.max(50000, state.netflowUSD)}
                  step={NETFLOW_SLIDER_STEP}
                  value={state.netflowUSD}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    updateNetflowAndWhales(val, state.whaleClusterCount);
                  }}
                  onPointerUp={recordSliderOutcome}
                  onKeyUp={recordSliderOutcome}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500 mt-2"
                />
                <div className="flex justify-between text-[10px] font-mono tabular-nums text-slate-500 mt-1">
                  <span>{metrics.percentUsed}% limit used</span>
                  <span>Buffer: {formatSignedUSD(metrics.safetyBuffer, { plusForPositive: false })} USD</span>
                </div>
              </div>

              {/* Slider 2: Whale Clusters */}
              <div>
                <label className="text-xs text-slate-300 font-medium flex justify-between items-center gap-2">
                  <span>Top-50 Whale Exchange Deposits</span>
                  <span
                    data-testid="relayer-whale-value"
                    className={`font-mono tabular-nums font-semibold ${
                      state.whaleClusterCount >= 3
                        ? "text-rose-400"
                        : state.whaleClusterCount === 2
                        ? "text-amber-400"
                        : "text-emerald-400"
                    }`}
                  >
                    {state.whaleClusterCount} / 3 Wallets
                  </span>
                </label>
                <input
                  type="range"
                  aria-label="Top-50 Whale Exchange Deposits"
                  min={0}
                  max={Math.max(8, state.whaleClusterCount)}
                  step={1}
                  value={state.whaleClusterCount}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    updateNetflowAndWhales(state.netflowUSD, val);
                  }}
                  onPointerUp={recordSliderOutcome}
                  onKeyUp={recordSliderOutcome}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500 mt-2"
                />
              </div>

              {/* Alert Status Box */}
              <div
                data-testid="relayer-status-box"
                className={`p-3 rounded-lg border text-xs ${
                  state.circuitBreakerActive
                    ? "bg-rose-500/10 border-rose-500/30 text-rose-300"
                    : metrics.isApproachingThreshold
                    ? "bg-amber-500/10 border-amber-500/30 text-amber-200"
                    : "bg-emerald-500/10 border-emerald-500/20 text-emerald-300"
                }`}
              >
                <div className="flex items-center space-x-1.5 font-semibold">
                  {state.circuitBreakerActive ? (
                    <>
                      <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                      <span>
                        {metrics.isBreached
                          ? "CRITICAL RISK THRESHOLD BREACHED"
                          : "EMERGENCY INTERLOCK LATCHED (LOCKED)"}
                      </span>
                    </>
                  ) : metrics.isApproachingThreshold ? (
                    <>
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>Warning: Reached {metrics.warningThresholdPct}% Warning Threshold</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Flows Stable (Under $25k Threshold)</span>
                    </>
                  )}
                </div>
                <p className="mt-1 text-[11px] opacity-90">{state.scanState.reason}</p>
              </div>

              {/* Read-only Pool Info (no automatic rotation during simulation) */}
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-mono flex items-center justify-between">
                <span className="text-slate-400 flex items-center space-x-1.5">
                  <Key className="w-3.5 h-3.5 text-amber-400" />
                  <span>Simulation Pool:</span>
                </span>
                <span className="text-amber-300 font-semibold">
                  Key {keyManager.currentIndexValue + 1}/{keyManager.totalKeys} ({keyManager.maskedCurrentKey})
                </span>
              </div>

              {state.breakerBlockedReason && (
                <div
                  role="alert"
                  data-testid="reset-blocked-banner"
                  className="p-2.5 rounded-lg bg-rose-950/70 border border-rose-500/40 text-[11px] text-rose-200 leading-relaxed"
                >
                  {state.breakerBlockedReason}
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-800 flex space-x-2">
            <button
              type="button"
              onClick={tripBreakerManually}
              disabled={state.circuitBreakerActive}
              aria-disabled={state.circuitBreakerActive}
              title={
                state.circuitBreakerActive
                  ? "Circuit breaker is already tripped"
                  : "Manually trip circuit breaker"
              }
              className="flex-1 py-2 px-3 rounded-lg bg-rose-600/80 hover:bg-rose-600 text-white font-medium text-xs transition-colors flex items-center justify-center space-x-1.5 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-rose-600/80 whitespace-nowrap shrink-0"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Trip Breaker</span>
            </button>
            <button
              type="button"
              onClick={resetBreakerSafely}
              disabled={!state.circuitBreakerActive}
              aria-disabled={!state.circuitBreakerActive}
              title={
                !state.circuitBreakerActive
                  ? "Circuit breaker is already operational"
                  : "Attempt to reset circuit breaker (succeeds only when conditions are safe)"
              }
              className="flex-1 py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-medium text-xs transition-colors flex items-center justify-center space-x-1.5 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Breaker</span>
            </button>
          </div>
        </div>

        {/* Module 3: Smart Contract Acquisition Arena */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between shadow-md">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-white font-semibold text-sm">EdgeScout Contract</h3>
                  <p className="text-xs text-slate-400">EdgeScoutAcquisition-v2.sol</p>
                </div>
              </div>
              <span
                data-testid="contract-lock-status"
                className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                  state.circuitBreakerActive
                    ? "bg-rose-500/20 text-rose-300 border-rose-500/40 font-bold"
                    : "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                }`}
              >
                {state.circuitBreakerActive ? "LOCKED" : "OPERATIONAL"}
              </span>
            </div>

            {beginnerMode && (
              <div className="bg-slate-800/80 p-2.5 rounded-lg border border-slate-700/60 text-[11px] text-slate-300 leading-normal">
                <strong>Try this experiment:</strong> Ensure the breaker is operational (Safe/Warning preset), then test "Buy at 80% Ceiling" or "Test Overpriced Bid". When LOCKED, both contract execution controls are blocked by the circuit breaker.
              </div>
            )}

            <div className="p-3 rounded-lg bg-slate-800/60 border border-slate-700/50 space-y-1.5 text-xs font-mono tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">Target Asset:</span>
                <span className="text-white font-semibold">Ry Hawthorne #4041</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">Target Ceiling Wei:</span>
                <span className="text-emerald-400 text-[11px] truncate max-w-[160px]">
                  {state.contractTargetPriceWei}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">Max Allowed Bid:</span>
                <span className="text-emerald-400 font-bold">{state.contractTargetPriceEth.toFixed(2)} ETH</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">Acquisition State:</span>
                <span className={state.acquisitionCompleted ? "text-emerald-400 font-semibold" : "text-amber-400"}>
                  {state.acquisitionCompleted ? "Finalized (Owned)" : "Pending Settlement"}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-800 space-y-2">
            <button
              type="button"
              onClick={() => executeAcquisition(state.contractTargetPriceEth)}
              disabled={state.circuitBreakerActive || state.acquisitionCompleted}
              aria-disabled={state.circuitBreakerActive || state.acquisitionCompleted}
              title={
                state.circuitBreakerActive
                  ? "Blocked by Circuit Breaker: Contract is LOCKED"
                  : state.acquisitionCompleted
                  ? "Acquisition already finalized"
                  : "Execute simulated purchase at 80% ceiling"
              }
              className="w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs transition-colors flex items-center justify-center space-x-1.5 shadow-md disabled:opacity-40 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-400 disabled:border disabled:border-slate-700"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Buy at 80% Ceiling ({state.contractTargetPriceEth.toFixed(2)} ETH)</span>
            </button>

            <button
              type="button"
              onClick={() => executeAcquisition(Number((state.contractTargetPriceEth + 0.5).toFixed(2)))}
              disabled={state.circuitBreakerActive}
              aria-disabled={state.circuitBreakerActive}
              title={
                state.circuitBreakerActive
                  ? "Blocked by Circuit Breaker: Contract is LOCKED"
                  : "Test overpriced bid rejection on contract"
              }
              className="w-full py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-rose-300 border border-rose-500/30 font-medium text-xs transition-colors flex items-center justify-center space-x-1.5 disabled:opacity-40 disabled:cursor-not-allowed disabled:text-slate-500 disabled:border-slate-700"
            >
              <XCircle className="w-3.5 h-3.5 text-rose-400" />
              <span>
                Test Overpriced Bid ({(state.contractTargetPriceEth + 0.5).toFixed(2)} ETH) [Will Revert]
              </span>
            </button>

            {state.circuitBreakerActive && (
              <p
                data-testid="buy-blocked-helper"
                className="text-[11px] text-rose-300/90 bg-rose-500/10 border border-rose-500/30 rounded-lg px-2.5 py-1.5 leading-snug"
              >
                Blocked by Circuit Breaker: Contract is LOCKED until conditions are safe and breaker is reset.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Execution Feedback Banner */}
      {state.executionMessage && (
        <div
          data-testid="execution-feedback-banner"
          className={`p-4 rounded-xl border text-xs flex items-center justify-between ${
            state.executionMessage.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
              : state.executionMessage.type === "info"
              ? "bg-indigo-500/10 border-indigo-500/30 text-indigo-200"
              : "bg-rose-500/10 border-rose-500/30 text-rose-200"
          }`}
        >
          <div className="flex items-center space-x-2">
            {state.executionMessage.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : state.executionMessage.type === "info" ? (
              <Info className="w-4 h-4 text-indigo-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span className="font-mono">{state.executionMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setExecutionMessage(null)}
            className="text-slate-400 hover:text-white text-xs px-2 py-0.5 rounded"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 24/7 Autonomous Relayer & Continuous Scheduler Controller */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center space-x-3">
            <div
              className={`p-2.5 rounded-xl border ${
                state.isAutoScoutActive
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                  : "bg-indigo-500/10 text-indigo-400 border-indigo-500/20"
              }`}
            >
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-white font-bold text-base">24/7 Autonomous Headless Relayer</h3>
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded border font-semibold flex items-center space-x-1 ${
                    state.isAutoScoutActive
                      ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                      : "bg-slate-800 text-slate-400 border-slate-700"
                  }`}
                >
                  <span>
                    {state.isAutoScoutActive ? `DAEMON ACTIVE (Cycle #${state.cycleCount})` : "STANDBY"}
                  </span>
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Simulated scouting loop (<code className="text-indigo-300">*/30 * * * *</code> CI schedule)
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <div className="flex items-center space-x-1.5 bg-slate-800/80 px-2.5 py-1.5 rounded-lg border border-slate-700">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-xs text-slate-300">Interval:</span>
              <select
                value={state.autoScoutInterval}
                onChange={(e) => setAutoScoutInterval(parseInt(e.target.value, 10))}
                className="bg-transparent text-xs text-indigo-300 font-mono focus:outline-none cursor-pointer"
              >
                <option value={5} className="bg-slate-900 text-slate-200">5s (Rapid)</option>
                <option value={15} className="bg-slate-900 text-slate-200">15s (Normal)</option>
                <option value={30} className="bg-slate-900 text-slate-200">30s (Balanced)</option>
                <option value={60} className="bg-slate-900 text-slate-200">60s (Low RPC)</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => setAutoScoutActive((prev) => !prev)}
              className={`py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition-all shadow-md whitespace-nowrap shrink-0 ${
                state.isAutoScoutActive
                  ? "bg-rose-600 hover:bg-rose-500 text-white border border-rose-400/40"
                  : "bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400/40"
              }`}
            >
              <span>{state.isAutoScoutActive ? "Stop 24/7 Loop" : "Start 24/7 Loop"}</span>
            </button>

            <button
              type="button"
              onClick={handleTriggerRelayerCycle}
              disabled={isCycleRunning}
              className="py-1.5 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center space-x-1.5 disabled:opacity-50 transition-all shadow-md whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isCycleRunning ? "animate-spin" : ""}`} />
              <span>{isCycleRunning ? "Scanning..." : "Trigger Cycle"}</span>
            </button>
          </div>
        </div>

        {/* Live Metrics Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
            <span className="text-[11px] font-sans text-slate-400 block">Total Cycles Run</span>
            <span className="text-base font-bold text-white mt-0.5 block">{state.cycleCount} Passes</span>
          </div>
          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
            <span className="text-[11px] font-sans text-slate-400 block">Last Scan Time</span>
            <span className="text-base font-bold text-indigo-300 mt-0.5 block">
              {state.lastCycleTime || "Pending"}
            </span>
          </div>
          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
            <span className="text-[11px] font-sans text-slate-400 block">Whale Deposits</span>
            <span className="text-base font-bold text-amber-300 mt-0.5 block">
              {state.whaleClusterCount} / 3 Wallets
            </span>
          </div>
          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
            <span className="text-[11px] font-sans text-slate-400 block">Safety Interlock</span>
            <span
              data-testid="interlock-status"
              className={`text-base font-bold mt-0.5 block ${
                state.circuitBreakerActive ? "text-rose-400" : "text-emerald-400"
              }`}
            >
              {state.circuitBreakerActive ? "LOCKED (Tripped)" : "SAFE (Armed)"}
            </span>
          </div>
        </div>

        {/* Split Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
          <div className="p-3 rounded-lg bg-black/90 border border-slate-800 font-mono flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-2 border-b border-slate-800/80 mb-2">
                <span className="text-xs text-slate-400 flex items-center space-x-1.5">
                  <Terminal className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="font-semibold text-slate-200">Live Relayer Terminal Output</span>
                </span>
                <span className="text-[10px] text-slate-500">scripts/scanNodeRelayer.js</span>
              </div>
              <div className="space-y-1 text-[11px] text-emerald-400/90 max-h-48 overflow-y-auto pr-1">
                {state.relayerLogs.map((log, idx) => (
                  <div key={idx} className="leading-relaxed hover:text-emerald-300">
                    <span className="text-slate-600 select-none mr-1.5">&gt;</span>
                    {log}
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-2 pt-2 border-t border-slate-800 text-[10px] text-slate-500 flex justify-between">
              <span>Simulated relayer stdout</span>
              <span className="text-indigo-400">Optimism OP Stack #4041</span>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs space-y-2.5">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
              <span className="text-xs text-slate-400 flex items-center space-x-1.5">
                <Layers className="w-3.5 h-3.5 text-indigo-400" />
                <span className="font-semibold text-slate-200">Automation Workflow Reference</span>
              </span>
              <span className="text-[10px] font-mono text-indigo-300">ci/relayer-cron.yml</span>
            </div>

            <div className="text-[11px] text-slate-300 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Scheduled Trigger:</span>
                <span className="font-mono text-emerald-400">cron: '*/30 * * * *'</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Manual Trigger:</span>
                <span className="font-mono text-indigo-300">workflow_dispatch</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Hardhat Test Suite:</span>
                <span className="font-mono text-slate-200">npx hardhat test</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Gemini Vision Oracle:</span>
                <span className="font-mono text-slate-200">80% Ceiling</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">SCAN Node Relayer:</span>
                <span className="font-mono text-slate-200">$25k / 3-Whale Limit</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Live Blockchain Event Feed */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-md">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2">
            <Database className="w-4 h-4 text-indigo-400" />
            <h3 className="text-white font-semibold text-sm">Live Blockchain Event Stream</h3>
            <span className="text-xs text-slate-400">Optimism OP Stack (Chain ID: 10)</span>
          </div>
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            {state.events.length} Events Logged
          </span>
        </div>

        {state.events.length === 0 ? (
          <div className="text-center py-8 text-slate-500 text-xs">
            No contract events emitted yet.
          </div>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {state.events.map((ev) => (
              <div
                key={ev.id}
                className="p-3 rounded-lg bg-slate-950 border border-slate-800/80 text-xs font-mono space-y-1 hover:border-slate-700 transition-colors"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span
                    className={`font-semibold px-2 py-0.5 rounded ${
                      ev.eventName === "AcquisitionExecuted"
                        ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                        : ev.eventName === "CircuitBreakerTripped"
                        ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                        : "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30"
                    }`}
                  >
                    {ev.eventName}
                  </span>
                  <span className="text-slate-500">{ev.timestamp}</span>
                </div>
                <div className="text-slate-400 text-[11px] truncate">
                  Tx: <span className="text-slate-300">{ev.txHash}</span>
                </div>
                <div className="text-slate-300 text-[11px] pt-1 border-t border-slate-800/50">
                  {JSON.stringify(ev.data, null, 2)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
