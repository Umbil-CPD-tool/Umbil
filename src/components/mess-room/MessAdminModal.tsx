"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, EyeOff, RotateCcw, Shield, X } from "lucide-react";
import { messApi } from "@/lib/mess-room/client";
import type { MessAdminPulse, MessAdminReportRow } from "@/lib/mess-room/types";
import { formatRelativeTime } from "./MessShared";

type Props = {
  open: boolean;
  onClose: () => void;
  onActioned?: () => void;
};

export function MessAdminModal({ open, onClose, onActioned }: Props) {
  const [pulse, setPulse] = useState<MessAdminPulse | null>(null);
  const [reports, setReports] = useState<MessAdminReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await messApi.getAdminDashboard();
      setPulse(data.pulse);
      setReports(data.reports);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  if (!open) return null;

  const handleAction = async (
    reportId: string,
    action: "hide_and_resolve" | "restore_and_dismiss" | "dismiss" | "mark_reviewed"
  ) => {
    setBusyId(reportId);
    try {
      await messApi.resolveReport(reportId, action);
      await load();
      onActioned?.();
    } catch (err) {
      console.error(err);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[230] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Shield size={20} className="text-[var(--umbil-brand-teal)]" />
            <div>
              <h2 className="text-lg font-bold text-[var(--umbil-text)]">
                Mess Room Pulse &amp; Moderation
              </h2>
              <p className="text-xs text-[var(--umbil-muted)]">
                Umbil team view · community adoption &amp; clinical governance reports
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--umbil-muted)] hover:bg-[var(--umbil-hover-bg)]"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {loading ? (
          <div className="h-44 animate-pulse rounded-xl bg-[var(--umbil-bg)]" />
        ) : (
          <div className="space-y-6">
            {pulse && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: "Mess Profiles", value: pulse.total_profiles },
                  { label: "Open to Collab", value: pulse.open_to_collaborate },
                  { label: "Threads (7d)", value: `${pulse.posts_7d} / ${pulse.posts_total}` },
                  { label: "Replies (7d)", value: pulse.comments_7d },
                  { label: "Connections", value: pulse.accepted_connections },
                  { label: "Messages (7d)", value: pulse.messages_7d },
                  { label: "Open Reports", value: pulse.open_reports },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] p-3"
                  >
                    <div className="text-[11px] font-medium text-[var(--umbil-muted)]">
                      {stat.label}
                    </div>
                    <div className="mt-1 text-xl font-bold text-[var(--umbil-text)]">
                      {stat.value}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div>
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[var(--umbil-muted)]">
                Moderation Reports ({reports.length})
              </h3>
              {reports.length === 0 ? (
                <div className="rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] p-6 text-center text-sm text-[var(--umbil-muted)]">
                  No reports — the Mess Room is clean.
                </div>
              ) : (
                <div className="space-y-3">
                  {reports.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] p-3.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 font-bold uppercase ${
                              r.status === "open"
                                ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                : "bg-[var(--umbil-hover-bg)] text-[var(--umbil-muted)]"
                            }`}
                          >
                            {r.status}
                          </span>
                          <span className="font-semibold text-[var(--umbil-text)]">
                            {r.target_type} · {r.reason}
                          </span>
                        </div>
                        <span className="text-[var(--umbil-muted)]">
                          {formatRelativeTime(r.created_at)} by {r.reporter.display_name}
                        </span>
                      </div>

                      <p className="mt-2 font-medium text-[var(--umbil-text)]">
                        {r.target_href ? (
                          <Link
                            href={r.target_href}
                            onClick={onClose}
                            className="text-[var(--umbil-brand-teal)] hover:underline"
                          >
                            {r.target_preview}
                          </Link>
                        ) : (
                          r.target_preview
                        )}
                      </p>

                      {r.details && (
                        <p className="mt-1 text-[var(--umbil-muted)]">&ldquo;{r.details}&rdquo;</p>
                      )}

                      {r.status === "open" && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {r.target_type !== "profile" && !r.target_preview.startsWith("[Hidden]") && (
                            <button
                              type="button"
                              disabled={busyId === r.id}
                              onClick={() => handleAction(r.id, "hide_and_resolve")}
                              className="inline-flex items-center gap-1 rounded-lg bg-red-500/15 px-2.5 py-1 font-semibold text-red-600 hover:bg-red-500/25 dark:text-red-300"
                            >
                              <EyeOff size={12} />
                              Hide content &amp; resolve
                            </button>
                          )}
                          {r.target_type !== "profile" && r.target_preview.startsWith("[Hidden]") && (
                            <button
                              type="button"
                              disabled={busyId === r.id}
                              onClick={() => handleAction(r.id, "restore_and_dismiss")}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                            >
                              <RotateCcw size={12} />
                              Restore &amp; dismiss
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyId === r.id}
                            onClick={() => handleAction(r.id, "dismiss")}
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--umbil-divider)] px-2.5 py-1 font-semibold text-[var(--umbil-muted)] hover:bg-[var(--umbil-hover-bg)]"
                          >
                            <CheckCircle2 size={12} />
                            {r.target_preview.startsWith("[Hidden]") ? "Keep hidden & close" : "Dismiss"}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
