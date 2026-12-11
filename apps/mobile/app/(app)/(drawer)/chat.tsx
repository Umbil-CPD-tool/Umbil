import {
  ENABLE_OFFICIAL_GUIDANCE,
  calendarDateKey,
  clearDailyNudges,
  emptyDailyNudge,
  formatOfficialGuidanceShare,
  parseDailyNudgeState,
  parseTrophyParam,
  recordDailyQuestion,
  showsDailyNudge,
  undoDailyQuestion,
  type AnswerStyle,
  type DailyNudgeState,
  type LearningMilestone,
} from "@umbil/shared";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Easing,
  Dimensions,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  type KeyboardEvent,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AllowanceLine, allowanceUsedUp } from "@/components/AllowanceLine";
import { AskBar } from "@/components/AskBar";
import { ChatMessageBubble } from "@/components/ChatMessageBubble";
import { ChromeHeader } from "@/components/ChromeHeader";
import { ThinkingIndicator } from "@/components/ThinkingIndicator";
import { useContentWidth } from "@/components/ScreenSafe";
import {
  ProfileCompletionModal,
  isProfileIncomplete,
  shouldShowProfilePrompt,
} from "@/components/ProfileCompletionModal";
import { QuickTourModal } from "@/components/QuickTourModal";
import { StreakPopup } from "@/components/StreakPopup";
import { WeeklySummaryModal } from "@/components/WeeklySummaryModal";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { streamAsk } from "@/lib/api";
import { keyboardOverlap } from "@/lib/keyboardOverlap";
import { showLimitReached, showProLimitAlert } from "@/lib/proLimitAlert";
import { appStorage } from "@/lib/appStorage";
import { createId } from "@/lib/ids";
import { getMyProfile, type Profile } from "@/lib/profile";
import { getConversationMessages } from "@/lib/store/chat";
import { clearDraft, getDraft, saveDraft } from "@/lib/store/drafts";
import { parseStreamPrefix, type ChatMessage } from "@/lib/stream";
import { useMenu } from "@/providers/MenuProvider";
import { useTheme } from "@/providers/ThemeProvider";
import { spacing } from "@/theme/colors";
import { fonts, type as typography } from "@/theme/typography";

const LOADING_MESSAGES = [
  "Umbil is thinking...",
  "Consulting the guidelines...",
  "Synthesizing clinical data...",
  "Checking local formularies...",
  "Almost there...",
  "Crafting your response...",
];

const DASHBOARD_DRAFT_ID = "dashboard_chat";
const TOUR_SEEN_KEY = "umbil_quick_tour_seen";

const DAILY_NUDGE_KEY = "umbil_daily_ask_nudge";

const paramString = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
};

