import test from "node:test";
import assert from "node:assert/strict";
import {
  INFLOW_SWEEP_ACTORS,
  NETFLOW_SLIDER_STEP,
  THRESHOLD_USD,
  WHALE_DUMP_ACTORS,
  WHALE_TRIGGER_LIMIT,
  appendLearningEntry,
  applyPresetAction,
  clearLearningLogFromStorage,
  computeLearningSummary,
  createDefaultSimulationState,
  deriveRiskMetrics,
  executeSimulatedAcquisitionAction,
  formatBreakerReason,
  formatSignedUSD,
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
  type StorageLike,
} from "../src/simulation/edgescoutSimulation.ts";

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
  };
}

test("1. Presets atomically update telemetry and clear a latched breaker on Safe and Warning", () => {
  const initial = createDefaultSimulationState(1_700_000_000_000);
  assert.equal(initial.circuitBreakerActive, true);
  assert.equal(initial.netflowUSD, -142500);
  assert.equal(initial.whaleClusterCount, 3);

  // Safe preset clears latched breaker and updates Nansen summary + scan state atomically
  const { nextState: safeState, learningEntry: safeLog } = applyPresetAction(
    initial,
    "safe",
    1_700_000_005_000
  );
  assert.equal(safeState.netflowUSD, -8000);
  assert.equal(safeState.whaleClusterCount, 1);
  assert.equal(safeState.circuitBreakerActive, false);
  assert.equal(safeState.manualBreakerTripped, false);
  assert.equal(safeState.scanState.circuitBreakerTripped, false);
  assert.equal(safeState.nansenSummary.netflowUSD24h, -8000);
  assert.equal(safeState.nansenSummary.whaleClusterCount, 1);
  assert.equal(safeState.nansenSummary.signalStrength, "NEUTRAL");
  assert.equal(safeLog.actualOutcome.breakerState, "OPERATIONAL");
  assert.equal(safeLog.actualOutcome.buyEnabled, true);

  // Manual trip from Safe latches breaker while keeping Safe flow metrics
  const { nextState: manualTripped } = tripBreakerManuallyAction(safeState, 1_700_000_010_000);
  assert.equal(manualTripped.circuitBreakerActive, true);
  assert.equal(manualTripped.manualBreakerTripped, true);
  assert.equal(manualTripped.netflowUSD, -8000);

  // Warning preset also atomically clears a latched breaker (manual or threshold)
  const { nextState: warnState } = applyPresetAction(manualTripped, "warning", 1_700_000_015_000);
  assert.equal(warnState.netflowUSD, -21500);
  assert.equal(warnState.whaleClusterCount, 2);
  assert.equal(warnState.circuitBreakerActive, false);
  assert.equal(warnState.manualBreakerTripped, false);
  assert.equal(warnState.nansenSummary.signalStrength, "WARNING_OUTFLOW");

  // Breach preset trips and locks everything
  const { nextState: breachState } = applyPresetAction(warnState, "breach", 1_700_000_020_000);
  assert.equal(breachState.netflowUSD, -142500);
  assert.equal(breachState.whaleClusterCount, 3);
  assert.equal(breachState.circuitBreakerActive, true);
  assert.equal(breachState.nansenSummary.signalStrength, "CRITICAL_DUMP");
});

test("1b. Reset Breaker refuses reset while breach conditions remain and succeeds when safe", () => {
  const breach = createDefaultSimulationState(1_700_000_000_000);
  const blockedReset = resetBreakerSafelyAction(breach, 1_700_000_001_000);
  assert.equal(blockedReset.cleared, false);
  assert.equal(blockedReset.nextState.circuitBreakerActive, true);
  assert.ok(blockedReset.nextState.breakerBlockedReason);
  assert.match(blockedReset.nextState.breakerBlockedReason!, /exceeds \$25,000 limit/i);
  assert.equal(blockedReset.learningEntry?.actualOutcome.breakerState, "RESET_BLOCKED");

  // Slide telemetry back to safe range while breaker remains latched, then reset succeeds
  const { nextState: recoveredTelemetry } = updateTelemetryAction(
    blockedReset.nextState,
    -5000,
    1,
    { nowMs: 1_700_000_002_000 }
  );
  assert.equal(recoveredTelemetry.circuitBreakerActive, true);

  const allowedReset = resetBreakerSafelyAction(recoveredTelemetry, 1_700_000_003_000);
  assert.equal(allowedReset.cleared, true);
  assert.equal(allowedReset.nextState.circuitBreakerActive, false);
  assert.equal(allowedReset.nextState.breakerBlockedReason, null);
  assert.equal(allowedReset.learningEntry?.actualOutcome.breakerState, "OPERATIONAL");
});

