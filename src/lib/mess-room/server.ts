import { supabaseService } from "@/lib/supabaseService";
import { buildMessHandle, pickAvatarColor } from "./handle";
import { resolveVerifiedBadge } from "./badge";
import type {
  MessAuthorSummary,
  MessComment,
  MessCommentWithAuthor,
  MessPost,
  MessPostWithAuthor,
  MessProfile,
  MessProfileBootstrap,
  MessSummaryCounts,
} from "./types";

const FALLBACK_AUTHOR = (userId: string): MessAuthorSummary => ({
  user_id: userId,
  handle: buildMessHandle("Clinician", userId),
  display_name: "Umbil Clinician",
  grade: null,
  specialty: null,
  workplace_setting: null,
  nation: null,
  institution: null,
  open_to_collaborate: false,
  verified_badge: null,
  avatar_color: pickAvatarColor(userId),
  avatar_url: null,
});

export const toAuthorSummary = (profile: MessProfile): MessAuthorSummary => ({
  user_id: profile.user_id,
  handle: profile.handle,
  display_name: profile.display_name,
  grade: profile.grade,
  specialty: profile.specialty,
  workplace_setting: profile.workplace_setting,
  nation: profile.nation,
  institution: profile.institution,
  open_to_collaborate: profile.open_to_collaborate,
  verified_badge: profile.verified_badge,
  avatar_color: profile.avatar_color,
  avatar_url: profile.avatar_url,
});

export const fetchAuthorMap = async (
  userIds: string[]
): Promise<Map<string, MessAuthorSummary>> => {
  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  const map = new Map<string, MessAuthorSummary>();
  if (uniqueIds.length === 0) return map;

  const { data } = await supabaseService
    .from("mess_profiles")
    .select(
      "user_id, handle, display_name, grade, specialty, workplace_setting, nation, institution, open_to_collaborate, verified_badge, avatar_color, avatar_url"
    )
    .in("user_id", uniqueIds);

  for (const row of (data ?? []) as MessAuthorSummary[]) {
    map.set(row.user_id, row);
  }
  return map;
};

export const buildBootstrapFromUmbilProfile = async (
  userId: string,
  fallbackEmail: string | null
): Promise<MessProfileBootstrap> => {
  const { data: profile } = await supabaseService
    .from("profiles")
    .select("full_name, grade, specialty, nation, workplace_setting, email, academic_email")
    .eq("id", userId)
    .maybeSingle();

  const rawName = (profile?.full_name ?? "").trim();
  const displayName = rawName || "Umbil Clinician";
  const badge = resolveVerifiedBadge(profile?.email ?? fallbackEmail, profile?.academic_email);

  return {
    display_name: displayName,
    handle: buildMessHandle(displayName, userId),
    grade: (profile?.grade ?? "").trim(),
    specialty: (profile?.specialty ?? "").trim(),
    workplace_setting: (profile?.workplace_setting ?? "").trim(),
    nation: (profile?.nation ?? "").trim(),
    verified_badge: badge,
    avatar_color: pickAvatarColor(userId),
  };
};

export const hydratePosts = async (
  posts: MessPost[],
  viewerId: string,
  viewerIsAdmin: boolean
): Promise<MessPostWithAuthor[]> => {
  if (posts.length === 0) return [];
  const postIds = posts.map((p) => p.id);
  const authorMap = await fetchAuthorMap(posts.map((p) => p.author_id));

  const [{ data: reactions }, { data: pollVotes }] = await Promise.all([
    supabaseService
      .from("mess_reactions")
      .select("target_id, kind")
      .eq("user_id", viewerId)
      .eq("target_type", "post")
      .in("target_id", postIds),
    supabaseService
      .from("mess_poll_votes")
      .select("post_id, user_id, option_index")
      .in("post_id", postIds),
  ]);

  const helpfulSet = new Set<string>();
  const bookmarkSet = new Set<string>();
  for (const r of (reactions ?? []) as Array<{ target_id: string; kind: string }>) {
    if (r.kind === "helpful") helpfulSet.add(r.target_id);
    if (r.kind === "bookmark") bookmarkSet.add(r.target_id);
  }

  const votesByPost = new Map<string, Array<{ user_id: string; option_index: number }>>();
  for (const v of (pollVotes ?? []) as Array<{
    post_id: string;
    user_id: string;
    option_index: number;
  }>) {
    const arr = votesByPost.get(v.post_id) ?? [];
    arr.push({ user_id: v.user_id, option_index: v.option_index });
    votesByPost.set(v.post_id, arr);
  }

  return posts.map((post) => {
    const options = Array.isArray(post.poll_options) ? post.poll_options : null;
    const pollCounts = options ? options.map(() => 0) : [];
    let viewerPollVote: number | null = null;
    let totalVotes = 0;

    if (options) {
      for (const v of votesByPost.get(post.id) ?? []) {
        if (v.option_index >= 0 && v.option_index < pollCounts.length) {
          pollCounts[v.option_index] += 1;
          totalVotes += 1;
          if (v.user_id === viewerId) viewerPollVote = v.option_index;
        }
      }
    }

    return {
      ...post,
      poll_options: options,
      author: authorMap.get(post.author_id) ?? FALLBACK_AUTHOR(post.author_id),
      viewer_has_helpful: helpfulSet.has(post.id),
      viewer_has_bookmarked: bookmarkSet.has(post.id),
      poll_counts: pollCounts,
      poll_total_votes: totalVotes,
      viewer_poll_vote: viewerPollVote,
      can_edit: post.author_id === viewerId || viewerIsAdmin,
      can_delete: post.author_id === viewerId || viewerIsAdmin,
    };
  });
};

