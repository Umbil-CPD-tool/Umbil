"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Check,
  Clock,
  Edit3,
  ExternalLink,
  Flag,
  Handshake,
  Link2,
  MapPin,
  MessageCircle,
  UserPlus,
} from "lucide-react";
import { useUserEmail } from "@/hooks/useUserEmail";
import { messApi } from "@/lib/mess-room/client";
import type {
  MessPostWithAuthor,
  MessProfile,
  MessProfileBootstrap,
  MessProfileStats,
} from "@/lib/mess-room/types";
import Toast from "@/components/Toast";
import { MessPostCard } from "./MessPostCard";
import { MessCpdModal } from "./MessCpdModal";
import { MessReportModal } from "./MessReportModal";
import { MessProfileSetupModal } from "./MessProfileSetupModal";
import { MessAvatar, MessLoggedOutGate, VerifiedBadgePill } from "./MessShared";

export function MessProfileView({ handle }: { handle: string }) {
  const router = useRouter();
  const { email, loading: userLoading } = useUserEmail();
  const [profile, setProfile] = useState<MessProfile | null>(null);
  const [posts, setPosts] = useState<MessPostWithAuthor[]>([]);
  const [stats, setStats] = useState<MessProfileStats>({
    post_count: 0,
    helpful_received: 0,
    connection_count: 0,
  });
  const [connection, setConnection] = useState<{
    status: "self" | "none" | "pending_outgoing" | "pending_incoming" | "accepted";
    connection_id: string | null;
  }>({ status: "none", connection_id: null });
  const [myProfile, setMyProfile] = useState<MessProfile | null>(null);
  const [bootstrap, setBootstrap] = useState<MessProfileBootstrap | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [cpdPost, setCpdPost] = useState<MessPostWithAuthor | null>(null);
  const [reportTarget, setReportTarget] = useState<{
    target_type: "post" | "comment" | "profile";
    target_id: string;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [targetRes, meRes] = await Promise.all([
        messApi.getProfileByHandle(handle),
        messApi.getMyProfile(),
      ]);
      setProfile(targetRes.profile);
      setPosts(targetRes.posts);
      setStats(targetRes.stats);
      setConnection(targetRes.connection);
      setMyProfile(meRes.profile);
      setBootstrap(meRes.bootstrap);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load clinician profile.");
    } finally {
      setLoading(false);
    }
  }, [handle]);

  useEffect(() => {
    if (!userLoading && email) {
      void loadData();
    }
  }, [userLoading, email, loadData]);

  if (userLoading) {
    return <div className="p-10 text-center text-sm text-[var(--umbil-muted)]">Loading...</div>;
  }
  if (!email) {
    return <MessLoggedOutGate />;
  }

  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSending(true);
    try {
      await messApi.requestConnection(profile.user_id, note.trim() || undefined);
      setConnectModalOpen(false);
      setNote("");
      setToast(`Connection request sent to ${profile.display_name}!`);
      await loadData();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Could not connect.");
    } finally {
      setSending(false);
    }
  };

  const handleAccept = async () => {
    if (!connection.connection_id || !profile) return;
    try {
      await messApi.respondConnection(connection.connection_id, "accept");
      setToast(`Connected with ${profile.display_name}!`);
      await loadData();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Could not accept request.");
    }
  };

  const handleToggleReaction = async (post: MessPostWithAuthor, kind: "helpful" | "bookmark") => {
    try {
      const res = await messApi.toggleReaction({
        target_type: "post",
        target_id: post.id,
        kind,
      });
      setPosts((prev) =>
        prev.map((item) =>
          item.id === post.id
            ? {
                ...item,
                viewer_has_helpful: kind === "helpful" ? res.active : item.viewer_has_helpful,
                viewer_has_bookmarked:
                  kind === "bookmark" ? res.active : item.viewer_has_bookmarked,
                helpful_count:
                  kind === "helpful" && typeof res.helpful_count === "number"
                    ? res.helpful_count
                    : item.helpful_count,
              }
            : item
        )
      );
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Could not update reaction.");
    }
  };

  return (
    <section className="main-content">
      <div className="mx-auto w-full max-w-3xl px-4 py-6 pb-20 md:px-6">
        <div className="mb-5">
          <Link
            href="/mess-room"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--umbil-muted)] hover:text-[var(--umbil-brand-teal)]"
          >
            <ArrowLeft size={16} />
            Back to Mess Room
          </Link>
        </div>

        {loading ? (
          <div className="h-52 animate-pulse rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)]" />
        ) : error || !profile ? (
          <div className="rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-8 text-center">
            <p className="font-semibold text-[var(--umbil-text)]">{error || "Profile not found."}</p>
            <Link href="/mess-room" className="btn btn--primary mt-4 inline-block">
              Return to Mess Room
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="flex items-start gap-4">
                  <MessAvatar
                    name={profile.display_name}
                    color={profile.avatar_color}
                    avatarUrl={profile.avatar_url}
                    size="lg"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-2xl font-bold text-[var(--umbil-text)]">
                        {profile.display_name}
                      </h1>
                      <VerifiedBadgePill badge={profile.verified_badge} />
                    </div>
                    <p className="text-sm text-[var(--umbil-muted)]">
                      @{profile.handle}
                      {profile.grade ? ` · ${profile.grade}` : ""}
                      {profile.specialty ? ` · ${profile.specialty}` : ""}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[var(--umbil-muted)]">
                      {profile.institution && (
                        <span className="inline-flex items-center gap-1">
                          <Building2 size={13} />
                          {profile.institution}
                        </span>
                      )}
                      {(profile.workplace_setting || profile.nation) && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={13} />
                          {[profile.workplace_setting, profile.nation].filter(Boolean).join(" · ")}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {connection.status === "self" ? (
                    <button
                      type="button"
                      onClick={() => setEditModalOpen(true)}
                      className="btn btn--outline inline-flex items-center gap-1.5 text-sm"
                    >
                      <Edit3 size={15} />
                      Edit Profile
                    </button>
                  ) : connection.status === "accepted" && connection.connection_id ? (
                    <button
                      type="button"
                      onClick={() =>
                        router.push(`/mess-room?tab=connections&c=${connection.connection_id}`)
                      }
                      className="btn btn--primary inline-flex items-center gap-1.5 text-sm"
                    >
                      <MessageCircle size={15} />
                      Message
                    </button>
                  ) : connection.status === "pending_outgoing" ? (
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-hover-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--umbil-muted)]">
                      <Clock size={14} />
                      Request Pending
                    </span>
                  ) : connection.status === "pending_incoming" ? (
                    <button
                      type="button"
                      onClick={handleAccept}
                      className="btn btn--primary inline-flex items-center gap-1.5 text-sm"
                    >
                      <Check size={15} />
                      Accept Request
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (!myProfile) {
                          setEditModalOpen(true);
                          return;
                        }
                        setConnectModalOpen(true);
                      }}
                      className="btn btn--primary inline-flex items-center gap-1.5 text-sm"
                    >
                      <UserPlus size={15} />
                      Connect
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (typeof window !== "undefined") {
                        void navigator.clipboard?.writeText(window.location.href);
                      }
                      setToast("Profile link copied!");
                    }}
                    className="rounded-lg p-2 text-[var(--umbil-muted)] hover:bg-[var(--umbil-hover-bg)] hover:text-[var(--umbil-brand-teal)]"
                    title="Copy profile link"
                    aria-label="Copy profile link"
                  >
                    <Link2 size={15} />
                  </button>

                  {connection.status !== "self" && (
                    <button
                      type="button"
                      onClick={() =>
                        setReportTarget({ target_type: "profile", target_id: profile.user_id })
                      }
                      className="rounded-lg p-2 text-[var(--umbil-muted)] hover:bg-red-500/10 hover:text-red-500"
                      title="Report profile"
                      aria-label="Report profile"
                    >
                      <Flag size={15} />
                    </button>
                  )}
                </div>
              </div>

              {profile.bio && (
                <p className="mt-4 text-[0.95rem] leading-relaxed text-[var(--umbil-text)]/90">
                  {profile.bio}
                </p>
              )}

              {/* Calm Contribution Summary */}
              <div className="mt-4 flex flex-wrap gap-5 border-y border-[var(--umbil-divider)] py-3 text-xs">
                <div>
                  <span className="font-bold text-[var(--umbil-text)]">{stats.post_count}</span>{" "}
                  <span className="text-[var(--umbil-muted)]">
                    {stats.post_count === 1 ? "Thread" : "Threads"}
                  </span>
                </div>
                <div>
                  <span className="font-bold text-[var(--umbil-text)]">{stats.helpful_received}</span>{" "}
                  <span className="text-[var(--umbil-muted)]">Helpful endorsements</span>
                </div>
                <div>
                  <span className="font-bold text-[var(--umbil-text)]">{stats.connection_count}</span>{" "}
                  <span className="text-[var(--umbil-muted)]">
                    {stats.connection_count === 1 ? "Connection" : "Connections"}
                  </span>
                </div>
              </div>

              {profile.open_to_collaborate && (
                <div className="mt-4 rounded-xl border border-emerald-500/25 bg-emerald-500/8 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    <Handshake size={15} />
                    Open to collaborate
                  </div>
                  {profile.collaboration_areas.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {profile.collaboration_areas.map((area) => (
                        <span
                          key={area}
                          className="rounded-full border border-emerald-500/30 bg-[var(--umbil-surface)] px-2.5 py-0.5 text-xs font-medium text-[var(--umbil-text)]"
                        >
                          {area}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {profile.interests.length > 0 && (
                <div className="mt-4">
                  <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[var(--umbil-muted)]">
                    Interests
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {profile.interests.map((item) => (
                      <span
                        key={item}
                        className="rounded-full border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] px-3 py-1 text-xs font-medium text-[var(--umbil-text)]"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {(profile.orcid_url || profile.scholar_url) && (
                <div className="mt-4 flex flex-wrap gap-4 border-t border-[var(--umbil-divider)] pt-3 text-xs font-semibold">
                  {profile.orcid_url && (
                    <a
                      href={profile.orcid_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[var(--umbil-brand-teal)] hover:underline"
                    >
                      ORCID Profile <ExternalLink size={12} />
                    </a>
                  )}
                  {profile.scholar_url && (
                    <a
                      href={profile.scholar_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[var(--umbil-brand-teal)] hover:underline"
                    >
                      Scholar / Publications <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--umbil-muted)]">
                Threads by {profile.display_name} ({posts.length})
              </h2>
              {posts.length === 0 ? (
                <div className="rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-6 text-center text-sm text-[var(--umbil-muted)]">
                  No threads published yet.
                </div>
              ) : (
                posts.map((post) => (
                  <MessPostCard
                    key={post.id}
                    post={post}
                    compact
                    onToggleHelpful={(p) => handleToggleReaction(p, "helpful")}
                    onToggleBookmark={(p) => handleToggleReaction(p, "bookmark")}
                    onLogCpd={(p) => setCpdPost(p)}
                    onReport={(p) => setReportTarget({ target_type: "post", target_id: p.id })}
                    currentUserId={myProfile?.user_id ?? null}
                  />
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {connectModalOpen && profile && (
        <div
          className="fixed inset-0 z-[230] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setConnectModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-[var(--umbil-text)]">
              Connect with {profile.display_name}
            </h3>
            <p className="mt-1 text-xs text-[var(--umbil-muted)]">
              Include a brief intro note (optional).
            </p>
            <form onSubmit={handleConnectSubmit} className="mt-4 space-y-4">
              <textarea
                className="form-control"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Great to meet a fellow clinician working in medical education!"
                maxLength={280}
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  className="btn btn--outline"
                  onClick={() => setConnectModalOpen(false)}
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

      <MessProfileSetupModal
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        existingProfile={myProfile}
        bootstrap={bootstrap}
        onSaved={(saved) => {
          setMyProfile(saved);
          if (connection.status === "self") {
            setProfile(saved);
            if (saved.handle !== handle) {
              router.replace(`/mess-room/u/${saved.handle}`);
            }
          }
          setToast("Mess Profile saved!");
        }}
      />
      <MessCpdModal
        post={cpdPost}
        onClose={() => setCpdPost(null)}
        onLogged={() => setToast("Logged to your CPD Learning Log!")}
      />
      <MessReportModal
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onSubmitted={() => setToast("Report submitted to Umbil moderation.")}
      />
      <Toast message={toast} onClose={() => setToast(null)} />
    </section>
  );
}