test("2. Buy at 80% Ceiling and Test Overpriced Bid are both blocked when contract is LOCKED", () => {
  const lockedState = createDefaultSimulationState();
  assert.equal(lockedState.circuitBreakerActive, true);

  const buyWhileLocked = executeSimulatedAcquisitionAction(
    lockedState,
    lockedState.contractTargetPriceEth
  );
  assert.equal(buyWhileLocked.executed, false);
  assert.equal(buyWhileLocked.nextState.acquisitionCompleted, false);
  assert.match(buyWhileLocked.nextState.executionMessage!.text, /Circuit Breaker/i);

  const overpricedWhileLocked = executeSimulatedAcquisitionAction(
    lockedState,
    lockedState.contractTargetPriceEth + 0.5
  );
  assert.equal(overpricedWhileLocked.executed, false);
  assert.match(overpricedWhileLocked.nextState.executionMessage!.text, /Circuit Breaker/i);

  // Switch to Safe preset -> operational -> overpriced reverts for price, valid buy succeeds
  const { nextState: safeState } = applyPresetAction(lockedState, "safe");
  const overpricedOperational = executeSimulatedAcquisitionAction(
    safeState,
    safeState.contractTargetPriceEth + 0.5
  );
  assert.equal(overpricedOperational.executed, false);
  assert.match(overpricedOperational.nextState.executionMessage!.text, /exceeds 80% valuation ceiling/i);

  const validBuy = executeSimulatedAcquisitionAction(
    safeState,
    safeState.contractTargetPriceEth
  );
  assert.equal(validBuy.executed, true);
  assert.equal(validBuy.nextState.acquisitionCompleted, true);
  assert.equal(validBuy.emittedEvent?.eventName, "AcquisitionExecuted");
});

test("3. Single source of truth figures, uncapped percent, negative buffer, and signed USD formatting", () => {
  assert.equal(formatSignedUSD(-73406), "-$73,406");
  assert.equal(formatSignedUSD(-117500, { plusForPositive: false }), "-$117,500");
  assert.equal(formatSignedUSD(12500), "+$12,500");
  assert.equal(formatSignedUSD(0), "$0");

  const breachMetrics = deriveRiskMetrics(-142500, 3, THRESHOLD_USD);
  assert.equal(breachMetrics.percentUsed, 570);
  assert.equal(breachMetrics.safetyBuffer, -117500);
  assert.equal(breachMetrics.dumpAlertActive, true);
  assert.equal(breachMetrics.predictedRisk, "CRITICAL");

  const warningMetrics = deriveRiskMetrics(-21500, 2, THRESHOLD_USD);
  assert.equal(warningMetrics.percentUsed, 86);
  assert.equal(warningMetrics.safetyBuffer, 3500);
  assert.equal(warningMetrics.dumpAlertActive, false);
  assert.equal(warningMetrics.predictedRisk, "WARNING");

  const safeMetrics = deriveRiskMetrics(-8000, 1, THRESHOLD_USD);
  assert.equal(safeMetrics.percentUsed, 32);
  assert.equal(safeMetrics.safetyBuffer, 17000);
  assert.equal(safeMetrics.dumpAlertActive, false);
  assert.equal(safeMetrics.predictedRisk, "SAFE");

  // Positive inflows use 0% limit used and full $25,000 buffer without triggering outflow breach
  const inflowMetrics = deriveRiskMetrics(35000, 1, THRESHOLD_USD);
  assert.equal(inflowMetrics.percentUsed, 0);
  assert.equal(inflowMetrics.safetyBuffer, 25000);
  assert.equal(inflowMetrics.isBreached, false);

  // Slider step alignment holds for presets & sweeps/dumps
  assert.equal(Math.abs(-8000) % NETFLOW_SLIDER_STEP, 0);
  assert.equal(Math.abs(-21500) % NETFLOW_SLIDER_STEP, 0);
  assert.equal(Math.abs(-142500) % NETFLOW_SLIDER_STEP, 0);
});

