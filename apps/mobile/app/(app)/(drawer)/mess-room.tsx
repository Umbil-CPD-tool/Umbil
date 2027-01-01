import { Ionicons } from "@expo/vector-icons";
import {
  MESS_AVATAR_COLORS,
  MESS_CHANNELS,
  MESS_COLLAB_AREAS,
  MESS_COLLAB_TYPES,
  MESS_PII_REMINDER,
  MESS_POST_TYPES,
  MESS_REPORT_REASONS,
  getChannelLabel,
  getCollabTypeLabel,
  getPostTypeLabel,
  type MessChannelId,
  type MessCollabType,
  type MessPostType,
  type MessReportReason,
} from "@umbil/shared";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";

import { ChromeHeader } from "@/components/ChromeHeader";
import { useCenteredContentStyle } from "@/components/ScreenSafe";
import {
  createMessPost,
  formatRelativeTime,
  getInitials,
  getMessProfile,
  listMessActivity,
  listMessConnections,
  listMessDirectory,
  listMessMessages,
  listMessPosts,
  lookupMessPaper,
  respondMessConnection,
  saveMessProfile,
  sendMessConnection,
  sendMessMessage,
  submitMessReport,
  toggleMessReaction,
  voteMessPoll,
  type MessActivityItem,
  type MessConnectionWithPeer,
  type MessDirectMessage,
  type MessDirectoryEntry,
  type MessPostWithAuthor,
  type MessProfile,
  type MessProfileBootstrap,
} from "@/lib/messRoomApi";
import { useAuth } from "@/providers/AuthProvider";
import { useTheme } from "@/providers/ThemeProvider";
import { radii, spacing, type ColorPalette } from "@/theme/colors";
import { fonts } from "@/theme/typography";

type HubTab = "feed" | "journal_club" | "collaboration" | "directory";
type SortMode = "recent" | "helpful" | "connections" | "saved";

const parseHubTab = (v: string | string[] | undefined): HubTab | null => {
  const raw = Array.isArray(v) ? v[0] : v;
  if (raw === "feed" || raw === "journal_club" || raw === "collaboration" || raw === "directory") {
    return raw;
  }
  return null;
};

