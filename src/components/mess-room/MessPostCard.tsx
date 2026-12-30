"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BarChart2,
  Bookmark,
  BookOpenCheck,
  Check,
  Clock,
  ExternalLink,
  Flag,
  Handshake,
  Link2,
  MessageSquare,
  Pin,
  Sparkles,
  ThumbsUp,
} from "lucide-react";
import { getChannelLabel, getCollabTypeLabel } from "@/lib/mess-room/constants";
import { buildAskUmbilPrompt } from "@/lib/mess-room/cpdBridge";
import { savePendingQuestion } from "@/lib/pendingQuestion";
import { clearDraft } from "@/lib/store";
import type { MessPostWithAuthor } from "@/lib/mess-room/types";
import {
  formatRelativeTime,
  MessAvatar,
  PostTypeBadge,
  VerifiedBadgePill,
} from "./MessShared";

type Props = {
  post: MessPostWithAuthor;
  compact?: boolean;
  onToggleHelpful: (post: MessPostWithAuthor) => void;
  onToggleBookmark: (post: MessPostWithAuthor) => void;
  onVotePoll?: (post: MessPostWithAuthor, optionIndex: number) => void;
  onLogCpd: (post: MessPostWithAuthor) => void;
  onReport: (post: MessPostWithAuthor) => void;
  onCopyLink?: (post: MessPostWithAuthor) => void;
  onTogglePin?: (post: MessPostWithAuthor) => void;
  onConnectCollaborator?: (post: MessPostWithAuthor) => void;
  currentUserId?: string | null;
  isAdmin?: boolean;
};

