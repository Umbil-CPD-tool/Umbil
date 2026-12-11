"use client";

import { useEffect, useId, useRef, useState } from "react";
import { findChatHistory } from "@/lib/store/chat";
import type { ChatSearchHit } from "@umbil/shared";

const formatChatDate = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

type ChatHistorySearchProps = {
  open: boolean;
  onClose: () => void;
  onOpenChat: (conversationId: string) => void;
};

export const ChatHistorySearch = ({ open, onClose, onOpenChat }: ChatHistorySearchProps) => {
  const titleId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<ChatSearchHit[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setHits([]);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
    // Reset only when the dialog opens. onClose is read for Escape.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handle = window.setTimeout(() => {
      const trimmed = query.trim();
      if (trimmed.length < 2) {
        setHits([]);
        setSearching(false);
        return;
      }
      setSearching(true);
      void findChatHistory(trimmed)
        .then(setHits)
        .finally(() => setSearching(false));
    }, 250);
    return () => window.clearTimeout(handle);
  }, [open, query]);

  if (!open) return null;

  return (
    <div className="chat-search-backdrop" onClick={onClose}>
      <div
        className="chat-search-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="chat-search-header">
          <h2 id={titleId}>Search chats</h2>
          <button type="button" className="chat-search-close" onClick={onClose} aria-label="Close search">
            ×
          </button>
        </div>
        <input
          ref={inputRef}
          className="form-control chat-search-input"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by word, for example editorial or empagliflozin"
          aria-label="Search your chats"
          autoFocus
        />
        <div className="chat-search-results">
          {searching ? <p className="chat-search-empty">Searching…</p> : null}
          {!searching && query.trim().length >= 2 && hits.length === 0 ? (
            <p className="chat-search-empty">No chats match those words.</p>
          ) : null}
          {!searching && query.trim().length < 2 ? (
            <p className="chat-search-empty">Type at least two letters.</p>
          ) : null}
          {hits.map((hit) => (
            <button
              key={hit.conversationId}
              type="button"
              className="chat-search-hit"
              onClick={() => onOpenChat(hit.conversationId)}
            >
              <span className="chat-search-title">{hit.title}</span>
              <span className="chat-search-date">{formatChatDate(hit.matchedAt)}</span>
              <span className="chat-search-snippet">{hit.snippet}</span>
            </button>
          ))}
        </div>
      </div>
      <style jsx global>{`
        .chat-search-backdrop {
          position: fixed;
          inset: 0;
          z-index: 1200;
          background: rgba(0, 0, 0, 0.55);
          display: flex;
          align-items: flex-start;
          justify-content: center;
          padding: 10vh 16px 16px;
        }
        .chat-search-modal {
          width: min(560px, 100%);
          max-height: min(70vh, 640px);
          overflow: hidden;
          display: flex;
          flex-direction: column;
          background: var(--umbil-surface);
          color: var(--umbil-text);
          border: 1px solid var(--umbil-card-border);
          border-radius: 12px;
          padding: 16px;
        }
        .chat-search-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; flex-shrink: 0; }
        .chat-search-header h2 { margin: 0; font-size: 1.1rem; }
        .chat-search-close { background: none; border: none; color: var(--umbil-text); font-size: 1.5rem; cursor: pointer; line-height: 1; }
        .chat-search-input { flex-shrink: 0; }
        .chat-search-results { margin-top: 12px; display: flex; flex-direction: column; gap: 8px; overflow: auto; min-height: 0; }
        .chat-search-empty { color: var(--umbil-muted); margin: 8px 0; }
        .chat-search-hit {
          text-align: left;
          background: var(--umbil-hover-bg);
          border: 1px solid var(--umbil-divider);
          border-radius: 8px;
          padding: 10px 12px;
          cursor: pointer;
          color: var(--umbil-text);
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .chat-search-hit:hover { border-color: var(--umbil-brand-teal); }
        .chat-search-title { font-weight: 650; }
        .chat-search-date { font-size: 0.8rem; color: var(--umbil-muted); }
        .chat-search-snippet { font-size: 0.85rem; color: var(--umbil-muted); }
      `}</style>
    </div>
  );
};
