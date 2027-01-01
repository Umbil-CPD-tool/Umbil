"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Clock, Handshake, MessageCircle, Search, UserPlus } from "lucide-react";
import { UK_NATIONS } from "@/lib/clinicalProfile";
import { messApi } from "@/lib/mess-room/client";
import type { MessDirectoryEntry } from "@/lib/mess-room/types";
import { MessAvatar, VerifiedBadgePill } from "./MessShared";

type Props = {
  hasProfile: boolean;
  onRequireProfile: () => void;
  onConnectionChanged: () => void;
  onOpenMessages: (connectionId: string) => void;
  onNotify: (msg: string) => void;
};

export function MessDirectory({
  hasProfile,
  onRequireProfile,
  onConnectionChanged,
  onOpenMessages,
  onNotify,
}: Props) {
  const [profiles, setProfiles] = useState<MessDirectoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [nation, setNation] = useState("");
  const [openCollabOnly, setOpenCollabOnly] = useState(false);
  const [connectingTarget, setConnectingTarget] = useState<MessDirectoryEntry | null>(null);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    try {
      const { profiles: list } = await messApi.listDirectory({
        q: query,
        nation,
        open_to_collaborate: openCollabOnly,
      });
      setProfiles(list);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [query, nation, openCollabOnly]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadDirectory();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadDirectory]);

  const handleSendConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!connectingTarget) return;
    setSending(true);
    try {
      await messApi.requestConnection(connectingTarget.user_id, note.trim() || undefined);
      setConnectingTarget(null);
      setNote("");
      onNotify(`Connection request sent to ${connectingTarget.display_name}`);
      await loadDirectory();
      onConnectionChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Could not send request.");
    } finally {
      setSending(false);
    }
  };

  const handleAccept = async (entry: MessDirectoryEntry) => {
    if (!entry.connection_id) return;
    try {
      await messApi.respondConnection(entry.connection_id, "accept");
      onNotify(`Connected with ${entry.display_name}!`);
      await loadDirectory();
      onConnectionChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Could not accept connection.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--umbil-muted)]"
            />
            <input
              className="w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] py-2.5 pr-3 pl-9 text-sm text-[var(--umbil-text)] placeholder:text-[var(--umbil-muted)] focus:border-[var(--umbil-brand-teal)] focus:outline-none"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search clinicians by name, specialty, hospital, or research interest..."
            />
          </div>
          <div className="w-full shrink-0 sm:w-44">
            <select
              className="w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] px-3 py-2.5 text-sm text-[var(--umbil-text)] focus:border-[var(--umbil-brand-teal)] focus:outline-none"
              value={nation}
              onChange={(e) => setNation(e.target.value)}
              aria-label="Filter by UK nation"
            >
              <option value="">All UK nations</option>
              {UK_NATIONS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--umbil-muted)]">
          <input
            type="checkbox"
            checked={openCollabOnly}
            onChange={(e) => setOpenCollabOnly(e.target.checked)}
            className="h-4 w-4 accent-[var(--umbil-brand-teal)]"
          />
          <Handshake size={14} className="text-emerald-600 dark:text-emerald-400" />
          Show clinicians open to collaborate only
        </label>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-44 animate-pulse rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)]"
            />
          ))}
        </div>
      ) : profiles.length === 0 ? (
        <div className="rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-10 text-center">
          <p className="font-semibold text-[var(--umbil-text)]">No matching clinicians yet</p>
          <p className="mt-1 text-sm text-[var(--umbil-muted)]">
            Try clearing a filter — or invite a colleague to join the Umbil Mess Room.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {profiles.map((p) => (
            <div
              key={p.user_id}
              className="flex flex-col justify-between rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-4 transition-colors hover:border-[var(--umbil-brand-teal)]/40"
            >
              <div>
                <div className="flex items-start gap-3">
                  <Link href={`/mess-room/u/${p.handle}`}>
                    <MessAvatar
                      name={p.display_name}
                      color={p.avatar_color}
                      avatarUrl={p.avatar_url}
                      size="md"
                    />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={`/mess-room/u/${p.handle}`}
                        className="truncate text-sm font-bold text-[var(--umbil-text)] hover:text-[var(--umbil-brand-teal)]"
                      >
                        {p.display_name}
                      </Link>
                      <VerifiedBadgePill badge={p.verified_badge} />
                    </div>
                    <p className="truncate text-xs text-[var(--umbil-muted)]">
                      {[p.grade, p.specialty].filter(Boolean).join(" · ") || "Clinician"}
                    </p>
                    {(p.institution || p.nation) && (
                      <p className="truncate text-xs text-[var(--umbil-muted)]">
                        {[p.institution, p.nation].filter(Boolean).join(" · ")}
                      </p>
                    )}
                  </div>
                </div>

                {p.bio && (
                  <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[var(--umbil-text)]/85">
                    {p.bio}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {p.open_to_collaborate && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      <Handshake size={11} />
                      Open to collaborate
                    </span>
                  )}
                  {(p.interests ?? []).slice(0, 3).map((interest) => (
                    <span
                      key={interest}
                      className="rounded-full border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] px-2 py-0.5 text-[11px] text-[var(--umbil-muted)]"
                    >
                      {interest}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--umbil-divider)] pt-3">
                <Link
                  href={`/mess-room/u/${p.handle}`}
                  className="text-xs font-semibold text-[var(--umbil-brand-teal)] hover:underline"
                >
                  View profile
                </Link>

                {p.connection_status === "accepted" && p.connection_id ? (
                  <button
                    type="button"
                    onClick={() => onOpenMessages(p.connection_id!)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-teal-500/30 bg-teal-500/10 px-3 py-1.5 text-xs font-semibold text-[var(--umbil-brand-teal)] hover:bg-teal-500/20"
                  >
                    <MessageCircle size={13} />
                    Message
                  </button>
                ) : p.connection_status === "pending_outgoing" ? (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--umbil-hover-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--umbil-muted)]">
                    <Clock size={12} />
                    Pending
                  </span>
                ) : p.connection_status === "pending_incoming" ? (
                  <button
                    type="button"
                    onClick={() => handleAccept(p)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--umbil-brand-teal)] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <Check size={13} />
                    Accept
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (!hasProfile) {
                        onRequireProfile();
                        return;
                      }
                      setConnectingTarget(p);
                      setNote("");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--umbil-divider)] px-3 py-1.5 text-xs font-semibold text-[var(--umbil-text)] transition-colors hover:border-[var(--umbil-brand-teal)] hover:text-[var(--umbil-brand-teal)]"
                  >
                    <UserPlus size={13} />
                    Connect
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {connectingTarget && (
        <div
          className="fixed inset-0 z-[230] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setConnectingTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-[var(--umbil-text)]">
              Connect with {connectingTarget.display_name}
            </h3>
            <p className="mt-1 text-xs text-[var(--umbil-muted)]">
              Add an optional short note so they know what you&apos;d like to connect or collaborate on.
            </p>
            <form onSubmit={handleSendConnect} className="mt-4 space-y-4">
              <textarea
                className="form-control"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Hi! Also working on a primary care QIA — would love to compare notes."
                maxLength={280}
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  className="btn btn--outline"
                  onClick={() => setConnectingTarget(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn--primary" disabled={sending}>
                  {sending ? "Sending..." : "Send Request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