export function MessPostCard({
  post,
  compact = false,
  onToggleHelpful,
  onToggleBookmark,
  onVotePoll,
  onLogCpd,
  onReport,
  onCopyLink,
  onTogglePin,
  onConnectCollaborator,
  currentUserId,
  isAdmin = false,
}: Props) {
  const router = useRouter();

  const handleAskUmbil = async () => {
    const prompt = buildAskUmbilPrompt(post);
    await clearDraft("dashboard");
    savePendingQuestion(prompt);
    router.push("/dashboard");
  };

  const handleShare = () => {
    if (typeof window !== "undefined") {
      const url = `${window.location.origin}/mess-room/thread/${post.id}`;
      void navigator.clipboard?.writeText(url);
    }
    onCopyLink?.(post);
  };

  const authorMeta = [post.author.grade, post.author.nation]
    .filter(Boolean)
    .join(" · ");

  const hasVoted = post.viewer_poll_vote !== null && post.viewer_poll_vote !== undefined;

  return (
    <article className="rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-5 transition-colors hover:border-[var(--umbil-brand-teal)]/40">
      {/* Header */}
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link href={`/mess-room/u/${post.author.handle}`} className="shrink-0">
            <MessAvatar
              name={post.author.display_name}
              color={post.author.avatar_color}
              avatarUrl={post.author.avatar_url}
              size="md"
            />
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href={`/mess-room/u/${post.author.handle}`}
                className="truncate text-sm font-bold text-[var(--umbil-text)] hover:text-[var(--umbil-brand-teal)]"
              >
                {post.author.display_name}
              </Link>
              <VerifiedBadgePill badge={post.author.verified_badge} />
              <span className="text-xs text-[var(--umbil-muted)]">
                · {formatRelativeTime(post.created_at)}
              </span>
            </div>
            <div className="truncate text-xs text-[var(--umbil-muted)]">
              {authorMeta || "Umbil Clinician"}
              {" · "}
              <span className="font-medium text-[var(--umbil-text)]/80">
                {getChannelLabel(post.channel)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {post.is_pinned && (
            <span
              title="Pinned by Umbil"
              className="inline-flex items-center gap-1 rounded-full bg-teal-500/12 px-2 py-0.5 text-[11px] font-semibold text-[var(--umbil-brand-teal)]"
            >
              <Pin size={11} />
              Pinned
            </span>
          )}
          <PostTypeBadge type={post.post_type} />
        </div>
      </div>

      {/* Title & Body */}
      <Link href={`/mess-room/thread/${post.id}`} className="group block">
        <h3 className="mb-2 text-lg font-bold leading-snug text-[var(--umbil-text)] transition-colors group-hover:text-[var(--umbil-brand-teal)]">
          {post.title}
        </h3>
        <p
          className={`whitespace-pre-line text-[0.95rem] leading-relaxed text-[var(--umbil-text)]/90 ${
            compact ? "line-clamp-4" : ""
          }`}
        >
          {post.body}
        </p>
      </Link>

      {/* Journal Club Citation Box */}
      {post.post_type === "journal_club" &&
        (post.paper_title || post.paper_url || post.paper_takeaway) && (
          <div className="mt-3.5 rounded-xl border border-sky-500/25 border-l-4 border-l-sky-500 bg-sky-500/5 p-3.5">
            {(post.paper_journal || post.paper_year) && (
              <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                {[post.paper_journal, post.paper_year].filter(Boolean).join(" · ")}
              </div>
            )}
            {post.paper_title && (
              <div className="text-sm font-semibold text-[var(--umbil-text)]">
                {post.paper_url ? (
                  <a
                    href={post.paper_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[var(--umbil-text)] hover:text-[var(--umbil-brand-teal)] hover:underline"
                  >
                    {post.paper_title}
                    <ExternalLink size={13} className="shrink-0 text-[var(--umbil-brand-teal)]" />
                  </a>
                ) : (
                  post.paper_title
                )}
              </div>
            )}
            {!post.paper_title && post.paper_url && (
              <a
                href={post.paper_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--umbil-brand-teal)] hover:underline"
              >
                Read source paper <ExternalLink size={12} />
              </a>
            )}
            {post.paper_takeaway && (
              <p className="mt-2 text-xs leading-relaxed text-[var(--umbil-muted)]">
                <strong className="text-[var(--umbil-text)]">Clinical bottom line:</strong>{" "}
                {post.paper_takeaway}
              </p>
            )}
          </div>
        )}

      {/* Collaboration Call Brief */}
      {post.post_type === "collaboration" && (
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/6 px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`rounded-full px-2.5 py-0.5 font-bold uppercase tracking-wide ${
                post.collab_status === "open"
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : "bg-[var(--umbil-hover-bg)] text-[var(--umbil-muted)]"
              }`}
            >
              {post.collab_status === "open" ? "Open Call" : "Filled"}
            </span>
            <span className="font-semibold text-[var(--umbil-text)]">
              {getCollabTypeLabel(post.collab_type)}
            </span>
            {post.collab_commitment && (
              <span className="inline-flex items-center gap-1 text-[var(--umbil-muted)]">
                <Clock size={12} />
                {post.collab_commitment}
              </span>
            )}
          </div>
          {post.collab_status === "open" &&
            onConnectCollaborator &&
            currentUserId &&
            currentUserId !== post.author_id && (
              <button
                type="button"
                onClick={() => onConnectCollaborator(post)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600/30 bg-emerald-600/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-600/20 dark:text-emerald-300"
              >
                <Handshake size={13} />
                Connect to collaborate
              </button>
            )}
        </div>
      )}

      {/* Quick Clinical Poll */}
      {post.poll_options && post.poll_options.length >= 2 && (
        <div className="mt-3.5 rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] p-3.5">
          <div className="mb-2.5 flex items-center justify-between text-xs text-[var(--umbil-muted)]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--umbil-text)]">
              <BarChart2 size={14} className="text-[var(--umbil-brand-teal)]" />
              Quick Mess Poll
            </span>
            <span>
              {post.poll_total_votes} {post.poll_total_votes === 1 ? "vote" : "votes"}
            </span>
          </div>

          <div className="space-y-2">
            {post.poll_options.map((option, idx) => {
              const count = post.poll_counts?.[idx] ?? 0;
              const pct =
                post.poll_total_votes > 0
                  ? Math.round((count / post.poll_total_votes) * 100)
                  : 0;
              const isSelected = post.viewer_poll_vote === idx;

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onVotePoll?.(post, idx)}
                  className={`relative flex w-full items-center justify-between overflow-hidden rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                    isSelected
                      ? "border-[var(--umbil-brand-teal)] text-[var(--umbil-text)]"
                      : "border-[var(--umbil-divider)] bg-[var(--umbil-surface)] text-[var(--umbil-text)] hover:border-[var(--umbil-brand-teal)]/60"
                  }`}
                >
                  {hasVoted && (
                    <span
                      className={`pointer-events-none absolute inset-y-0 left-0 transition-all duration-300 ${
                        isSelected ? "bg-teal-500/20" : "bg-[var(--umbil-hover-bg)]"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5 pr-3">
                    {isSelected && (
                      <Check size={13} className="shrink-0 text-[var(--umbil-brand-teal)]" />
                    )}
                    <span>{option}</span>
                  </span>
                  {hasVoted && (
                    <span className="relative z-10 shrink-0 font-bold text-[var(--umbil-muted)]">
                      {pct}%
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {!hasVoted && (
            <p className="mt-2 text-[11px] text-[var(--umbil-muted)]">
              Tap an option to vote and see peer results.
            </p>
          )}
        </div>
      )}

      {/* Tags */}
      {post.tags && post.tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {post.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--umbil-muted)]"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      {/* Footer Action Bar */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--umbil-divider)] pt-3">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => onToggleHelpful(post)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              post.viewer_has_helpful
                ? "bg-teal-500/15 text-[var(--umbil-brand-teal)]"
                : "text-[var(--umbil-muted)] hover:bg-[var(--umbil-hover-bg)] hover:text-[var(--umbil-text)]"
            }`}
          >
            <ThumbsUp size={14} />
            <span>Helpful</span>
            {post.helpful_count > 0 && <span>({post.helpful_count})</span>}
          </button>

          <Link
            href={`/mess-room/thread/${post.id}`}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[var(--umbil-muted)] transition-colors hover:bg-[var(--umbil-hover-bg)] hover:text-[var(--umbil-text)]"
          >
            <MessageSquare size={14} />
            <span>
              {post.reply_count} {post.reply_count === 1 ? "Reply" : "Replies"}
            </span>
          </Link>

          <button
            type="button"
            onClick={() => onToggleBookmark(post)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              post.viewer_has_bookmarked
                ? "bg-teal-500/15 text-[var(--umbil-brand-teal)]"
                : "text-[var(--umbil-muted)] hover:bg-[var(--umbil-hover-bg)] hover:text-[var(--umbil-text)]"
            }`}
            aria-label={post.viewer_has_bookmarked ? "Remove bookmark" : "Bookmark thread"}
          >
            <Bookmark size={14} fill={post.viewer_has_bookmarked ? "currentColor" : "none"} />
            <span className="hidden sm:inline">{post.viewer_has_bookmarked ? "Saved" : "Save"}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => onLogCpd(post)}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[var(--umbil-muted)] transition-colors hover:bg-[var(--umbil-hover-bg)] hover:text-[var(--umbil-brand-teal)]"
            title="Log this discussion to your CPD Learning Log"
          >
            <BookOpenCheck size={14} />
            <span>Log CPD</span>
          </button>

          <button
            type="button"
            onClick={handleAskUmbil}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[var(--umbil-muted)] transition-colors hover:bg-[var(--umbil-hover-bg)] hover:text-[var(--umbil-brand-teal)]"
            title="Explore this topic in Umbil AI"
          >
            <Sparkles size={14} />
            <span>Ask Umbil</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center rounded-lg p-1.5 text-[var(--umbil-muted)] transition-colors hover:bg-[var(--umbil-hover-bg)] hover:text-[var(--umbil-brand-teal)]"
            title="Copy thread link"
            aria-label="Copy thread link"
          >
            <Link2 size={14} />
          </button>

          {isAdmin && onTogglePin && (
            <button
              type="button"
              onClick={() => onTogglePin(post)}
              className={`inline-flex items-center rounded-lg p-1.5 transition-colors ${
                post.is_pinned
                  ? "bg-teal-500/15 text-[var(--umbil-brand-teal)]"
                  : "text-[var(--umbil-muted)] hover:bg-[var(--umbil-hover-bg)] hover:text-[var(--umbil-brand-teal)]"
              }`}
              title={post.is_pinned ? "Unpin thread" : "Pin thread"}
              aria-label={post.is_pinned ? "Unpin thread" : "Pin thread"}
            >
              <Pin size={13} />
            </button>
          )}

          <button
            type="button"
            onClick={() => onReport(post)}
            className="inline-flex items-center rounded-lg p-1.5 text-[var(--umbil-muted)] transition-colors hover:bg-red-500/10 hover:text-red-500"
            title="Report thread"
            aria-label="Report thread"
          >
            <Flag size={13} />
          </button>
        </div>
      </div>
    </article>
  );
}
