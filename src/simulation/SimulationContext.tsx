import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import {
  BlockchainEvent,
  NansenSignalEvent,
  OracleResult,
  SmartMoneyCategory,
} from "../types";
import {
  DerivedRiskMetrics,
  ExecutionMessage,
  LearningFeedback,
  PresetKey,
  RiskLearningEntry,
  SimulationState,
  VisionChainResult,
  appendLearningEntry,
  applyPresetAction,
  clearLearningLogFromStorage,
  computeLearningSummary,
  deriveRiskMetrics,
  executeSimulatedAcquisitionAction,
  loadLearningLogFromStorage,
  loadSimulationStateFromStorage,
  resetBreakerSafelyAction,
  saveLearningLogToStorage,
  saveSimulationStateToStorage,
  simulateNansenFlowEventAction,
  tripBreakerManuallyAction,
  updateFloorPriceAction,
  updateLearningEntryFeedback,
  updateTelemetryAction,
  LearningSummary,
} from "./edgescoutSimulation";

interface SimulationContextValue {
  state: SimulationState;
  metrics: DerivedRiskMetrics;
  learningLog: RiskLearningEntry[];
  learningSummary: LearningSummary;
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
    () => deriveRiskMetrics(state.netflowUSD, state.whaleClusterCount, state.thresholdUSD),
    [state.netflowUSD, state.whaleClusterCount, state.thresholdUSD]
  );

  const learningSummary = useMemo(() => computeLearningSummary(learningLog), [learningLog]);

  const applyPreset = useCallback((preset: PresetKey) => {
    setState((prev) => {
      const { nextState, learningEntry } = applyPresetAction(prev, preset);
      setLearningLog((prevLog) => appendLearningEntry(prevLog, learningEntry));
      return nextState;
    });
  }, []);

  const updateNetflowAndWhales = useCallback(
    (
      netflowUSD: number,
      whales: number,
      options: { isJitterTick?: boolean; recordLearning?: boolean } = {}
    ) => {
      setState((prev) => {
        const { nextState, learningEntry } = updateTelemetryAction(prev, netflowUSD, whales, {
          isJitterTick: options.isJitterTick,
        });
        if (options.recordLearning && learningEntry) {
          setLearningLog((prevLog) => appendLearningEntry(prevLog, learningEntry));
        }
        return nextState;
      });
    },
    []
  );

  const recordSliderOutcome = useCallback(() => {
    setState((prev) => {
      const { nextState, learningEntry } = updateTelemetryAction(
        prev,
        prev.netflowUSD,
        prev.whaleClusterCount,
        { isJitterTick: false }
      );
      if (learningEntry) {
        setLearningLog((prevLog) => appendLearningEntry(prevLog, learningEntry));
      }
      return nextState;
    });
  }, []);

  const simulateNansenEvent = useCallback((type: "inflow" | "outflow"): NansenSignalEvent => {
    let created!: NansenSignalEvent;
    setState((prev) => {
      const res = simulateNansenFlowEventAction(prev, type);
      created = res.createdEvent;
      setNewSignalFlash(created.id);
      setTimeout(() => {
        setNewSignalFlash((curr) => (curr === created.id ? null : curr));
      }, 3000);
      setLearningLog((prevLog) => appendLearningEntry(prevLog, res.learningEntry));
      return res.nextState;
    });
    return created;
  }, []);

  const tripBreakerManually = useCallback(() => {
    setState((prev) => {
      const { nextState, learningEntry } = tripBreakerManuallyAction(prev);
      if (learningEntry) {
        setLearningLog((prevLog) => appendLearningEntry(prevLog, learningEntry));
      }
      return nextState;
    });
  }, []);

  const resetBreakerSafely = useCallback((): boolean => {
    let cleared = false;
    setState((prev) => {
      const res = resetBreakerSafelyAction(prev);
      cleared = res.cleared;
      if (res.learningEntry) {
        setLearningLog((prevLog) => appendLearningEntry(prevLog, res.learningEntry!));
      }
      return res.nextState;
    });
    return cleared;
  }, []);

  const setFloorPrice = useCallback(
    (floorEth: number, options: { recordLearning?: boolean } = {}) => {
      setState((prev) => {
        const { nextState, learningEntry } = updateFloorPriceAction(prev, floorEth, {
          recordLearning: options.recordLearning,
        });
        if (options.recordLearning && learningEntry) {
          setLearningLog((prevLog) => appendLearningEntry(prevLog, learningEntry));
        }
        return nextState;
      });
    },
    []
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
      setLearningLog((prev) => updateLearningEntryFeedback(prev, id, feedback, note));
    },
    []
  );

  const clearLearningLog = useCallback(() => {
    setLearningLog([]);
    clearLearningLogFromStorage();
  }, []);

  const value: SimulationContextValue = {
    state,
    metrics,
    learningLog,
    learningSummary,
    newSignalFlash,
    applyPreset,
    updateNetflowAndWhales,
    recordSliderOutcome,
    simulateNansenEvent,
    tripBreakerManually,
    resetBreakerSafely,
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
