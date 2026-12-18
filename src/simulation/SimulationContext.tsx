import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import {
  BlockchainEvent,
  NansenSignalEvent,
  OracleResult,
  SmartMoneyCategory,
} from "../types";
import {
  AdaptiveWarningState,
  BASELINE_WARNING_PCT,
  ConfidenceAssessment,
  DerivedRiskMetrics,
  ExecutionMessage,
  LearningFeedback,
  LearningSummary,
  PresetKey,
  RiskLearningEntry,
  SimulationState,
  VisionChainResult,
  WeeklyScorecard,
  appendLearningEntry,
  applyPresetAction,
  buildNansenSummary,
  buildScanState,
  clearLearningLogFromStorage,
  computeAdaptiveWarningState,
  computeCalibratedConfidence,
  computeLearningSummary,
  computeWeeklyScorecard,
  deriveRiskMetrics,
  executeSimulatedAcquisitionAction,
  formatAppliedAdaptiveWarningState,
  loadLearningLogFromStorage,
  loadSimulationStateFromStorage,
  resetBreakerSafelyAction,
  resolvePendingFromNextStep,
  saveLearningLogToStorage,
  saveSimulationStateToStorage,
  simulateNansenFlowEventAction,
  tripBreakerManuallyAction,
  updateFloorPriceAction,
  updateLearningEntryFeedback,
  updateTelemetryAction,
} from "./edgescoutSimulation";

interface SimulationContextValue {
  state: SimulationState;
  metrics: DerivedRiskMetrics;
  learningLog: RiskLearningEntry[];
  learningSummary: LearningSummary;
  weeklyScorecard: WeeklyScorecard;
  adaptiveWarning: AdaptiveWarningState;
  confidence: ConfidenceAssessment;
  newSignalFlash: string | null;
  applyPreset: (preset: PresetKey) => void;
  updateNetflowAndWhales: (
    netflowUSD: number,
    whales: number,
    options?: { isJitterTick?: boolean; recordLearning?: boolean }
  ) => void;
  recordSliderOutcome: () => void;
  simulateNansenEvent: (type: "inflow" | "outflow") => NansenSignalEvent;
  tripBreakerManually: () => void;
  resetBreakerSafely: () => boolean;
  resetWarningThresholdToBaseline: () => void;
  setFloorPrice: (floorEth: number, options?: { recordLearning?: boolean }) => void;
  tickFloorJitter: (delta: number) => void;
  setRiskRadarStreaming: (streaming: boolean) => void;
  setNansenSubscribed: (subscribed: boolean) => void;
  setNansenPollIntervalSec: (sec: number) => void;
  touchNansenHeartbeat: () => void;
  setFloorChartStreaming: (streaming: boolean) => void;
  setCategoryFilter: (cat: "all" | SmartMoneyCategory) => void;
  setTypeFilter: (t: "all" | "inflow" | "outflow") => void;
  setMinUsdFilter: (val: number) => void;
  setSimulatedFailures: (val: number) => void;
  setOracleResult: (res: OracleResult | null) => void;
  setVisionChainResult: (res: VisionChainResult | null) => void;
  setContractTarget: (eth: number, wei: string) => void;
  setExecutionMessage: (msg: ExecutionMessage | null) => void;
  executeAcquisition: (bidPriceEth: number) => {
    executed: boolean;
    emittedEvent?: BlockchainEvent;
  };
  emitBlockchainEvent: (ev: BlockchainEvent) => void;
  setAutoScoutActive: (active: boolean | ((prev: boolean) => boolean)) => void;
  setAutoScoutInterval: (sec: number) => void;
  recordRelayerCycleResult: (params: {
    logs: string[];
    tripped?: boolean;
    timeStr: string;
    event: BlockchainEvent;
  }) => void;
  appendRelayerLog: (line: string) => void;
  rateLearningOutcome: (id: string, feedback: LearningFeedback, note?: string) => void;
  clearLearningLog: () => void;
}

const SimulationContext = createContext<SimulationContextValue | null>(null);

