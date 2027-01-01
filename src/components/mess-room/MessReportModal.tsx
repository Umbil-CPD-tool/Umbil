"use client";

import { useState } from "react";
import { Flag, X } from "lucide-react";
import { MESS_REPORT_REASONS, type MessReportReason } from "@/lib/mess-room/constants";
import { messApi } from "@/lib/mess-room/client";

type Props = {
  target: { target_type: "post" | "comment" | "profile"; target_id: string } | null;
  onClose: () => void;
  onSubmitted?: (autoHidden: boolean) => void;
};

export function MessReportModal({ target, onClose, onSubmitted }: Props) {
  const [reason, setReason] = useState<MessReportReason>("pii");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!target) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await messApi.submitReport({
        target_type: target.target_type,
        target_id: target.target_id,
        reason,
        details: details.trim() || undefined,
      });
      setDetails("");
      onSubmitted?.(Boolean(res.auto_hidden));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit report.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[230] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-[var(--umbil-text)]">
            <Flag size={18} className="text-red-500" />
            Report to Umbil Moderation
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--umbil-muted)] hover:bg-[var(--umbil-hover-bg)]"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            {MESS_REPORT_REASONS.map((r) => (
              <label
                key={r.id}
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 text-sm transition-colors ${
                  reason === r.id
                    ? "border-[var(--umbil-brand-teal)] bg-teal-500/8 text-[var(--umbil-text)]"
                    : "border-[var(--umbil-divider)] text-[var(--umbil-muted)] hover:bg-[var(--umbil-hover-bg)]"
                }`}
              >
                <input
                  type="radio"
                  name="report-reason"
                  checked={reason === r.id}
                  onChange={() => setReason(r.id)}
                  className="accent-[var(--umbil-brand-teal)]"
                />
                <span>{r.label}</span>
              </label>
            ))}
          </div>

          {reason === "pii" && target.target_type !== "profile" && (
            <p className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-[var(--umbil-text)]">
              For patient safety, PII reports immediately hide this item from the feed pending Umbil moderation review.
            </p>
          )}

          <div>
            <label className="form-label" htmlFor="mess-report-details">
              Additional context (optional)
            </label>
            <textarea
              id="mess-report-details"
              className="form-control"
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Helpful details for our clinical governance team..."
              maxLength={1000}
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3">
            <button type="button" className="btn btn--outline" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={submitting}>
              {submitting ? "Sending..." : "Submit Report"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
