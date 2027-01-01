import {
  API_PATHS,
  type MessChannelId,
  type MessCollabType,
  type MessPostType,
  type MessReportReason,
} from "@umbil/shared";

import { getPublicEnv } from "./env";
import { getSupabase } from "./supabase";

export type VerifiedBadge = "nhs" | "academic" | null;

export type MessProfile = {
  user_id: string;
  handle: string;
  display_name: string;
  grade: string | null;
  specialty: string | null;
  workplace_setting: string | null;
  nation: string | null;
  institution: string | null;
  bio: string | null;
  interests: string[];
  open_to_collaborate: boolean;
  collaboration_areas: string[];
  orcid_url: string | null;
  scholar_url: string | null;
  verified_badge: VerifiedBadge;
  avatar_color: string;
  avatar_url: string | null;
  charter_accepted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type MessProfileBootstrap = {
  display_name: string;
  handle: string;
  grade: string;
  specialty: string;
  workplace_setting: string;
  nation: string;
  verified_badge: VerifiedBadge;
  avatar_color: string;
};

export type MessAuthorSummary = Pick<
  MessProfile,
  | "user_id"
  | "handle"
  | "display_name"
  | "grade"
  | "specialty"
  | "workplace_setting"
  | "nation"
  | "institution"
  | "open_to_collaborate"
  | "verified_badge"
  | "avatar_color"
  | "avatar_url"
>;

export type MessPostWithAuthor = {
  id: string;
  author_id: string;
  post_type: MessPostType;
  channel: MessChannelId;
  title: string;
  body: string;
  paper_url: string | null;
  paper_title: string | null;
  paper_journal: string | null;
  paper_year: number | null;
  paper_takeaway: string | null;
  collab_type: MessCollabType | null;
  collab_commitment: string | null;
  collab_status: "open" | "filled";
  poll_options: string[] | null;
  tags: string[];
  helpful_count: number;
  reply_count: number;
  is_pinned: boolean;
  is_hidden: boolean;
  created_at: string;
  updated_at: string;
  author: MessAuthorSummary;
  viewer_has_helpful: boolean;
  viewer_has_bookmarked: boolean;
  poll_counts: number[];
  poll_total_votes: number;
  viewer_poll_vote: number | null;
  can_edit: boolean;
  can_delete: boolean;
};

export type MessCommentWithAuthor = {
  id: string;
  post_id: string;
  author_id: string;
  parent_comment_id: string | null;
  body: string;
  helpful_count: number;
  is_hidden: boolean;
  created_at: string;
  updated_at: string;
  author: MessAuthorSummary;
  viewer_has_helpful: boolean;
  can_delete: boolean;
  replies: MessCommentWithAuthor[];
};

export type MessConnectionWithPeer = {
  id: string;
  requester_id: string;
  recipient_id: string;
  status: "pending" | "accepted" | "declined";
  note: string | null;
  created_at: string;
  updated_at: string;
  direction: "incoming" | "outgoing";
  peer: MessAuthorSummary;
};

export type MessDirectoryEntry = MessProfile & {
  connection_status: "none" | "pending_outgoing" | "pending_incoming" | "accepted";
  connection_id: string | null;
};

export type MessDirectMessage = {
  id: string;
  connection_id: string;
  sender_id: string;
  body: string;
  read_at: string | null;
  created_at: string;
};

export type MessActivityItem = {
  id: string;
  type: "reply" | "helpful" | "connection_request" | "message";
  created_at: string;
  actor: MessAuthorSummary;
  title: string;
  preview: string | null;
  href: string;
};

const apiOrigin = () => getPublicEnv().apiUrl.replace(/\/$/, "");

const messHeaders = async () => {
  const { data } = await getSupabase().auth.getSession();
  const token = data.session?.access_token;
  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    "x-umbil-channel": "app",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

async function messFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = await messHeaders();
  const res = await fetch(`${apiOrigin()}${path}`, {
    ...init,
    headers: {
      ...headers,
      ...(init.headers as Record<string, string> | undefined),
    },
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(String(json.error || `Request failed (${res.status})`));
  }
  return json as T;
}

export const getMessProfile = () =>
  messFetch<{
    profile: MessProfile | null;
    bootstrap: MessProfileBootstrap;
    isAdmin: boolean;
    stats: { post_count: number; helpful_received: number; connection_count: number };
  }>(API_PATHS.messProfile);

export const saveMessProfile = (payload: Record<string, unknown>) =>
  messFetch<{ profile: MessProfile }>(API_PATHS.messProfile, {
    method: "PUT",
    body: JSON.stringify(payload),
  });

export const listMessPosts = (params: {
  channel?: string;
  postType?: string;
  sort?: "recent" | "helpful" | "connections";
  saved?: boolean;
  q?: string;
}) => {
  const sp = new URLSearchParams();
  if (params.channel && params.channel !== "all") sp.set("channel", params.channel);
  if (params.postType && params.postType !== "all") sp.set("post_type", params.postType);
  if (params.sort) sp.set("sort", params.sort);
  if (params.saved) sp.set("saved", "1");
  if (params.q?.trim()) sp.set("q", params.q.trim());
  const qs = sp.toString();
  return messFetch<{ posts: MessPostWithAuthor[] }>(
    `${API_PATHS.messPosts}${qs ? `?${qs}` : ""}`
  );
};

export const getMessPost = (id: string) =>
  messFetch<{ post: MessPostWithAuthor; comments: MessCommentWithAuthor[] }>(
    `${API_PATHS.messPosts}/${encodeURIComponent(id)}`
  );

export const createMessPost = (payload: {
  post_type: MessPostType;
  channel: MessChannelId;
  title: string;
  body: string;
  paper_url?: string;
  paper_title?: string;
  paper_journal?: string;
  paper_year?: number | null;
  paper_takeaway?: string;
  collab_type?: MessCollabType | null;
  collab_commitment?: string;
  poll_options?: string[];
  tags?: string[];
}) =>
  messFetch<{ post: MessPostWithAuthor }>(API_PATHS.messPosts, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const deleteMessPost = (id: string) =>
  messFetch<{ ok: boolean }>(`${API_PATHS.messPosts}/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });

export const createMessComment = (postId: string, body: string, parentCommentId?: string | null) =>
  messFetch<{ comment: MessCommentWithAuthor }>(
    `${API_PATHS.messPosts}/${encodeURIComponent(postId)}/comments`,
    {
      method: "POST",
      body: JSON.stringify({
        body,
        ...(parentCommentId ? { parent_comment_id: parentCommentId } : {}),
      }),
    }
  );

export const deleteMessComment = (commentId: string) =>
  messFetch<{ ok: boolean }>(`${API_PATHS.messComments}/${encodeURIComponent(commentId)}`, {
    method: "DELETE",
  });

export const toggleMessReaction = (
  targetType: "post" | "comment",
  targetId: string,
  kind: "helpful" | "bookmark"
) =>
  messFetch<{ active: boolean; helpful_count?: number }>(API_PATHS.messReactions, {
    method: "POST",
    body: JSON.stringify({ target_type: targetType, target_id: targetId, kind }),
  });

export const voteMessPoll = (postId: string, optionIndex: number) =>
  messFetch<{
    poll_counts: number[];
    poll_total_votes: number;
    viewer_poll_vote: number | null;
  }>(API_PATHS.messPollsVote, {
    method: "POST",
    body: JSON.stringify({ post_id: postId, option_index: optionIndex }),
  });

export const lookupMessPaper = (query: string) =>
  messFetch<{
    paper: {
      title: string;
      journal: string;
      year: number | null;
      url: string;
      source: string;
    };
  }>(`${API_PATHS.messPaperLookup}?q=${encodeURIComponent(query)}`);

export const listMessDirectory = (params: { q?: string; openOnly?: boolean }) => {
  const sp = new URLSearchParams();
  if (params.q?.trim()) sp.set("q", params.q.trim());
  if (params.openOnly) sp.set("open", "1");
  const qs = sp.toString();
  return messFetch<{ profiles: MessDirectoryEntry[] }>(
    `${API_PATHS.messDirectory}${qs ? `?${qs}` : ""}`
  );
};

export const listMessConnections = () =>
  messFetch<{ connections: MessConnectionWithPeer[] }>(API_PATHS.messConnections);

export const sendMessConnection = (recipientId: string, note?: string) =>
  messFetch<{ connection: { id: string; status: string } }>(API_PATHS.messConnections, {
    method: "POST",
    body: JSON.stringify({ recipient_id: recipientId, note: note || undefined }),
  });

export const respondMessConnection = (connectionId: string, status: "accepted" | "declined") =>
  messFetch<{ connection: { id: string; status: string } }>(
    `${API_PATHS.messConnections}/${encodeURIComponent(connectionId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }
  );

export const listMessMessages = (connectionId: string) =>
  messFetch<{ messages: MessDirectMessage[] }>(
    `${API_PATHS.messMessages}?connection_id=${encodeURIComponent(connectionId)}`
  );

export const sendMessMessage = (connectionId: string, body: string) =>
  messFetch<{ message: MessDirectMessage }>(API_PATHS.messMessages, {
    method: "POST",
    body: JSON.stringify({ connection_id: connectionId, body }),
  });

export const listMessActivity = () =>
  messFetch<{ items: MessActivityItem[]; pendingConnectionsCount: number }>(
    API_PATHS.messActivity
  );

export const submitMessReport = (payload: {
  target_type: "post" | "comment" | "profile";
  target_id: string;
  reason: MessReportReason;
  details?: string;
}) =>
  messFetch<{ ok: boolean }>(API_PATHS.messReports, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const formatRelativeTime = (iso: string): string => {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

export const getInitials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "U";