const MessRoomScreen = () => {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const contentStyle = useCenteredContentStyle();
  const { user } = useAuth();
  const { tab: tabParam } = useLocalSearchParams<{ tab?: string }>();

  const [tab, setTab] = useState<HubTab>(() => parseHubTab(tabParam) ?? "feed");
  const [channel, setChannel] = useState<string>("all");
  const [sort, setSort] = useState<SortMode>("recent");
  const [search, setSearch] = useState("");
  const [openOnly, setOpenOnly] = useState(false);

  const [profile, setProfile] = useState<MessProfile | null>(null);
  const [bootstrap, setBootstrap] = useState<MessProfileBootstrap | null>(null);
  const [posts, setPosts] = useState<MessPostWithAuthor[]>([]);
  const [directory, setDirectory] = useState<MessDirectoryEntry[]>([]);
  const [connections, setConnections] = useState<MessConnectionWithPeer[]>([]);
  const [activity, setActivity] = useState<MessActivityItem[]>([]);
  const [pendingCount, setPendingCount] = useState(0);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Composer Modal state
  const [composeOpen, setComposeOpen] = useState(false);
  const [postType, setPostType] = useState<MessPostType>("discussion");
  const [postChannel, setPostChannel] = useState<MessChannelId>("general-practice");
  const [postTitle, setPostTitle] = useState("");
  const [postBody, setPostBody] = useState("");
  const [paperLookupQuery, setPaperLookupQuery] = useState("");
  const [paperLookupBusy, setPaperLookupBusy] = useState(false);
  const [paperUrl, setPaperUrl] = useState("");
  const [paperTitle, setPaperTitle] = useState("");
  const [paperJournal, setPaperJournal] = useState("");
  const [paperYear, setPaperYear] = useState("");
  const [paperTakeaway, setPaperTakeaway] = useState("");
  const [collabType, setCollabType] = useState<MessCollabType>("audit_qia");
  const [collabCommitment, setCollabCommitment] = useState("");
  const [pollEnabled, setPollEnabled] = useState(false);
  const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);
  const [posting, setPosting] = useState(false);

  // Profile Modal state
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileDirty, setProfileDirty] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [pName, setPName] = useState("");
  const [pHandle, setPHandle] = useState("");
  const [pGrade, setPGrade] = useState("");
  const [pSpecialty, setPSpecialty] = useState("");
  const [pInstitution, setPInstitution] = useState("");
  const [pBio, setPBio] = useState("");
  const [pOpenCollab, setPOpenCollab] = useState(true);
  const [pCollabAreas, setPCollabAreas] = useState<string[]>([]);
  const [pOrcid, setPOrcid] = useState("");
  const [pScholar, setPScholar] = useState("");
  const [pAvatarColor, setPAvatarColor] = useState<string>(MESS_AVATAR_COLORS[0]);
  const [pCharterAccepted, setPCharterAccepted] = useState(false);

  // Messages Modal state
  const [messagesOpen, setMessagesOpen] = useState(false);
  const [activeConnId, setActiveConnId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessDirectMessage[]>([]);
  const [msgDraft, setMsgDraft] = useState("");
  const [msgBusy, setMsgBusy] = useState(false);

  // Activity Modal state
  const [activityOpen, setActivityOpen] = useState(false);

  useEffect(() => {
    const next = parseHubTab(tabParam);
    if (next) setTab(next);
  }, [tabParam]);

  const hydrateProfileForm = useCallback(
    (p: MessProfile | null, b: MessProfileBootstrap | null) => {
      setPName(p?.display_name ?? b?.display_name ?? "");
      setPHandle(p?.handle ?? b?.handle ?? "");
      setPGrade(p?.grade ?? b?.grade ?? "");
      setPSpecialty(p?.specialty ?? b?.specialty ?? "");
      setPInstitution(p?.institution ?? "");
      setPBio(p?.bio ?? "");
      setPOpenCollab(p?.open_to_collaborate ?? true);
      setPCollabAreas(p?.collaboration_areas ?? []);
      setPOrcid(p?.orcid_url ?? "");
      setPScholar(p?.scholar_url ?? "");
      setPAvatarColor(p?.avatar_color ?? b?.avatar_color ?? MESS_AVATAR_COLORS[0]);
      setPCharterAccepted(Boolean(p?.charter_accepted_at));
      setProfileDirty(false);
    },
    []
  );

  const loadFeedAndMeta = useCallback(async () => {
    setLoadError(null);
    try {
      const [profileRes, activityRes] = await Promise.all([
        getMessProfile(),
        listMessActivity().catch(() => ({ items: [], pendingConnectionsCount: 0 })),
      ]);
      setProfile(profileRes.profile);
      setBootstrap(profileRes.bootstrap);
      setActivity(activityRes.items);
      setPendingCount(activityRes.pendingConnectionsCount);

      if (tab === "directory") {
        const [dirRes, connRes] = await Promise.all([
          listMessDirectory({ q: search, openOnly }),
          listMessConnections(),
        ]);
        setDirectory(dirRes.profiles);
        setConnections(connRes.connections);
      } else {
        const postTypeFilter =
          tab === "journal_club"
            ? "journal_club"
            : tab === "collaboration"
              ? "collaboration"
              : "all";
        const postsRes = await listMessPosts({
          channel,
          postType: postTypeFilter,
          sort: sort === "saved" ? "recent" : sort,
          saved: sort === "saved",
          q: search,
        });
        setPosts(postsRes.posts);
      }
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Could not load Mess Room.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [tab, channel, sort, search, openOnly]);

  useFocusEffect(
    useCallback(() => {
      void loadFeedAndMeta();
    }, [loadFeedAndMeta])
  );

  const openProfileEditor = () => {
    hydrateProfileForm(profile, bootstrap);
    setProfileOpen(true);
  };

  const requestCloseProfile = () => {
    if (!profileDirty) {
      setProfileOpen(false);
      return;
    }
    Alert.alert("Discard profile changes?", "You have unsaved changes to your Mess Room profile.", [
      { text: "Keep editing", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: () => setProfileOpen(false) },
    ]);
  };

  const handleSaveProfile = async () => {
    if (!pName.trim()) {
      Alert.alert("Display name required", "Please enter your display name.");
      return;
    }
    if (!pCharterAccepted) {
      Alert.alert(
        "Community charter required",
        "Please accept the Mess Room clinician charter (no patient-identifiable data, respectful discussion)."
      );
      return;
    }
    setProfileSaving(true);
    try {
      const res = await saveMessProfile({
        display_name: pName.trim(),
        handle: pHandle.trim() || undefined,
        grade: pGrade.trim() || null,
        specialty: pSpecialty.trim() || null,
        institution: pInstitution.trim() || null,
        bio: pBio.trim() || null,
        open_to_collaborate: pOpenCollab,
        collaboration_areas: pCollabAreas,
        orcid_url: pOrcid.trim() || null,
        scholar_url: pScholar.trim() || null,
        avatar_color: pAvatarColor,
        accept_charter: true,
      });
      setProfile(res.profile);
      setProfileDirty(false);
      setProfileOpen(false);
    } catch (error) {
      Alert.alert("Could not save profile", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setProfileSaving(false);
    }
  };

  const openComposer = (initialType?: MessPostType) => {
    if (!profile) {
      openProfileEditor();
      return;
    }
    setPostType(
      initialType ??
        (tab === "journal_club"
          ? "journal_club"
          : tab === "collaboration"
            ? "collaboration"
            : "discussion")
    );
    setPostChannel(channel !== "all" ? (channel as MessChannelId) : "general-practice");
    setPostTitle("");
    setPostBody("");
    setPaperLookupQuery("");
    setPaperUrl("");
    setPaperTitle("");
    setPaperJournal("");
    setPaperYear("");
    setPaperTakeaway("");
    setCollabType("audit_qia");
    setCollabCommitment("");
    setPollEnabled(false);
    setPollOptions(["", ""]);
    setComposeOpen(true);
  };

  const requestCloseComposer = () => {
    if (!postTitle.trim() && !postBody.trim()) {
      setComposeOpen(false);
      return;
    }
    Alert.alert("Discard post draft?", "Your draft will be cleared.", [
      { text: "Keep writing", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: () => setComposeOpen(false) },
    ]);
  };

  const handlePaperLookup = async () => {
    if (!paperLookupQuery.trim()) return;
    setPaperLookupBusy(true);
    try {
      const { paper } = await lookupMessPaper(paperLookupQuery.trim());
      if (paper.title) setPaperTitle(paper.title);
      if (paper.journal) setPaperJournal(paper.journal);
      if (paper.year) setPaperYear(String(paper.year));
      if (paper.url) setPaperUrl(paper.url);
      if (!postTitle.trim() && paper.title) setPostTitle(paper.title.slice(0, 140));
    } catch (error) {
      Alert.alert("Paper not found", error instanceof Error ? error.message : "Enter the paper details manually.");
    } finally {
      setPaperLookupBusy(false);
    }
  };

  const handleCreatePost = async () => {
    if (postTitle.trim().length < 5) {
      Alert.alert("Add a title", "Write a clear title (at least 5 characters).");
      return;
    }
    if (postBody.trim().length < 10) {
      Alert.alert("Add details", "Write at least a sentence in your post.");
      return;
    }
    const cleanPoll = pollEnabled
      ? pollOptions.map((o) => o.trim()).filter(Boolean)
      : undefined;
    if (pollEnabled && (!cleanPoll || cleanPoll.length < 2)) {
      Alert.alert("Poll needs 2+ options", "Add at least two poll choices or turn off the poll.");
      return;
    }
    setPosting(true);
    try {
      await createMessPost({
        post_type: postType,
        channel: postChannel,
        title: postTitle.trim(),
        body: postBody.trim(),
        ...(postType === "journal_club"
          ? {
              paper_url: paperUrl.trim() || undefined,
              paper_title: paperTitle.trim() || undefined,
              paper_journal: paperJournal.trim() || undefined,
              paper_year: paperYear.trim() ? Number(paperYear.trim()) : undefined,
              paper_takeaway: paperTakeaway.trim() || undefined,
            }
          : {}),
        ...(postType === "collaboration"
          ? {
              collab_type: collabType,
              collab_commitment: collabCommitment.trim() || undefined,
            }
          : {}),
        ...(cleanPoll && cleanPoll.length >= 2 ? { poll_options: cleanPoll } : {}),
      });
      setComposeOpen(false);
      await loadFeedAndMeta();
    } catch (error) {
      Alert.alert("Could not publish post", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setPosting(false);
    }
  };

  const handleToggleReaction = async (post: MessPostWithAuthor, kind: "helpful" | "bookmark") => {
    if (!profile) {
      openProfileEditor();
      return;
    }
    try {
      const res = await toggleMessReaction("post", post.id, kind);
      setPosts((prev) =>
        prev.map((item) =>
          item.id === post.id
            ? {
                ...item,
                viewer_has_helpful: kind === "helpful" ? res.active : item.viewer_has_helpful,
                helpful_count:
                  kind === "helpful" && typeof res.helpful_count === "number"
                    ? res.helpful_count
                    : item.helpful_count,
                viewer_has_bookmarked: kind === "bookmark" ? res.active : item.viewer_has_bookmarked,
              }
            : item
        )
      );
    } catch (error) {
      Alert.alert("Action failed", error instanceof Error ? error.message : "Please try again.");
    }
  };

  const handleVotePoll = async (post: MessPostWithAuthor, optionIndex: number) => {
    if (!profile) {
      openProfileEditor();
      return;
    }
    try {
      const res = await voteMessPoll(post.id, optionIndex);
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
    } catch (error) {
      Alert.alert("Vote failed", error instanceof Error ? error.message : "Please try again.");
    }
  };

  const handleReportPost = (post: MessPostWithAuthor) => {
    Alert.alert("Report post", "Why are you flagging this post for review?", [
      ...MESS_REPORT_REASONS.slice(0, 4).map((r) => ({
        text: r.label,
        onPress: () => {
          void submitMessReport({
            target_type: "post",
            target_id: post.id,
            reason: r.id as MessReportReason,
          })
            .then(() => Alert.alert("Thank you", "This post has been flagged for moderator review."))
            .catch((e: unknown) =>
              Alert.alert("Could not submit report", e instanceof Error ? e.message : "Try again.")
            );
        },
      })),
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const openMessagesModal = async (preselectConnId?: string) => {
    setMessagesOpen(true);
    try {
      const res = await listMessConnections();
      setConnections(res.connections);
      const targetId =
        preselectConnId ??
        res.connections.find((c) => c.status === "accepted")?.id ??
        null;
      setActiveConnId(targetId);
      if (targetId) {
        const msgRes = await listMessMessages(targetId);
        setMessages(msgRes.messages);
      } else {
        setMessages([]);
      }
    } catch (error) {
      Alert.alert("Could not load messages", error instanceof Error ? error.message : "Try again.");
    }
  };

  const openConversation = async (connId: string) => {
    setActiveConnId(connId);
    try {
      const msgRes = await listMessMessages(connId);
      setMessages(msgRes.messages);
    } catch (error) {
      Alert.alert("Could not load conversation", error instanceof Error ? error.message : "Try again.");
    }
  };

  const handleSendDm = async () => {
    if (!activeConnId || !msgDraft.trim()) return;
    setMsgBusy(true);
    try {
      const res = await sendMessMessage(activeConnId, msgDraft.trim());
      setMessages((prev) => [...prev, res.message]);
      setMsgDraft("");
    } catch (error) {
      Alert.alert("Could not send message", error instanceof Error ? error.message : "Try again.");
    } finally {
      setMsgBusy(false);
    }
  };

  const pendingIncoming = connections.filter((c) => c.status === "pending" && c.direction === "incoming");
  const acceptedConns = connections.filter((c) => c.status === "accepted");
  const activeConn = acceptedConns.find((c) => c.id === activeConnId) ?? null;

  return (
    <View style={styles.flex}>
      <ChromeHeader />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Umbil Mess Room</Text>
            <Text style={styles.subtitle}>
              Connect, share research, and collaborate — without the self-promotion.
            </Text>
          </View>
          <View style={styles.headerIcons}>
            <Pressable
              style={styles.iconBtn}
              onPress={() => setActivityOpen(true)}
              accessibilityLabel="Activity"
            >
              <Ionicons name="notifications-outline" size={20} color={colors.text} />
              {pendingCount > 0 ? (
                <View style={styles.notifDot}>
                  <Text style={styles.notifDotText}>{pendingCount}</Text>
                </View>
              ) : null}
            </Pressable>
            <Pressable
              style={styles.iconBtn}
              onPress={() => void openMessagesModal()}
              accessibilityLabel="Messages"
            >
              <Ionicons name="mail-outline" size={20} color={colors.text} />
            </Pressable>
            <Pressable
              style={styles.iconBtn}
              onPress={openProfileEditor}
              accessibilityLabel="My Mess Profile"
            >
              {profile?.avatar_url ? (
                <Image source={{ uri: profile.avatar_url }} style={styles.headerAvatarImg} />
              ) : (
                <View
                  style={[
                    styles.headerAvatarCircle,
                    { backgroundColor: profile?.avatar_color || colors.primary },
                  ]}
                >
                  <Text style={styles.headerAvatarText}>
                    {getInitials(profile?.display_name || bootstrap?.display_name || "U")}
                  </Text>
                </View>
              )}
            </Pressable>
          </View>
        </View>

        <View style={styles.headerActions}>
          <Pressable style={styles.newPostBtn} onPress={() => openComposer()}>
            <Ionicons name="create-outline" size={18} color="#fff" />
            <Text style={styles.newPostBtnText}>Start a discussion</Text>
          </Pressable>
        </View>

        {/* Primary 4-tab switcher */}
        <View style={styles.segment}>
          {(
            [
              ["feed", "Feed"],
              ["journal_club", "Journal Club"],
              ["collaboration", "Collaborate"],
              ["directory", "Directory"],
            ] as const
          ).map(([id, label]) => (
            <Pressable
              key={id}
              onPress={() => setTab(id)}
              style={[styles.segmentBtn, tab === id && styles.segmentBtnActive]}
            >
              <Text
                style={[styles.segmentText, tab === id && styles.segmentTextActive]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
              >
                {label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Main Content */}
      <ScrollView
        contentContainerStyle={[styles.content, contentStyle]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadFeedAndMeta();
            }}
            tintColor={colors.primary}
          />
        }
        keyboardShouldPersistTaps="handled"
      >
        {!profile && !loading ? (
          <View style={styles.welcomeCard}>
            <Text style={styles.welcomeTitle}>Welcome to the Mess Room</Text>
            <Text style={styles.meta}>
              Set up your brief clinician profile (10 seconds) to post, vote in polls, and connect with colleagues.
            </Text>
            <Pressable style={[styles.primaryBtn, { marginTop: 10 }]} onPress={openProfileEditor}>
              <Text style={styles.primaryBtnText}>Set up my Mess Profile</Text>
            </Pressable>
          </View>
        ) : null}

        {/* Search bar */}
        <View style={styles.searchBar}>
          <Ionicons name="search" size={16} color={colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder={
              tab === "directory"
                ? "Search clinicians by name, specialty, or trust..."
                : "Search discussions, papers, or tags..."
            }
            placeholderTextColor={colors.textMuted}
            returnKeyType="search"
            onSubmitEditing={() => void loadFeedAndMeta()}
          />
          {search ? (
            <Pressable onPress={() => setSearch("")} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        {tab !== "directory" ? (
          <>
            {/* Channel filter chips */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginBottom: 8 }}
              contentContainerStyle={{ gap: 6 }}
            >
              <Pressable
                onPress={() => setChannel("all")}
                style={[styles.filterChip, channel === "all" && styles.filterChipActive]}
              >
                <Text style={[styles.filterChipText, channel === "all" && styles.filterChipTextActive]}>
                  All specialties
                </Text>
              </Pressable>
              {MESS_CHANNELS.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => setChannel(c.id)}
                  style={[styles.filterChip, channel === c.id && styles.filterChipActive]}
                >
                  <Text style={[styles.filterChipText, channel === c.id && styles.filterChipTextActive]}>
                    {c.shortLabel}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            {/* Sort pills */}
            <View style={styles.sortRow}>
              {(
                [
                  ["recent", "Recent"],
                  ["helpful", "Most Helpful"],
                  ["connections", "Connections"],
                  ["saved", "Saved"],
                ] as const
              ).map(([mode, label]) => (
                <Pressable
                  key={mode}
                  onPress={() => setSort(mode)}
                  style={[styles.sortPill, sort === mode && styles.sortPillActive]}
                >
                  <Text style={[styles.sortPillText, sort === mode && styles.sortPillTextActive]}>
                    {label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : (
          <View style={styles.toggleRow}>
            <Text style={styles.body}>Open to collaborate only</Text>
            <Switch
              value={openOnly}
              onValueChange={setOpenOnly}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>
        )}

        {loadError ? (
          <View style={styles.errorBox}>
            <Text style={{ color: colors.danger, fontFamily: fonts.medium }}>{loadError}</Text>
          </View>
        ) : null}

        {loading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 32 }} />
        ) : tab === "directory" ? (
          directory.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No clinicians found</Text>
              <Text style={styles.meta}>Try clearing your search or toggle.</Text>
            </View>
          ) : (
            directory.map((person) => (
              <View key={person.user_id} style={styles.postCard}>
                <View style={styles.authorRow}>
                  {person.avatar_url ? (
                    <Image source={{ uri: person.avatar_url }} style={styles.avatarImg} />
                  ) : (
                    <View style={[styles.avatarCircle, { backgroundColor: person.avatar_color || colors.primary }]}>
                      <Text style={styles.avatarInitials}>{getInitials(person.display_name)}</Text>
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <View style={styles.inlineRow}>
                      <Text style={styles.authorName}>{person.display_name}</Text>
                      {person.verified_badge ? (
                        <View style={styles.verifiedPill}>
                          <Text style={styles.verifiedPillText}>
                            {person.verified_badge === "nhs" ? "NHS" : "Academic"}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.meta}>
                      {[person.grade, person.specialty, person.institution].filter(Boolean).join(" · ")}
                    </Text>
                  </View>
                </View>

                {person.bio ? <Text style={styles.body}>{person.bio}</Text> : null}

                {person.open_to_collaborate ? (
                  <View style={styles.wrapRow}>
                    <View style={styles.collabTag}>
                      <Text style={styles.collabTagText}>Open to collaborate</Text>
                    </View>
                    {person.collaboration_areas.slice(0, 3).map((area) => (
                      <View key={area} style={styles.subtleTag}>
                        <Text style={styles.subtleTagText}>{area}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {person.user_id !== user?.id ? (
                  <View style={[styles.inlineRow, { marginTop: 6 }]}>
                    {person.connection_status === "accepted" && person.connection_id ? (
                      <Pressable
                        style={styles.outlineBtn}
                        onPress={() => void openMessagesModal(person.connection_id!)}
                      >
                        <Text style={styles.outlineBtnText}>Message</Text>
                      </Pressable>
                    ) : person.connection_status === "pending_outgoing" ? (
                      <View style={styles.subtleTag}>
                        <Text style={styles.subtleTagText}>Request sent</Text>
                      </View>
                    ) : person.connection_status === "pending_incoming" && person.connection_id ? (
                      <Pressable
                        style={styles.primaryBtnSmall}
                        onPress={() => {
                          void respondMessConnection(person.connection_id!, "accepted")
                            .then(() => loadFeedAndMeta())
                            .catch((e: unknown) =>
                              Alert.alert("Error", e instanceof Error ? e.message : "Could not accept.")
                            );
                        }}
                      >
                        <Text style={styles.primaryBtnText}>Accept request</Text>
                      </Pressable>
                    ) : (
                      <Pressable
                        style={styles.primaryBtnSmall}
                        onPress={() => {
                          if (!profile) {
                            openProfileEditor();
                            return;
                          }
                          void sendMessConnection(person.user_id)
                            .then(() => loadFeedAndMeta())
                            .catch((e: unknown) =>
                              Alert.alert("Error", e instanceof Error ? e.message : "Could not connect.")
                            );
                        }}
                      >
                        <Text style={styles.primaryBtnText}>Connect</Text>
                      </Pressable>
                    )}
                  </View>
                ) : null}
              </View>
            ))
          )
        ) : posts.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No discussions here yet</Text>
            <Text style={styles.meta}>Be the first to share a clinical pearl, paper, or collaboration idea.</Text>
            <Pressable style={[styles.primaryBtn, { marginTop: 12 }]} onPress={() => openComposer()}>
              <Text style={styles.primaryBtnText}>Start a discussion</Text>
            </Pressable>
          </View>
        ) : (
          posts.map((post) => (
            <View key={post.id} style={styles.postCard}>
              <View style={styles.authorRow}>
                {post.author.avatar_url ? (
                  <Image source={{ uri: post.author.avatar_url }} style={styles.avatarImg} />
                ) : (
                  <View style={[styles.avatarCircle, { backgroundColor: post.author.avatar_color || colors.primary }]}>
                    <Text style={styles.avatarInitials}>{getInitials(post.author.display_name)}</Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <View style={styles.inlineRow}>
                    <Text style={styles.authorName}>{post.author.display_name}</Text>
                    {post.author.verified_badge ? (
                      <View style={styles.verifiedPill}>
                        <Text style={styles.verifiedPillText}>
                          {post.author.verified_badge === "nhs" ? "NHS" : "Academic"}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.meta}>
                    {[post.author.grade, post.author.specialty, formatRelativeTime(post.created_at)]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                </View>
                <Pressable onPress={() => handleReportPost(post)} hitSlop={8} accessibilityLabel="Report post">
                  <Ionicons name="flag-outline" size={16} color={colors.textMuted} />
                </Pressable>
              </View>

              <View style={styles.wrapRow}>
                <View style={styles.typeBadge}>
                  <Text style={styles.typeBadgeText}>{getPostTypeLabel(post.post_type)}</Text>
                </View>
                <View style={styles.subtleTag}>
                  <Text style={styles.subtleTagText}>{getChannelLabel(post.channel)}</Text>
                </View>
                {post.post_type === "collaboration" ? (
                  <View style={styles.collabTag}>
                    <Text style={styles.collabTagText}>
                      {getCollabTypeLabel(post.collab_type)} · {post.collab_status === "filled" ? "Filled" : "Open"}
                    </Text>
                  </View>
                ) : null}
              </View>

              <Pressable
                onPress={() =>
                  router.push({ pathname: "/(app)/mess-room/[id]", params: { id: post.id } })
                }
              >
                <Text style={styles.postTitle}>{post.title}</Text>
                <Text style={styles.body} numberOfLines={4}>
                  {post.body}
                </Text>
              </Pressable>

              {/* Journal Club paper card */}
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

              {/* Interactive Quick Poll */}
              {post.poll_options && post.poll_options.length >= 2 ? (
                <View style={styles.pollBox}>
                  {post.poll_options.map((opt, idx) => {
                    const count = post.poll_counts?.[idx] ?? 0;
                    const pct =
                      post.poll_total_votes > 0
                        ? Math.round((count / post.poll_total_votes) * 100)
                        : 0;
                    const selected = post.viewer_poll_vote === idx;
                    return (
                      <Pressable
                        key={`${post.id}-poll-${idx}`}
                        style={[styles.pollOption, selected && styles.pollOptionSelected]}
                        onPress={() => void handleVotePoll(post, idx)}
                      >
                        <View style={[styles.pollFill, { width: `${post.viewer_poll_vote !== null ? pct : 0}%` }]} />
                        <Text style={[styles.pollOptionText, selected && { color: colors.primary, fontFamily: fonts.bold }]}>
                          {opt}
                        </Text>
                        {post.viewer_poll_vote !== null ? (
                          <Text style={styles.pollPct}>{pct}%</Text>
                        ) : null}
                      </Pressable>
                    );
                  })}
                  <Text style={[styles.meta, { fontSize: 11 }]}>
                    {post.poll_total_votes} {post.poll_total_votes === 1 ? "vote" : "votes"} · Tap an option to vote
                  </Text>
                </View>
              ) : null}

              {/* Footer actions */}
              <View style={styles.postFooter}>
                <Pressable
                  style={[styles.actionBtn, post.viewer_has_helpful && styles.actionBtnActive]}
                  onPress={() => void handleToggleReaction(post, "helpful")}
                >
                  <Ionicons
                    name={post.viewer_has_helpful ? "thumbs-up" : "thumbs-up-outline"}
                    size={15}
                    color={post.viewer_has_helpful ? colors.primary : colors.textMuted}
                  />
                  <Text
                    style={[
                      styles.actionText,
                      post.viewer_has_helpful && { color: colors.primary },
                    ]}
                  >
                    Helpful {post.helpful_count > 0 ? `(${post.helpful_count})` : ""}
                  </Text>
                </Pressable>

                <Pressable
                  style={styles.actionBtn}
                  onPress={() =>
                    router.push({ pathname: "/(app)/mess-room/[id]", params: { id: post.id } })
                  }
                >
                  <Ionicons name="chatbubble-outline" size={15} color={colors.textMuted} />
                  <Text style={styles.actionText}>
                    {post.reply_count} {post.reply_count === 1 ? "Reply" : "Replies"}
                  </Text>
                </Pressable>

                <Pressable
                  style={[styles.actionBtn, post.viewer_has_bookmarked && styles.actionBtnActive]}
                  onPress={() => void handleToggleReaction(post, "bookmark")}
                >
                  <Ionicons
                    name={post.viewer_has_bookmarked ? "bookmark" : "bookmark-outline"}
                    size={15}
                    color={post.viewer_has_bookmarked ? colors.primary : colors.textMuted}
                  />
                  <Text
                    style={[
                      styles.actionText,
                      post.viewer_has_bookmarked && { color: colors.primary },
                    ]}
                  >
                    Save
                  </Text>
                </Pressable>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* New Post Composer Modal */}
      <Modal visible={composeOpen} transparent animationType="slide" onRequestClose={requestCloseComposer}>
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={[styles.modalCard, { maxHeight: "90%" }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Mess Room Post</Text>
              <Pressable onPress={requestCloseComposer} hitSlop={8}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={styles.piiNotice}>{MESS_PII_REMINDER}</Text>

              <Text style={styles.label}>Post type</Text>
              <View style={styles.wrapRow}>
                {MESS_POST_TYPES.map((t) => (
                  <Pressable
                    key={t.id}
                    onPress={() => setPostType(t.id)}
                    style={[styles.filterChip, postType === t.id && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipText, postType === t.id && styles.filterChipTextActive]}>
                      {t.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.label}>Channel</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {MESS_CHANNELS.map((c) => (
                  <Pressable
                    key={c.id}
                    onPress={() => setPostChannel(c.id)}
                    style={[styles.filterChip, postChannel === c.id && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipText, postChannel === c.id && styles.filterChipTextActive]}>
                      {c.shortLabel}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              {postType === "journal_club" ? (
                <View style={styles.subBox}>
                  <Text style={styles.label}>Auto-fill from DOI or PubMed ID</Text>
                  <View style={styles.inlineRow}>
                    <TextInput
                      style={[styles.input, { flex: 1, marginBottom: 0 }]}
                      value={paperLookupQuery}
                      onChangeText={setPaperLookupQuery}
                      placeholder="e.g. 10.1056/NEJMoa... or PMID"
                      placeholderTextColor={colors.textMuted}
                    />
                    <Pressable style={styles.outlineBtn} onPress={() => void handlePaperLookup()} disabled={paperLookupBusy}>
                      <Text style={styles.outlineBtnText}>{paperLookupBusy ? "…" : "Look up"}</Text>
                    </Pressable>
                  </View>
                  <Text style={styles.label}>Paper title</Text>
                  <TextInput style={styles.input} value={paperTitle} onChangeText={setPaperTitle} placeholder="Paper title" placeholderTextColor={colors.textMuted} />
                  <View style={styles.inlineRow}>
                    <TextInput style={[styles.input, { flex: 1 }]} value={paperJournal} onChangeText={setPaperJournal} placeholder="Journal" placeholderTextColor={colors.textMuted} />
                    <TextInput style={[styles.input, { width: 84 }]} value={paperYear} onChangeText={setPaperYear} placeholder="Year" keyboardType="number-pad" placeholderTextColor={colors.textMuted} />
                  </View>
                  <TextInput style={styles.input} value={paperUrl} onChangeText={setPaperUrl} placeholder="https://doi.org/..." placeholderTextColor={colors.textMuted} />
                  <TextInput style={styles.input} value={paperTakeaway} onChangeText={setPaperTakeaway} placeholder="Clinical bottom line (1 sentence)" placeholderTextColor={colors.textMuted} />
                </View>
              ) : null}

              {postType === "collaboration" ? (
                <View style={styles.subBox}>
                  <Text style={styles.label}>Collaboration type</Text>
                  <View style={styles.wrapRow}>
                    {MESS_COLLAB_TYPES.map((ct) => (
                      <Pressable
                        key={ct.id}
                        onPress={() => setCollabType(ct.id)}
                        style={[styles.filterChip, collabType === ct.id && styles.filterChipActive]}
                      >
                        <Text style={[styles.filterChipText, collabType === ct.id && styles.filterChipTextActive]}>
                          {ct.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  <Text style={styles.label}>Estimated commitment</Text>
                  <TextInput
                    style={styles.input}
                    value={collabCommitment}
                    onChangeText={setCollabCommitment}
                    placeholder="e.g. 2 hrs/week for 4 weeks"
                    placeholderTextColor={colors.textMuted}
                  />
                </View>
              ) : null}

              <Text style={styles.label}>Title *</Text>
              <TextInput
                style={styles.input}
                value={postTitle}
                onChangeText={setPostTitle}
                placeholder="Clear, informative headline..."
                placeholderTextColor={colors.textMuted}
              />

              <Text style={styles.label}>Discussion *</Text>
              <TextInput
                style={[styles.input, styles.multiline]}
                multiline
                value={postBody}
                onChangeText={setPostBody}
                placeholder="Share your question, finding, clinical pearl, or project details..."
                placeholderTextColor={colors.textMuted}
              />

              <View style={styles.toggleRow}>
                <Text style={styles.body}>Attach a quick poll (2–4 options)</Text>
                <Switch
                  value={pollEnabled}
                  onValueChange={setPollEnabled}
                  trackColor={{ false: colors.border, true: colors.primary }}
                />
              </View>

              {pollEnabled ? (
                <View style={styles.subBox}>
                  {pollOptions.map((opt, idx) => (
                    <TextInput
                      key={`po-${idx}`}
                      style={styles.input}
                      value={opt}
                      onChangeText={(val) =>
                        setPollOptions((prev) => prev.map((item, i) => (i === idx ? val : item)))
                      }
                      placeholder={`Option ${idx + 1}`}
                      placeholderTextColor={colors.textMuted}
                    />
                  ))}
                  {pollOptions.length < 4 ? (
                    <Pressable
                      style={styles.outlineBtn}
                      onPress={() => setPollOptions((prev) => [...prev, ""])}
                    >
                      <Text style={styles.outlineBtnText}>+ Add option</Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </ScrollView>

            <View style={styles.modalActions}>
              <Pressable onPress={requestCloseComposer} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.primaryBtnSmall} onPress={() => void handleCreatePost()} disabled={posting}>
                <Text style={styles.primaryBtnText}>{posting ? "Publishing…" : "Publish post"}</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* My Mess Profile Modal */}
      <Modal visible={profileOpen} transparent animationType="slide" onRequestClose={requestCloseProfile}>
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={[styles.modalCard, { maxHeight: "90%" }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>My Mess Room Profile</Text>
              <Pressable onPress={requestCloseProfile} hitSlop={8}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={styles.label}>Display name *</Text>
              <TextInput
                style={styles.input}
                value={pName}
                onChangeText={(v) => {
                  setPName(v);
                  setProfileDirty(true);
                }}
              />
              <Text style={styles.label}>Handle</Text>
              <TextInput
                style={styles.input}
                value={pHandle}
                autoCapitalize="none"
                onChangeText={(v) => {
                  setPHandle(v);
                  setProfileDirty(true);
                }}
              />
              <Text style={styles.label}>Grade / Role</Text>
              <TextInput
                style={styles.input}
                value={pGrade}
                placeholder="e.g. GP, FY2, Ward Nurse, Medical Student"
                placeholderTextColor={colors.textMuted}
                onChangeText={(v) => {
                  setPGrade(v);
                  setProfileDirty(true);
                }}
              />
              <Text style={styles.label}>Specialty</Text>
              <TextInput
                style={styles.input}
                value={pSpecialty}
                placeholder="e.g. General Practice, Acute Medicine"
                placeholderTextColor={colors.textMuted}
                onChangeText={(v) => {
                  setPSpecialty(v);
                  setProfileDirty(true);
                }}
              />
              <Text style={styles.label}>Trust / University / Practice</Text>
              <TextInput
                style={styles.input}
                value={pInstitution}
                placeholder="Optional"
                placeholderTextColor={colors.textMuted}
                onChangeText={(v) => {
                  setPInstitution(v);
                  setProfileDirty(true);
                }}
              />
              <Text style={styles.label}>Short bio</Text>
              <TextInput
                style={[styles.input, styles.multiline]}
                multiline
                value={pBio}
                placeholder="Clinical or academic interests..."
                placeholderTextColor={colors.textMuted}
                onChangeText={(v) => {
                  setPBio(v);
                  setProfileDirty(true);
                }}
              />

              <Text style={styles.label}>Avatar colour</Text>
              <View style={[styles.wrapRow, { marginBottom: 10 }]}>
                {MESS_AVATAR_COLORS.map((hex) => (
                  <Pressable
                    key={hex}
                    onPress={() => {
                      setPAvatarColor(hex);
                      setProfileDirty(true);
                    }}
                    style={[
                      styles.colorDot,
                      { backgroundColor: hex },
                      pAvatarColor === hex && { borderWidth: 3, borderColor: colors.text },
                    ]}
                  />
                ))}
              </View>

              <View style={styles.toggleRow}>
                <Text style={styles.body}>Open to academic / QIA collaborations</Text>
                <Switch
                  value={pOpenCollab}
                  onValueChange={(v) => {
                    setPOpenCollab(v);
                    setProfileDirty(true);
                  }}
                  trackColor={{ false: colors.border, true: colors.primary }}
                />
              </View>

              {pOpenCollab ? (
                <View style={[styles.wrapRow, { marginBottom: 10 }]}>
                  {MESS_COLLAB_AREAS.map((area) => {
                    const active = pCollabAreas.includes(area);
                    return (
                      <Pressable
                        key={area}
                        onPress={() => {
                          setPCollabAreas((prev) =>
                            active ? prev.filter((a) => a !== area) : [...prev, area]
                          );
                          setProfileDirty(true);
                        }}
                        style={[styles.filterChip, active && styles.filterChipActive]}
                      >
                        <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                          {area}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}

              <Text style={styles.label}>ORCID URL (optional)</Text>
              <TextInput
                style={styles.input}
                value={pOrcid}
                autoCapitalize="none"
                placeholder="https://orcid.org/0000-..."
                placeholderTextColor={colors.textMuted}
                onChangeText={(v) => {
                  setPOrcid(v);
                  setProfileDirty(true);
                }}
              />
              <Text style={styles.label}>Google Scholar URL (optional)</Text>
              <TextInput
                style={styles.input}
                value={pScholar}
                autoCapitalize="none"
                placeholder="https://scholar.google.com/..."
                placeholderTextColor={colors.textMuted}
                onChangeText={(v) => {
                  setPScholar(v);
                  setProfileDirty(true);
                }}
              />

              <Pressable
                style={styles.charterRow}
                onPress={() => {
                  setPCharterAccepted((v) => !v);
                  setProfileDirty(true);
                }}
              >
                <Ionicons
                  name={pCharterAccepted ? "checkbox" : "square-outline"}
                  size={20}
                  color={colors.primary}
                />
                <Text style={[styles.meta, { flex: 1 }]}>
                  I agree to the Mess Room charter: zero patient-identifiable data, evidence-led discussion, and respectful peer conduct.
                </Text>
              </Pressable>
            </ScrollView>

            <View style={styles.modalActions}>
              <Pressable onPress={requestCloseProfile} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.primaryBtnSmall} onPress={() => void handleSaveProfile()} disabled={profileSaving}>
                <Text style={styles.primaryBtnText}>{profileSaving ? "Saving…" : "Save profile"}</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Messages & Connections Modal */}
      <Modal visible={messagesOpen} transparent animationType="slide" onRequestClose={() => setMessagesOpen(false)}>
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={[styles.modalCard, { maxHeight: "88%" }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Connections &amp; Messages</Text>
              <Pressable onPress={() => setMessagesOpen(false)} hitSlop={8}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {pendingIncoming.length > 0 ? (
                <View style={{ marginBottom: 12 }}>
                  <Text style={styles.label}>Pending requests ({pendingIncoming.length})</Text>
                  {pendingIncoming.map((req) => (
                    <View key={req.id} style={styles.connRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.authorName}>{req.peer.display_name}</Text>
                        <Text style={styles.meta}>
                          {[req.peer.grade, req.peer.specialty].filter(Boolean).join(" · ")}
                        </Text>
                      </View>
                      <Pressable
                        style={styles.primaryBtnSmall}
                        onPress={() =>
                          void respondMessConnection(req.id, "accepted").then(() => openMessagesModal(req.id))
                        }
                      >
                        <Text style={styles.primaryBtnText}>Accept</Text>
                      </Pressable>
                      <Pressable
                        style={styles.cancelBtn}
                        onPress={() =>
                          void respondMessConnection(req.id, "declined").then(() => openMessagesModal())
                        }
                      >
                        <Text style={styles.cancelBtnText}>Decline</Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}

              {acceptedConns.length === 0 ? (
                <Text style={styles.meta}>
                  No accepted connections yet. Browse the Directory tab to connect with colleagues.
                </Text>
              ) : (
                <>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginBottom: 10 }}>
                    {acceptedConns.map((c) => (
                      <Pressable
                        key={c.id}
                        onPress={() => void openConversation(c.id)}
                        style={[styles.filterChip, activeConnId === c.id && styles.filterChipActive]}
                      >
                        <Text style={[styles.filterChipText, activeConnId === c.id && styles.filterChipTextActive]}>
                          {c.peer.display_name}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>

                  {activeConn ? (
                    <View style={styles.chatBox}>
                      {messages.length === 0 ? (
                        <Text style={styles.meta}>
                          Say hello to {activeConn.peer.display_name} — keep messages free of patient identifiers.
                        </Text>
                      ) : (
                        messages.map((m) => {
                          const mine = m.sender_id === user?.id;
                          return (
                            <View key={m.id} style={[styles.msgBubble, mine ? styles.msgMine : styles.msgTheirs]}>
                              <Text style={[styles.body, mine && { color: "#fff" }]}>{m.body}</Text>
                            </View>
                          );
                        })
                      )}
                    </View>
                  ) : null}
                </>
              )}
            </ScrollView>

            {activeConn ? (
              <View style={[styles.inlineRow, { marginTop: 8 }]}>
                <TextInput
                  style={[styles.input, { flex: 1, marginBottom: 0 }]}
                  value={msgDraft}
                  onChangeText={setMsgDraft}
                  placeholder={`Message ${activeConn.peer.display_name}...`}
                  placeholderTextColor={colors.textMuted}
                />
                <Pressable style={styles.primaryBtnSmall} onPress={() => void handleSendDm()} disabled={msgBusy}>
                  <Text style={styles.primaryBtnText}>Send</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Activity Modal */}
      <Modal visible={activityOpen} transparent animationType="fade" onRequestClose={() => setActivityOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxHeight: "80%" }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Recent Activity</Text>
              <Pressable onPress={() => setActivityOpen(false)} hitSlop={8}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {activity.length === 0 ? (
                <Text style={styles.meta}>No recent activity yet.</Text>
              ) : (
                activity.map((item) => (
                  <Pressable
                    key={item.id}
                    style={styles.activityRow}
                    onPress={() => {
                      setActivityOpen(false);
                      const threadMatch = item.href.match(/\/mess-room\/thread\/([^/?]+)/);
                      if (threadMatch?.[1]) {
                        router.push({ pathname: "/(app)/mess-room/[id]", params: { id: threadMatch[1] } });
                      } else {
                        void openMessagesModal();
                      }
                    }}
                  >
                    <Text style={styles.body}>
                      <Text style={{ fontFamily: fonts.bold }}>{item.actor.display_name}</Text> {item.title}
                    </Text>
                    {item.preview ? (
                      <Text style={styles.meta} numberOfLines={2}>
                        {item.preview}
                      </Text>
                    ) : null}
                    <Text style={[styles.meta, { fontSize: 11 }]}>{formatRelativeTime(item.created_at)}</Text>
                  </Pressable>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const makeStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    flex: { flex: 1, backgroundColor: colors.background },
    header: {
      paddingHorizontal: spacing.md,
      paddingTop: spacing.sm,
      paddingBottom: spacing.xs,
      gap: 10,
    },
    headerTopRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
    title: { fontFamily: fonts.bold, fontSize: 24, color: colors.text },
    subtitle: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted, marginTop: 2 },
    headerIcons: { flexDirection: "row", alignItems: "center", gap: 8 },
    iconBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    notifDot: {
      position: "absolute",
      top: -3,
      right: -3,
      minWidth: 16,
      height: 16,
      borderRadius: 8,
      backgroundColor: colors.danger,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 3,
    },
    notifDotText: { color: "#fff", fontFamily: fonts.bold, fontSize: 10 },
    headerAvatarCircle: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
    },
    headerAvatarImg: { width: 32, height: 32, borderRadius: 16 },
    headerAvatarText: { color: "#fff", fontFamily: fonts.bold, fontSize: 12 },
    headerActions: { flexDirection: "row" },
    newPostBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: colors.primary,
      borderRadius: radii.sm,
      paddingVertical: 11,
    },
    newPostBtnText: { color: "#fff", fontFamily: fonts.bold, fontSize: 14 },
    segment: {
      flexDirection: "row",
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.lg,
      padding: 4,
    },
    segmentBtn: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 8,
      paddingHorizontal: 4,
      borderRadius: radii.sm,
    },
    segmentBtnActive: { backgroundColor: colors.hoverBg },
    segmentText: { fontFamily: fonts.bold, fontSize: 12, color: colors.textMuted },
    segmentTextActive: { color: colors.primary },
    content: { padding: spacing.md, paddingBottom: 48, gap: 10 },
    welcomeCard: {
      backgroundColor: colors.primaryMuted,
      borderWidth: 1,
      borderColor: colors.primary,
      borderRadius: radii.lg,
      padding: spacing.md,
    },
    welcomeTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.text, marginBottom: 4 },
    searchBar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.sm,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    searchInput: { flex: 1, color: colors.text, fontFamily: fonts.regular, fontSize: 14 },
    filterChip: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 999,
      paddingHorizontal: 11,
      paddingVertical: 6,
      backgroundColor: colors.surface,
    },
    filterChipActive: { borderColor: colors.primary, backgroundColor: colors.primaryMuted },
    filterChipText: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },
    filterChipTextActive: { color: colors.primary, fontFamily: fonts.bold },
    sortRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
    sortPill: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: radii.sm,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    sortPillActive: { borderColor: colors.primary, backgroundColor: colors.primaryMuted },
    sortPillText: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },
    sortPillTextActive: { color: colors.primary, fontFamily: fonts.bold },
    toggleRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 6,
    },
    errorBox: {
      backgroundColor: colors.dangerMuted,
      borderRadius: radii.sm,
      padding: 12,
    },
    emptyCard: {
      backgroundColor: colors.surface,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.lg,
      alignItems: "center",
    },
    emptyTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.text, marginBottom: 4 },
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
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarImg: { width: 38, height: 38, borderRadius: 19 },
    avatarInitials: { color: "#fff", fontFamily: fonts.bold, fontSize: 14 },
    authorName: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
    verifiedPill: {
      backgroundColor: colors.primaryMuted,
      borderRadius: 999,
      paddingHorizontal: 6,
      paddingVertical: 1,
    },
    verifiedPillText: { color: colors.primary, fontFamily: fonts.bold, fontSize: 10 },
    inlineRow: { flexDirection: "row", alignItems: "center", gap: 6 },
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
    subtleTag: {
      backgroundColor: colors.hoverBg,
      borderRadius: 999,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    subtleTagText: { color: colors.textMuted, fontFamily: fonts.medium, fontSize: 11 },
    postTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.text, marginBottom: 4 },
    body: { fontFamily: fonts.regular, fontSize: 14, color: colors.text, lineHeight: 20 },
    meta: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted, lineHeight: 17 },
    paperBox: {
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
      borderRadius: radii.sm,
      padding: 10,
      gap: 2,
    },
    paperTitle: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.primary },
    pollBox: {
      gap: 6,
      marginTop: 4,
    },
    pollOption: {
      position: "relative",
      overflow: "hidden",
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.sm,
      paddingHorizontal: 10,
      paddingVertical: 8,
      backgroundColor: colors.background,
    },
    pollOptionSelected: { borderColor: colors.primary },
    pollFill: {
      position: "absolute",
      left: 0,
      top: 0,
      bottom: 0,
      backgroundColor: colors.primaryMuted,
    },
    pollOptionText: { fontFamily: fonts.medium, fontSize: 13, color: colors.text, flex: 1 },
    pollPct: { fontFamily: fonts.bold, fontSize: 12, color: colors.primary, marginLeft: 8 },
    postFooter: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 8,
      marginTop: 2,
    },
    actionBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 8,
      paddingVertical: 5,
      borderRadius: radii.sm,
    },
    actionBtnActive: { backgroundColor: colors.primaryMuted },
    actionText: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },
    primaryBtn: {
      backgroundColor: colors.primary,
      borderRadius: radii.sm,
      paddingVertical: 11,
      paddingHorizontal: 16,
      alignItems: "center",
    },
    primaryBtnSmall: {
      backgroundColor: colors.primary,
      borderRadius: radii.sm,
      paddingVertical: 8,
      paddingHorizontal: 14,
      alignItems: "center",
    },
    primaryBtnText: { color: "#fff", fontFamily: fonts.bold, fontSize: 13 },
    outlineBtn: {
      borderWidth: 1,
      borderColor: colors.primary,
      borderRadius: radii.sm,
      paddingVertical: 8,
      paddingHorizontal: 12,
      alignItems: "center",
    },
    outlineBtnText: { color: colors.primary, fontFamily: fonts.bold, fontSize: 12 },
    modalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.55)",
      justifyContent: "center",
      padding: spacing.md,
    },
    modalCard: {
      backgroundColor: colors.surface,
      borderRadius: radii.lg,
      padding: spacing.md,
    },
    modalHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 10,
    },
    modalTitle: { fontFamily: fonts.bold, fontSize: 18, color: colors.text },
    modalActions: {
      flexDirection: "row",
      justifyContent: "flex-end",
      alignItems: "center",
      gap: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 10,
      marginTop: 10,
    },
    cancelBtn: { paddingHorizontal: 12, paddingVertical: 8 },
    cancelBtnText: { fontFamily: fonts.semiBold, color: colors.textMuted },
    label: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.text, marginTop: 8, marginBottom: 4 },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.sm,
      paddingHorizontal: 10,
      paddingVertical: 9,
      color: colors.text,
      backgroundColor: colors.background,
      marginBottom: 6,
      fontFamily: fonts.regular,
    },
    multiline: { minHeight: 84, textAlignVertical: "top" },
    subBox: {
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
      borderRadius: radii.sm,
      padding: 10,
      marginTop: 8,
    },
    piiNotice: {
      backgroundColor: "#fffbeb",
      color: "#92400e",
      padding: 10,
      borderRadius: radii.sm,
      fontSize: 12,
      lineHeight: 17,
      marginBottom: 6,
      overflow: "hidden",
    },
    colorDot: { width: 28, height: 28, borderRadius: 14 },
    charterRow: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginTop: 10, marginBottom: 6 },
    connRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingVertical: 8,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    chatBox: {
      backgroundColor: colors.background,
      borderRadius: radii.sm,
      padding: 10,
      gap: 8,
      minHeight: 140,
    },
    msgBubble: {
      maxWidth: "82%",
      borderRadius: radii.lg,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    msgMine: { alignSelf: "flex-end", backgroundColor: colors.primary },
    msgTheirs: { alignSelf: "flex-start", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
    activityRow: {
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: 3,
    },
  });

export default MessRoomScreen;
