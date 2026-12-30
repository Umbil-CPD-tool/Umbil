"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Bookmark,
  BookOpen,
  ChevronDown,
  Coffee,
  Edit3,
  Handshake,
  Hash,
  MessageCircle,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  User,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useUserEmail } from "@/hooks/useUserEmail";
import { MESS_CHANNELS, type MessChannelId, type MessPostType } from "@/lib/mess-room/constants";
import { messApi } from "@/lib/mess-room/client";
import { markMessRoomSeen } from "@/lib/messRoomSeen";
import { getWeeklyMessPrompt, MESS_WEEKLY_PROMPTS } from "@/lib/mess-room/prompts";
import type {
  MessDirectoryEntry,
  MessPostWithAuthor,
  MessProfile,
  MessProfileBootstrap,
  MessSummaryCounts,
} from "@/lib/mess-room/types";
import Toast from "@/components/Toast";
import { MessPostCard } from "./MessPostCard";
import { MessComposerModal } from "./MessComposerModal";
import { MessProfileSetupModal } from "./MessProfileSetupModal";
import { MessDirectory } from "./MessDirectory";
import { MessConnectionsPanel } from "./MessConnectionsPanel";
import { MessCpdModal } from "./MessCpdModal";
import { MessReportModal } from "./MessReportModal";
import { MessActivityPopover } from "./MessActivityPopover";
import { MessAdminModal } from "./MessAdminModal";
import { MessAvatar, MessLoggedOutGate, VerifiedBadgePill } from "./MessShared";

type MessTab = "feed" | "journal_club" | "collaboration" | "saved" | "directory" | "connections";
type SortMode = "recent" | "helpful" | "connections";

