"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpenCheck, CheckCircle2, X } from "lucide-react";
import { buildCpdDraftFromMessPost } from "@/lib/mess-room/cpdBridge";
import { messAuthHeaders } from "@/lib/mess-room/client";
import type { MessPostWithAuthor } from "@/lib/mess-room/types";

type Props = {
  post: MessPostWithAuthor | null;
  onClose: () => void;
  onLogged?: () => void;
};

export function MessCpdModal({ post, onClose, onLogged }: Props) {
  const [reflection, setReflection] = useState("");
  const [duration, setDuration] = useState(15);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [limitReached, setLimitReached] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!post) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setLimitReached(false);
    try {
      const payload = buildCpdDraftFromMessPost(
        post,
        reflection || "Reviewed clinical discussion and key takeaways in the Umbil Mess Room.",
        duration
      );
      const res = await fetch("/api/cpd", {
        method: "POST",
        headers: await messAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        if (json.error === "LIMIT_REACHED") {
          setLimitReached(true);
          return;
        }
        throw new Error(json.error || "Could not save CPD reflection.");
      }
      setSaved(true);
      onLogged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save CPD reflection.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[230] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookOpenCheck size={20} className="text-[var(--umbil-brand-teal)]" />
            <h2 className="text-lg font-bold text-[var(--umbil-text)]">Log to CPD Learning Log</h2>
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

        {saved ? (
          <div className="space-y-4 py-2 text-center">
            <CheckCircle2 size={40} className="mx-auto text-emerald-500" />
            <p className="font-semibold text-[var(--umbil-text)]">
              Saved to your Umbil Learning Log!
            </p>
            <p className="text-sm text-[var(--umbil-muted)]">
              This peer learning entry is now part of your appraisal-ready CPD portfolio.
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <button type="button" className="btn btn--outline" onClick={onClose}>
                Back to Mess Room
              </button>
              <Link href="/cpd" className="btn btn--primary" onClick={onClose}>
                Open Learning Log
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] p-3.5 text-sm">
              <div className="font-semibold text-[var(--umbil-text)]">{post.title}</div>
              {post.paper_title && (
                <div className="mt-1 text-xs text-[var(--umbil-muted)]">
                  Reference: {post.paper_title}
                  {post.paper_journal ? ` (${post.paper_journal})` : ""}
                </div>
              )}
            </div>

            <div>
              <label className="form-label" htmlFor="mess-cpd-reflection">
                Your Clinical Reflection
              </label>
              <textarea
                id="mess-cpd-reflection"
                className="form-control"
                rows={4}
                value={reflection}
                onChange={(e) => setReflection(e.target.value)}
                placeholder="What did you take away from this discussion, and how will it inform your practice?"
                required
              />
            </div>

            <div>
              <label className="form-label" htmlFor="mess-cpd-duration">
                Time Spent (minutes)
              </label>
              <input
                id="mess-cpd-duration"
                type="number"
                min={5}
                max={240}
                className="form-control"
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value) || 15)}
              />
            </div>

            {limitReached && (
              <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
                You&apos;ve used your free monthly Learning Log entries.{" "}
                <Link href="/pro" className="font-semibold underline">
                  Upgrade to Umbil Pro
                </Link>{" "}
                for unlimited CPD logging (Mess Room discussions stay free forever).
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-300">
                {error}
              </div>
            )}

            <div className="flex justify-end gap-3 pt-1">
              <button type="button" className="btn btn--outline" onClick={onClose} disabled={saving}>
                Cancel
              </button>
              <button type="submit" className="btn btn--primary" disabled={saving}>
                {saving ? "Saving..." : "Save CPD Reflection"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