export const hydrateCommentsTree = async (
  comments: MessComment[],
  viewerId: string,
  viewerIsAdmin: boolean
): Promise<MessCommentWithAuthor[]> => {
  if (comments.length === 0) return [];
  const commentIds = comments.map((c) => c.id);
  const authorMap = await fetchAuthorMap(comments.map((c) => c.author_id));

  const { data: reactions } = await supabaseService
    .from("mess_reactions")
    .select("target_id, kind")
    .eq("user_id", viewerId)
    .eq("target_type", "comment")
    .eq("kind", "helpful")
    .in("target_id", commentIds);

  const helpfulSet = new Set<string>(
    ((reactions ?? []) as Array<{ target_id: string }>).map((r) => r.target_id)
  );

  const byId = new Map<string, MessCommentWithAuthor>();
  const roots: MessCommentWithAuthor[] = [];

  for (const c of comments) {
    byId.set(c.id, {
      ...c,
      author: authorMap.get(c.author_id) ?? FALLBACK_AUTHOR(c.author_id),
      viewer_has_helpful: helpfulSet.has(c.id),
      can_delete: c.author_id === viewerId || viewerIsAdmin,
      replies: [],
    });
  }

  for (const node of byId.values()) {
    if (node.parent_comment_id && byId.has(node.parent_comment_id)) {
      byId.get(node.parent_comment_id)!.replies.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
};

export const syncPostReplyCount = async (postId: string): Promise<number> => {
  const { count } = await supabaseService
    .from("mess_comments")
    .select("id", { count: "exact", head: true })
    .eq("post_id", postId)
    .eq("is_hidden", false);

  const nextCount = count ?? 0;
  await supabaseService
    .from("mess_posts")
    .update({ reply_count: nextCount })
    .eq("id", postId);
  return nextCount;
};

export const syncHelpfulCount = async (
  targetType: "post" | "comment",
  targetId: string
): Promise<number> => {
  const { count } = await supabaseService
    .from("mess_reactions")
    .select("id", { count: "exact", head: true })
    .eq("target_type", targetType)
    .eq("target_id", targetId)
    .eq("kind", "helpful");

  const nextCount = count ?? 0;
  const table = targetType === "post" ? "mess_posts" : "mess_comments";
  await supabaseService
    .from(table)
    .update({ helpful_count: nextCount })
    .eq("id", targetId);
  return nextCount;
};

export const getMessSummaryCounts = async (userId: string): Promise<MessSummaryCounts> => {
  const { data: connections } = await supabaseService
    .from("mess_connections")
    .select("id, requester_id, recipient_id, status")
    .or(`requester_id.eq.${userId},recipient_id.eq.${userId}`);

  const rows = (connections ?? []) as Array<{
    id: string;
    requester_id: string;
    recipient_id: string;
    status: string;
  }>;

  const pendingRequests = rows.filter(
    (c) => c.status === "pending" && c.recipient_id === userId
  ).length;

  const acceptedIds = rows.filter((c) => c.status === "accepted").map((c) => c.id);
  let unreadMessages = 0;
  if (acceptedIds.length > 0) {
    const { count } = await supabaseService
      .from("mess_messages")
      .select("id", { count: "exact", head: true })
      .in("connection_id", acceptedIds)
      .neq("sender_id", userId)
      .is("read_at", null);
    unreadMessages = count ?? 0;
  }

  return {
    pending_requests: pendingRequests,
    unread_messages: unreadMessages,
    total_badge: pendingRequests + unreadMessages,
  };
};
