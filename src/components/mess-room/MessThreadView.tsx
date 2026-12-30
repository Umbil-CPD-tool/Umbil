"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CornerDownRight,
  Edit3,
  Flag,
  Pin,
  Send,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { useUserEmail } from "@/hooks/useUserEmail";
import { messApi } from "@/lib/mess-room/client";
import { detectPotentialPii } from "@/lib/mess-room/validation";
import { MESS_PII_REMINDER } from "@/lib/mess-room/constants";
import type {
  MessCommentWithAuthor,
  MessPostWithAuthor,
  MessProfile,
  MessProfileBootstrap,
} from "@/lib/mess-room/types";
import Toast from "@/components/Toast";
import { MessPostCard } from "./MessPostCard";
import { MessCpdModal } from "./MessCpdModal";
import { MessReportModal } from "./MessReportModal";
import { MessProfileSetupModal } from "./MessProfileSetupModal";
import {
  formatRelativeTime,
  MessAvatar,
  MessLoggedOutGate,
  VerifiedBadgePill,
} from "./MessShared";

export function MessThreadView({ threadId }: { threadId: string }) {
  const router = useRouter();
  const { email, loading: userLoading } = useUserEmail();
  const [post, setPost] = useState<MessPostWithAuthor | null>(null);
  const [comments, setComments] = useState<MessCommentWithAuthor[]>([]);
  const [myProfile, setMyProfile] = useState<MessProfile | null>(null);
  const [bootstrap, setBootstrap] = useState<MessProfileBootstrap | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Inline post editing state
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editBody, setEditBody] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [replyBody, setReplyBody] = useState("");
  const [replyTo, setReplyTo] = useState<{ id: string; authorName: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [cpdOpen, setCpdOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<{
    target_type: "post" | "comment" | "profile";
    target_id: string;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadThread = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [threadRes, profileRes] = await Promise.all([
        messApi.getThread(threadId),
        messApi.getMyProfile(),
      ]);
      setPost(threadRes.post);
      setComments(threadRes.comments);
      setMyProfile(profileRes.profile);
      setBootstrap(profileRes.bootstrap);
      setIsAdmin(profileRes.isAdmin);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load thread.");
    } finally {
      setLoading(false);
    }
  }, [threadId]);

  useEffect(() => {
    if (!userLoading && email) {
      void loadThread();
    }
  }, [userLoading, email, loadThread]);

  if (userLoading) {
    return <div className="p-10 text-center text-sm text-[var(--umbil-muted)]">Loading...</div>;
  }
  if (!email) {
    return <MessLoggedOutGate />;
  }

  const handleTogglePostReaction = async (kind: "helpful" | "bookmark") => {
    if (!post) return;
    try {
      const res = await messApi.toggleReaction({
        target_type: "post",
        target_id: post.id,
        kind,
      });
      setPost((prev) =>
        prev
          ? {
              ...prev,
              viewer_has_helpful: kind === "helpful" ? res.active : prev.viewer_has_helpful,
              viewer_has_bookmarked: kind === "bookmark" ? res.active : prev.viewer_has_bookmarked,
              helpful_count:
                kind === "helpful" && typeof res.helpful_count === "number"
                  ? res.helpful_count
                  : prev.helpful_count,
            }
          : prev
      );
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Could not save reaction.");
    }
  };

  const handleVotePoll = async (target: MessPostWithAuthor, optionIndex: number) => {
    try {
      const res = await messApi.votePoll(target.id, optionIndex);
      setPost((prev) =>
        prev
          ? {
              ...prev,
              poll_counts: res.poll_counts,
              poll_total_votes: res.poll_total_votes,
              viewer_poll_vote: res.viewer_poll_vote,
            }
          : prev
      );
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Could not record vote.");
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!post) return;
    setSavingEdit(true);
    try {
      const { post: updated } = await messApi.updatePost(post.id, {
        title: editTitle.trim(),
        body: editBody.trim(),
      });
      setPost(updated);
      setEditing(false);
      setToast("Thread updated.");
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Could not update thread.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleTogglePin = async () => {
    if (!post) return;
    try {
      const { post: updated } = await messApi.updatePost(post.id, { is_pinned: !post.is_pinned });
      setPost(updated);
      setToast(updated.is_pinned ? "Thread pinned." : "Thread unpinned.");
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Could not update pin.");
    }
  };

  const handleToggleCollabStatus = async () => {
    if (!post) return;
    const nextStatus = post.collab_status === "open" ? "filled" : "open";
    try {
      const { post: updated } = await messApi.updatePost(post.id, { collab_status: nextStatus });
      setPost(updated);
      setToast(
        nextStatus === "filled"
          ? "Collaboration marked as filled."
          : "Collaboration reopened."
      );
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Could not update status.");
    }
  };

  const handleDeletePost = async () => {
    if (!post || !window.confirm("Delete this Mess Room thread and all its replies?")) return;
    try {
      await messApi.deletePost(post.id);
      router.push("/mess-room");
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Could not delete thread.");
    }
  };

  const handleSubmitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!post || !replyBody.trim()) return;
    if (!myProfile) {
      setProfileModalOpen(true);
      return;
    }
    setSubmitting(true);
    try {
      await messApi.createComment(post.id, {
        body: replyBody.trim(),
        parent_comment_id: replyTo?.id ?? null,
      });
      setReplyBody("");
      setReplyTo(null);
      await loadThread();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Could not post reply.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleCommentHelpful = async (commentId: string) => {
    try {
      const res = await messApi.toggleReaction({
        target_type: "comment",
        target_id: commentId,
        kind: "helpful",
      });
      const patchNode = (list: MessCommentWithAuthor[]): MessCommentWithAuthor[] =>
        list.map((c) => ({
          ...c,
          viewer_has_helpful: c.id === commentId ? res.active : c.viewer_has_helpful,
          helpful_count:
            c.id === commentId && typeof res.helpful_count === "number"
              ? res.helpful_count
              : c.helpful_count,
          replies: patchNode(c.replies),
        }));
      setComments((prev) => patchNode(prev));
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Could not react.");
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!window.confirm("Delete this reply?")) return;
    try {
      await messApi.deleteComment(commentId);
      await loadThread();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Could not delete reply.");
    }
  };

  const handleConnectFromCollab = async () => {
    if (!post) return;
    if (!myProfile) {
      setProfileModalOpen(true);
      return;
    }
    try {
      await messApi.requestConnection(
        post.author_id,
        `Interested in collaborating on "${post.title.slice(0, 120)}"`
      );
      setToast(`Connection request sent to ${post.author.display_name}!`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Could not connect.");
    }
  };

  const piiFlags = detectPotentialPii(replyBody);
  const editPiiFlags = detectPotentialPii(editTitle, editBody);

  const renderComment = (comment: MessCommentWithAuthor, isReply = false) => (
    <div
      key={comment.id}
      className={`${
        isReply
          ? "mt-3 ml-6 border-l-2 border-[var(--umbil-divider)] pl-4"
          : "rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-4"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link href={`/mess-room/u/${comment.author.handle}`}>
            <MessAvatar
              name={comment.author.display_name}
              color={comment.author.avatar_color}
              avatarUrl={comment.author.avatar_url}
              size="sm"
            />
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href={`/mess-room/u/${comment.author.handle}`}
                className="text-sm font-bold text-[var(--umbil-text)] hover:text-[var(--umbil-brand-teal)]"
              >
                {comment.author.display_name}
              </Link>
              <VerifiedBadgePill badge={comment.author.verified_badge} />
              <span className="text-xs text-[var(--umbil-muted)]">
                · {formatRelativeTime(comment.created_at)}
              </span>
            </div>
            {comment.author.grade && (
              <p className="text-xs text-[var(--umbil-muted)]">{comment.author.grade}</p>
            )}
          </div>
        </div>
      </div>

      <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-[var(--umbil-text)]/90">
        {comment.body}
      </p>

      <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs">
        <button
          type="button"
          onClick={() => handleToggleCommentHelpful(comment.id)}
          className={`inline-flex items-center gap-1 font-semibold ${
            comment.viewer_has_helpful
              ? "text-[var(--umbil-brand-teal)]"
              : "text-[var(--umbil-muted)] hover:text-[var(--umbil-text)]"
          }`}
        >
          <ThumbsUp size={13} />
          Helpful {comment.helpful_count > 0 ? `(${comment.helpful_count})` : ""}
        </button>

        {!isReply && (
          <button
            type="button"
            onClick={() =>
              setReplyTo({ id: comment.id, authorName: comment.author.display_name })
            }
            className="inline-flex items-center gap-1 font-semibold text-[var(--umbil-muted)] hover:text-[var(--umbil-brand-teal)]"
          >
            <CornerDownRight size={13} />
            Reply
          </button>
        )}

        <button
          type="button"
          onClick={() => setReportTarget({ target_type: "comment", target_id: comment.id })}
          className="inline-flex items-center gap-1 text-[var(--umbil-muted)] hover:text-red-500"
        >
          <Flag size={12} />
          Report
        </button>

        {comment.can_delete && (
          <button
            type="button"
            onClick={() => handleDeleteComment(comment.id)}
            className="inline-flex items-center gap-1 text-[var(--umbil-muted)] hover:text-red-500"
          >
            <Trash2 size={12} />
            Delete
          </button>
        )}
      </div>

      {comment.replies.length > 0 && (
        <div className="mt-2 space-y-2">
          {comment.replies.map((child) => renderComment(child, true))}
        </div>
      )}
    </div>
  );

  return (
    <section className="main-content">
      <div className="mx-auto w-full max-w-3xl px-4 py-6 pb-20 md:px-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/mess-room"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--umbil-muted)] hover:text-[var(--umbil-brand-teal)]"
          >
            <ArrowLeft size={16} />
            Back to Mess Room
          </Link>

          {post && (
            <div className="flex flex-wrap items-center gap-2">
              {isAdmin && (
                <button
                  type="button"
                  onClick={handleTogglePin}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--umbil-divider)] px-3 py-1.5 text-xs font-semibold text-[var(--umbil-text)] hover:bg-[var(--umbil-hover-bg)]"
                >
                  <Pin size={13} className="text-[var(--umbil-brand-teal)]" />
                  {post.is_pinned ? "Unpin" : "Pin"}
                </button>
              )}
              {post.can_edit && !editing && (
                <button
                  type="button"
                  onClick={() => {
                    setEditTitle(post.title);
                    setEditBody(post.body);
                    setEditing(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--umbil-divider)] px-3 py-1.5 text-xs font-semibold text-[var(--umbil-text)] hover:bg-[var(--umbil-hover-bg)]"
                >
                  <Edit3 size={13} />
                  Edit
                </button>
              )}
              {post.can_edit && post.post_type === "collaboration" && (
                <button
                  type="button"
                  onClick={handleToggleCollabStatus}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--umbil-divider)] px-3 py-1.5 text-xs font-semibold text-[var(--umbil-text)] hover:bg-[var(--umbil-hover-bg)]"
                >
                  <CheckCircle2 size={14} className="text-emerald-500" />
                  {post.collab_status === "open" ? "Mark as Filled" : "Reopen Call"}
                </button>
              )}
              {post.can_delete && (
                <button
                  type="button"
                  onClick={handleDeletePost}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 px-3 py-1.5 text-xs font-semibold text-red-500 hover:bg-red-500/10"
                >
                  <Trash2 size={13} />
                  Delete
                </button>
              )}
            </div>
          )}
        </div>

        {loading ? (
          <div className="h-56 animate-pulse rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)]" />
        ) : error || !post ? (
          <div className="rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-8 text-center">
            <p className="font-semibold text-[var(--umbil-text)]">{error || "Thread not found."}</p>
            <Link href="/mess-room" className="btn btn--primary mt-4 inline-block">
              Return to Mess Room
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {editing ? (
              <form
                onSubmit={handleSaveEdit}
                className="space-y-3 rounded-2xl border border-[var(--umbil-brand-teal)]/50 bg-[var(--umbil-surface)] p-5"
              >
                <div className="text-xs font-bold uppercase tracking-wider text-[var(--umbil-brand-teal)]">
                  Editing thread
                </div>
                <input
                  className="form-control"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  required
                  maxLength={180}
                />
                <textarea
                  className="form-control"
                  rows={5}
                  value={editBody}
                  onChange={(e) => setEditBody(e.target.value)}
                  required
                  maxLength={6000}
                />
                {editPiiFlags.length > 0 && (
                  <div className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-[var(--umbil-text)]">
                    <AlertTriangle size={14} className="shrink-0 text-amber-500" />
                    <span>{MESS_PII_REMINDER}</span>
                  </div>
                )}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    className="btn btn--outline px-3.5 py-1.5 text-xs"
                    onClick={() => setEditing(false)}
                    disabled={savingEdit}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn--primary px-4 py-1.5 text-xs"
                    disabled={savingEdit}
                  >
                    {savingEdit ? "Saving..." : "Save changes"}
                  </button>
                </div>
              </form>
            ) : (
              <MessPostCard
                post={post}
                isAdmin={isAdmin}
                onToggleHelpful={() => handleTogglePostReaction("helpful")}
                onToggleBookmark={() => handleTogglePostReaction("bookmark")}
                onVotePoll={handleVotePoll}
                onLogCpd={() => setCpdOpen(true)}
                onReport={() => setReportTarget({ target_type: "post", target_id: post.id })}
                onCopyLink={() => setToast("Thread link copied to clipboard!")}
                onTogglePin={handleTogglePin}
                onConnectCollaborator={handleConnectFromCollab}
                currentUserId={myProfile?.user_id ?? null}
              />
            )}

            {/* Reply Composer */}
            <form
              onSubmit={handleSubmitReply}
              className="rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-4"
            >
              <div className="mb-2 flex items-center justify-between">
                <label className="text-sm font-bold text-[var(--umbil-text)]" htmlFor="mess-reply-input">
                  {replyTo ? `Replying to ${replyTo.authorName}` : "Add to the discussion"}
                </label>
                {replyTo && (
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    className="text-xs font-semibold text-[var(--umbil-muted)] hover:text-[var(--umbil-text)]"
                  >
                    Cancel reply
                  </button>
                )}
              </div>
              <textarea
                id="mess-reply-input"
                className="form-control"
                rows={3}
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                placeholder="Share a clinical perspective, relevant reference, or question..."
                maxLength={3000}
              />
              {piiFlags.length > 0 && (
                <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
                  <AlertTriangle size={14} className="shrink-0" />
                  <span>{MESS_PII_REMINDER}</span>
                </div>
              )}
              <div className="mt-3 flex items-center justify-between gap-3">
                <span className="text-xs text-[var(--umbil-muted)]">
                  Keep discussions collegial &amp; free of patient identifiers.
                </span>
                <button
                  type="submit"
                  disabled={submitting || !replyBody.trim()}
                  className="btn btn--primary inline-flex items-center gap-1.5 px-4 py-2 text-sm"
                >
                  <Send size={14} />
                  {submitting ? "Posting..." : "Post Reply"}
                </button>
              </div>
            </form>

            {/* Comments */}
            <div className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--umbil-muted)]">
                Replies ({post.reply_count})
              </h2>
              {comments.length === 0 ? (
                <div className="rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-6 text-center text-sm text-[var(--umbil-muted)]">
                  No replies yet — start the conversation above.
                </div>
              ) : (
                comments.map((c) => renderComment(c))
              )}
            </div>
          </div>
        )}
      </div>

      <MessCpdModal
        post={cpdOpen ? post : null}
        onClose={() => setCpdOpen(false)}
        onLogged={() => setToast("Logged to your CPD Learning Log!")}
      />
      <MessReportModal
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onSubmitted={() => setToast("Report submitted to Umbil moderation.")}
      />
      <MessProfileSetupModal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        existingProfile={myProfile}
        bootstrap={bootstrap}
        onSaved={(saved) => {
          setMyProfile(saved);
          setToast("Mess Profile ready! You can now post your reply.");
        }}
      />
      <Toast message={toast} onClose={() => setToast(null)} />
    </section>
  );
}
