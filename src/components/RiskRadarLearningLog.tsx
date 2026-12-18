import React, { useState } from "react";
import {
  BookOpen,
  ThumbsUp,
  ThumbsDown,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  MessageSquare,
  RotateCcw,
} from "lucide-react";
import {
  AdaptiveWarningState,
  LearningFeedback,
  LearningSummary,
  RiskLearningEntry,
  formatSignedUSD,
} from "../simulation/edgescoutSimulation";

interface RiskRadarLearningLogProps {
  entries: RiskLearningEntry[];
  summary: LearningSummary;
  adaptiveWarning?: AdaptiveWarningState;
  onResetWarningBaseline?: () => void;
  beginnerMode?: boolean;
  onRateOutcome: (id: string, feedback: LearningFeedback, note?: string) => void;
  onClearLog: () => void;
}

const DIRECTION_LABELS: Record<RiskLearningEntry["predictedDirection"], string> = {
  NORMAL_FLOW: "Normal Flow",
  CAUTION_OUTFLOW: "Caution Outflow",
  ADVERSE_BREACH: "Adverse Breach",
};

export const RiskRadarLearningLog: React.FC<RiskRadarLearningLogProps> = ({
  entries,
  summary,
  adaptiveWarning,
  onResetWarningBaseline,
  beginnerMode = false,
  onRateOutcome,
  onClearLog,
}) => {
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState<string>("");

  const handleOpenNote = (entry: RiskLearningEntry) => {
    setEditingNoteId(entry.id);
    setDraftNote(entry.note || "");
  };

  const handleSaveNote = (entry: RiskLearningEntry) => {
    onRateOutcome(entry.id, entry.feedback, draftNote.trim());
    setEditingNoteId(null);
  };

  return (
    <section
      aria-label="Risk Radar Simulation Learning Log"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
        <div className="flex items-start space-x-3">
          <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-white font-bold text-sm tracking-tight">
              Risk Radar Simulation Learning Log
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Local browser journal of simulation predictions, Brier scoring, and bounded warning calibration (stored strictly in{" "}
              <code className="text-slate-300">localStorage</code>; hard $25k / 3-whale breaker limits never change).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          {adaptiveWarning && onResetWarningBaseline && (
            <button
              type="button"
              onClick={onResetWarningBaseline}
              disabled={!adaptiveWarning.isAdapted}
              aria-disabled={!adaptiveWarning.isAdapted}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium inline-flex items-center space-x-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
              <span>Reset Warning ({adaptiveWarning.baselineWarningPct}%)</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClearLog}
            disabled={entries.length === 0}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium flex items-center space-x-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-400" />
            <span>Clear Log</span>
          </button>
        </div>
      </div>

      {beginnerMode && (
        <div className="bg-slate-800/70 border border-slate-700/60 rounded-lg p-3 text-xs text-slate-300 leading-relaxed">
          Each prediction records probability, confidence, and market inputs. Pending outcomes wait for a following step or your rating and never count as misses. Once 5+ outcomes are scored, Warning threshold sensitivity adapts slightly (55%–85%) while keeping the $25,000 hard breaker immutable.
        </div>
      )}

      {/* Prediction Score & Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
          <span className="text-[11px] text-slate-400 block">Prediction Score</span>
          <span
            data-testid="log-avg-prediction-score"
            className="text-lg font-bold font-mono tabular-nums text-indigo-300 block"
          >
            {summary.avgPredictionScore !== null
              ? `${Math.round(summary.avgPredictionScore * 100)}%`
              : "N/A"}
          </span>
          <span className="text-[11px] text-slate-500 font-mono tabular-nums">
            1 - Brier · {summary.scoredCount} scored
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
          <span className="text-[11px] text-slate-400 block">Scored / Pending</span>
          <span
            data-testid="log-scored-pending"
            className="text-lg font-bold font-mono tabular-nums text-white block"
          >
            {summary.scoredCount} / {summary.pendingCount}
          </span>
          <span className="text-[11px] text-slate-500 font-mono tabular-nums">
            {summary.total} total · pending excluded
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
          <span className="text-[11px] text-slate-400 block">Accuracy (Hit Rate)</span>
          <span
            data-testid="log-accuracy-pct"
            className="text-lg font-bold font-mono tabular-nums text-emerald-400 block"
          >
            {summary.hitRatePct !== null ? `${summary.hitRatePct}%` : "N/A"}
          </span>
          <span className="text-[11px] text-slate-500 font-mono tabular-nums">
            {summary.confirmedCount} confirmed · {summary.notConfirmedCount} missed
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
          <span className="text-[11px] text-slate-400 block">False-Alarm Rate</span>
          <span
            data-testid="log-false-alarm-rate"
            className="text-lg font-bold font-mono tabular-nums text-amber-400 block"
          >
            {summary.falseAlarmRatePct !== null ? `${summary.falseAlarmRatePct}%` : "N/A"}
          </span>
          <span className="text-[11px] text-slate-500 font-mono tabular-nums">
            {summary.falseAlarmCount} unconfirmed warning{summary.falseAlarmCount === 1 ? "" : "s"}
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
          <span className="text-[11px] text-slate-400 block">Brier Score</span>
          <span
            data-testid="log-brier-score"
            className="text-lg font-bold font-mono tabular-nums text-slate-100 block"
          >
            {summary.avgBrierScore !== null ? summary.avgBrierScore.toFixed(3) : "N/A"}
          </span>
          <span className="text-[11px] text-slate-500">Lower is better (0.000 ideal)</span>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
          <span className="text-[11px] text-slate-400 block">Feedback Ratings</span>
          <span className="text-lg font-bold font-mono tabular-nums text-slate-100 block">
            {summary.accurate} / {summary.inaccurate}
          </span>
          <span className="text-[11px] text-slate-500 font-mono tabular-nums">
            Helpful / Not helpful ({summary.unrated} unrated)
          </span>
        </div>
      </div>

      {/* Adaptive Threshold Explanation Bar */}
      {adaptiveWarning && (
        <div className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span className="font-semibold text-amber-300 mr-1.5">Adaptive Warning Calibration:</span>
            <span>{adaptiveWarning.explanation}</span>
          </div>
          <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
            Scored calibration: {summary.confidenceLabel}
          </span>
        </div>
      )}

      {/* Accuracy by Scenario Breakdown */}
      {summary.byScenario.length > 0 && (
        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200">Prediction Accuracy by Scenario</span>
            <span className="text-[11px] text-slate-500 font-mono">
              Scored outcomes &amp; mean Brier · hard breaker limits fixed
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {summary.byScenario.map((stat) => (
              <div
                key={stat.scenario}
                className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between text-xs font-mono tabular-nums"
              >
                <div className="truncate pr-2">
                  <span className="text-slate-200 font-medium block truncate">{stat.label}</span>
                  <span className="text-[10px] text-slate-500">
                    {stat.scored} scored · {stat.pending} pending · Brier{" "}
                    {stat.avgBrierScore !== null ? stat.avgBrierScore.toFixed(2) : "--"}
                  </span>
                </div>
                <span
                  className={`font-bold shrink-0 ${
                    stat.accuracyPct === null
                      ? "text-slate-400"
                      : stat.accuracyPct >= 80
                      ? "text-emerald-400"
                      : stat.accuracyPct >= 50
                      ? "text-amber-400"
                      : "text-rose-400"
                  }`}
                >
                  {stat.accuracyPct !== null ? `${stat.accuracyPct}%` : "--"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recorded Simulation Outcomes */}
      {entries.length === 0 ? (
        <div className="py-8 px-4 rounded-xl bg-slate-950 border border-slate-800 text-center space-y-1">
          <p className="text-xs font-medium text-slate-300">No simulated outcomes logged yet.</p>
          <p className="text-[11px] text-slate-500">
            Click Safe, Warning, or Breach presets, +Inflow Sweep, -Whale Dump, Trip/Reset Breaker, or Floor Shifts to record predictions and score outcomes.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
          {entries.map((entry) => {
            const isEditingNote = editingNoteId === entry.id;
            const riskColor =
              entry.predictedRisk === "CRITICAL"
                ? "text-rose-400"
                : entry.predictedRisk === "WARNING"
                ? "text-amber-400"
                : "text-emerald-400";

            const outcomeLabel =
              entry.outcome === "confirmed"
                ? "Confirmed"
                : entry.outcome === "not_confirmed"
                ? "Not Confirmed"
                : "Pending";

            const outcomeColor =
              entry.outcome === "confirmed"
                ? "text-emerald-400"
                : entry.outcome === "not_confirmed"
                ? "text-rose-400"
                : "text-slate-400";

            return (
              <div
                key={entry.id}
                data-testid="learning-log-entry"
                className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5 text-xs"
              >
                {/* Row Top: Scenario/Action + Predicted Risk/Prob/Confidence + Outcome + Timestamp */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-semibold text-white">{entry.actionLabel}</span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className={`font-mono text-[11px] font-semibold ${riskColor}`}>
                      {entry.predictedRisk} ({DIRECTION_LABELS[entry.predictedDirection] ?? entry.predictedDirection})
                    </span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-[11px] text-slate-300">
                      p={Math.round(entry.predictedProbability * 100)}%
                    </span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-[11px] text-indigo-300">
                      Confidence {entry.confidencePct}% ({entry.confidenceLevel})
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 text-[11px] font-mono tabular-nums shrink-0">
                    <span className={`font-semibold ${outcomeColor}`}>
                      Outcome: {outcomeLabel}
                    </span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="text-slate-300">
                      {entry.predictionScore !== null && entry.brierScore !== null
                        ? `Prediction Score ${Math.round(entry.predictionScore * 100)}% · Brier ${entry.brierScore.toFixed(3)}`
                        : "Pending (not counted as miss)"}
                    </span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="text-slate-500">{entry.timestamp}</span>
                  </div>
                </div>

                {/* Row Middle: Inputs & Actual Simulated Outcome */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2 border-t border-slate-800/70 font-mono tabular-nums text-[11px]">
                  <div className="text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-slate-500">Inputs:</span>
                    <span>Netflow {formatSignedUSD(entry.inputs.netflowUSD)}</span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span>{entry.inputs.percentOfLimit}% limit</span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span>Whales {entry.inputs.whaleClusterCount}/3</span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span>{entry.inputs.bias.replace(/_/g, " ")}</span>
                    {typeof entry.inputs.floorPriceEth === "number" && (
                      <>
                        <span className="text-slate-600" aria-hidden="true">·</span>
                        <span>Floor {entry.inputs.floorPriceEth.toFixed(2)} ETH</span>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-300">
                    <span className="text-slate-500">Actual:</span>
                    <span
                      className={`font-semibold inline-flex items-center space-x-1 ${
                        entry.actualOutcome.breakerState === "OPERATIONAL"
                          ? "text-emerald-400"
                          : "text-rose-400"
                      }`}
                    >
                      {entry.actualOutcome.breakerState === "OPERATIONAL" ? (
                        <ShieldCheck className="w-3 h-3" />
                      ) : (
                        <ShieldAlert className="w-3 h-3" />
                      )}
                      <span>
                        {entry.actualOutcome.breakerState === "OPERATIONAL"
                          ? "Breaker Cleared"
                          : entry.actualOutcome.breakerState === "RESET_BLOCKED"
                          ? "Reset Blocked (Tripped)"
                          : "Breaker Tripped"}
                      </span>
                    </span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span>
                      Buffer {formatSignedUSD(entry.actualOutcome.bufferUSD, { plusForPositive: false })}
                    </span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className={entry.actualOutcome.buyEnabled ? "text-emerald-400" : "text-rose-400"}>
                      Buy {entry.actualOutcome.buyEnabled ? "Enabled" : "Disabled"}
                    </span>
                  </div>
                </div>

                {/* Stored Confidence Rationale & Outcome Resolution Detail */}
                <div className="text-[11px] text-slate-400 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="truncate" title={entry.confidenceRationale}>
                    Confidence note: {entry.confidenceRationale}
                  </span>
                  <span className="text-slate-500 shrink-0">{entry.outcomeReason}</span>
                </div>

                {/* Feedback Controls */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-800/60">
                  <div className="flex items-center flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onRateOutcome(
                          entry.id,
                          entry.feedback === "accurate" ? null : "accurate",
                          entry.note
                        )
                      }
                      aria-pressed={entry.feedback === "accurate"}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium border flex items-center space-x-1 transition-colors whitespace-nowrap shrink-0 ${
                        entry.feedback === "accurate"
                          ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/50"
                          : "bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700"
                      }`}
                    >
                      <ThumbsUp className="w-3 h-3" />
                      <span>Helpful / Accurate</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onRateOutcome(
                          entry.id,
                          entry.feedback === "inaccurate" ? null : "inaccurate",
                          entry.note
                        )
                      }
                      aria-pressed={entry.feedback === "inaccurate"}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium border flex items-center space-x-1 transition-colors whitespace-nowrap shrink-0 ${
                        entry.feedback === "inaccurate"
                          ? "bg-rose-500/20 text-rose-300 border-rose-500/50"
                          : "bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700"
                      }`}
                    >
                      <ThumbsDown className="w-3 h-3" />
                      <span>Not Helpful / Inaccurate</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        isEditingNote ? setEditingNoteId(null) : handleOpenNote(entry)
                      }
                      className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 flex items-center space-x-1 transition-colors whitespace-nowrap shrink-0"
                    >
                      <MessageSquare className="w-3 h-3 text-indigo-400" />
                      <span>{entry.note ? "Edit Note" : "Add Note"}</span>
                    </button>
                  </div>

                  {entry.feedback && (
                    <span
                      className={`text-[11px] font-mono inline-flex items-center space-x-1 ${
                        entry.feedback === "accurate" ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {entry.feedback === "accurate" ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {entry.feedback === "accurate" ? "Marked Helpful / Accurate" : "Marked Not Helpful"}
                      </span>
                    </span>
                  )}
                </div>

                {entry.note && !isEditingNote && (
                  <div className="text-[11px] text-slate-300 bg-slate-900/70 border border-slate-800 rounded-lg px-2.5 py-1.5">
                    <span className="text-slate-500 mr-1.5">Note:</span>
                    <span>{entry.note}</span>
                  </div>
                )}

                {isEditingNote && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSaveNote(entry);
                    }}
                    className="flex items-center gap-2 pt-1"
                  >
                    <input
                      type="text"
                      value={draftNote}
                      onChange={(e) => setDraftNote(e.target.value)}
                      maxLength={140}
                      placeholder="Short note on simulated vs. expected behavior..."
                      className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium whitespace-nowrap shrink-0"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingNoteId(null)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium whitespace-nowrap shrink-0"
                    >
                      Cancel
                    </button>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