export function MessRoomWorkspace() {
  const searchParams = useSearchParams();
  const { email, loading: userLoading } = useUserEmail();

  const initialTabParam = searchParams.get("tab") as MessTab | null;
  const initialConnParam = searchParams.get("c");

  const [activeTab, setActiveTab] = useState<MessTab>(
    initialTabParam &&
      ["feed", "journal_club", "collaboration", "saved", "directory", "connections"].includes(
        initialTabParam
      )
      ? initialTabParam
      : "feed"
  );
  const [selectedChannel, setSelectedChannel] = useState<MessChannelId | "all">("all");
  const [sortMode, setSortMode] = useState<SortMode>("recent");
  const [searchQuery, setSearchQuery] = useState("");

  const [myProfile, setMyProfile] = useState<MessProfile | null>(null);
  const [bootstrap, setBootstrap] = useState<MessProfileBootstrap | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [openReportsCount, setOpenReportsCount] = useState(0);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const [summary, setSummary] = useState<MessSummaryCounts>({
    pending_requests: 0,
    unread_messages: 0,
    total_badge: 0,
  });

  const [posts, setPosts] = useState<MessPostWithAuthor[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [openCollabCalls, setOpenCollabCalls] = useState<MessPostWithAuthor[]>([]);
  const [suggestedPeers, setSuggestedPeers] = useState<MessDirectoryEntry[]>([]);

  // Weekly prompt state
  const defaultWeekly = useMemo(() => getWeeklyMessPrompt(), []);
  const [promptIndex, setPromptIndex] = useState(() =>
    Math.max(
      0,
      MESS_WEEKLY_PROMPTS.findIndex((p) => p.id === defaultWeekly.id)
    )
  );
  const [promptDismissed, setPromptDismissed] = useState(false);

  const [composerOpen, setComposerOpen] = useState(false);
  const [composerDefaultType, setComposerDefaultType] = useState<MessPostType>("discussion");
  const [composerDefaultChannel, setComposerDefaultChannel] = useState<MessChannelId>("general-practice");
  const [composerDefaultTitle, setComposerDefaultTitle] = useState("");

  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [cpdPost, setCpdPost] = useState<MessPostWithAuthor | null>(null);
  const [reportTarget, setReportTarget] = useState<{
    target_type: "post" | "comment" | "profile";
    target_id: string;
  } | null>(null);
  const [activeConnectionId, setActiveConnectionId] = useState<string | null>(initialConnParam);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    markMessRoomSeen();
  }, []);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [profileMenuOpen]);

  const loadAccountState = useCallback(async () => {
    try {
      const res = await messApi.getMyProfile();
      setMyProfile(res.profile);
      setBootstrap(res.bootstrap);
      setIsAdmin(res.isAdmin);
      setOpenReportsCount(res.openReportsCount ?? 0);
      setSummary(res.summary);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadSidebarWidgets = useCallback(async () => {
    try {
      const [collabRes, dirRes] = await Promise.all([
        messApi.listPosts({ post_type: "collaboration", limit: 4 }),
        messApi.listDirectory({}),
      ]);
      setOpenCollabCalls(
        collabRes.posts.filter((p) => p.collab_status === "open").slice(0, 3)
      );
      setSuggestedPeers(
        dirRes.profiles.filter((p) => p.connection_status === "none").slice(0, 4)
      );
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadFeed = useCallback(async () => {
    if (activeTab === "directory" || activeTab === "connections") return;
    setLoadingPosts(true);
    try {
      const { posts: list } = await messApi.listPosts({
        channel: selectedChannel,
        post_type:
          activeTab === "journal_club"
            ? "journal_club"
            : activeTab === "collaboration"
              ? "collaboration"
              : "all",
        sort: sortMode,
        saved: activeTab === "saved",
        q: searchQuery,
      });
      setPosts(list);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingPosts(false);
    }
  }, [activeTab, selectedChannel, sortMode, searchQuery]);

  useEffect(() => {
    if (!userLoading && email) {
      void loadAccountState();
      void loadSidebarWidgets();
    }
  }, [userLoading, email, loadAccountState, loadSidebarWidgets]);

  useEffect(() => {
    if (!userLoading && email) {
      const timer = setTimeout(() => {
        void loadFeed();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [userLoading, email, loadFeed]);

  const trendingTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of posts) {
      for (const tag of p.tags ?? []) {
        const clean = tag.trim();
        if (!clean) continue;
        counts.set(clean, (counts.get(clean) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([tag]) => tag);
  }, [posts]);

  if (userLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[var(--umbil-brand-teal)] border-t-transparent" />
      </div>
    );
  }

  if (!email) {
    return <MessLoggedOutGate />;
  }

  const activePrompt = MESS_WEEKLY_PROMPTS[promptIndex % MESS_WEEKLY_PROMPTS.length];

  const openComposer = (opts?: {
    type?: MessPostType;
    channel?: MessChannelId;
    title?: string;
  }) => {
    if (!myProfile) {
      setProfileModalOpen(true);
      setToast("Complete your quick Mess Profile to post in the Mess Room.");
      return;
    }
    setComposerDefaultType(
      opts?.type ??
        (activeTab === "journal_club"
          ? "journal_club"
          : activeTab === "collaboration"
            ? "collaboration"
            : "discussion")
    );
    setComposerDefaultChannel(
      opts?.channel ?? (selectedChannel === "all" ? "general-practice" : selectedChannel)
    );
    setComposerDefaultTitle(opts?.title ?? "");
    setComposerOpen(true);
  };

  const handleToggleReaction = async (
    post: MessPostWithAuthor,
    kind: "helpful" | "bookmark"
  ) => {
    try {
      const res = await messApi.toggleReaction({
        target_type: "post",
        target_id: post.id,
        kind,
      });
      setPosts((prev) =>
        prev
          .map((item) =>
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
          .filter((item) => !(activeTab === "saved" && kind === "bookmark" && !item.viewer_has_bookmarked))
      );
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Could not update reaction.");
    }
  };

  const handleVotePoll = async (post: MessPostWithAuthor, optionIndex: number) => {
    try {
      const res = await messApi.votePoll(post.id, optionIndex);
      setPosts((prev) =>
        prev.map((item) =>
          item.id === post.id
            ? {
                ...item,
                poll_counts: res.poll_counts,
                poll_total_votes: res.poll_total_votes,
                viewer_poll_vote: res.viewer_poll_vote,
              }
            : item
        )
      );
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Could not record vote.");
    }
  };

  const handleTogglePin = async (post: MessPostWithAuthor) => {
    try {
      const { post: updated } = await messApi.updatePost(post.id, { is_pinned: !post.is_pinned });
      setPosts((prev) =>
        prev
          .map((item) => (item.id === post.id ? updated : item))
          .sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned))
      );
      setToast(updated.is_pinned ? "Thread pinned to top of the Mess Room." : "Thread unpinned.");
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Could not update pin status.");
    }
  };

  const handleQuickToggleOpenToCollab = async () => {
    if (!myProfile) {
      setProfileModalOpen(true);
      return;
    }
    try {
      const { profile: saved } = await messApi.saveProfile({
        display_name: myProfile.display_name,
        handle: myProfile.handle,
        grade: myProfile.grade,
        specialty: myProfile.specialty,
        workplace_setting: myProfile.workplace_setting,
        nation: myProfile.nation,
        institution: myProfile.institution,
        bio: myProfile.bio,
        interests: myProfile.interests,
        open_to_collaborate: !myProfile.open_to_collaborate,
        collaboration_areas: myProfile.collaboration_areas,
        orcid_url: myProfile.orcid_url,
        scholar_url: myProfile.scholar_url,
        avatar_color: myProfile.avatar_color,
      });
      setMyProfile(saved);
      setToast(
        saved.open_to_collaborate
          ? "Marked as Open to collaborate"
          : "Collaboration badge turned off"
      );
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Could not update status.");
    }
  };

  const handleQuickConnect = async (peerId: string, peerName: string, note?: string) => {
    if (!myProfile) {
      setProfileModalOpen(true);
      setToast("Set up your quick Mess Profile first to connect with colleagues.");
      return;
    }
    try {
      await messApi.requestConnection(peerId, note);
      setToast(`Connection request sent to ${peerName}!`);
      await Promise.all([loadAccountState(), loadSidebarWidgets()]);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Could not send connection request.");
    }
  };

  const navItems: Array<{
    id: MessTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: "feed", label: "Feed", icon: <MessageSquare size={16} /> },
    { id: "journal_club", label: "Journal Club", icon: <BookOpen size={16} /> },
    { id: "collaboration", label: "Collaborate", icon: <Handshake size={16} /> },
    { id: "saved", label: "Saved", icon: <Bookmark size={16} /> },
    { id: "directory", label: "Directory", icon: <Users size={16} /> },
    {
      id: "connections",
      label: "Connections",
      icon: <MessageCircle size={16} />,
      badge: summary.total_badge,
    },
  ];

  const isFeedTab =
    activeTab === "feed" ||
    activeTab === "journal_club" ||
    activeTab === "collaboration" ||
    activeTab === "saved";

  return (
    <section className="main-content">
      <div className="mx-auto w-full max-w-[1260px] px-4 py-6 pb-20 md:px-6">
        {/* Top Header */}
        <div className="mb-6 flex flex-col justify-between gap-4 border-b border-[var(--umbil-divider)] pb-5 sm:flex-row sm:items-center">
          <div>
            <div className="mb-1 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--umbil-brand-teal)]">
              <Coffee size={14} />
              Ask. Learn. Log. Connect.
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[var(--umbil-text)] md:text-3xl">
              Umbil Mess Room
            </h1>
            <p className="mt-1 text-sm text-[var(--umbil-muted)]">
              A quiet, clinician-only space to discuss medicine, share research, and find academic collaborators.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <MessActivityPopover onSelectConnectionsTab={() => setActiveTab("connections")} />

            {isAdmin && (
              <button
                type="button"
                onClick={() => setAdminModalOpen(true)}
                className="relative inline-flex items-center gap-1.5 rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] px-3 py-2 text-xs font-semibold text-[var(--umbil-muted)] transition-colors hover:border-[var(--umbil-brand-teal)] hover:text-[var(--umbil-brand-teal)]"
                title="Mess Room Pulse & Moderation (Umbil Team)"
              >
                <Shield size={15} />
                <span className="hidden sm:inline">Pulse</span>
                {openReportsCount > 0 && (
                  <span className="ml-0.5 rounded-full bg-red-500 px-1.5 py-0.2 text-[10px] font-bold text-white">
                    {openReportsCount}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => openComposer()}
              className="btn btn--primary inline-flex items-center gap-1.5 px-4 py-2 text-sm shadow-md shadow-teal-500/20"
            >
              <Plus size={16} />
              New Thread
            </button>

            {/* Sleek Profile Avatar Logo Menu */}
            <div ref={profileMenuRef} className="relative">
              {myProfile ? (
                <>
                  <button
                    type="button"
                    onClick={() => setProfileMenuOpen((v) => !v)}
                    className="group flex items-center gap-1.5 rounded-full border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] py-1 pr-2.5 pl-1 transition-all hover:border-[var(--umbil-brand-teal)]"
                    aria-label="Mess Profile menu"
                    title={myProfile.display_name}
                  >
                    <div className="relative">
                      <MessAvatar
                        name={myProfile.display_name}
                        color={myProfile.avatar_color}
                        avatarUrl={myProfile.avatar_url}
                        size="sm"
                      />
                      {myProfile.open_to_collaborate && (
                        <span
                          title="Open to collaborate"
                          className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--umbil-surface)] bg-emerald-500"
                        />
                      )}
                    </div>
                    <ChevronDown
                      size={14}
                      className="text-[var(--umbil-muted)] transition-colors group-hover:text-[var(--umbil-brand-teal)]"
                    />
                  </button>

                  {profileMenuOpen && (
                    <div className="absolute right-0 z-[180] mt-2 w-60 overflow-hidden rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] shadow-xl">
                      <div className="border-b border-[var(--umbil-divider)] px-4 py-3">
                        <div className="truncate text-sm font-bold text-[var(--umbil-text)]">
                          {myProfile.display_name}
                        </div>
                        <div className="truncate text-xs text-[var(--umbil-muted)]">
                          {myProfile.grade || `@${myProfile.handle}`}
                        </div>
                      </div>
                      <div className="p-1.5">
                        <Link
                          href={`/mess-room/u/${myProfile.handle}`}
                          onClick={() => setProfileMenuOpen(false)}
                          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--umbil-text)] hover:bg-[var(--umbil-hover-bg)]"
                        >
                          <User size={14} className="text-[var(--umbil-brand-teal)]" />
                          View my profile
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            setProfileModalOpen(true);
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[var(--umbil-text)] hover:bg-[var(--umbil-hover-bg)]"
                        >
                          <Edit3 size={14} className="text-[var(--umbil-brand-teal)]" />
                          Edit profile &amp; photo
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(true)}
                  className="inline-flex items-center gap-2 rounded-full border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] py-1.5 pr-3.5 pl-1.5 text-xs font-semibold text-[var(--umbil-text)] transition-colors hover:border-[var(--umbil-brand-teal)]"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-teal-500/15 text-[var(--umbil-brand-teal)]">
                    <User size={14} />
                  </span>
                  Join Directory
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Horizontal Tabs */}
        <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide lg:hidden">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "border-[var(--umbil-brand-teal)] bg-teal-500/12 text-[var(--umbil-brand-teal)]"
                    : "border-[var(--umbil-divider)] bg-[var(--umbil-surface)] text-[var(--umbil-muted)]"
                }`}
              >
                {item.icon}
                {item.label}
                {item.badge ? (
                  <span className="ml-0.5 rounded-full bg-[var(--umbil-brand-teal)] px-1.5 py-0.2 text-[10px] font-bold text-white">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Mobile Specialty Filter Strip */}
        {isFeedTab && (
          <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide lg:hidden">
            <button
              type="button"
              onClick={() => setSelectedChannel("all")}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
                selectedChannel === "all"
                  ? "bg-[var(--umbil-text)] text-[var(--umbil-surface)]"
                  : "bg-[var(--umbil-hover-bg)] text-[var(--umbil-muted)]"
              }`}
            >
              All Rooms
            </button>
            {MESS_CHANNELS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedChannel(c.id)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
                  selectedChannel === c.id
                    ? "bg-[var(--umbil-text)] text-[var(--umbil-surface)]"
                    : "bg-[var(--umbil-hover-bg)] text-[var(--umbil-muted)]"
                }`}
              >
                {c.shortLabel}
              </button>
            ))}
          </div>
        )}

        {/* 3-Column Desktop Grid */}
        <div className="grid items-start gap-6 lg:grid-cols-[220px_minmax(0,1fr)_280px]">
          {/* Left Rail */}
          <aside className="sticky top-4 hidden space-y-6 lg:block">
            <nav className="space-y-1" aria-label="Mess Room views">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                      active
                        ? "bg-teal-500/12 text-[var(--umbil-brand-teal)]"
                        : "text-[var(--umbil-muted)] hover:bg-[var(--umbil-hover-bg)] hover:text-[var(--umbil-text)]"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      {item.icon}
                      {item.label}
                    </span>
                    {item.badge ? (
                      <span className="rounded-full bg-[var(--umbil-brand-teal)] px-2 py-0.5 text-[10px] font-bold text-white">
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>

            <div className="border-t border-[var(--umbil-divider)] pt-4">
              <div className="mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-[var(--umbil-muted)]">
                Clinical Rooms
              </div>
              <div className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedChannel("all");
                    if (!isFeedTab) setActiveTab("feed");
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-xs font-medium transition-colors ${
                    selectedChannel === "all" && isFeedTab
                      ? "bg-[var(--umbil-hover-bg)] font-semibold text-[var(--umbil-brand-teal)]"
                      : "text-[var(--umbil-muted)] hover:bg-[var(--umbil-hover-bg)] hover:text-[var(--umbil-text)]"
                  }`}
                >
                  All Rooms
                </button>
                {MESS_CHANNELS.map((c) => {
                  const active = selectedChannel === c.id && isFeedTab;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedChannel(c.id);
                        if (!isFeedTab) setActiveTab("feed");
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-xs font-medium transition-colors ${
                        active
                          ? "bg-[var(--umbil-hover-bg)] font-semibold text-[var(--umbil-brand-teal)]"
                          : "text-[var(--umbil-muted)] hover:bg-[var(--umbil-hover-bg)] hover:text-[var(--umbil-text)]"
                      }`}
                    >
                      <span className="truncate">{c.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)]/70 p-3 text-[11px] leading-relaxed text-[var(--umbil-muted)]">
              <div className="mb-1 flex items-center gap-1.5 font-semibold text-[var(--umbil-text)]">
                <ShieldCheck size={13} className="text-[var(--umbil-brand-teal)]" />
                Mess Room Charter
              </div>
              Clinician-only · Free forever · Keep all discussions free of patient-identifiable data.
            </div>
          </aside>

          {/* Center Stream */}
          <main className="min-w-0 space-y-4">
            {!myProfile && (
              <div className="flex flex-col justify-between gap-3 rounded-2xl border border-teal-500/30 bg-teal-500/8 p-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-bold text-[var(--umbil-text)]">
                    <Sparkles size={15} className="text-[var(--umbil-brand-teal)]" />
                    Introduce yourself to the Mess Room
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--umbil-muted)]">
                    Create your optional Mess Profile (pre-filled from Umbil) in 10 seconds to post, reply, and connect with colleagues.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(true)}
                  className="btn btn--primary shrink-0 px-4 py-2 text-xs"
                >
                  Set up Mess Profile
                </button>
              </div>
            )}

            {/* Rotating Weekly Conversation Prompt */}
            {activeTab === "feed" && !promptDismissed && (
              <div className="rounded-2xl border border-[var(--umbil-divider)] bg-gradient-to-br from-teal-500/8 via-[var(--umbil-surface)] to-[var(--umbil-surface)] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--umbil-brand-teal)]">
                      {activePrompt.kicker}
                    </div>
                    <h2 className="mt-1 text-base font-bold text-[var(--umbil-text)]">
                      {activePrompt.question}
                    </h2>
                    <p className="mt-0.5 text-xs leading-relaxed text-[var(--umbil-muted)]">
                      {activePrompt.subtitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPromptDismissed(true)}
                    className="rounded-lg p-1 text-[var(--umbil-muted)] hover:bg-[var(--umbil-hover-bg)]"
                    aria-label="Dismiss prompt"
                  >
                    <X size={15} />
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      openComposer({
                        type: activePrompt.postType,
                        channel: activePrompt.channel,
                        title: activePrompt.starterTitle,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--umbil-brand-teal)] px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                  >
                    <Sparkles size={13} />
                    {activePrompt.ctaLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPromptIndex((i) => (i + 1) % MESS_WEEKLY_PROMPTS.length)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--umbil-muted)] hover:bg-[var(--umbil-hover-bg)] hover:text-[var(--umbil-text)]"
                  >
                    <RefreshCw size={12} />
                    Another prompt
                  </button>
                </div>
              </div>
            )}

            {isFeedTab && (
              <>
                {/* Search & Sort Bar */}
                <div className="flex flex-col gap-3 rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-3 sm:flex-row sm:items-center">
                  <div className="relative min-w-0 flex-1">
                    <Search
                      size={15}
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--umbil-muted)]"
                    />
                    <input
                      className="w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] py-2 pr-3 pl-9 text-sm text-[var(--umbil-text)] placeholder:text-[var(--umbil-muted)] focus:border-[var(--umbil-brand-teal)] focus:outline-none"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search threads, papers, trials, or #tags..."
                    />
                  </div>
                  <div className="flex shrink-0 items-center gap-1 rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] p-1">
                    {(
                      [
                        { id: "recent", label: "Recent" },
                        { id: "helpful", label: "Most Helpful" },
                        { id: "connections", label: "Connections" },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSortMode(s.id)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                          sortMode === s.id
                            ? "bg-[var(--umbil-surface)] text-[var(--umbil-brand-teal)] shadow-xs"
                            : "text-[var(--umbil-muted)] hover:text-[var(--umbil-text)]"
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Posts Feed */}
                {loadingPosts ? (
                  <div className="space-y-4">
                    {[1, 2, 3].map((n) => (
                      <div
                        key={n}
                        className="h-44 animate-pulse rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)]"
                      />
                    ))}
                  </div>
                ) : posts.length === 0 ? (
                  <div className="rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-10 text-center">
                    <Coffee size={32} className="mx-auto mb-3 text-[var(--umbil-brand-teal)] opacity-80" />
                    <h3 className="text-lg font-bold text-[var(--umbil-text)]">
                      {activeTab === "saved"
                        ? "No saved threads yet"
                        : activeTab === "journal_club"
                          ? "Start the first Journal Club thread"
                          : activeTab === "collaboration"
                            ? "Post the first Collaboration Call"
                            : "Quiet in this room right now"}
                    </h3>
                    <p className="mx-auto mt-1 max-w-md text-sm text-[var(--umbil-muted)]">
                      {activeTab === "saved"
                        ? "Bookmark helpful discussions or papers to build your personal reference shelf."
                        : "Share an interesting trial, run a quick clinical poll, or post an audit/research collaboration idea."}
                    </p>
                    {activeTab !== "saved" && (
                      <button
                        type="button"
                        onClick={() => openComposer()}
                        className="btn btn--primary mt-5 inline-flex items-center gap-1.5 text-sm"
                      >
                        <Plus size={15} />
                        Start a thread
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {posts.map((post) => (
                      <MessPostCard
                        key={post.id}
                        post={post}
                        compact
                        currentUserId={myProfile?.user_id ?? null}
                        isAdmin={isAdmin}
                        onToggleHelpful={(p) => handleToggleReaction(p, "helpful")}
                        onToggleBookmark={(p) => handleToggleReaction(p, "bookmark")}
                        onVotePoll={handleVotePoll}
                        onLogCpd={(p) => setCpdPost(p)}
                        onReport={(p) => setReportTarget({ target_type: "post", target_id: p.id })}
                        onCopyLink={() => setToast("Thread link copied to clipboard!")}
                        onTogglePin={handleTogglePin}
                        onConnectCollaborator={(p) =>
                          handleQuickConnect(
                            p.author_id,
                            p.author.display_name,
                            `Interested in collaborating on "${p.title.slice(0, 120)}"`
                          )
                        }
                      />
                    ))}
                  </div>
                )}
              </>
            )}

            {activeTab === "directory" && (
              <MessDirectory
                hasProfile={Boolean(myProfile)}
                onRequireProfile={() => setProfileModalOpen(true)}
                onConnectionChanged={() => {
                  void loadAccountState();
                  void loadSidebarWidgets();
                }}
                onOpenMessages={(connectionId) => {
                  setActiveConnectionId(connectionId);
                  setActiveTab("connections");
                }}
                onNotify={(msg) => setToast(msg)}
              />
            )}

            {activeTab === "connections" && (
              <MessConnectionsPanel
                currentUserId={myProfile?.user_id ?? ""}
                initialConnectionId={activeConnectionId}
                onSummaryChange={() => {
                  void loadAccountState();
                }}
                onNotify={(msg) => setToast(msg)}
              />
            )}
          </main>

          {/* Right Rail */}
          <aside className="sticky top-4 hidden space-y-4 lg:block">
            {/* Your Mess Profile Card */}
            <div className="rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-4">
              {myProfile ? (
                <>
                  <div className="flex items-center gap-3">
                    <Link href={`/mess-room/u/${myProfile.handle}`}>
                      <MessAvatar
                        name={myProfile.display_name}
                        color={myProfile.avatar_color}
                        avatarUrl={myProfile.avatar_url}
                        size="md"
                      />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/mess-room/u/${myProfile.handle}`}
                          className="truncate text-sm font-bold text-[var(--umbil-text)] hover:text-[var(--umbil-brand-teal)]"
                        >
                          {myProfile.display_name}
                        </Link>
                        <VerifiedBadgePill badge={myProfile.verified_badge} />
                      </div>
                      <p className="truncate text-xs text-[var(--umbil-muted)]">
                        {myProfile.grade || myProfile.specialty || `@${myProfile.handle}`}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] px-3 py-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[var(--umbil-text)]">
                      <Handshake size={14} className="text-emerald-500" />
                      Open to collaborate
                    </span>
                    <button
                      type="button"
                      onClick={handleQuickToggleOpenToCollab}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold transition-colors ${
                        myProfile.open_to_collaborate
                          ? "bg-emerald-600 text-white"
                          : "bg-[var(--umbil-hover-bg)] text-[var(--umbil-muted)]"
                      }`}
                    >
                      {myProfile.open_to_collaborate ? "On" : "Off"}
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs font-semibold">
                    <Link
                      href={`/mess-room/u/${myProfile.handle}`}
                      className="text-[var(--umbil-brand-teal)] hover:underline"
                    >
                      View my profile
                    </Link>
                    <button
                      type="button"
                      onClick={() => setProfileModalOpen(true)}
                      className="text-[var(--umbil-muted)] hover:text-[var(--umbil-text)]"
                    >
                      Edit
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-2.5">
                  <div className="text-sm font-bold text-[var(--umbil-text)]">
                    Your Mess Profile
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--umbil-muted)]">
                    Add your grade, specialty, and academic interests so colleagues can find you.
                  </p>
                  <button
                    type="button"
                    onClick={() => setProfileModalOpen(true)}
                    className="btn btn--primary w-full py-2 text-xs"
                  >
                    Create Mess Profile
                  </button>
                </div>
              )}
            </div>

            {/* Trending Topics */}
            {trendingTags.length > 0 && (
              <div className="rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-4">
                <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--umbil-muted)]">
                  <Hash size={13} className="text-[var(--umbil-brand-teal)]" />
                  Active Topics
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {trendingTags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        setSearchQuery(tag);
                        if (!isFeedTab) setActiveTab("feed");
                      }}
                      className="rounded-full border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] px-2.5 py-1 text-xs font-medium text-[var(--umbil-muted)] transition-colors hover:border-[var(--umbil-brand-teal)] hover:text-[var(--umbil-brand-teal)]"
                    >
                      #{tag}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Open Collaboration Calls */}
            <div className="rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--umbil-muted)]">
                  Open Collaborations
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab("collaboration")}
                  className="text-xs font-semibold text-[var(--umbil-brand-teal)] hover:underline"
                >
                  All
                </button>
              </div>
              {openCollabCalls.length === 0 ? (
                <div className="space-y-2 text-xs text-[var(--umbil-muted)]">
                  <p>Looking for a QIA, audit, or paper co-author?</p>
                  <button
                    type="button"
                    onClick={() => openComposer({ type: "collaboration" })}
                    className="font-semibold text-[var(--umbil-brand-teal)] hover:underline"
                  >
                    Post a collaboration call →
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {openCollabCalls.map((call) => (
                    <Link
                      key={call.id}
                      href={`/mess-room/thread/${call.id}`}
                      className="block rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] p-2.5 transition-colors hover:border-[var(--umbil-brand-teal)]"
                    >
                      <div className="line-clamp-2 text-xs font-semibold text-[var(--umbil-text)]">
                        {call.title}
                      </div>
                      <div className="mt-1 text-[11px] text-[var(--umbil-muted)]">
                        {call.author.display_name}
                        {call.author.grade ? ` · ${call.author.grade}` : ""}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Suggested Peers */}
            <div className="rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--umbil-muted)]">
                  Clinicians in the Mess
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab("directory")}
                  className="text-xs font-semibold text-[var(--umbil-brand-teal)] hover:underline"
                >
                  Directory
                </button>
              </div>
              {suggestedPeers.length === 0 ? (
                <p className="text-xs text-[var(--umbil-muted)]">
                  You&apos;re all caught up — browse the directory as more clinicians join!
                </p>
              ) : (
                <div className="space-y-3">
                  {suggestedPeers.map((peer) => (
                    <div key={peer.user_id} className="flex items-center justify-between gap-2">
                      <Link
                        href={`/mess-room/u/${peer.handle}`}
                        className="flex min-w-0 items-center gap-2.5"
                      >
                        <MessAvatar
                          name={peer.display_name}
                          color={peer.avatar_color}
                          avatarUrl={peer.avatar_url}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-[var(--umbil-text)] hover:text-[var(--umbil-brand-teal)]">
                            {peer.display_name}
                          </div>
                          <div className="truncate text-[11px] text-[var(--umbil-muted)]">
                            {peer.grade || peer.specialty || "Clinician"}
                          </div>
                        </div>
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleQuickConnect(peer.user_id, peer.display_name)}
                        className="shrink-0 rounded-lg border border-[var(--umbil-divider)] p-1.5 text-[var(--umbil-muted)] transition-colors hover:border-[var(--umbil-brand-teal)] hover:text-[var(--umbil-brand-teal)]"
                        title={`Connect with ${peer.display_name}`}
                        aria-label={`Connect with ${peer.display_name}`}
                      >
                        <UserPlus size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* Modals */}
      <MessComposerModal
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        defaultType={composerDefaultType}
        defaultChannel={composerDefaultChannel}
        defaultTitle={composerDefaultTitle}
        onCreated={(created) => {
          setPosts((prev) => [created, ...prev]);
          if (created.post_type === "collaboration") {
            void loadSidebarWidgets();
          }
          setToast("Published to the Mess Room!");
        }}
      />

      <MessProfileSetupModal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        existingProfile={myProfile}
        bootstrap={bootstrap}
        onSaved={(saved) => {
          setMyProfile(saved);
          setToast("Your Mess Profile is live!");
          void loadSidebarWidgets();
        }}
      />

      <MessAdminModal
        open={adminModalOpen}
        onClose={() => setAdminModalOpen(false)}
        onActioned={() => {
          void loadFeed();
          void loadAccountState();
          setToast("Moderation action saved.");
        }}
      />

      <MessCpdModal
        post={cpdPost}
        onClose={() => setCpdPost(null)}
        onLogged={() => setToast("Saved to your CPD Learning Log!")}
      />

      <MessReportModal
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onSubmitted={(autoHidden) => {
          if (autoHidden) {
            void loadFeed();
            setToast("Item automatically hidden pending clinical safety review.");
          } else {
            setToast("Report submitted to Umbil moderation.");
          }
          void loadAccountState();
        }}
      />

      <Toast message={toast} onClose={() => setToast(null)} />
    </section>
  );
}
