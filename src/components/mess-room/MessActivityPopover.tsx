"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, MessageCircle, MessageSquare, ThumbsUp, UserPlus } from "lucide-react";
import { messApi } from "@/lib/mess-room/client";
import type { MessActivityItem } from "@/lib/mess-room/types";
import { formatRelativeTime, MessAvatar } from "./MessShared";

const LAST_SEEN_KEY = "umbil_mess_activity_seen_at";

export function MessActivityPopover({
  onSelectConnectionsTab,
}: {
  onSelectConnectionsTab?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<MessActivityItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const computeUnread = (list: MessActivityItem[]) => {
    try {
      const seenAt = Number(window.localStorage.getItem(LAST_SEEN_KEY) || "0");
      return list.filter((item) => Date.parse(item.created_at) > seenAt).length;
    } catch {
      return 0;
    }
  };

  useEffect(() => {
    let active = true;
    void messApi
      .getActivity()
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setUnreadCount(computeUnread(res.items));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const toggleOpen = async () => {
    const next = !open;
    setOpen(next);
    if (next) {
      setLoading(true);
      try {
        const res = await messApi.getActivity();
        setItems(res.items);
        window.localStorage.setItem(LAST_SEEN_KEY, String(Date.now()));
        setUnreadCount(0);
      } catch {
        /* ignore */
      } finally {
        setLoading(false);
      }
    }
  };

  const iconFor = (type: MessActivityItem["type"]) => {
    if (type === "helpful") return <ThumbsUp size={12} className="text-[var(--umbil-brand-teal)]" />;
    if (type === "connection_request") return <UserPlus size={12} className="text-emerald-500" />;
    if (type === "message") return <MessageCircle size={12} className="text-sky-500" />;
    return <MessageSquare size={12} className="text-[var(--umbil-brand-teal)]" />;
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={toggleOpen}
        className="relative inline-flex items-center justify-center rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-2 text-[var(--umbil-muted)] transition-colors hover:border-[var(--umbil-brand-teal)] hover:text-[var(--umbil-text)]"
        aria-label="Mess Room activity"
        title="Recent activity"
      >
        <Bell size={16} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--umbil-brand-teal)] px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-[180] mt-2 w-80 overflow-hidden rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] shadow-xl sm:w-96">
          <div className="border-b border-[var(--umbil-divider)] px-4 py-3 text-xs font-bold uppercase tracking-wider text-[var(--umbil-muted)]">
            Recent Activity
          </div>
          <div className="max-h-80 divide-y divide-[var(--umbil-divider)] overflow-y-auto">
            {loading ? (
              <div className="p-5 text-center text-xs text-[var(--umbil-muted)]">Loading...</div>
            ) : items.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--umbil-muted)]">
                No recent notifications yet. Replies, helpful endorsements, and connection requests will appear here.
              </div>
            ) : (
              items.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={() => {
                    setOpen(false);
                    if (
                      (item.type === "connection_request" || item.type === "message") &&
                      onSelectConnectionsTab
                    ) {
                      onSelectConnectionsTab();
                    }
                  }}
                  className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-[var(--umbil-hover-bg)]"
                >
                  <MessAvatar
                    name={item.actor.display_name}
                    color={item.actor.avatar_color}
                    avatarUrl={item.actor.avatar_url}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs leading-snug text-[var(--umbil-text)]">
                      <span className="font-bold">{item.actor.display_name}</span>{" "}
                      <span className="text-[var(--umbil-muted)]">{item.title}</span>
                    </p>
                    {item.preview && (
                      <p className="mt-0.5 line-clamp-1 text-xs text-[var(--umbil-muted)]">
                        &ldquo;{item.preview}&rdquo;
                      </p>
                    )}
                    <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[var(--umbil-muted)]">
                      {iconFor(item.type)}
                      <span>{formatRelativeTime(item.created_at)}</span>
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
