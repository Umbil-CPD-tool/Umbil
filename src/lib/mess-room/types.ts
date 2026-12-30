import type { MessChannelId, MessCollabType, MessPostType } from "./constants";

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

export type MessPost = {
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
};

export type MessPostWithAuthor = MessPost & {
  author: MessAuthorSummary;
  viewer_has_helpful: boolean;
  viewer_has_bookmarked: boolean;
  poll_counts: number[];
  poll_total_votes: number;
  viewer_poll_vote: number | null;
  can_edit: boolean;
  can_delete: boolean;
};

export type MessProfileStats = {
  post_count: number;
  helpful_received: number;
  connection_count: number;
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

export type MessAdminPulse = {
  total_profiles: number;
  open_to_collaborate: number;
  posts_total: number;
  posts_7d: number;
  comments_7d: number;
  accepted_connections: number;
  messages_7d: number;
  open_reports: number;
};

export type MessAdminReportRow = {
  id: string;
  target_type: "post" | "comment" | "profile";
  target_id: string;
  reason: string;
  details: string | null;
  status: "open" | "reviewed" | "dismissed";
  created_at: string;
  reporter: MessAuthorSummary;
  target_preview: string;
  target_href: string | null;
};

export type MessComment = {
  id: string;
  post_id: string;
  author_id: string;
  parent_comment_id: string | null;
  body: string;
  helpful_count: number;
  is_hidden: boolean;
  created_at: string;
  updated_at: string;
};

export type MessCommentWithAuthor = MessComment & {
  author: MessAuthorSummary;
  viewer_has_helpful: boolean;
  can_delete: boolean;
  replies: MessCommentWithAuthor[];
};

export type MessConnectionStatus = "pending" | "accepted" | "declined";

export type MessConnectionRecord = {
  id: string;
  requester_id: string;
  recipient_id: string;
  status: MessConnectionStatus;
  note: string | null;
  created_at: string;
  updated_at: string;
};

export type MessConnectionWithPeer = MessConnectionRecord & {
  direction: "incoming" | "outgoing";
  peer: MessAuthorSummary;
  unread_count: number;
  last_message_preview: string | null;
  last_message_at: string | null;
};

export type MessMessage = {
  id: string;
  connection_id: string;
  sender_id: string;
  body: string;
  read_at: string | null;
  created_at: string;
};

export type MessDirectoryEntry = MessProfile & {
  connection_status: "none" | "pending_outgoing" | "pending_incoming" | "accepted";
  connection_id: string | null;
};

export type MessSummaryCounts = {
  pending_requests: number;
  unread_messages: number;
  total_badge: number;
};
