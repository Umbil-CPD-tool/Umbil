"use client";

import { useMemo, useState } from "react";
import { Check, Download, Pencil, Trash2, X } from "lucide-react";
import { QiaStopwatch } from "./QiaStopwatch";
import type { QiaCycle, QiaEntry, QiaMetricConfig } from "@/lib/qia/types";
import { formatMetricStat } from "@/lib/qia/stats";
import { getQiaTemplate, QIA_PII_WARNING, textLooksIdentifiable } from "@umbil/shared";

type Draft = {
  value: string;
  secondary: string;
  category: string;
  note: string;
};

const emptyDraft = (): Draft => ({ value: "", secondary: "", category: "", note: "" });

type QiaEntryLoggerProps = {
  cycle: QiaCycle;
  entries: QiaEntry[];
  metric: QiaMetricConfig;
  templateKey: string;
  targetSampleSize: number;
  onSave: (draft: {
    id?: string;
    value_numeric: number;
    secondary_value: number | null;
    category_label: string | null;
    note: string | null;
  }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
};

export const QiaEntryLogger = ({
  cycle,
  entries,
  metric,
  templateKey,
  targetSampleSize,
  onSave,
  onDelete,
}: QiaEntryLoggerProps) => {
  const templateUi = getQiaTemplate(templateKey);
  const quickChips =
    metric.categoryQuickChips && metric.categoryQuickChips.length > 0
      ? metric.categoryQuickChips
      : templateUi.categoryQuickChips;

  const cycleEntries = useMemo(
    () =>
      entries
        .filter((entry) => entry.cycle === cycle)
        .sort((a, b) => a.case_number - b.case_number),
    [entries, cycle]
  );
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const nextCase = cycleEntries.length + 1;
  const progress = Math.min(100, Math.round((cycleEntries.length / targetSampleSize) * 100));
  const cycleLabel = cycle === "baseline" ? "baseline" : "post-intervention";

  const startEdit = (entry: QiaEntry) => {
    setEditingId(entry.id);
    setDraft({
      value: String(entry.value_numeric),
      secondary: entry.secondary_value == null ? "" : String(entry.secondary_value),
      category: entry.category_label ?? "",
      note: entry.note ?? "",
    });
  };

  const submit = async () => {
    if (draft.value.trim() === "") {
      alert(
        metric.type === "compliance"
          ? "Tap Yes or No before logging this case."
          : "Enter a valid measure before logging this case."
      );
      return;
    }
    const value = Number(draft.value);
    if (!Number.isFinite(value) || value < 0) {
      alert("Enter a valid measure of 0 or more.");
      return;
    }
    if (metric.type === "score" && (value < 1 || value > 5)) {
      alert("Scores must be between 1 and 5.");
      return;
    }
    if (metric.type === "compliance" && value !== 0 && value !== 1) {
      alert("Compliance must be Yes or No.");
      return;
    }
    const secondary = draft.secondary.trim() === "" ? null : Number(draft.secondary);
    if (secondary !== null && (!Number.isFinite(secondary) || secondary < 0 || secondary > 5)) {
      alert("Secondary score must be between 1 and 5.");
      return;
    }
    if (textLooksIdentifiable(draft.note) || textLooksIdentifiable(draft.category)) {
      const proceed = window.confirm(
        "This note or category looks like it may contain a name, date of birth, email, or NHS/CHI number. Save only if it is fully anonymised."
      );
      if (!proceed) return;
    }
    setSaving(true);
    try {
      await onSave({
        id: editingId ?? undefined,
        value_numeric: value,
        secondary_value: secondary,
        category_label: draft.category.trim() || null,
        note: draft.note.trim() || null,
      });
      setDraft(emptyDraft());
      setEditingId(null);
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    if (cycleEntries.length === 0) return;
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const headers = [
      "Cycle",
      "Case #",
      `${metric.primaryLabel} (${metric.unit})`,
      metric.secondaryLabel || "Secondary (1-5)",
      metric.categoryLabel || "Category",
      "Note",
      "Logged At",
    ];
    const rows = cycleEntries.map((e) => [
      cycle === "baseline" ? "Cycle 1" : "Cycle 2",
      e.case_number,
      metric.type === "compliance" ? (Number(e.value_numeric) === 1 ? "Yes" : "No") : e.value_numeric,
      e.secondary_value ?? "",
      e.category_label ?? "",
      e.note ?? "",
      e.logged_at,
    ]);
    const csv = [headers, ...rows].map((r) => r.map(esc).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `umbil_qia_${cycle}_cases.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-[var(--umbil-text)]">
        {QIA_PII_WARNING}
      </div>

      <div>
        <div className="flex justify-between text-sm mb-1.5">
          <span className="text-[var(--umbil-muted)]">
            {cycleEntries.length} / {targetSampleSize} {cycleLabel} cases logged
          </span>
          <span className="font-bold text-[var(--umbil-brand-teal)]">{progress}%</span>
        </div>
        <div className="h-2.5 rounded-full bg-[var(--umbil-hover-bg)] overflow-hidden">
          <div
            className="h-2.5 bg-[var(--umbil-brand-teal)] transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {metric.type === "duration" && (
        <QiaStopwatch
          onUseTime={(minutes) => setDraft((current) => ({ ...current, value: String(minutes) }))}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2 rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] p-4">
        <div className="text-sm">
          <span className="block font-semibold mb-1.5 text-[var(--umbil-text)]">
            Case #{editingId ? cycleEntries.find((entry) => entry.id === editingId)?.case_number : nextCase} · {metric.primaryLabel}
            {metric.type !== "compliance" ? ` (${metric.unit})` : ""}
          </span>

          {metric.type === "compliance" ? (
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={metric.primaryLabel}>
              <button
                type="button"
                onClick={() => setDraft((current) => ({ ...current, value: "1" }))}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-sm font-bold transition-all ${
                  draft.value === "1"
                    ? "border-emerald-600 bg-emerald-600 text-white shadow-xs"
                    : "border-[var(--umbil-divider)] bg-[var(--umbil-surface)] text-[var(--umbil-text)] hover:border-emerald-500"
                }`}
              >
                <Check size={16} /> Yes (Met)
              </button>
              <button
                type="button"
                onClick={() => setDraft((current) => ({ ...current, value: "0" }))}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-sm font-bold transition-all ${
                  draft.value === "0"
                    ? "border-red-600 bg-red-600 text-white shadow-xs"
                    : "border-[var(--umbil-divider)] bg-[var(--umbil-surface)] text-[var(--umbil-text)] hover:border-red-500"
                }`}
              >
                <X size={16} /> No (Missed)
              </button>
            </div>
          ) : metric.type === "score" ? (
            <div>
              <div className="flex flex-wrap gap-2">
                {[1, 2, 3, 4, 5].map((score) => (
                  <button
                    key={score}
                    type="button"
                    onClick={() => setDraft((current) => ({ ...current, value: String(score) }))}
                    className={`h-10 w-10 rounded-full border text-sm font-bold transition-colors ${
                      draft.value === String(score)
                        ? "border-[var(--umbil-brand-teal)] bg-[var(--umbil-brand-teal)] text-white"
                        : "border-[var(--umbil-divider)] bg-[var(--umbil-surface)] text-[var(--umbil-text)] hover:border-[var(--umbil-brand-teal)]"
                    }`}
                  >
                    {score}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-xs text-[var(--umbil-muted)]">1 = Low · 5 = High</p>
            </div>
          ) : (
            <input
              type="number"
              min={0}
              step={metric.type === "duration" ? "0.01" : "1"}
              value={draft.value}
              onChange={(event) => setDraft((current) => ({ ...current, value: event.target.value }))}
              placeholder={metric.type === "duration" ? "e.g. 4.5" : "e.g. 2"}
              className="w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] px-3 py-2 text-sm"
            />
          )}
        </div>

        {metric.secondaryLabel && (
          <div className="text-sm">
            <span className="block font-semibold mb-1.5 text-[var(--umbil-text)]">
              {metric.secondaryLabel} <span className="font-normal text-xs text-[var(--umbil-muted)]">(optional)</span>
            </span>
            <div className="flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5].map((score) => (
                <button
                  key={score}
                  type="button"
                  onClick={() =>
                    setDraft((current) => ({
                      ...current,
                      secondary: current.secondary === String(score) ? "" : String(score),
                    }))
                  }
                  className={`h-9 w-9 rounded-full border text-sm font-bold transition-colors ${
                    draft.secondary === String(score)
                      ? "border-[var(--umbil-brand-teal)] bg-[var(--umbil-brand-teal)] text-white"
                      : "border-[var(--umbil-divider)] bg-[var(--umbil-surface)] text-[var(--umbil-text)] hover:border-[var(--umbil-brand-teal)]"
                  }`}
                >
                  {score}
                </button>
              ))}
            </div>
            <p className="mt-1 text-xs text-[var(--umbil-muted)]">1 = Low · 5 = High (tap again to clear)</p>
          </div>
        )}

        {metric.categoryLabel && (
          <label className="text-sm sm:col-span-2">
            <span className="block font-semibold mb-1 text-[var(--umbil-text)]">
              {metric.categoryLabel} <span className="font-normal text-xs text-[var(--umbil-muted)]">(optional)</span>
            </span>
            <input
              type="text"
              maxLength={80}
              value={draft.category}
              placeholder={templateUi.categoryPlaceholder}
              onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))}
              className="w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] px-3 py-2 text-sm"
            />
            {quickChips.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {quickChips.map((chip) => {
                  const active = draft.category === chip;
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setDraft((current) => ({ ...current, category: active ? "" : chip }))}
                      className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? "border-[var(--umbil-brand-teal)] bg-[var(--umbil-brand-teal)]/15 text-[var(--umbil-brand-teal)]"
                          : "border-[var(--umbil-divider)] bg-[var(--umbil-surface)] text-[var(--umbil-muted)] hover:border-[var(--umbil-brand-teal)]"
                      }`}
                    >
                      {chip}
                    </button>
                  );
                })}
              </div>
            )}
          </label>
        )}

        <label className="text-sm sm:col-span-2">
          <span className="block font-semibold mb-1 text-[var(--umbil-text)]">
            Brief anonymised note <span className="font-normal text-xs text-[var(--umbil-muted)]">(optional)</span>
          </span>
          <input
            type="text"
            maxLength={500}
            value={draft.note}
            placeholder="e.g. Busy night handover, electronic prompt not completed"
            onChange={(event) => setDraft((current) => ({ ...current, note: event.target.value }))}
            className="w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] px-3 py-2 text-sm"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <button type="button" onClick={() => void submit()} disabled={saving} className="btn btn--primary">
            {saving ? "Saving…" : editingId ? "Update case" : "Log case"}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setDraft(emptyDraft());
              }}
              className="btn btn--outline"
            >
              Cancel edit
            </button>
          )}
        </div>

        {cycleEntries.length > 0 && (
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--umbil-divider)] px-3 py-1.5 text-xs font-semibold text-[var(--umbil-muted)] hover:border-[var(--umbil-brand-teal)] hover:text-[var(--umbil-brand-teal)]"
          >
            <Download size={13} />
            Export Cycle CSV
          </button>
        )}
      </div>

      <div className="space-y-2">
        {cycleEntries.map((entry) => {
          const isYes = Number(entry.value_numeric) === 1;
          return (
            <div
              key={entry.id}
              className="flex items-start justify-between gap-3 rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-3"
            >
              <div>
                <p className="font-semibold text-sm text-[var(--umbil-text)] flex flex-wrap items-center gap-2">
                  <span>Case #{entry.case_number}:</span>
                  {metric.type === "compliance" ? (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${
                        isYes
                          ? "bg-emerald-600/15 text-emerald-700 dark:text-emerald-300"
                          : "bg-red-500/15 text-red-600 dark:text-red-300"
                      }`}
                    >
                      {isYes ? "Yes (Met)" : "No (Missed)"}
                    </span>
                  ) : (
                    <span>
                      {formatMetricStat(Number(entry.value_numeric), metric.type)} {metric.unit}
                    </span>
                  )}
                </p>
                <p className="text-xs text-[var(--umbil-muted)] mt-0.5">
                  {[
                    entry.secondary_value != null
                      ? `${metric.secondaryLabel || "Secondary"}: ${entry.secondary_value}/5`
                      : null,
                    entry.category_label,
                    entry.note,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "No extra details"}
                </p>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => startEdit(entry)}
                  aria-label={`Edit case ${entry.case_number}`}
                  title="Edit case"
                  className="rounded-lg p-1.5 text-[var(--umbil-muted)] hover:bg-[var(--umbil-hover-bg)] hover:text-[var(--umbil-brand-teal)]"
                >
                  <Pencil size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm("Delete this case?")) void onDelete(entry.id);
                  }}
                  aria-label={`Delete case ${entry.case_number}`}
                  title="Delete case"
                  className="rounded-lg p-1.5 text-[var(--umbil-muted)] hover:bg-red-500/10 hover:text-red-600"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
