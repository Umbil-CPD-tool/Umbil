"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Check, Clock, MessageCircle, Send, UserMinus, X } from "lucide-react";
import { messApi } from "@/lib/mess-room/client";
import { detectPotentialPii } from "@/lib/mess-room/validation";
import { MESS_PII_REMINDER } from "@/lib/mess-room/constants";
import type { MessConnectionWithPeer, MessMessage } from "@/lib/mess-room/types";
import { formatRelativeTime, MessAvatar, VerifiedBadgePill } from "./MessShared";

type Props = {
  currentUserId: string;
  initialConnectionId?: string | null;
  onSummaryChange: () => void;
  onNotify: (msg: string) => void;
};

export function MessConnectionsPanel({
  currentUserId,
  initialConnectionId = null,
  onSummaryChange,
  onNotify,
}: Props) {
  const [connections, setConnections] = useState<MessConnectionWithPeer[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(initialConnectionId);
  const [messages, setMessages] = useState<MessMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadConnections = useCallback(async () => {
    setLoading(true);
    try {
      const { connections: rows } = await messApi.listConnections();
      setConnections(rows);
      if (!activeId) {
        const firstAccepted = rows.find((r) => r.status === "accepted");
        if (firstAccepted) setActiveId(firstAccepted.id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [activeId]);

  useEffect(() => {
    void loadConnections();
  }, [loadConnections]);

  useEffect(() => {
    if (initialConnectionId) setActiveId(initialConnectionId);
  }, [initialConnectionId]);

  const loadMessages = useCallback(
    async (connectionId: string) => {
      setLoadingMessages(true);
      try {
        const { messages: list } = await messApi.listMessages(connectionId);
        setMessages(list);
        await messApi.markMessagesRead(connectionId);
        setConnections((prev) =>
          prev.map((c) => (c.id === connectionId ? { ...c, unread_count: 0 } : c))
        );
        onSummaryChange();
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingMessages(false);
      }
    },
    [onSummaryChange]
  );

  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return;
    }
    const conn = connections.find((c) => c.id === activeId && c.status === "accepted");
    if (conn) {
      void loadMessages(activeId);
    }
  }, [activeId, connections.length, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const incoming = connections.filter((c) => c.status === "pending" && c.direction === "incoming");
  const outgoing = connections.filter((c) => c.status === "pending" && c.direction === "outgoing");
  const accepted = connections.filter((c) => c.status === "accepted");
  const activeConn = accepted.find((c) => c.id === activeId) ?? null;

  const handleRespond = async (id: string, action: "accept" | "decline", name: string) => {
    try {
      await messApi.respondConnection(id, action);
      onNotify(action === "accept" ? `Connected with ${name}!` : `Declined request from ${name}`);
      if (action === "accept") setActiveId(id);
      await loadConnections();
      onSummaryChange();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Could not update request.");
    }
  };

  const handleRemove = async (id: string, label: string) => {
    if (!window.confirm(label)) return;
    try {
      await messApi.removeConnection(id);
      if (activeId === id) setActiveId(null);
      await loadConnections();
      onSummaryChange();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Could not remove connection.");
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConn || !draft.trim()) return;
    setSending(true);
    try {
      const { message } = await messApi.sendMessage(activeConn.id, draft.trim());
      setMessages((prev) => [...prev, message]);
      setDraft("");
      setConnections((prev) =>
        prev.map((c) =>
          c.id === activeConn.id
            ? { ...c, last_message_preview: message.body, last_message_at: message.created_at }
            : c
        )
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Could not send message.");
    } finally {
      setSending(false);
    }
  };

  const piiFlags = detectPotentialPii(draft);

  if (loading) {
    return (
      <div className="h-72 animate-pulse rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)]" />
    );
  }

  return (
    <div className="space-y-5">
      {/* Incoming Requests */}
      {incoming.length > 0 && (
        <div className="rounded-2xl border border-teal-500/30 bg-[var(--umbil-surface)] p-4">
          <h3 className="mb-3 text-sm font-bold text-[var(--umbil-text)]">
            Pending Connection Requests ({incoming.length})
          </h3>
          <div className="space-y-3">
            {incoming.map((req) => (
              <div
                key={req.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] p-3 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <Link href={`/mess-room/u/${req.peer.handle}`}>
                    <MessAvatar
                      name={req.peer.display_name}
                      color={req.peer.avatar_color}
                      avatarUrl={req.peer.avatar_url}
                      size="md"
                    />
                  </Link>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={`/mess-room/u/${req.peer.handle}`}
                        className="text-sm font-bold text-[var(--umbil-text)] hover:text-[var(--umbil-brand-teal)]"
                      >
                        {req.peer.display_name}
                      </Link>
                      <VerifiedBadgePill badge={req.peer.verified_badge} />
                    </div>
                    <p className="text-xs text-[var(--umbil-muted)]">
                      {[req.peer.grade, req.peer.specialty].filter(Boolean).join(" · ")}
                    </p>
                    {req.note && (
                      <p className="mt-1.5 rounded-lg bg-[var(--umbil-surface)] px-2.5 py-1.5 text-xs italic text-[var(--umbil-text)]/90">
                        &ldquo;{req.note}&rdquo;
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleRespond(req.id, "accept", req.peer.display_name)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--umbil-brand-teal)] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <Check size={14} />
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRespond(req.id, "decline", req.peer.display_name)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--umbil-divider)] px-3 py-1.5 text-xs font-semibold text-[var(--umbil-muted)] hover:bg-[var(--umbil-hover-bg)]"
                  >
                    <X size={14} />
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Accepted Connections + 1:1 Colleague Messages */}
      <div className="grid overflow-hidden rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] md:grid-cols-[260px_1fr]">
        <div className="border-b border-[var(--umbil-divider)] md:border-r md:border-b-0">
          <div className="border-b border-[var(--umbil-divider)] px-4 py-3 text-xs font-bold uppercase tracking-wider text-[var(--umbil-muted)]">
            Connections ({accepted.length})
          </div>
          {accepted.length === 0 ? (
            <div className="p-5 text-center text-xs text-[var(--umbil-muted)]">
              No connections yet. Browse the Clinician Directory or reply to threads to connect with colleagues.
            </div>
          ) : (
            <div className="max-h-[420px] divide-y divide-[var(--umbil-divider)] overflow-y-auto">
              {accepted.map((conn) => {
                const isActive = conn.id === activeId;
                return (
                  <button
                    key={conn.id}
                    type="button"
                    onClick={() => setActiveId(conn.id)}
                    className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors ${
                      isActive ? "bg-teal-500/10" : "hover:bg-[var(--umbil-hover-bg)]"
                    }`}
                  >
                    <MessAvatar
                      name={conn.peer.display_name}
                      color={conn.peer.avatar_color}
                      avatarUrl={conn.peer.avatar_url}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-[var(--umbil-text)]">
                          {conn.peer.display_name}
                        </span>
                        {conn.unread_count > 0 && (
                          <span className="rounded-full bg-[var(--umbil-brand-teal)] px-1.5 py-0.5 text-[10px] font-bold text-white">
                            {conn.unread_count}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-[var(--umbil-muted)]">
                        {conn.last_message_preview || conn.peer.grade || "Connected"}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Message Pane */}
        <div className="flex min-h-[380px] flex-col">
          {activeConn ? (
            <>
              <div className="flex items-center justify-between gap-3 border-b border-[var(--umbil-divider)] px-4 py-3">
                <Link
                  href={`/mess-room/u/${activeConn.peer.handle}`}
                  className="flex min-w-0 items-center gap-2.5"
                >
                  <MessAvatar
                    name={activeConn.peer.display_name}
                    color={activeConn.peer.avatar_color}
                    avatarUrl={activeConn.peer.avatar_url}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-bold text-[var(--umbil-text)]">
                        {activeConn.peer.display_name}
                      </span>
                      <VerifiedBadgePill badge={activeConn.peer.verified_badge} />
                    </div>
                    <p className="truncate text-xs text-[var(--umbil-muted)]">
                      {[activeConn.peer.grade, activeConn.peer.specialty].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() =>
                    handleRemove(
                      activeConn.id,
                      `Remove ${activeConn.peer.display_name} from your connections? This also removes your message history.`
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-[var(--umbil-muted)] hover:bg-red-500/10 hover:text-red-500"
                  title="Remove connection"
                >
                  <UserMinus size={14} />
                  <span className="hidden sm:inline">Remove</span>
                </button>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto bg-[var(--umbil-bg)]/50 p-4 max-h-[340px]">
                {loadingMessages ? (
                  <p className="text-center text-xs text-[var(--umbil-muted)]">Loading messages...</p>
                ) : messages.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[var(--umbil-muted)]">
                    <MessageCircle size={24} className="mx-auto mb-2 opacity-50" />
                    You&apos;re connected with {activeConn.peer.display_name}. Say hello or share details on a project!
                  </div>
                ) : (
                  messages.map((m) => {
                    const isMine = m.sender_id === currentUserId;
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
                      >
                        <div
                          className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap ${
                            isMine
                              ? "bg-[var(--umbil-brand-teal)] text-white"
                              : "border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] text-[var(--umbil-text)]"
                          }`}
                        >
                          {m.body}
                        </div>
                        <span className="mt-1 px-1 text-[10px] text-[var(--umbil-muted)]">
                          {formatRelativeTime(m.created_at)}
                        </span>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              <form
                onSubmit={handleSend}
                className="border-t border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-3"
              >
                {piiFlags.length > 0 && (
                  <div className="mb-2 flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-[var(--umbil-text)]">
                    <AlertTriangle size={13} className="shrink-0 text-amber-500" />
                    <span>{MESS_PII_REMINDER}</span>
                  </div>
                )}
                <div className="flex gap-2">
                  <input
                    className="form-control flex-1"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={`Message ${activeConn.peer.display_name}...`}
                    maxLength={2000}
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    className="btn btn--primary inline-flex items-center gap-1.5 px-4"
                  >
                    <Send size={15} />
                    Send
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-sm text-[var(--umbil-muted)]">
              <MessageCircle size={28} className="mb-2 opacity-40" />
              Select a connection on the left to message privately.
            </div>
          )}
        </div>
      </div>

      {/* Outgoing Pending */}
      {outgoing.length > 0 && (
        <div className="rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-4">
          <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[var(--umbil-muted)]">
            Sent Requests ({outgoing.length})
          </h3>
          <div className="space-y-2">
            {outgoing.map((req) => (
              <div
                key={req.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--umbil-divider)] px-3 py-2 text-sm"
              >
                <div className="flex items-center gap-2.5">
                  <MessAvatar
                    name={req.peer.display_name}
                    color={req.peer.avatar_color}
                    avatarUrl={req.peer.avatar_url}
                    size="sm"
                  />
                  <div>
                    <Link
                      href={`/mess-room/u/${req.peer.handle}`}
                      className="font-semibold text-[var(--umbil-text)] hover:text-[var(--umbil-brand-teal)]"
                    >
                      {req.peer.display_name}
                    </Link>
                    <span className="ml-2 inline-flex items-center gap-1 text-xs text-[var(--umbil-muted)]">
                      <Clock size={11} /> Pending
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemove(req.id, `Withdraw connection request to ${req.peer.display_name}?`)}
                  className="text-xs font-semibold text-[var(--umbil-muted)] hover:text-red-500"
                >
                  Withdraw
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
