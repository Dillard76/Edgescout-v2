import test from "node:test";
import assert from "node:assert/strict";
import {
  BASELINE_WARNING_PCT,
  INFLOW_SWEEP_ACTORS,
  LEARNING_LOG_STORAGE_KEY,
  MAX_ADAPT_STEP_PCT,
  MAX_WARNING_PCT,
  MIN_SCORED_FOR_ADAPTATION,
  MIN_WARNING_PCT,
  NETFLOW_SLIDER_STEP,
  SEVEN_DAYS_MS,
  SIM_STORAGE_VERSION,
  THRESHOLD_USD,
  WHALE_DUMP_ACTORS,
  WHALE_TRIGGER_LIMIT,
  appendLearningEntry,
  applyPresetAction,
  clearLearningLogFromStorage,
  computeAdaptiveWarningState,
  computeCalibratedConfidence,
  computeEntryBrierAndScore,
  computeLearningSummary,
  computeWeeklyScorecard,
  createDefaultSimulationState,
  createLearningEntry,
  deriveRiskMetrics,
  executeSimulatedAcquisitionAction,
  formatAppliedAdaptiveWarningState,
  formatBreakerReason,
  formatSignedUSD,
  loadLearningLogFromStorage,
  loadSimulationStateFromStorage,
  migrateLegacyLearningEntry,
  resetBreakerSafelyAction,
  resolvePendingFromNextStep,
  saveLearningLogToStorage,
  saveSimulationStateToStorage,
  simulateNansenFlowEventAction,
  tripBreakerManuallyAction,
  updateFloorPriceAction,
  updateLearningEntryFeedback,
  updateTelemetryAction,
  type RiskLearningEntry,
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

test("7. Prediction scoring: pending excluded from accuracy/Brier and known Brier/Prediction Score math verified", () => {
  // Pending entries must return null scores and not count as misses
  const pendingScore = computeEntryBrierAndScore("WARNING", 0.75, "pending");
  assert.equal(pendingScore.brierScore, null);
  assert.equal(pendingScore.predictionScore, null);

  // Known elevated prediction confirmed: p = 0.80, actualAdverse = 1 => Brier = (0.8 - 1)^2 = 0.04, Score = 0.96
  const confirmedWarn = computeEntryBrierAndScore("WARNING", 0.8, "confirmed");
  assert.equal(confirmedWarn.brierScore, 0.04);
  assert.equal(confirmedWarn.predictionScore, 0.96);

  // Known elevated prediction NOT confirmed (false alarm): p = 0.70, actualAdverse = 0 => Brier = 0.49, Score = 0.51
  const falseAlarmWarn = computeEntryBrierAndScore("WARNING", 0.7, "not_confirmed");
  assert.equal(falseAlarmWarn.brierScore, 0.49);
  assert.equal(falseAlarmWarn.predictionScore, 0.51);

  // Known SAFE prediction confirmed: p = 0.10, actualAdverse = 0 => Brier = 0.01, Score = 0.99
  const confirmedSafe = computeEntryBrierAndScore("SAFE", 0.1, "confirmed");
  assert.equal(confirmedSafe.brierScore, 0.01);
  assert.equal(confirmedSafe.predictionScore, 0.99);

  // Log with 2 confirmed, 1 false-alarm warning, and 3 pending entries
  const now = 1_700_000_000_000;
  const warnMetrics = deriveRiskMetrics(-21500, 2, THRESHOLD_USD, BASELINE_WARNING_PCT);
  const safeMetrics = deriveRiskMetrics(-8000, 1, THRESHOLD_USD, BASELINE_WARNING_PCT);

  const eConfirmedWarn: RiskLearningEntry = {
    ...createLearningEntry({
      nowMs: now - 5000,
      scenario: "preset_warning",
      actionLabel: "Warn 1",
      netflowUSD: -21500,
      whaleClusterCount: 2,
      metrics: { ...warnMetrics, predictedProbability: 0.8 },
      breakerState: "OPERATIONAL",
      buyEnabled: true,
      reason: "warn",
      feedback: "accurate",
    }),
  };
  const eFalseAlarm: RiskLearningEntry = {
    ...createLearningEntry({
      nowMs: now - 4000,
      scenario: "preset_warning",
      actionLabel: "Warn False Alarm",
      netflowUSD: -21500,
      whaleClusterCount: 2,
      metrics: { ...warnMetrics, predictedProbability: 0.7 },
      breakerState: "OPERATIONAL",
      buyEnabled: true,
      reason: "warn",
      feedback: "inaccurate",
    }),
  };
  const eConfirmedSafe: RiskLearningEntry = {
    ...createLearningEntry({
      nowMs: now - 3000,
      scenario: "preset_safe",
      actionLabel: "Safe Confirmed",
      netflowUSD: -8000,
      whaleClusterCount: 1,
      metrics: { ...safeMetrics, predictedProbability: 0.1 },
      breakerState: "OPERATIONAL",
      buyEnabled: true,
      reason: "safe",
      feedback: "accurate",
    }),
  };
  const ePending1 = createLearningEntry({
    nowMs: now - 2000,
    scenario: "preset_warning",
    actionLabel: "Pending Warn 1",
    netflowUSD: -21500,
    whaleClusterCount: 2,
    metrics: warnMetrics,
    breakerState: "OPERATIONAL",
    buyEnabled: true,
    reason: "pending",
  });
  const ePending2 = createLearningEntry({
    nowMs: now - 1000,
    scenario: "preset_safe",
    actionLabel: "Pending Safe 2",
    netflowUSD: -8000,
    whaleClusterCount: 1,
    metrics: safeMetrics,
    breakerState: "OPERATIONAL",
    buyEnabled: true,
    reason: "pending",
  });

  const summary = computeLearningSummary([
    ePending2,
    ePending1,
    eConfirmedSafe,
    eFalseAlarm,
    eConfirmedWarn,
  ]);

  assert.equal(summary.total, 5);
  assert.equal(summary.scoredCount, 3);
  assert.equal(summary.pendingCount, 2);
  assert.equal(summary.confirmedCount, 2);
  assert.equal(summary.notConfirmedCount, 1);
  // Hit rate across 3 scored entries = 2/3 => 67% (pending NOT counted as misses)
  assert.equal(summary.hitRatePct, 67);
  // False alarm rate across 2 elevated scored warnings = 1/2 => 50%
  assert.equal(summary.falseAlarmCount, 1);
  assert.equal(summary.falseAlarmRatePct, 50);
  // Mean Brier = (0.04 + 0.49 + 0.01) / 3 = 0.54 / 3 = 0.18
  assert.equal(summary.avgBrierScore, 0.18);
  assert.equal(summary.avgPredictionScore, 0.82);
});

test("8. Continuous simulation steps deterministically resolve pending predictions without weakening feedback", () => {
  const base = createDefaultSimulationState(1_700_000_000_000);
  const { nextState: warnState, learningEntry: warnEntry } = applyPresetAction(
    base,
    "warning",
    1_700_000_001_000
  );
  assert.equal(warnEntry.outcome, "pending");

  // Subsequent whale dump pushes warning into full breach => resolves previous warning as confirmed
  const dumpRes = simulateNansenFlowEventAction(warnState, "outflow", {
    actorIndex: 0,
    amountEth: 20,
    nowMs: 1_700_000_002_000,
    existingLog: [warnEntry],
  });
  const dumpMetrics = deriveRiskMetrics(
    dumpRes.nextState.netflowUSD,
    dumpRes.nextState.whaleClusterCount,
    dumpRes.nextState.thresholdUSD,
    dumpRes.nextState.warningThresholdPct
  );
  const resolvedAfterDump = resolvePendingFromNextStep(
    [warnEntry],
    "whale_dump",
    dumpMetrics,
    dumpRes.nextState
  );
  assert.equal(resolvedAfterDump[0].outcome, "confirmed");
  assert.ok(resolvedAfterDump[0].brierScore !== null);

  // Alternatively, if an inflow sweep clears Warning back to Safe without tripping, mark warning not_confirmed (false alarm)
  const sweepRes = simulateNansenFlowEventAction(warnState, "inflow", {
    actorIndex: 0,
    amountEth: 10,
    nowMs: 1_700_000_003_000,
  });
  // Drop whales to 1 too via slider to represent full recovery to SAFE
  const { nextState: recoveredSafe } = updateTelemetryAction(sweepRes.nextState, 5000, 1);
  const safeMetrics = deriveRiskMetrics(recoveredSafe.netflowUSD, recoveredSafe.whaleClusterCount);
  const resolvedAfterSweep = resolvePendingFromNextStep(
    [warnEntry],
    "inflow_sweep",
    safeMetrics,
    recoveredSafe
  );
  assert.equal(resolvedAfterSweep[0].outcome, "not_confirmed");
});

test("9. Adaptive warning threshold requires minimum sample, moves in bounded steps, clamps to [55, 85], drives warning state, and leaves hard breaker unchanged", () => {
  const now = 1_700_000_000_000;
  const warnMetrics = deriveRiskMetrics(-21500, 2, THRESHOLD_USD, BASELINE_WARNING_PCT);

  const makeScoredEntry = (
    idx: number,
    risk: "SAFE" | "WARNING",
    feedback: "accurate" | "inaccurate"
  ): RiskLearningEntry => {
    const m = deriveRiskMetrics(
      risk === "WARNING" ? -21500 : -8000,
      risk === "WARNING" ? 2 : 1,
      THRESHOLD_USD,
      BASELINE_WARNING_PCT
    );
    return createLearningEntry({
      nowMs: now - idx * 1000,
      scenario: risk === "WARNING" ? "preset_warning" : "preset_safe",
      actionLabel: `Entry ${idx}`,
      netflowUSD: m.netflowUSD,
      whaleClusterCount: m.whaleClusterCount,
      metrics: m,
      breakerState: "OPERATIONAL",
      buyEnabled: true,
      reason: "test",
      feedback,
    });
  };

  // Below MIN_SCORED_FOR_ADAPTATION (4 < 5): stays pinned at baseline 70%
  const fourFalseAlarms = Array.from({ length: MIN_SCORED_FOR_ADAPTATION - 1 }, (_, i) =>
    makeScoredEntry(i + 1, "WARNING", "inaccurate")
  );
  const belowMinState = computeAdaptiveWarningState(fourFalseAlarms, BASELINE_WARNING_PCT, 0);
  assert.equal(belowMinState.warningThresholdPct, BASELINE_WARNING_PCT);
  assert.equal(belowMinState.isAdapted, false);

  // At 5+ false-alarm warnings: moves UP (+2 max step per evaluation) toward ceiling MAX_WARNING_PCT (85%)
  const tenFalseAlarms = Array.from({ length: 10 }, (_, i) =>
    makeScoredEntry(i + 1, "WARNING", "inaccurate")
  );
  const step1Up = computeAdaptiveWarningState(tenFalseAlarms, BASELINE_WARNING_PCT, 0);
  assert.equal(step1Up.warningThresholdPct, BASELINE_WARNING_PCT + MAX_ADAPT_STEP_PCT); // 72%
  assert.equal(step1Up.isAdapted, true);

  // Repeated steps approach 85% and clamp strictly at MAX_WARNING_PCT (85%)
  let pctUp = BASELINE_WARNING_PCT;
  for (let i = 0; i < 12; i++) {
    const res = computeAdaptiveWarningState(tenFalseAlarms, pctUp, 0);
    assert.ok(res.warningThresholdPct - pctUp <= MAX_ADAPT_STEP_PCT);
    pctUp = res.warningThresholdPct;
  }
  assert.equal(pctUp, MAX_WARNING_PCT);

  // Missed SAFE risks & confirmed elevated warnings move DOWN in bounded <=2 pt steps toward MIN_WARNING_PCT (55%)
  const tenMissedSafe = Array.from({ length: 10 }, (_, i) =>
    makeScoredEntry(i + 1, "SAFE", "inaccurate")
  );
  const step1Down = computeAdaptiveWarningState(tenMissedSafe, BASELINE_WARNING_PCT, 0);
  assert.equal(step1Down.warningThresholdPct, BASELINE_WARNING_PCT - MAX_ADAPT_STEP_PCT); // 68%

  let pctDown = BASELINE_WARNING_PCT;
  for (let i = 0; i < 12; i++) {
    const res = computeAdaptiveWarningState(tenMissedSafe, pctDown, 0);
    assert.ok(pctDown - res.warningThresholdPct <= MAX_ADAPT_STEP_PCT);
    pctDown = res.warningThresholdPct;
  }
  assert.equal(pctDown, MIN_WARNING_PCT);

  // Adapted warning threshold genuinely drives Risk Radar warning status
  // At -$19,000 outflow (76% of $25k) & 1 whale:
  // - Baseline 70% => WARNING
  // - Relaxed 80% => SAFE
  assert.equal(deriveRiskMetrics(-19000, 1, THRESHOLD_USD, 70).predictedRisk, "WARNING");
  assert.equal(deriveRiskMetrics(-19000, 1, THRESHOLD_USD, 80).predictedRisk, "SAFE");
  // At -$16,000 outflow (64% of $25k) & 1 whale:
  // - Baseline 70% => SAFE
  // - Tightened 60% => WARNING
  assert.equal(deriveRiskMetrics(-16000, 1, THRESHOLD_USD, 70).predictedRisk, "SAFE");
  assert.equal(deriveRiskMetrics(-16000, 1, THRESHOLD_USD, 60).predictedRisk, "WARNING");

  // Hard circuit breaker safety threshold ($25k outflow / 3 whales) NEVER changes even at MIN or MAX warning %
  const breachAtMinWarn = deriveRiskMetrics(-25100, 1, THRESHOLD_USD, MIN_WARNING_PCT);
  const breachAtMaxWarn = deriveRiskMetrics(-25100, 1, THRESHOLD_USD, MAX_WARNING_PCT);
  const safeAtMinWarn = deriveRiskMetrics(-24500, 1, THRESHOLD_USD, MIN_WARNING_PCT);
  assert.equal(breachAtMinWarn.isBreached, true);
  assert.equal(breachAtMaxWarn.isBreached, true);
  assert.equal(safeAtMinWarn.isBreached, false);

  // Even when warning threshold is 85%, Breach preset STILL trips breaker normally
  const base = {
    ...createDefaultSimulationState(now),
    warningThresholdPct: MAX_WARNING_PCT,
    circuitBreakerActive: false,
  };
  const { nextState: tripped } = applyPresetAction(base, "breach", now + 1000, tenFalseAlarms);
  assert.equal(tripped.circuitBreakerActive, true);
  assert.equal(THRESHOLD_USD, 25000);
  assert.equal(warnMetrics.thresholdUSD, 25000);
});

test("10. Confidence calibration is limited/low with insufficient history and rises with accurate mature samples", () => {
  const now = 1_700_000_000_000;
  const safeMetrics = deriveRiskMetrics(-8000, 1, THRESHOLD_USD, BASELINE_WARNING_PCT);

  // No scored history -> insufficientData = true, Low confidence capped <= 42%
  const emptyLog: RiskLearningEntry[] = [];
  const emptySummary = computeLearningSummary(emptyLog);
  const emptyWeekly = computeWeeklyScorecard(emptyLog, BASELINE_WARNING_PCT, BASELINE_WARNING_PCT, now);
  const lowConf = computeCalibratedConfidence({
    metrics: safeMetrics,
    learningSummary: emptySummary,
    weeklyScorecard: emptyWeekly,
  });
  assert.equal(lowConf.insufficientData, true);
  assert.equal(lowConf.level, "Low");
  assert.ok(lowConf.confidencePct <= 42);
  assert.match(lowConf.label, /Limited History/i);

  // Large accurate low-Brier sample in current 7d window => confidence rises into High tier
  const accurateEntries: RiskLearningEntry[] = Array.from({ length: 12 }, (_, i) =>
    createLearningEntry({
      nowMs: now - (i + 1) * 60_000,
      scenario: "preset_safe",
      actionLabel: `Confirmed Safe ${i}`,
      netflowUSD: -8000,
      whaleClusterCount: 1,
      metrics: { ...safeMetrics, predictedProbability: 0.08 },
      breakerState: "OPERATIONAL",
      buyEnabled: true,
      reason: "safe",
      feedback: "accurate",
    })
  );
  const richSummary = computeLearningSummary(accurateEntries);
  const richWeekly = computeWeeklyScorecard(
    accurateEntries,
    BASELINE_WARNING_PCT,
    BASELINE_WARNING_PCT,
    now
  );
  const highConf = computeCalibratedConfidence({
    metrics: safeMetrics,
    learningSummary: richSummary,
    weeklyScorecard: richWeekly,
  });
  assert.equal(highConf.insufficientData, false);
  assert.equal(highConf.level, "High");
  assert.ok(highConf.confidencePct >= 75);
});

test("11. Weekly Risk Radar Score excludes entries older than 7 days and handles prior-week trend properly", () => {
  const now = 1_700_000_000_000;
  const safeMetrics = deriveRiskMetrics(-8000, 1, THRESHOLD_USD, BASELINE_WARNING_PCT);

  const mkEntry = (daysAgo: number, feedback: "accurate" | "inaccurate"): RiskLearningEntry =>
    createLearningEntry({
      nowMs: now - Math.round(daysAgo * 24 * 60 * 60 * 1000),
      scenario: "preset_safe",
      actionLabel: `Day -${daysAgo}`,
      netflowUSD: -8000,
      whaleClusterCount: 1,
      metrics: safeMetrics,
      breakerState: "OPERATIONAL",
      buyEnabled: true,
      reason: "test",
      feedback,
    });

  const currentOnly = [
    mkEntry(1, "accurate"),
    mkEntry(2, "accurate"),
    mkEntry(5, "inaccurate"),
    // Older than 7d & older than 14d (must be excluded from current 7d metrics & from prior 7-14d window if >14d)
    mkEntry(20, "inaccurate"),
  ];

  const cardNoPrior = computeWeeklyScorecard(
    currentOnly,
    BASELINE_WARNING_PCT,
    BASELINE_WARNING_PCT,
    now
  );
  assert.equal(cardNoPrior.predictionsCount, 3);
  assert.equal(cardNoPrior.scoredCount, 3);
  assert.equal(cardNoPrior.accuracyPct, 67);
  assert.equal(cardNoPrior.priorWeekScoredCount, 0);
  assert.equal(cardNoPrior.trendDirection, "insufficient");
  assert.equal(cardNoPrior.trendLabel, "not enough prior-week data");

  // Full log still keeps all 4 entries including > 7d
  assert.equal(computeLearningSummary(currentOnly).total, 4);

  // Adding prior-week (days 8..12) lower accuracy produces an Improving trend
  const withPrior = [
    ...currentOnly,
    mkEntry(9, "inaccurate"),
    mkEntry(10, "inaccurate"),
    mkEntry(11, "accurate"),
  ];
  const cardWithPrior = computeWeeklyScorecard(withPrior, 72, BASELINE_WARNING_PCT, now);
  assert.equal(cardWithPrior.predictionsCount, 3);
  assert.equal(cardWithPrior.priorWeekPredictionsCount, 3);
  assert.equal(cardWithPrior.priorWeekAccuracyPct, 33);
  assert.equal(cardWithPrior.trendDirection, "improving");
  assert.equal(cardWithPrior.trendDeltaPts, 34);
  assert.equal(cardWithPrior.warningThresholdPct, 72);
  assert.ok(SEVEN_DAYS_MS > 0);
});

test("12. Persisted adaptive warning threshold & confidence round-trip cleanly and legacy v1 log entries migrate safely", () => {
  const storage = createMemoryStorage();
  const base = createDefaultSimulationState(1_700_000_000_000);
  const adapted = {
    ...base,
    warningThresholdPct: 76,
    warningResetAt: 1_699_999_000_000,
  };
  saveSimulationStateToStorage(adapted, storage);
  const loadedState = loadSimulationStateFromStorage(storage);
  assert.equal(loadedState.warningThresholdPct, 76);
  assert.equal(loadedState.warningResetAt, 1_699_999_000_000);
  assert.equal(loadedState.scanState.netflowUSD, -142500);

  // Simulate pre-upgrade v1 stored log entry missing predictedProbability, brierScore, outcome, confidencePct
  const legacyRaw = {
    id: "legacy-1",
    createdAt: 1_700_000_000_000,
    timestamp: "12:01:00 PM",
    scenario: "preset_warning",
    actionLabel: "Preset: Warning (-$21.5k, 2 whales)",
    inputs: {
      netflowUSD: -21500,
      percentOfLimit: 86,
      whaleClusterCount: 2,
      bias: "WARNING_OUTFLOW",
    },
    predictedRisk: "WARNING",
    predictedBias: "WARNING_OUTFLOW",
    actualOutcome: {
      breakerState: "OPERATIONAL",
      bufferUSD: 3500,
      percentUsed: 86,
      buyEnabled: true,
      reason: "test",
    },
    feedback: "accurate",
    note: "legacy rated helpful",
  };

  storage.setItem(
    LEARNING_LOG_STORAGE_KEY,
    JSON.stringify({ version: SIM_STORAGE_VERSION, entries: [legacyRaw] })
  );

  const migrated = loadLearningLogFromStorage(storage);
  assert.equal(migrated.length, 1);
  assert.equal(migrated[0].outcome, "confirmed");
  assert.ok(migrated[0].predictedProbability > 0.5);
  assert.ok(migrated[0].brierScore !== null);
  assert.ok(migrated[0].predictionScore !== null);
  assert.equal(migrated[0].confidencePct, 32);

  // Also test direct migrateLegacyLearningEntry on unrated legacy entry -> pending with null brier
  const unratedMigrated = migrateLegacyLearningEntry({ ...legacyRaw, feedback: null });
  assert.equal(unratedMigrated.outcome, "pending");
  assert.equal(unratedMigrated.brierScore, null);
});

test("13. Regression: 5 scored (4 false alarms + 1 confirmed safe) steps baseline 70% -> 72% ($18,000) consistently across applied state, scorecard, metrics, and explanation", () => {
  const now = 1_700_000_000_000;
  let simState = createDefaultSimulationState(now);
  let log: RiskLearningEntry[] = [];

  // Record 1 Safe and 4 Warning predictions starting from baseline 70%
  const safeRun = applyPresetAction(simState, "safe", now + 1000, log);
  simState = safeRun.nextState;
  log = appendLearningEntry(log, safeRun.learningEntry);

  const warnIds: string[] = [];
  for (let i = 0; i < 4; i++) {
    const warnRun = applyPresetAction(simState, "warning", now + 2000 + i * 1000, log);
    simState = warnRun.nextState;
    log = appendLearningEntry(log, warnRun.learningEntry);
    warnIds.push(warnRun.learningEntry.id);
  }

  // Score the 5 predictions: 1 Safe = Helpful/Accurate, 4 Warning = Not Helpful (false alarms)
  log = updateLearningEntryFeedback(log, safeRun.learningEntry.id, "accurate");
  for (const wid of warnIds) {
    log = updateLearningEntryFeedback(log, wid, "inaccurate");
  }

  // 1. Recalibration from baseline 70% advances by max step +2 pts => 72% ($18,000)
  const stepped = computeAdaptiveWarningState(log, simState.warningThresholdPct, 0, THRESHOLD_USD);
  assert.equal(stepped.warningThresholdPct, 72);
  assert.equal(stepped.warningThresholdUSD, 18000);
  assert.equal(stepped.adjustmentPts, 2);

  // Apply that threshold to simulation state (as SimulationContext does)
  const appliedState = { ...simState, warningThresholdPct: stepped.warningThresholdPct };

  // 2. Single source of truth: metrics, weeklyScorecard, and formatAppliedAdaptiveWarningState MUST all report 72% ($18,000) and +2 pts (never 74%)
  const metricsAtApplied = deriveRiskMetrics(
    appliedState.netflowUSD,
    appliedState.whaleClusterCount,
    appliedState.thresholdUSD,
    appliedState.warningThresholdPct
  );
  const weeklyAtApplied = computeWeeklyScorecard(
    log,
    appliedState.warningThresholdPct,
    BASELINE_WARNING_PCT,
    now + 10000
  );
  const displayAdaptive = formatAppliedAdaptiveWarningState(
    log,
    appliedState.warningThresholdPct,
    appliedState.warningResetAt,
    appliedState.thresholdUSD,
    weeklyAtApplied
  );

  assert.equal(metricsAtApplied.warningThresholdPct, 72);
  assert.equal(metricsAtApplied.warningOutflowUSD, 18000);
  assert.equal(weeklyAtApplied.warningThresholdPct, 72);
  assert.equal(weeklyAtApplied.warningThresholdUSD, 18000);
  assert.equal(displayAdaptive.warningThresholdPct, 72);
  assert.equal(displayAdaptive.warningThresholdUSD, 18000);
  assert.equal(displayAdaptive.adjustmentPts, 2);
  assert.match(
    displayAdaptive.explanation,
    /Warning threshold 72% of limit \(\$18,000 USD\), baseline 70%, adjusted \+2 pts from 5 scored predictions \(1 helpful \/ 4 not helpful, 4 false alarms\)/
  );
  assert.equal(displayAdaptive.explanation.includes("74%"), false);
  assert.equal(displayAdaptive.explanation.includes("$18,500"), false);

  // 3. Applied 72% ($18,000) threshold drives warning state: -$17,800 (71%, 1 whale) is SAFE, -$18,100 (72%, 1 whale) is WARNING
  assert.equal(deriveRiskMetrics(-17800, 1, THRESHOLD_USD, appliedState.warningThresholdPct).predictedRisk, "SAFE");
  assert.equal(deriveRiskMetrics(-18100, 1, THRESHOLD_USD, appliedState.warningThresholdPct).predictedRisk, "WARNING");

  // Hard circuit breaker ($25,000 / 3 whales) remains unchanged
  assert.equal(THRESHOLD_USD, 25000);
  assert.equal(WHALE_TRIGGER_LIMIT, 3);
});