test("4. Simulation state persists cleanly across save/load including pauses, filters, floor, and feeds", () => {
  const storage = createMemoryStorage();
  const base = createDefaultSimulationState();
  const { nextState: safeState } = applyPresetAction(base, "safe");
  const { nextState: floorShifted } = updateFloorPriceAction(safeState, 3.85, {
    recordLearning: true,
  });

  const customized = {
    ...floorShifted,
    riskRadarStreaming: false,
    nansenSubscribed: false,
    floorChartStreaming: false,
    categoryFilter: "smart_dex" as const,
    typeFilter: "inflow" as const,
  };

  saveSimulationStateToStorage(customized, storage);
  const restored = loadSimulationStateFromStorage(storage);

  assert.equal(restored.netflowUSD, -8000);
  assert.equal(restored.whaleClusterCount, 1);
  assert.equal(restored.circuitBreakerActive, false);
  assert.equal(restored.floorPriceEth, 3.85);
  assert.equal(restored.riskRadarStreaming, false);
  assert.equal(restored.nansenSubscribed, false);
  assert.equal(restored.floorChartStreaming, false);
  assert.equal(restored.categoryFilter, "smart_dex");
  assert.equal(restored.typeFilter, "inflow");
  assert.equal(restored.nansenEvents.length, customized.nansenEvents.length);
  assert.equal(restored.events.length, customized.events.length);
});

test("5. Paired labels/categories and accurate positive-magnitude CircuitBreakerTripped reasons", () => {
  const base = createDefaultSimulationState();
  const { nextState: safe } = applyPresetAction(base, "safe");

  // Index 0 in INFLOW_SWEEP_ACTORS is Top 1% Smart DEX Arbitrageur
  assert.equal(INFLOW_SWEEP_ACTORS[0].label, "Top 1% Smart DEX Arbitrageur");
  assert.equal(INFLOW_SWEEP_ACTORS[0].category, "smart_dex");

  const sweepResult = simulateNansenFlowEventAction(safe, "inflow", {
    actorIndex: 0,
    amountEth: 10,
  });
  assert.equal(sweepResult.createdEvent.walletLabel, "Top 1% Smart DEX Arbitrageur");
  assert.equal(sweepResult.createdEvent.category, "smart_dex");
  assert.equal(sweepResult.createdEvent.type, "inflow");
  assert.equal(sweepResult.nextState.netflowUSD % NETFLOW_SLIDER_STEP, 0);

  // Every -Whale Dump actor must be category 'whale' and whale label
  for (let i = 0; i < WHALE_DUMP_ACTORS.length; i++) {
    const dumpRes = simulateNansenFlowEventAction(safe, "outflow", {
      actorIndex: i,
      amountEth: 15,
    });
    assert.equal(dumpRes.createdEvent.category, "whale");
    assert.equal(dumpRes.createdEvent.type, "outflow");
    assert.equal(dumpRes.createdEvent.action, "SELL");
    assert.match(dumpRes.createdEvent.walletLabel, /Whale/i);
  }

  // Breaker reasons
  const breachReason = formatBreakerReason(-142500, 3, THRESHOLD_USD, false);
  assert.equal(
    breachReason,
    "Outflow $142,500 exceeds $25,000 limit and Whale deposits 3 >= 3"
  );

  const manualReason = formatBreakerReason(-8000, 1, THRESHOLD_USD, true);
  assert.equal(manualReason, "Manual Emergency Interlock Triggered by SCAN Node Relayer");
  assert.equal(manualReason.includes("(-8000 USD) >"), false);
});

test("6. Learning log records outcomes, rates accuracy by scenario, persists to localStorage, and leaves thresholds unchanged", () => {
  const storage = createMemoryStorage();
  const base = createDefaultSimulationState();
  const { nextState: s1, learningEntry: e1 } = applyPresetAction(base, "safe");
  const { nextState: s2, learningEntry: e2 } = applyPresetAction(s1, "breach");
  const { learningEntry: e3 } = updateFloorPriceAction(s2, 3.1, { recordLearning: true });

  let log = appendLearningEntry([], e1);
  log = appendLearningEntry(log, e2);
  log = appendLearningEntry(log, e3!);

  log = updateLearningEntryFeedback(log, e1.id, "accurate", "Safe cleared latch properly");
  log = updateLearningEntryFeedback(log, e2.id, "inaccurate", "Test discrepancy note");

  saveLearningLogToStorage(log, storage);
  const loaded = loadLearningLogFromStorage(storage);
  assert.equal(loaded.length, 3);
  assert.equal(loaded.find((x) => x.id === e1.id)?.note, "Safe cleared latch properly");

  const summary = computeLearningSummary(loaded);
  assert.equal(summary.total, 3);
  assert.equal(summary.rated, 2);
  assert.equal(summary.accurate, 1);
  assert.equal(summary.inaccurate, 1);
  assert.equal(summary.accuracyPct, 50);

  const safeStat = summary.byScenario.find((s) => s.scenario === "preset_safe");
  assert.equal(safeStat?.accuracyPct, 100);

  clearLearningLogFromStorage(storage);
  assert.equal(loadLearningLogFromStorage(storage).length, 0);

  // Constants remain completely unchanged
  assert.equal(THRESHOLD_USD, 25000);
  assert.equal(WHALE_TRIGGER_LIMIT, 3);
});