export default function ChatScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const contentWidth = useContentWidth();
  const params = useLocalSearchParams<{
    tour?: string;
    c?: string;
    cpdSaved?: string;
    streak?: string;
    trophy?: string;
    scroll?: string;
  }>();
  const tour = paramString(params.tour);
  const conversationParam = paramString(params.c);
  const cpdSaved = paramString(params.cpdSaved);
  const scrollParam = paramString(params.scroll);
  const streakParam = paramString(params.streak);
  const trophyParam = paramString(params.trophy);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState(LOADING_MESSAGES[0]);
  const [answerStyle, setAnswerStyle] = useState<AnswerStyle>("standard");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [dailyNudge, setDailyNudge] = useState<DailyNudgeState>(() => emptyDailyNudge(""));
  const dailyNudgeRef = useRef(dailyNudge);
  const nudgeHydratedRef = useRef(false);
  const scrollOffsetRef = useRef(0);
  const restoreScrollRef = useRef<number | null>(null);
  const jumpToQuestionRef = useRef(false);
  const didRestoreScrollRef = useRef(false);
  const [showProfilePrompt, setShowProfilePrompt] = useState(false);
  const [isStreakPopupOpen, setIsStreakPopupOpen] = useState(false);
  const [streakToDisplay, setStreakToDisplay] = useState(0);
  const [milestoneToDisplay, setMilestoneToDisplay] = useState<LearningMilestone | null>(null);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const listRef = useRef<FlatList>(null);
  const emptyRef = useRef(true);
  const kbHeightRef = useRef(0);
  const emptyKbShift = useRef(new Animated.Value(0)).current;
  const answerStyleRef = useRef(answerStyle);
  const skipDraftRestoreRef = useRef(false);
  const draftHydratedRef = useRef(false);
  const processedCRef = useRef<string | null>(null);
  const cpdSavedAppliedRef = useRef(false);
  const seenStreakRef = useRef("");
  const profilePromptCheckedRef = useRef(false);
  const {
    setOnOpenConversation,
    newChatToken,
  } = useMenu();
  useEffect(() => {
    answerStyleRef.current = answerStyle;
  }, [answerStyle]);

  useEffect(() => {
    void getMyProfile().then(setProfile);
  }, []);

  useEffect(() => {
    const showFrame = (event: KeyboardEvent) => {
      const overlap = keyboardOverlap(
        Dimensions.get("screen").height,
        event.endCoordinates.screenY,
        event.endCoordinates.height
      );
      kbHeightRef.current = overlap;
      if (emptyRef.current) {
        const lift = Math.min(Math.max(overlap * 0.22, 80), 140);
        Animated.timing(emptyKbShift, {
          toValue: -lift,
          duration: Platform.OS === "ios" ? 220 : 140,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
      }
      // Android already pans the window. iOS uses KeyboardAvoidingView below
      // so the whole ask box, including Tools / send, sits above the keyboard.
      if (Platform.OS === "ios") setKeyboardOpen(true);
      if (!emptyRef.current) {
        requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
      }
    };
    const hide = () => {
      kbHeightRef.current = 0;
      Animated.timing(emptyKbShift, {
        toValue: 0,
        duration: Platform.OS === "ios" ? 180 : 120,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
      setKeyboardOpen(false);
    };
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const subscriptions = [
      Keyboard.addListener(showEvent, showFrame),
      Keyboard.addListener(hideEvent, hide),
    ];
    if (Platform.OS === "ios") {
      subscriptions.push(Keyboard.addListener("keyboardDidShow", showFrame));
    }
    return () => {
      subscriptions.forEach((subscription) => subscription.remove());
    };
  }, [emptyKbShift]);

  useEffect(() => {
    if (!streaming) return;
    let i = 0;
    setLoadingMsg(LOADING_MESSAGES[0]);
    const id = setInterval(() => {
      i = (i + 1) % LOADING_MESSAGES.length;
      setLoadingMsg(LOADING_MESSAGES[i]);
    }, 2200);
    return () => clearInterval(id);
  }, [streaming]);

  const openConversation = useCallback(async (id: string) => {
    setConversationId(id);
    const rows = await getConversationMessages(id);
    const rebuilt: ChatMessage[] = [];
    for (const row of rows) {
      rebuilt.push({
        id: `${row.id}-q`,
        role: "user",
        content: row.question,
      });
      if (row.answer) {
        const parsed = parseStreamPrefix(row.answer);
        rebuilt.push({
          id: `${row.id}-a`,
          role: "assistant",
          content: parsed.content,
          toolId: parsed.toolId,
          action: parsed.action,
          question: row.question,
          guidance: parsed.guidance,
        });
      }
    }
    jumpToQuestionRef.current = true;
    setMessages(rebuilt);
  }, []);

  useEffect(() => {
    setOnOpenConversation(() => openConversation);
    return () => setOnOpenConversation(null);
  }, [openConversation, setOnOpenConversation]);

  useEffect(() => {
    if (!conversationParam || conversationParam === processedCRef.current) {
      return;
    }
    processedCRef.current = conversationParam;
    void openConversation(conversationParam);
  }, [conversationParam, openConversation]);

  useEffect(() => {
    if (!newChatToken) return;
    skipDraftRestoreRef.current = true;
    processedCRef.current = "__new_chat__";
    cpdSavedAppliedRef.current = false;
    setMessages([]);
    setConversationId(null);
    setInput("");
    void clearDraft(DASHBOARD_DRAFT_ID);
  }, [newChatToken]);

  useEffect(() => {
    let cancelled = false;
    const loadDraft = async () => {
      if (skipDraftRestoreRef.current || tour === "1") {
        draftHydratedRef.current = true;
        return;
      }
      const savedDraft = await getDraft(DASHBOARD_DRAFT_ID);
      if (cancelled) return;
      if (savedDraft && !skipDraftRestoreRef.current) {
        setInput((current) => (current.trim() ? current : savedDraft));
      }
      draftHydratedRef.current = true;
    };
    void loadDraft();
    return () => {
      cancelled = true;
    };
  }, [tour]);

  useEffect(() => {
    if (!draftHydratedRef.current || streaming) return;
    const timer = setTimeout(() => {
      if (input.trim()) {
        void saveDraft(DASHBOARD_DRAFT_ID, input);
        return;
      }
      void clearDraft(DASHBOARD_DRAFT_ID);
    }, 400);
    return () => clearTimeout(timer);
  }, [input, streaming]);

  useEffect(() => {
    if (cpdSaved !== "true") {
      cpdSavedAppliedRef.current = false;
      return;
    }
    if (cpdSavedAppliedRef.current) return;
    if (conversationParam && messages.length === 0) return;
    cpdSavedAppliedRef.current = true;
    void (async () => {
      const today = calendarDateKey();
      const stored = parseDailyNudgeState(await AsyncStorage.getItem(DAILY_NUDGE_KEY), today);
      const current = dailyNudgeRef.current.date === today ? dailyNudgeRef.current : stored;
      const cleared = clearDailyNudges(current, today);
      dailyNudgeRef.current = cleared;
      setDailyNudge(cleared);
      await AsyncStorage.setItem(DAILY_NUDGE_KEY, JSON.stringify(cleared));
    })();
  }, [cpdSaved, conversationParam, messages]);

  useEffect(() => {
    const n = Number(streakParam);
    if (!streakParam || streakParam === seenStreakRef.current) return;
    if (!Number.isFinite(n) || n <= 0) return;
    seenStreakRef.current = streakParam;
    setStreakToDisplay(n);
    setMilestoneToDisplay(parseTrophyParam(trophyParam));
    setIsStreakPopupOpen(true);
  }, [streakParam, trophyParam]);

  useEffect(() => {
    if (!profile || tour === "1" || isStreakPopupOpen) return;
    if (!isProfileIncomplete(profile)) return;
    if (profilePromptCheckedRef.current) return;

    let cancelled = false;
    let interval: ReturnType<typeof setInterval> | undefined;

    const tryShow = async () => {
      const tourSeen = await appStorage.getItem(TOUR_SEEN_KEY);
      if (!tourSeen) return false;
      const allowed = await shouldShowProfilePrompt();
      if (cancelled) return true;
      profilePromptCheckedRef.current = true;
      if (allowed && isProfileIncomplete(profile)) {
        setShowProfilePrompt(true);
      }
      return true;
    };

    const timer = setTimeout(() => {
      void tryShow().then((done) => {
        if (done || cancelled) return;
        interval = setInterval(() => {
          void tryShow().then((finished) => {
            if (finished && interval) clearInterval(interval);
          });
        }, 1000);
      });
    }, 900);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (interval) clearInterval(interval);
    };
  }, [profile, tour, isStreakPopupOpen]);

  const commitDailyNudge = (next: DailyNudgeState) => {
    dailyNudgeRef.current = next;
    setDailyNudge(next);
    void AsyncStorage.setItem(DAILY_NUDGE_KEY, JSON.stringify(next));
  };

  useEffect(() => {
    let cancelled = false;
    void AsyncStorage.getItem(DAILY_NUDGE_KEY).then((raw) => {
      if (cancelled || nudgeHydratedRef.current) return;
      const today = calendarDateKey();
      if (dailyNudgeRef.current.date === today) {
        nudgeHydratedRef.current = true;
        return;
      }
      nudgeHydratedRef.current = true;
      const loaded = parseDailyNudgeState(raw, today);
      dailyNudgeRef.current = loaded;
      setDailyNudge(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const top = Number(scrollParam);
    if (!scrollParam || !Number.isFinite(top) || top < 0) {
      restoreScrollRef.current = null;
      return;
    }
    restoreScrollRef.current = top;
    didRestoreScrollRef.current = false;
  }, [scrollParam]);

  const openCapture = (question: string, answer: string, cid: string) => {
    void allowanceUsedUp("cpd").then((usedUp) => {
      if (usedUp) {
        showLimitReached("learning");
        return;
      }
      router.push({
        pathname: "/(app)/cpd/capture",
        params: {
          question,
          answer,
          conversationId: cid,
          scroll: String(Math.round(scrollOffsetRef.current)),
        },
      });
    });
  };

  const shareConversation = useCallback(async () => {
    const text = messages
      .filter((m) => m.content.trim())
      .map((m) => {
        const prefix = m.role === "user" ? "You" : "Umbil";
        const guidance =
          ENABLE_OFFICIAL_GUIDANCE && m.guidance?.length
            ? formatOfficialGuidanceShare(m.guidance)
            : "";
        return `${prefix}:\n${m.content}${guidance}\n\n--------------------\n`;
      })
      .join("\n");
    try {
      await Share.share({ title: "Umbil Conversation", message: text });
    } catch {
      /* user dismissed the share sheet */
    }
  }, [messages]);

  const runAsk = async (
    history: ChatMessage[],
    questionText: string,
    assistantId: string,
    cid: string,
    styleOverride?: AnswerStyle
  ) => {
    setStreaming(true);
    const messagesToSend = history.map((m) => ({
      role: m.role,
      content: m.content,
      ...(m.toolId ? { toolId: m.toolId } : {}),
    }));
    const style = styleOverride ?? answerStyleRef.current;
    let sawCaptureAction = false;

    let hitAskLimit = false;
    try {
      const fullText = await streamAsk({
        messages: messagesToSend,
        profile,
        answerStyle: style,
        conversationId: cid,
        onChunk: (full) => {
          const parsed = parseStreamPrefix(full);
          if (parsed.action === "capture_learning") sawCaptureAction = true;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content: parsed.content,
                    toolId: parsed.toolId,
                    action: parsed.action,
                    question: questionText,
                    guidance: parsed.guidance,
                  }
                : m
            )
          );
        },
      });
      const parsed = parseStreamPrefix(fullText);
      if (parsed.action === "capture_learning") sawCaptureAction = true;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: parsed.content,
                toolId: parsed.toolId,
                action: parsed.action,
                question: questionText,
                guidance: parsed.guidance,
              }
            : m
        )
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "Something went wrong";
      if (message === "LIMIT_REACHED" || message.startsWith("LIMIT_REACHED:")) {
        const feature = message.startsWith("LIMIT_REACHED:")
          ? message.slice("LIMIT_REACHED:".length)
          : "this answer style";
        showProLimitAlert(
          `You've reached the free limit for ${feature}. Upgrade to Pro for unlimited access.`
        );
        setMessages((prev) => {
          const withoutAssistant = prev.filter((m) => m.id !== assistantId);
          if (styleOverride) return withoutAssistant;
          if (withoutAssistant[withoutAssistant.length - 1]?.role === "user") {
            return withoutAssistant.slice(0, -1);
          }
          return withoutAssistant;
        });
        if (!styleOverride) setInput(questionText);
        hitAskLimit = true;
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: `⚠️ ${message}` } : m
          )
        );
      }
    } finally {
      setStreaming(false);
    }

    if (sawCaptureAction && !hitAskLimit) {
      const prior = [...history]
        .reverse()
        .find((m) => m.role === "assistant" && m.content.trim());
      openCapture(prior?.question || questionText, prior?.content || "", cid);
    }
    return hitAskLimit && !styleOverride;
  };

  const send = async (preset?: string) => {
    const text = (preset ?? input).trim();
    if (!text || streaming) return;
    if (await allowanceUsedUp("questions")) {
      showLimitReached("questions");
      return;
    }

    const cid = conversationId ?? createId();
    if (!conversationId) setConversationId(cid);

    skipDraftRestoreRef.current = true;
    void clearDraft(DASHBOARD_DRAFT_ID);

    const questionIndex = messages.filter((message) => message.role === "user").length + 1;
    const today = calendarDateKey();
    let nudgeBase = dailyNudgeRef.current;
    if (!nudgeHydratedRef.current) {
      nudgeBase = parseDailyNudgeState(await AsyncStorage.getItem(DAILY_NUDGE_KEY), today);
      nudgeHydratedRef.current = true;
    }
    commitDailyNudge(recordDailyQuestion(nudgeBase, { today, conversationId: cid, questionIndex }));

    const userMsg: ChatMessage = { id: createId(), role: "user", content: text };
    const assistantId = createId();
    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: assistantId, role: "assistant", content: "" },
    ]);
    setInput("");
    const removedQuestion = await runAsk([...messages, userMsg], text, assistantId, cid);
    if (removedQuestion) {
      commitDailyNudge(undoDailyQuestion(dailyNudgeRef.current, calendarDateKey()));
    }
  };

  const regenerate = async (styleOverride?: AnswerStyle) => {
    if (streaming) return;
    if (await allowanceUsedUp("questions")) {
      showLimitReached("questions");
      return;
    }
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUser) return;

    const withoutLastAssistant = [...messages];
    while (
      withoutLastAssistant.length > 0 &&
      withoutLastAssistant[withoutLastAssistant.length - 1].role === "assistant"
    ) {
      withoutLastAssistant.pop();
    }

    const cid = conversationId ?? createId();
    if (!conversationId) setConversationId(cid);
    const assistantId = createId();
    setMessages([
      ...withoutLastAssistant,
      { id: assistantId, role: "assistant", content: "" },
    ]);
    await runAsk(
      withoutLastAssistant,
      lastUser.content,
      assistantId,
      cid,
      styleOverride
    );
  };

  const empty = messages.length === 0;
  emptyRef.current = empty;

  useEffect(() => {
    if (Platform.OS === "android") return;
    if (!empty && kbHeightRef.current > 0) {
      setKeyboardOpen(true);
    }
  }, [empty]);
  const lastAssistant = [...messages]
    .reverse()
    .find((m) => m.role === "assistant");
  const lastAssistantId = lastAssistant?.id;
  const lastAssistantHasBody = Boolean(
    lastAssistant?.content?.trim() || lastAssistant?.toolId
  );
  const showThinking = streaming && !lastAssistantHasBody;
  const nudgeToday = calendarDateKey();
  const askBar = (
    <>
      <AskBar
        value={input}
        onChangeText={setInput}
        onSend={() => void send()}
        showPromptChips={empty}
        onPrompt={(question) => void send(question)}
        loading={streaming}
        answerStyle={answerStyle}
        onAnswerStyleChange={setAnswerStyle}
        onToolSelect={(toolId) => {
          void allowanceUsedUp("tools").then((usedUp) => {
            if (usedUp) {
              showLimitReached("tools");
              return;
            }
            router.push({ pathname: "/(app)/tools", params: { tool: toolId } });
          });
        }}
      />
      <AllowanceLine kind="questions" />
    </>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ChromeHeader />
      <QuickTourModal forceOpen={tour === "1"} />
      <WeeklySummaryModal />
      <StreakPopup
        isOpen={isStreakPopupOpen}
        streakCount={streakToDisplay}
        milestone={milestoneToDisplay}
        onClose={() => setIsStreakPopupOpen(false)}
      />
      <ProfileCompletionModal
        isOpen={showProfilePrompt && !isStreakPopupOpen && tour !== "1"}
        onClose={() => setShowProfilePrompt(false)}
        missingName={!profile?.full_name?.trim()}
        missingGrade={!profile?.grade?.trim()}
      />

      {empty ? (
        <ScrollView
          style={{ flex: 1 }}
          keyboardShouldPersistTaps="always"
          keyboardDismissMode="none"
          contentContainerStyle={[
            styles.heroScroll,
            { paddingBottom: Math.max(insets.bottom, spacing.lg) },
          ]}
        >
          <Animated.View
            style={[
              styles.heroInner,
              { transform: [{ translateY: emptyKbShift }] },
            ]}
          >
            <Text style={[styles.headline, { color: colors.text }]}>
              Smarter medicine starts here.
            </Text>
            <View
              style={[styles.askWrap, { maxWidth: Math.min(contentWidth, 560) }]}
            >
              {askBar}
            </View>
            <View style={styles.disclaimerRow}>
              <Ionicons
                name="information-circle-outline"
                size={16}
                color={colors.textMuted}
              />
              <Text style={[styles.disclaimer, { color: colors.textMuted }]}>
                Umbil can make mistakes. Always verify drug doses and guidance. Do
                not enter patient-identifiable information.
              </Text>
            </View>
          </Animated.View>
        </ScrollView>
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          keyboardVerticalOffset={Platform.OS === "ios" ? 4 : 0}
        >
        <View style={{ flex: 1 }}>
          <FlatList
            ref={listRef}
            data={messages.filter(
              (m) => m.role === "user" || m.content.trim() || m.toolId
            )}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            contentContainerStyle={[
              styles.list,
              { maxWidth: contentWidth, alignSelf: "center", width: "100%" },
            ]}
            onScroll={(event) => {
              scrollOffsetRef.current = event.nativeEvent.contentOffset.y;
            }}
            scrollEventThrottle={32}
            onContentSizeChange={() => {
              if (jumpToQuestionRef.current) {
                const visible = messages.filter(
                  (m) => m.role === "user" || m.content.trim() || m.toolId
                );
                const index = visible.findLastIndex((m) => m.role === "user");
                if (index < 0) return;
                listRef.current?.scrollToIndex({ index, viewPosition: 0, animated: false });
                jumpToQuestionRef.current = false;
                didRestoreScrollRef.current = true;
                return;
              }
              if (restoreScrollRef.current != null && messages.length > 0 && !didRestoreScrollRef.current) {
                listRef.current?.scrollToOffset({ offset: restoreScrollRef.current, animated: false });
                didRestoreScrollRef.current = true;
                return;
              }
              if (restoreScrollRef.current != null && !didRestoreScrollRef.current) return;
              listRef.current?.scrollToEnd({ animated: true });
            }}
            renderItem={({ item }) => {
              const messageIndex = messages.findIndex((message) => message.id === item.id);
              const questionIndex = messages
                .slice(0, messageIndex + 1)
                .filter((message) => message.role === "user").length;
              return (
              <ChatMessageBubble
                message={item}
                streaming={
                  streaming && item.id === messages[messages.length - 1]?.id
                }
                onCaptureLearning={() =>
                  openCapture(
                    item.question || "",
                    item.content,
                    conversationId || ""
                  )
                }
                onShareConversation={() => void shareConversation()}
                showNudge={
                  !streaming &&
                  item.role === "assistant" &&
                  showsDailyNudge(dailyNudge, nudgeToday, conversationId, questionIndex)
                }
                onNudgeCapture={() =>
                  openCapture(
                    item.question || "",
                    item.content,
                    conversationId || ""
                  )
                }
                isLastAssistant={item.id === lastAssistantId}
                onRegenerate={() => void regenerate()}
                onDeepDive={() => void regenerate("deepDive")}
              />
              );
            }}
            ListFooterComponent={
              showThinking ? (
                <ThinkingIndicator message={loadingMsg} />
              ) : null
            }
          />

          <View
            style={[
              styles.sticky,
              {
                backgroundColor: colors.background,
                borderTopColor: colors.border,
                paddingBottom: keyboardOpen
                  ? 12
                  : Math.max(insets.bottom, spacing.md),
              },
            ]}
          >
            <View
              style={[styles.askWrap, { maxWidth: Math.min(contentWidth, 560) }]}
            >
              {askBar}
            </View>
          </View>
        </View>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  heroScroll: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingTop: 72,
  },
  heroInner: {
    width: "100%",
    alignItems: "center",
  },
  headline: {
    ...typography.hero,
    fontSize: 48,
    lineHeight: 54,
    letterSpacing: -1,
    textAlign: "center",
    marginBottom: 28,
  },
  askWrap: {
    width: "100%",
    maxWidth: 560,
    marginTop: spacing.sm,
    alignSelf: "center",
  },
  disclaimerRow: {
    marginTop: 36,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
    maxWidth: 520,
  },
  disclaimer: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
  },
  list: {
    padding: spacing.md,
    paddingBottom: spacing.lg,
    flexGrow: 1,
    gap: 8,
  },
  sticky: {
    borderTopWidth: 1,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    alignItems: "center",
  },
});
