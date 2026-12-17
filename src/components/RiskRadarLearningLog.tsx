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
} from "lucide-react";
import {
  LearningFeedback,
  LearningSummary,
  RiskLearningEntry,
  formatSignedUSD,
} from "../simulation/edgescoutSimulation";

interface RiskRadarLearningLogProps {
  entries: RiskLearningEntry[];
  summary: LearningSummary;
  beginnerMode?: boolean;
  onRateOutcome: (id: string, feedback: LearningFeedback, note?: string) => void;
  onClearLog: () => void;
}

export const RiskRadarLearningLog: React.FC<RiskRadarLearningLogProps> = ({
  entries,
  summary,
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
              Local browser journal of simulated outcomes and operator accuracy feedback (stored strictly in{" "}
              <code className="text-slate-300">localStorage</code>; never alters thresholds or calls external APIs).
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClearLog}
          disabled={entries.length === 0}
          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium flex items-center space-x-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Trash2 className="w-3.5 h-3.5 text-rose-400" />
          <span>Clear Log</span>
        </button>
      </div>

      {beginnerMode && (
        <div className="bg-slate-800/70 border border-slate-700/60 rounded-lg p-3 text-xs text-slate-300 leading-relaxed">
          Every preset, inflow sweep, whale dump, manual breaker trip/reset, and floor shift is logged here with predicted risk vs. actual contract state. Rate each outcome as Helpful/Accurate or Inaccurate to track simulation alignment locally.
        </div>
      )}

      {/* Summary Counts & Local Confidence Display */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
          <span className="text-[11px] text-slate-400 block">Outcomes Recorded</span>
          <span className="text-lg font-bold font-mono tabular-nums text-white block">
            {summary.total}
          </span>
          <span className="text-[11px] text-slate-500 font-mono">
            {summary.rated} rated · {summary.unrated} unrated
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
          <span className="text-[11px] text-slate-400 block">Helpful / Accurate</span>
          <span className="text-lg font-bold font-mono tabular-nums text-emerald-400 block">
            {summary.accurate}
          </span>
          <span className="text-[11px] text-slate-500">Confirmed predictions</span>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
          <span className="text-[11px] text-slate-400 block">Inaccurate</span>
          <span className="text-lg font-bold font-mono tabular-nums text-rose-400 block">
            {summary.inaccurate}
          </span>
          <span className="text-[11px] text-slate-500">Flagged discrepancies</span>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
          <span className="text-[11px] text-slate-400 block">Local Confidence Display</span>
          <span className="text-lg font-bold font-mono tabular-nums text-indigo-300 block">
            {summary.accuracyPct !== null ? `${summary.accuracyPct}%` : "N/A"}
          </span>
          <span className="text-[11px] text-slate-400 block truncate" title={summary.confidenceLabel}>
            {summary.confidenceLabel}
          </span>
        </div>
      </div>

      {/* Accuracy by Scenario Breakdown */}
      {summary.byScenario.length > 0 && (
        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200">Accuracy by Scenario</span>
            <span className="text-[11px] text-slate-500 font-mono">
              Display-only summary · thresholds remain fixed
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
                    {stat.accurate}/{stat.accurate + stat.inaccurate} rated ({stat.total} runs)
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
            Click Safe, Warning, or Breach presets, +Inflow Sweep, -Whale Dump, Trip/Reset Breaker, or Floor Shifts to record outcomes and rate accuracy.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
          {entries.map((entry) => {
            const isEditingNote = editingNoteId === entry.id;
            return (
              <div
                key={entry.id}
                className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5 text-xs"
              >
                {/* Row Top: Scenario/Action + Timestamp */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-white">{entry.actionLabel}</span>
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <span
                      className={`font-mono text-[11px] font-semibold ${
                        entry.predictedRisk === "CRITICAL"
                          ? "text-rose-400"
                          : entry.predictedRisk === "WARNING"
                          ? "text-amber-400"
                          : "text-emerald-400"
                      }`}
                    >
                      Predicted: {entry.predictedRisk} ({entry.predictedBias.replace(/_/g, " ")})
                    </span>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                    {entry.timestamp}
                  </span>
                </div>

                {/* Row Middle: Inputs & Actual Simulated Outcome */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2 border-t border-slate-800/70 font-mono tabular-nums text-[11px]">
                  <div className="text-slate-300 space-x-2">
                    <span className="text-slate-500">Inputs:</span>
                    <span>Netflow {formatSignedUSD(entry.inputs.netflowUSD)}</span>
                    <span className="text-slate-600">·</span>
                    <span>Whales {entry.inputs.whaleClusterCount}/3</span>
                    {typeof entry.inputs.floorPriceEth === "number" && (
                      <>
                        <span className="text-slate-600">·</span>
                        <span>Floor {entry.inputs.floorPriceEth.toFixed(2)} ETH</span>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-slate-300">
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
                    <span className="text-slate-600">·</span>
                    <span>
                      Buffer {formatSignedUSD(entry.actualOutcome.bufferUSD, { plusForPositive: false })}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className={entry.actualOutcome.buyEnabled ? "text-emerald-400" : "text-rose-400"}>
                      Buy {entry.actualOutcome.buyEnabled ? "Enabled" : "Disabled"}
                    </span>
                  </div>
                </div>

                {/* Note Display & Feedback Controls */}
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
                      <span>Helpful/Accurate</span>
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
                      <span>Inaccurate</span>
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
                        {entry.feedback === "accurate" ? "Marked Helpful/Accurate" : "Marked Inaccurate"}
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
