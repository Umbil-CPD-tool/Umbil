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
  can_edit: boolean;
  can_delete: boolean;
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