export const SimulationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<SimulationState>(() => loadSimulationStateFromStorage());
  const [learningLog, setLearningLog] = useState<RiskLearningEntry[]>(() =>
    loadLearningLogFromStorage()
  );
  const [newSignalFlash, setNewSignalFlash] = useState<string | null>(null);

  useEffect(() => {
    saveSimulationStateToStorage(state);
  }, [state]);

  useEffect(() => {
    saveLearningLogToStorage(learningLog);
  }, [learningLog]);

  const metrics = useMemo(
    () =>
      deriveRiskMetrics(
        state.netflowUSD,
        state.whaleClusterCount,
        state.thresholdUSD,
        state.warningThresholdPct
      ),
    [state.netflowUSD, state.whaleClusterCount, state.thresholdUSD, state.warningThresholdPct]
  );

  const learningSummary = useMemo(() => computeLearningSummary(learningLog), [learningLog]);

  const weeklyScorecard = useMemo(
    () =>
      computeWeeklyScorecard(
        learningLog,
        state.warningThresholdPct,
        state.warningBaselinePct
      ),
    [learningLog, state.warningThresholdPct, state.warningBaselinePct]
  );

  const adaptiveWarning = useMemo(
    () =>
      formatAppliedAdaptiveWarningState(
        learningLog,
        state.warningThresholdPct,
        state.warningResetAt,
        state.thresholdUSD,
        weeklyScorecard
      ),
    [
      learningLog,
      state.warningThresholdPct,
      state.warningResetAt,
      state.thresholdUSD,
      weeklyScorecard,
    ]
  );

  const confidence = useMemo(
    () =>
      computeCalibratedConfidence({
        metrics,
        learningSummary,
        weeklyScorecard,
      }),
    [metrics, learningSummary, weeklyScorecard]
  );

  const recalculateWarningThreshold = useCallback(
    (updatedLog: RiskLearningEntry[], prevState: SimulationState): SimulationState => {
      const nextWeekly = computeWeeklyScorecard(
        updatedLog,
        prevState.warningThresholdPct,
        prevState.warningBaselinePct
      );
      const nextAdaptive = computeAdaptiveWarningState(
        updatedLog,
        prevState.warningThresholdPct,
        prevState.warningResetAt,
        prevState.thresholdUSD,
        nextWeekly
      );
      if (nextAdaptive.warningThresholdPct === prevState.warningThresholdPct) {
        return prevState;
      }
      const nextPct = nextAdaptive.warningThresholdPct;
      return {
        ...prevState,
        warningThresholdPct: nextPct,
        scanState: buildScanState(
          prevState.netflowUSD,
          prevState.whaleClusterCount,
          prevState.thresholdUSD,
          prevState.manualBreakerTripped,
          prevState.circuitBreakerActive,
          Date.now(),
          nextPct
        ),
        nansenSummary: buildNansenSummary(
          prevState.netflowUSD,
          prevState.whaleClusterCount,
          prevState.nansenSummary.inflowUSD24h,
          prevState.nansenSummary.outflowUSD24h,
          prevState.nansenSummary,
          Date.now(),
          nextPct
        ),
      };
    },
    []
  );

  const applyPreset = useCallback(
    (preset: PresetKey) => {
      setState((prev) => {
        const { nextState, learningEntry } = applyPresetAction(
          prev,
          preset,
          Date.now(),
          learningLog
        );
        const updatedLog = appendLearningEntry(learningLog, learningEntry);
        setLearningLog(updatedLog);
        return nextState;
      });
    },
    [learningLog]
  );

  const updateNetflowAndWhales = useCallback(
    (
      netflowUSD: number,
      whales: number,
      options: { isJitterTick?: boolean; recordLearning?: boolean } = {}
    ) => {
      setState((prev) => {
        const { nextState, learningEntry } = updateTelemetryAction(prev, netflowUSD, whales, {
          isJitterTick: options.isJitterTick,
          existingLog: learningLog,
        });
        if (options.recordLearning && learningEntry) {
          const nextMetrics = deriveRiskMetrics(
            nextState.netflowUSD,
            nextState.whaleClusterCount,
            nextState.thresholdUSD,
            nextState.warningThresholdPct
          );
          const resolvedPrevLog = resolvePendingFromNextStep(
            learningLog,
            learningEntry.scenario,
            nextMetrics,
            nextState
          );
          const updatedLog = appendLearningEntry(resolvedPrevLog, learningEntry);
          setLearningLog(updatedLog);
          return resolvedPrevLog !== learningLog
            ? recalculateWarningThreshold(updatedLog, nextState)
            : nextState;
        }
        return nextState;
      });
    },
    [learningLog, recalculateWarningThreshold]
  );

  const recordSliderOutcome = useCallback(() => {
    setState((prev) => {
      const { nextState, learningEntry } = updateTelemetryAction(
        prev,
        prev.netflowUSD,
        prev.whaleClusterCount,
        { isJitterTick: false, existingLog: learningLog }
      );
      if (learningEntry) {
        const nextMetrics = deriveRiskMetrics(
          nextState.netflowUSD,
          nextState.whaleClusterCount,
          nextState.thresholdUSD,
          nextState.warningThresholdPct
        );
        const resolvedPrevLog = resolvePendingFromNextStep(
          learningLog,
          "slider_adjust",
          nextMetrics,
          nextState
        );
        const updatedLog = appendLearningEntry(resolvedPrevLog, learningEntry);
        setLearningLog(updatedLog);
        return resolvedPrevLog !== learningLog
          ? recalculateWarningThreshold(updatedLog, nextState)
          : nextState;
      }
      return nextState;
    });
  }, [learningLog, recalculateWarningThreshold]);

  const simulateNansenEvent = useCallback(
    (type: "inflow" | "outflow"): NansenSignalEvent => {
      let created!: NansenSignalEvent;
      setState((prev) => {
        const res = simulateNansenFlowEventAction(prev, type, { existingLog: learningLog });
        created = res.createdEvent;
        setNewSignalFlash(created.id);
        setTimeout(() => {
          setNewSignalFlash((curr) => (curr === created.id ? null : curr));
        }, 3000);

        const nextMetrics = deriveRiskMetrics(
          res.nextState.netflowUSD,
          res.nextState.whaleClusterCount,
          res.nextState.thresholdUSD,
          res.nextState.warningThresholdPct
        );
        const resolvedPrevLog = resolvePendingFromNextStep(
          learningLog,
          res.learningEntry.scenario,
          nextMetrics,
          res.nextState
        );
        const updatedLog = appendLearningEntry(resolvedPrevLog, res.learningEntry);
        setLearningLog(updatedLog);
        return resolvedPrevLog !== learningLog
          ? recalculateWarningThreshold(updatedLog, res.nextState)
          : res.nextState;
      });
      return created;
    },
    [learningLog, recalculateWarningThreshold]
  );

  const tripBreakerManually = useCallback(() => {
    setState((prev) => {
      const { nextState, learningEntry } = tripBreakerManuallyAction(
        prev,
        Date.now(),
        learningLog
      );
      if (learningEntry) {
        const updatedLog = appendLearningEntry(learningLog, learningEntry);
        setLearningLog(updatedLog);
        return nextState;
      }
      return nextState;
    });
  }, [learningLog]);

  const resetBreakerSafely = useCallback((): boolean => {
    let cleared = false;
    setState((prev) => {
      const res = resetBreakerSafelyAction(prev, Date.now(), learningLog);
      cleared = res.cleared;
      if (res.learningEntry) {
        const nextMetrics = deriveRiskMetrics(
          res.nextState.netflowUSD,
          res.nextState.whaleClusterCount,
          res.nextState.thresholdUSD,
          res.nextState.warningThresholdPct
        );
        const resolvedPrevLog = resolvePendingFromNextStep(
          learningLog,
          "manual_reset",
          nextMetrics,
          res.nextState
        );
        const updatedLog = appendLearningEntry(resolvedPrevLog, res.learningEntry);
        setLearningLog(updatedLog);
        return resolvedPrevLog !== learningLog
          ? recalculateWarningThreshold(updatedLog, res.nextState)
          : res.nextState;
      }
      return res.nextState;
    });
    return cleared;
  }, [learningLog, recalculateWarningThreshold]);

  const resetWarningThresholdToBaseline = useCallback(() => {
    const nowMs = Date.now();
    setState((prev) => ({
      ...prev,
      warningThresholdPct: BASELINE_WARNING_PCT,
      warningResetAt: nowMs,
      scanState: buildScanState(
        prev.netflowUSD,
        prev.whaleClusterCount,
        prev.thresholdUSD,
        prev.manualBreakerTripped,
        prev.circuitBreakerActive,
        nowMs,
        BASELINE_WARNING_PCT
      ),
      nansenSummary: buildNansenSummary(
        prev.netflowUSD,
        prev.whaleClusterCount,
        prev.nansenSummary.inflowUSD24h,
        prev.nansenSummary.outflowUSD24h,
        prev.nansenSummary,
        nowMs,
        BASELINE_WARNING_PCT
      ),
      executionMessage: {
        type: "info",
        text: `Adaptive warning threshold reset to baseline ${BASELINE_WARNING_PCT}% ($${Math.round((BASELINE_WARNING_PCT / 100) * prev.thresholdUSD).toLocaleString("en-US")} USD). Hard $25,000 circuit breaker remains unchanged.`,
      },
    }));
  }, []);

  const setFloorPrice = useCallback(
    (floorEth: number, options: { recordLearning?: boolean } = {}) => {
      setState((prev) => {
        const { nextState, learningEntry } = updateFloorPriceAction(prev, floorEth, {
          recordLearning: options.recordLearning,
          existingLog: learningLog,
        });
        if (options.recordLearning && learningEntry) {
          const updatedLog = appendLearningEntry(learningLog, learningEntry);
          setLearningLog(updatedLog);
          return nextState;
        }
        return nextState;
      });
    },
    [learningLog]
  );

  const tickFloorJitter = useCallback((delta: number) => {
    setState((prev) => {
      const nextJitter = parseFloat(
        Math.max(-0.08, Math.min(0.08, prev.floorLiveJitter + delta)).toFixed(4)
      );
      return {
        ...prev,
        floorLiveJitter: nextJitter,
        floorLastSyncTime: new Date().toLocaleTimeString(),
        floorTicksCount: prev.floorTicksCount + 1,
      };
    });
  }, []);

  const setRiskRadarStreaming = useCallback((streaming: boolean) => {
    setState((prev) => ({ ...prev, riskRadarStreaming: streaming }));
  }, []);

  const setNansenSubscribed = useCallback((subscribed: boolean) => {
    setState((prev) => ({ ...prev, nansenSubscribed: subscribed }));
  }, []);

  const setNansenPollIntervalSec = useCallback((sec: number) => {
    setState((prev) => ({ ...prev, nansenPollIntervalSec: sec }));
  }, []);

  const touchNansenHeartbeat = useCallback(() => {
    setState((prev) => ({ ...prev, nansenLastHeartbeat: Date.now() }));
  }, []);

  const setFloorChartStreaming = useCallback((streaming: boolean) => {
    setState((prev) => ({ ...prev, floorChartStreaming: streaming }));
  }, []);

  const setCategoryFilter = useCallback((cat: "all" | SmartMoneyCategory) => {
    setState((prev) => ({ ...prev, categoryFilter: cat }));
  }, []);

  const setTypeFilter = useCallback((t: "all" | "inflow" | "outflow") => {
    setState((prev) => ({ ...prev, typeFilter: t }));
  }, []);

  const setMinUsdFilter = useCallback((val: number) => {
    setState((prev) => ({ ...prev, minUsdFilter: val }));
  }, []);

  const setSimulatedFailures = useCallback((val: number) => {
    setState((prev) => ({ ...prev, simulatedFailures: val }));
  }, []);

  const setOracleResult = useCallback((res: OracleResult | null) => {
    setState((prev) => ({ ...prev, oracleResult: res }));
  }, []);

  const setVisionChainResult = useCallback((res: VisionChainResult | null) => {
    setState((prev) => ({ ...prev, visionChainResult: res }));
  }, []);

  const setContractTarget = useCallback((eth: number, wei: string) => {
    setState((prev) => ({
      ...prev,
      contractTargetPriceEth: eth,
      contractTargetPriceWei: wei,
    }));
  }, []);

  const setExecutionMessage = useCallback((msg: ExecutionMessage | null) => {
    setState((prev) => ({ ...prev, executionMessage: msg }));
  }, []);

  const executeAcquisition = useCallback((bidPriceEth: number) => {
    let executed = false;
    let emittedEvent: BlockchainEvent | undefined;
    setState((prev) => {
      const res = executeSimulatedAcquisitionAction(prev, bidPriceEth);
      executed = res.executed;
      emittedEvent = res.emittedEvent;
      return res.nextState;
    });
    return { executed, emittedEvent };
  }, []);

  const emitBlockchainEvent = useCallback((ev: BlockchainEvent) => {
    setState((prev) => ({
      ...prev,
      events: [ev, ...prev.events].slice(0, 100),
    }));
  }, []);

  const setAutoScoutActive = useCallback((active: boolean | ((prev: boolean) => boolean)) => {
    setState((prev) => ({
      ...prev,
      isAutoScoutActive: typeof active === "function" ? active(prev.isAutoScoutActive) : active,
    }));
  }, []);

  const setAutoScoutInterval = useCallback((sec: number) => {
    setState((prev) => ({ ...prev, autoScoutInterval: sec }));
  }, []);

  const recordRelayerCycleResult = useCallback(
    (params: { logs: string[]; tripped?: boolean; timeStr: string; event: BlockchainEvent }) => {
      setState((prev) => {
        const nextBreaker =
          params.tripped !== undefined ? prev.circuitBreakerActive || params.tripped : prev.circuitBreakerActive;
        return {
          ...prev,
          cycleCount: prev.cycleCount + 1,
          lastCycleTime: params.timeStr,
          relayerLogs: [...params.logs, ...prev.relayerLogs].slice(0, 40),
          circuitBreakerActive: nextBreaker,
          events: [params.event, ...prev.events].slice(0, 100),
        };
      });
    },
    []
  );

  const appendRelayerLog = useCallback((line: string) => {
    setState((prev) => ({
      ...prev,
      relayerLogs: [line, ...prev.relayerLogs].slice(0, 40),
    }));
  }, []);

  const rateLearningOutcome = useCallback(
    (id: string, feedback: LearningFeedback, note?: string) => {
      setLearningLog((prevLog) => {
        const prevEntry = prevLog.find((item) => item.id === id);
        const updatedLog = updateLearningEntryFeedback(prevLog, id, feedback, note);
        if (prevEntry && prevEntry.feedback !== feedback) {
          setState((prevState) => recalculateWarningThreshold(updatedLog, prevState));
        }
        return updatedLog;
      });
    },
    [recalculateWarningThreshold]
  );

  const clearLearningLog = useCallback(() => {
    const nowMs = Date.now();
    setLearningLog([]);
    clearLearningLogFromStorage();
    setState((prev) => ({
      ...prev,
      warningThresholdPct: BASELINE_WARNING_PCT,
      warningResetAt: nowMs,
      scanState: buildScanState(
        prev.netflowUSD,
        prev.whaleClusterCount,
        prev.thresholdUSD,
        prev.manualBreakerTripped,
        prev.circuitBreakerActive,
        nowMs,
        BASELINE_WARNING_PCT
      ),
      nansenSummary: buildNansenSummary(
        prev.netflowUSD,
        prev.whaleClusterCount,
        prev.nansenSummary.inflowUSD24h,
        prev.nansenSummary.outflowUSD24h,
        prev.nansenSummary,
        nowMs,
        BASELINE_WARNING_PCT
      ),
    }));
  }, []);

  const value: SimulationContextValue = {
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
    setMinUsdFilter,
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
    appendRelayerLog,
    rateLearningOutcome,
    clearLearningLog,
  };

  return <SimulationContext.Provider value={value}>{children}</SimulationContext.Provider>;
};

export function useSimulation(): SimulationContextValue {
  const ctx = useContext(SimulationContext);
  if (!ctx) {
    throw new Error("useSimulation must be used within a SimulationProvider");
  }
  return ctx;
}
