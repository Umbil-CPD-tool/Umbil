import { Ionicons } from "@expo/vector-icons";
import {
  MESS_REPORT_REASONS,
  getChannelLabel,
  getCollabTypeLabel,
  getPostTypeLabel,
  type MessReportReason,
} from "@umbil/shared";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { useCenteredContentStyle } from "@/components/ScreenSafe";
import {
  createMessComment,
  deleteMessComment,
  deleteMessPost,
  formatRelativeTime,
  getInitials,
  getMessPost,
  submitMessReport,
  toggleMessReaction,
  voteMessPoll,
  type MessCommentWithAuthor,
  type MessPostWithAuthor,
} from "@/lib/messRoomApi";
import { addCPD } from "@/lib/store/cpd";
import { useTheme } from "@/providers/ThemeProvider";
import { radii, spacing, type ColorPalette } from "@/theme/colors";
import { fonts } from "@/theme/typography";

const MessRoomThreadScreen = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const contentStyle = useCenteredContentStyle();

  const [loading, setLoading] = useState(true);
  const [post, setPost] = useState<MessPostWithAuthor | null>(null);
  const [comments, setComments] = useState<MessCommentWithAuthor[]>([]);
  const [replyBody, setReplyBody] = useState("");
  const [replyParentId, setReplyParentId] = useState<string | null>(null);
  const [replyParentName, setReplyParentName] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const res = await getMessPost(id);
      setPost(res.post);
      setComments(res.comments);
    } catch (error) {
      Alert.alert("Could not load thread", error instanceof Error ? error.message : "Try again.");
      router.back();
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleTogglePostReaction = async (kind: "helpful" | "bookmark") => {
    if (!post) return;
    try {
      const res = await toggleMessReaction("post", post.id, kind);
      setPost({
        ...post,
        viewer_has_helpful: kind === "helpful" ? res.active : post.viewer_has_helpful,
        helpful_count:
          kind === "helpful" && typeof res.helpful_count === "number"
            ? res.helpful_count
            : post.helpful_count,
        viewer_has_bookmarked: kind === "bookmark" ? res.active : post.viewer_has_bookmarked,
      });
    } catch (error) {
      Alert.alert("Action failed", error instanceof Error ? error.message : "Try again.");
    }
  };

  const handleVotePoll = async (optionIndex: number) => {
    if (!post) return;
    try {
      const res = await voteMessPoll(post.id, optionIndex);
      setPost({
        ...post,
        poll_counts: res.poll_counts,
        poll_total_votes: res.poll_total_votes,
        viewer_poll_vote: res.viewer_poll_vote,
      });
    } catch (error) {
      Alert.alert("Vote failed", error instanceof Error ? error.message : "Try again.");
    }
  };

  const handleSaveToCpd = async () => {
    if (!post) return;
    const { error } = await addCPD({
      timestamp: new Date().toISOString(),
      question: `Mess Room ${getPostTypeLabel(post.post_type)}: ${post.title}`,
      answer: [post.body, post.paper_takeaway ? `Clinical bottom line: ${post.paper_takeaway}` : ""]
        .filter(Boolean)
        .join("\n\n"),
      reflection: "",
      tags: ["Mess Room", getChannelLabel(post.channel), getPostTypeLabel(post.post_type)],
      duration: 15,
    });
    Alert.alert(error ? error.message : "Saved to Learning Log (15 min CPD).");
  };

  const handleDeletePost = () => {
    if (!post) return;
    Alert.alert("Delete this post?", "This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          void deleteMessPost(post.id)
            .then(() => router.back())
            .catch((e: unknown) =>
              Alert.alert("Error", e instanceof Error ? e.message : "Could not delete post.")
            );
        },
      },
    ]);
  };

  const handleReport = (targetType: "post" | "comment", targetId: string) => {
    Alert.alert("Report content", "Why are you flagging this for review?", [
      ...MESS_REPORT_REASONS.slice(0, 4).map((r) => ({
        text: r.label,
        onPress: () => {
          void submitMessReport({
            target_type: targetType,
            target_id: targetId,
            reason: r.id as MessReportReason,
          })
            .then(() => Alert.alert("Reported", "Thank you — flagged for review."))
            .catch((e: unknown) =>
              Alert.alert("Error", e instanceof Error ? e.message : "Could not submit report.")
            );
        },
      })),
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const handleSendReply = async () => {
    if (!post || !replyBody.trim()) return;
    setSubmitting(true);
    try {
      await createMessComment(post.id, replyBody.trim(), replyParentId);
      setReplyBody("");
      setReplyParentId(null);
      setReplyParentName(null);
      await load();
    } catch (error) {
      Alert.alert("Could not post reply", error instanceof Error ? error.message : "Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const renderComment = (comment: MessCommentWithAuthor, isNested = false) => (
    <View key={comment.id} style={[styles.commentCard, isNested && styles.nestedComment]}>
      <View style={styles.authorRow}>
        {comment.author.avatar_url ? (
          <Image source={{ uri: comment.author.avatar_url }} style={styles.smallAvatar} />
        ) : (
          <View style={[styles.smallAvatarCircle, { backgroundColor: comment.author.avatar_color || colors.primary }]}>
            <Text style={styles.smallAvatarText}>{getInitials(comment.author.display_name)}</Text>
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.authorName}>{comment.author.display_name}</Text>
          <Text style={styles.meta}>
            {[comment.author.grade, formatRelativeTime(comment.created_at)].filter(Boolean).join(" · ")}
          </Text>
        </View>
      </View>

      <Text style={styles.body}>{comment.body}</Text>

      <View style={styles.commentActions}>
        <Pressable
          style={styles.miniAction}
          onPress={() => {
            void toggleMessReaction("comment", comment.id, "helpful")
              .then(() => load())
              .catch(() => {});
          }}
        >
          <Ionicons
            name={comment.viewer_has_helpful ? "thumbs-up" : "thumbs-up-outline"}
            size={14}
            color={comment.viewer_has_helpful ? colors.primary : colors.textMuted}
          />
          <Text style={[styles.meta, comment.viewer_has_helpful && { color: colors.primary }]}>
            Helpful {comment.helpful_count > 0 ? `(${comment.helpful_count})` : ""}
          </Text>
        </Pressable>

        {!isNested ? (
          <Pressable
            style={styles.miniAction}
            onPress={() => {
              setReplyParentId(comment.id);
              setReplyParentName(comment.author.display_name);
            }}
          >
            <Text style={[styles.meta, { color: colors.primary }]}>Reply</Text>
          </Pressable>
        ) : null}

        <Pressable style={styles.miniAction} onPress={() => handleReport("comment", comment.id)}>
          <Text style={styles.meta}>Report</Text>
        </Pressable>

        {comment.can_delete ? (
          <Pressable
            style={styles.miniAction}
            onPress={() => {
              Alert.alert("Delete reply?", "", [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Delete",
                  style: "destructive",
                  onPress: () => void deleteMessComment(comment.id).then(load),
                },
              ]);
            }}
          >
            <Text style={[styles.meta, { color: colors.danger }]}>Delete</Text>
          </Pressable>
        ) : null}
      </View>

      {comment.replies.map((reply) => renderComment(reply, true))}
    </View>
  );

  if (loading || !post) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: "Thread" }} />
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={84}
    >
      <Stack.Screen options={{ title: getChannelLabel(post.channel) }} />
      <ScrollView contentContainerStyle={[styles.content, contentStyle]} keyboardShouldPersistTaps="handled">
        <View style={styles.postCard}>
          <View style={styles.authorRow}>
            {post.author.avatar_url ? (
              <Image source={{ uri: post.author.avatar_url }} style={styles.avatarImg} />
            ) : (
              <View style={[styles.avatarCircle, { backgroundColor: post.author.avatar_color || colors.primary }]}>
                <Text style={styles.avatarInitials}>{getInitials(post.author.display_name)}</Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.authorName}>{post.author.display_name}</Text>
              <Text style={styles.meta}>
                {[post.author.grade, post.author.specialty, formatRelativeTime(post.created_at)]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            </View>
            {post.can_delete ? (
              <Pressable onPress={handleDeletePost} hitSlop={8}>
                <Ionicons name="trash-outline" size={18} color={colors.danger} />
              </Pressable>
            ) : (
              <Pressable onPress={() => handleReport("post", post.id)} hitSlop={8}>
                <Ionicons name="flag-outline" size={18} color={colors.textMuted} />
              </Pressable>
            )}
          </View>

          <View style={styles.wrapRow}>
            <View style={styles.typeBadge}>
              <Text style={styles.typeBadgeText}>{getPostTypeLabel(post.post_type)}</Text>
            </View>
            {post.post_type === "collaboration" ? (
              <View style={styles.collabTag}>
                <Text style={styles.collabTagText}>
                  {getCollabTypeLabel(post.collab_type)} · {post.collab_status === "filled" ? "Filled" : "Open"}
                </Text>
              </View>
            ) : null}
          </View>

          <Text style={styles.postTitle}>{post.title}</Text>
          <Text style={styles.body}>{post.body}</Text>

          {post.post_type === "journal_club" && (post.paper_title || post.paper_url) ? (
            <Pressable
              style={styles.paperBox}
              onPress={() => {
                if (post.paper_url) void Linking.openURL(post.paper_url);
              }}
            >
              <Text style={styles.paperTitle}>{post.paper_title || post.paper_url}</Text>
              {post.paper_journal || post.paper_year ? (
                <Text style={styles.meta}>
                  {[post.paper_journal, post.paper_year].filter(Boolean).join(" · ")}
                </Text>
              ) : null}
              {post.paper_takeaway ? (
                <Text style={[styles.body, { fontSize: 13, marginTop: 4 }]}>
                  Bottom line: {post.paper_takeaway}
                </Text>
              ) : null}
            </Pressable>
          ) : null}

          {post.poll_options && post.poll_options.length >= 2 ? (
            <View style={{ gap: 6, marginTop: 4 }}>
              {post.poll_options.map((opt, idx) => {
                const count = post.poll_counts?.[idx] ?? 0;
                const pct =
                  post.poll_total_votes > 0 ? Math.round((count / post.poll_total_votes) * 100) : 0;
                const selected = post.viewer_poll_vote === idx;
                return (
                  <Pressable
                    key={`thread-poll-${idx}`}
                    style={[styles.pollOption, selected && { borderColor: colors.primary }]}
                    onPress={() => void handleVotePoll(idx)}
                  >
                    <View
                      style={[
                        styles.pollFill,
                        { width: `${post.viewer_poll_vote !== null ? pct : 0}%` },
                      ]}
                    />
                    <Text style={[styles.body, { flex: 1, fontSize: 13 }]}>{opt}</Text>
                    {post.viewer_poll_vote !== null ? (
                      <Text style={{ fontFamily: fonts.bold, color: colors.primary, fontSize: 12 }}>
                        {pct}%
                      </Text>
                    ) : null}
                  </Pressable>
                );
              })}
              <Text style={[styles.meta, { fontSize: 11 }]}>
                {post.poll_total_votes} {post.poll_total_votes === 1 ? "vote" : "votes"}
              </Text>
            </View>
          ) : null}

          <View style={styles.postFooter}>
            <Pressable
              style={[styles.actionBtn, post.viewer_has_helpful && styles.actionBtnActive]}
              onPress={() => void handleTogglePostReaction("helpful")}
            >
              <Ionicons
                name={post.viewer_has_helpful ? "thumbs-up" : "thumbs-up-outline"}
                size={15}
                color={post.viewer_has_helpful ? colors.primary : colors.textMuted}
              />
              <Text style={[styles.actionText, post.viewer_has_helpful && { color: colors.primary }]}>
                Helpful {post.helpful_count > 0 ? `(${post.helpful_count})` : ""}
              </Text>
            </Pressable>

            <Pressable
              style={[styles.actionBtn, post.viewer_has_bookmarked && styles.actionBtnActive]}
              onPress={() => void handleTogglePostReaction("bookmark")}
            >
              <Ionicons
                name={post.viewer_has_bookmarked ? "bookmark" : "bookmark-outline"}
                size={15}
                color={post.viewer_has_bookmarked ? colors.primary : colors.textMuted}
              />
              <Text style={[styles.actionText, post.viewer_has_bookmarked && { color: colors.primary }]}>
                Save
              </Text>
            </Pressable>

            <Pressable style={styles.actionBtn} onPress={() => void handleSaveToCpd()}>
              <Ionicons name="book-outline" size={15} color={colors.primary} />
              <Text style={[styles.actionText, { color: colors.primary }]}>Log CPD</Text>
            </Pressable>
          </View>
        </View>

        <Text style={styles.sectionHeading}>
          Replies ({comments.reduce((sum, c) => sum + 1 + c.replies.length, 0)})
        </Text>

        {comments.length === 0 ? (
          <Text style={styles.meta}>No replies yet — share your perspective below.</Text>
        ) : (
          comments.map((c) => renderComment(c))
        )}
      </ScrollView>

      <View style={styles.composerBar}>
        {replyParentName ? (
          <View style={styles.replyingBanner}>
            <Text style={styles.meta}>Replying to {replyParentName}</Text>
            <Pressable
              onPress={() => {
                setReplyParentId(null);
                setReplyParentName(null);
              }}
            >
              <Text style={{ color: colors.primary, fontFamily: fonts.bold, fontSize: 12 }}>Cancel</Text>
            </Pressable>
          </View>
        ) : null}
        <View style={styles.composerRow}>
          <TextInput
            style={styles.composerInput}
            value={replyBody}
            onChangeText={setReplyBody}
            placeholder="Add a thoughtful, anonymised reply..."
            placeholderTextColor={colors.textMuted}
            multiline
          />
          <Pressable
            style={[styles.sendBtn, (!replyBody.trim() || submitting) && { opacity: 0.5 }]}
            onPress={() => void handleSendReply()}
            disabled={!replyBody.trim() || submitting}
          >
            <Ionicons name="send" size={16} color="#fff" />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
};

const makeStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    flex: { flex: 1, backgroundColor: colors.background },
    center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
    content: { padding: spacing.md, paddingBottom: 32, gap: 12 },
    postCard: {
      backgroundColor: colors.surface,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      padding: spacing.md,
      gap: 8,
    },
    authorRow: { flexDirection: "row", alignItems: "center", gap: 10 },
    avatarCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarImg: { width: 40, height: 40, borderRadius: 20 },
    avatarInitials: { color: "#fff", fontFamily: fonts.bold, fontSize: 14 },
    smallAvatar: { width: 28, height: 28, borderRadius: 14 },
    smallAvatarCircle: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    smallAvatarText: { color: "#fff", fontFamily: fonts.bold, fontSize: 11 },
    authorName: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
    wrapRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
    typeBadge: {
      backgroundColor: colors.primaryMuted,
      borderRadius: 999,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    typeBadgeText: { color: colors.primary, fontFamily: fonts.bold, fontSize: 11 },
    collabTag: {
      backgroundColor: colors.successMuted,
      borderRadius: 999,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    collabTagText: { color: colors.success, fontFamily: fonts.bold, fontSize: 11 },
    postTitle: { fontFamily: fonts.bold, fontSize: 18, color: colors.text },
    body: { fontFamily: fonts.regular, fontSize: 14, color: colors.text, lineHeight: 21 },
    meta: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },
    paperBox: {
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
      borderRadius: radii.sm,
      padding: 10,
      gap: 2,
    },
    paperTitle: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.primary },
    pollOption: {
      position: "relative",
      overflow: "hidden",
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.sm,
      paddingHorizontal: 10,
      paddingVertical: 8,
      backgroundColor: colors.background,
    },
    pollFill: {
      position: "absolute",
      left: 0,
      top: 0,
      bottom: 0,
      backgroundColor: colors.primaryMuted,
    },
    postFooter: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 8,
    },
    actionBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: radii.sm,
    },
    actionBtnActive: { backgroundColor: colors.primaryMuted },
    actionText: { fontFamily: fonts.semiBold, fontSize: 12, color: colors.textMuted },
    sectionHeading: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
    commentCard: {
      backgroundColor: colors.surface,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      padding: 12,
      gap: 6,
    },
    nestedComment: {
      marginLeft: 18,
      marginTop: 8,
      backgroundColor: colors.background,
    },
    commentActions: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 2 },
    miniAction: { flexDirection: "row", alignItems: "center", gap: 4 },
    composerBar: {
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.surface,
      padding: 10,
      gap: 6,
    },
    replyingBanner: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 4,
    },
    composerRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
    composerInput: {
      flex: 1,
      maxHeight: 96,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.sm,
      paddingHorizontal: 12,
      paddingVertical: 8,
      color: colors.text,
      backgroundColor: colors.background,
      fontFamily: fonts.regular,
    },
    sendBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
  });

export default MessRoomThreadScreen;
