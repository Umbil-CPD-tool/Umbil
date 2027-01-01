import { supabase } from "@/lib/supabase";
import type {
  MessActivityItem,
  MessAdminPulse,
  MessAdminReportRow,
  MessCommentWithAuthor,
  MessConnectionWithPeer,
  MessDirectoryEntry,
  MessMessage,
  MessPostWithAuthor,
  MessProfile,
  MessProfileBootstrap,
  MessProfileStats,
  MessSummaryCounts,
} from "./types";

export const messAuthHeaders = async (): Promise<HeadersInit> => {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return {
    "Content-Type": "application/json",
    ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
  };
};

async function messFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const headers = await messAuthHeaders();
  const res = await fetch(url, {
    ...init,
    headers: {
      ...headers,
      ...(init?.headers ?? {}),
    },
  });
  const json = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(json.error || `Request failed (${res.status})`);
  }
  return json;
}

export const messApi = {
  getMyProfile: () =>
    messFetch<{
      profile: MessProfile | null;
      bootstrap: MessProfileBootstrap;
      isAdmin: boolean;
      summary: MessSummaryCounts;
      openReportsCount: number;
    }>("/api/mess-room/profile"),

  getProfileByHandle: (handle: string) =>
    messFetch<{
      profile: MessProfile;
      posts: MessPostWithAuthor[];
      connection: {
        status: "self" | "none" | "pending_outgoing" | "pending_incoming" | "accepted";
        connection_id: string | null;
      };
      stats: MessProfileStats;
    }>(`/api/mess-room/profile?handle=${encodeURIComponent(handle)}`),

  saveProfile: (payload: Record<string, unknown>) =>
    messFetch<{ profile: MessProfile }>("/api/mess-room/profile", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  listPosts: (params: {
    channel?: string;
    post_type?: string;
    sort?: "recent" | "helpful" | "connections";
    saved?: boolean;
    q?: string;
    limit?: number;
  }) => {
    const sp = new URLSearchParams();
    if (params.channel && params.channel !== "all") sp.set("channel", params.channel);
    if (params.post_type && params.post_type !== "all") sp.set("post_type", params.post_type);
    if (params.sort) sp.set("sort", params.sort);
    if (params.saved) sp.set("saved", "1");
    if (params.q?.trim()) sp.set("q", params.q.trim());
    if (params.limit) sp.set("limit", String(params.limit));
    return messFetch<{ posts: MessPostWithAuthor[] }>(`/api/mess-room/posts?${sp.toString()}`);
  },

  createPost: (payload: Record<string, unknown>) =>
    messFetch<{ post: MessPostWithAuthor }>("/api/mess-room/posts", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getThread: (id: string) =>
    messFetch<{ post: MessPostWithAuthor; comments: MessCommentWithAuthor[] }>(
      `/api/mess-room/posts/${encodeURIComponent(id)}`
    ),

  updatePost: (id: string, payload: Record<string, unknown>) =>
    messFetch<{ post: MessPostWithAuthor }>(`/api/mess-room/posts/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deletePost: (id: string) =>
    messFetch<{ deleted: boolean }>(`/api/mess-room/posts/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  createComment: (postId: string, payload: { body: string; parent_comment_id?: string | null }) =>
    messFetch<{ comment: MessCommentWithAuthor; reply_count: number }>(
      `/api/mess-room/posts/${encodeURIComponent(postId)}/comments`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  deleteComment: (commentId: string) =>
    messFetch<{ deleted: boolean; reply_count: number }>(
      `/api/mess-room/comments/${encodeURIComponent(commentId)}`,
      { method: "DELETE" }
    ),

  toggleReaction: (payload: {
    target_type: "post" | "comment";
    target_id: string;
    kind: "helpful" | "bookmark";
  }) =>
    messFetch<{ active: boolean; helpful_count?: number }>("/api/mess-room/reactions", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listDirectory: (params: {
    specialty?: string;
    nation?: string;
    open_to_collaborate?: boolean;
    q?: string;
  }) => {
    const sp = new URLSearchParams();
    if (params.specialty) sp.set("specialty", params.specialty);
    if (params.nation) sp.set("nation", params.nation);
    if (params.open_to_collaborate) sp.set("open_to_collaborate", "1");
    if (params.q?.trim()) sp.set("q", params.q.trim());
    return messFetch<{ profiles: MessDirectoryEntry[] }>(
      `/api/mess-room/directory?${sp.toString()}`
    );
  },

  listConnections: () =>
    messFetch<{
      connections: MessConnectionWithPeer[];
      summary: MessSummaryCounts;
    }>("/api/mess-room/connections"),

  requestConnection: (recipientId: string, note?: string) =>
    messFetch<{ connection: { id: string; status: string } }>("/api/mess-room/connections", {
      method: "POST",
      body: JSON.stringify({ recipient_id: recipientId, note: note || null }),
    }),

  respondConnection: (connectionId: string, action: "accept" | "decline") =>
    messFetch<{ connection: { id: string; status: string } }>(
      `/api/mess-room/connections/${encodeURIComponent(connectionId)}`,
      {
        method: "PATCH",
        body: JSON.stringify({ action }),
      }
    ),

  removeConnection: (connectionId: string) =>
    messFetch<{ deleted: boolean }>(
      `/api/mess-room/connections/${encodeURIComponent(connectionId)}`,
      { method: "DELETE" }
    ),

  listMessages: (connectionId: string) =>
    messFetch<{ messages: MessMessage[] }>(
      `/api/mess-room/messages?connection_id=${encodeURIComponent(connectionId)}`
    ),

  sendMessage: (connectionId: string, body: string) =>
    messFetch<{ message: MessMessage }>("/api/mess-room/messages", {
      method: "POST",
      body: JSON.stringify({ connection_id: connectionId, body }),
    }),

  markMessagesRead: (connectionId: string) =>
    messFetch<{ ok: boolean }>("/api/mess-room/messages", {
      method: "PATCH",
      body: JSON.stringify({ connection_id: connectionId }),
    }),

  submitReport: (payload: {
    target_type: "post" | "comment" | "profile";
    target_id: string;
    reason: string;
    details?: string;
  }) =>
    messFetch<{ submitted: boolean; auto_hidden?: boolean }>("/api/mess-room/reports", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  uploadAvatar: async (file: Blob, filename = "avatar.webp"): Promise<{ avatar_url: string }> => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const formData = new FormData();
    formData.append("file", file, filename);
    const res = await fetch("/api/mess-room/avatar", {
      method: "POST",
      headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {},
      body: formData,
    });
    const json = (await res.json().catch(() => ({}))) as { avatar_url?: string; error?: string };
    if (!res.ok || !json.avatar_url) {
      throw new Error(json.error || "Could not upload profile photo.");
    }
    return { avatar_url: json.avatar_url };
  },

  removeAvatar: () =>
    messFetch<{ avatar_url: null }>("/api/mess-room/avatar", {
      method: "DELETE",
    }),

  votePoll: (postId: string, optionIndex: number) =>
    messFetch<{
      poll_counts: number[];
      poll_total_votes: number;
      viewer_poll_vote: number;
    }>("/api/mess-room/polls/vote", {
      method: "POST",
      body: JSON.stringify({ post_id: postId, option_index: optionIndex }),
    }),

  lookupPaper: (query: string) =>
    messFetch<{
      paper_title: string;
      paper_journal: string | null;
      paper_year: number | null;
      paper_url: string;
    }>("/api/mess-room/paper-lookup", {
      method: "POST",
      body: JSON.stringify({ query }),
    }),

  getActivity: () =>
    messFetch<{ items: MessActivityItem[] }>("/api/mess-room/activity"),

  getAdminDashboard: () =>
    messFetch<{ pulse: MessAdminPulse; reports: MessAdminReportRow[] }>(
      "/api/mess-room/admin"
    ),

  resolveReport: (
    reportId: string,
    action: "hide_and_resolve" | "restore_and_dismiss" | "dismiss" | "mark_reviewed"
  ) =>
    messFetch<{ ok: boolean; status: string }>("/api/mess-room/admin", {
      method: "PATCH",
      body: JSON.stringify({ report_id: reportId, action }),
    }),
};
