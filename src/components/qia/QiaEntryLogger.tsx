"use client";

import { useMemo, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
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
  const categoryUi = getQiaTemplate(templateKey);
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
    if (secondary !== null && (!Number.isFinite(secondary) || secondary < 0)) {
      alert("Enter a valid secondary score.");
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

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        {QIA_PII_WARNING}
      </div>

      <div>
        <div className="flex justify-between text-sm mb-1">
          <span className="text-[var(--umbil-muted)]">
            {cycleEntries.length} / {targetSampleSize} {cycleLabel} cases logged
          </span>
          <span className="font-bold text-[var(--umbil-brand-teal)]">{progress}%</span>
        </div>
        <div className="h-3 rounded-full bg-[var(--umbil-hover-bg)] overflow-hidden">
          <div
            className="h-3 bg-[var(--umbil-brand-teal)]"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {metric.type === "duration" && (
        <QiaStopwatch onUseTime={(minutes) => setDraft((current) => ({ ...current, value: String(minutes) }))} />
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="block font-semibold mb-1">
            Case #{editingId ? cycleEntries.find((entry) => entry.id === editingId)?.case_number : nextCase} · {metric.primaryLabel} ({metric.unit})
          </span>
          {metric.type === "compliance" ? (
            <select
              value={draft.value}
              onChange={(event) => setDraft((current) => ({ ...current, value: event.target.value }))}
              className="w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] px-3 py-2"
            >
              <option value="">Select</option>
              <option value="1">Yes</option>
              <option value="0">No</option>
            </select>
          ) : (
            <input
              type="number"
              min={0}
              step={metric.type === "duration" ? "0.01" : "1"}
              value={draft.value}
              onChange={(event) => setDraft((current) => ({ ...current, value: event.target.value }))}
              placeholder={metric.type === "duration" ? "e.g. 4.5" : undefined}
              className="w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] px-3 py-2"
            />
          )}
        </label>
        {metric.secondaryLabel && (
          <div className="text-sm">
            <span className="block font-semibold mb-1">{metric.secondaryLabel}</span>
            <div className="flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5].map((score) => (
                <button
                  key={score}
                  type="button"
                  onClick={() => setDraft((current) => ({ ...current, secondary: String(score) }))}
                  className={`h-9 w-9 rounded-full border text-sm font-bold ${
                    draft.secondary === String(score)
                      ? "border-[var(--umbil-brand-teal)] bg-[var(--umbil-brand-teal)] text-white"
                      : "border-[var(--umbil-divider)] bg-[var(--umbil-surface)]"
                  }`}
                >
                  {score}
                </button>
              ))}
            </div>
            <p className="mt-1 text-xs text-[var(--umbil-muted)]">1 = Low · 5 = High</p>
          </div>
        )}
        {metric.categoryLabel && (
          <label className="text-sm">
            <span className="block font-semibold mb-1">{metric.categoryLabel}</span>
            <input
              type="text"
              maxLength={80}
              value={draft.category}
              placeholder={categoryUi.categoryPlaceholder}
              onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))}
              className="w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] px-3 py-2"
            />
            {categoryUi.categoryQuickChips.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {categoryUi.categoryQuickChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setDraft((current) => ({ ...current, category: chip }))}
                    className="rounded-full border border-[var(--umbil-divider)] px-2 py-1 text-xs"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            )}
          </label>
        )}
        <label className="text-sm sm:col-span-2">
          <span className="block font-semibold mb-1">Brief anonymised note (optional)</span>
          <input
            type="text"
            maxLength={500}
            value={draft.note}
            onChange={(event) => setDraft((current) => ({ ...current, note: event.target.value }))}
            className="w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] px-3 py-2"
          />
        </label>
      </div>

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

      <div className="space-y-2">
        {cycleEntries.map((entry) => (
          <div
            key={entry.id}
            className="flex items-start justify-between gap-3 rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-3"
          >
            <div>
              <p className="font-semibold text-[var(--umbil-text)]">
                Case #{entry.case_number}: {metric.type === "compliance" ? (Number(entry.value_numeric) === 1 ? "Yes" : "No") : `${formatMetricStat(Number(entry.value_numeric), metric.type)} ${metric.unit}`}
              </p>
              <p className="text-xs text-[var(--umbil-muted)]">
                {[
                  entry.secondary_value != null ? `Secondary ${entry.secondary_value}` : null,
                  entry.category_label,
                  entry.note,
                ]
                  .filter(Boolean)
                  .join(" · ") || "No extra details"}
              </p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => startEdit(entry)} className="text-[var(--umbil-muted)] hover:text-[var(--umbil-brand-teal)]">
                <Pencil size={16} />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm("Delete this case?")) void onDelete(entry.id);
                }}
                className="text-[var(--umbil-muted)] hover:text-red-600"
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
