// src/components/home/HomeContent.tsx
"use client";

import { useState, useRef, useEffect, useLayoutEffect, useCallback } from "react";
import dynamic from 'next/dynamic'; 
import Toast from "@/components/Toast";
import { addCPD, CPDEntry, getConversationMessages, getDeviceId, saveDraft, getDraft, clearDraft } from "@/lib/store"; 
import { useUserEmail } from "@/hooks/useUserEmail";
import { useSearchParams, useRouter } from "next/navigation";
import { getMyProfile, Profile } from "@/lib/profile";
import { supabase } from "@/lib/supabase";
import { allowanceUsedUp, notifyUsageChanged } from "@/components/AllowanceHint";
import { useCpdStreaks } from "@/hooks/useCpdStreaks";
import {
  calendarDateKey,
  clearDailyNudges,
  GUEST_QUESTION_LIMIT,
  emptyDailyNudge,
  getStreakCelebration,
  parseDailyNudgeState,
  parseTrophyParam,
  recordDailyQuestion,
  showsDailyNudge,
  undoDailyQuestion,
  type DailyNudgeState,
  type LearningMilestone,
} from "@umbil/shared";
import { v4 as uuidv4 } from 'uuid'; 
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { type ChatToolId } from "@/lib/tools/types";
import { dashboardToolAction } from "@/lib/landingDestination";

// --- Extracted Component Imports ---
import { TourWelcomeModal } from "@/components/home/HomeModals";
import { SearchInputArea, AnswerStyle } from "@/components/home/SearchInputArea";
import { HomeHero } from "@/components/home/HomeHero";
import { MessageBubble, ConversationEntry } from "@/components/home/MessageBubble";
import { performSmartCopy, performShare } from "@/components/home/chatUtils";
import { splitOfficialGuidance } from "@/lib/officialGuidance";
import { trackActivationEvent } from "@/lib/analytics/trackActivationClient";
import { peekPendingQuestion, savePendingQuestion, takePendingQuestion } from "@/lib/pendingQuestion";
import {
  hasWeeklyActivity,
  isWeekendSummaryWindow,
  type WeeklySummaryData,
} from "@/lib/weekly-summary";

// --- Dynamic Imports ---
const ReflectionModal = dynamic(() => import('@/components/home/ReflectionModal'));
const QuickTour = dynamic(() => import('@/components/home/QuickTour'));
const ToolsModal = dynamic(() => import('@/components/tools/ToolsModal'));
const StreakPopup = dynamic(() => import('@/components/home/StreakPopup'));
const ReportModal = dynamic(() => import('@/components/home/ReportModal')); 
const ProUpgradeModal = dynamic(() => import('@/components/ProUpgradeModal')); 
const GuestLimitModal = dynamic(() => import('@/components/home/GuestLimitModal'));
const WeeklySummaryModal = dynamic(() => import('@/components/weekly-summary/WeeklySummaryModal'));
const ProfileCompletionModal = dynamic(() => import('@/components/ProfileCompletionModal'));

// --- Types & Constants ---
type AskResponse = { answer?: string; error?: string; feature?: string; };
type ClientMessage = { role: "user" | "assistant"; content: string; toolId?: string };

const loadingMessages = ["Umbil is thinking...", "Consulting the guidelines...", "Synthesizing clinical data...", "Checking local formularies...", "Almost there...", "Crafting your response..."];

const DUMMY_TOUR_CONVERSATION: ConversationEntry[] = [
  { type: "user", content: "What are the red flags for a headache?", question: "What are the red flags for a headache?" },
  { type: "umbil", content: "Key red flags for headache include:\n\n* **S**ystemic symptoms (fever, weight loss)\n* **N**eurological deficits\n* **O**nset (sudden, thunderclap)\n* **O**nset age (new onset >50 years)\n* **P**attern change or positional", question: "What are the red flags for a headache?" }
];
const DUMMY_CPD_ENTRY = { question: "What are the red flags for a headache?", answer: "Key red flags for headache include:\n\n* **S**ystemic symptoms (fever, weight loss)\n* **N**eurological deficits\n* **O**nset (sudden, thunderclap)\n* **O**nset age (new onset >50 years)\n* **P**attern change or positional" };

const DASHBOARD_DRAFT_ID = 'dashboard_chat'; 

const getErrorMessage = (err: unknown): string => {
  if (err instanceof Error) return err.message;
  return "An unexpected error occurred.";
};

const TOOL_TAG_RE = /^\[\[TOOL:(referral|safety_netting|digital_triage|discharge_summary|sbar|patient_friendly)\]\]\s*/;
const ACTION_TAG_RE = /^\[\[ACTION:capture_learning\]\]\s*/;

/** Append a stream chunk immutably, stripping [[TOOL:id]] and routing into toolCall.output. */
const applyStreamChunk = (lastMessage: ConversationEntry, chunk: string): ConversationEntry => {
  if (lastMessage.toolCall) {
    return {
      ...lastMessage,
      content: "",
      toolCall: {
        ...lastMessage.toolCall,
        output: lastMessage.toolCall.output + chunk,
      },
    };
  }

  const combined = lastMessage.content + (lastMessage.guidancePending ?? "") + chunk;
  const actionMatch = combined.match(ACTION_TAG_RE);
  if (actionMatch) {
    return {
      ...lastMessage,
      content: combined.slice(actionMatch[0].length).trim(),
      action: "capture_learning",
    };
  }

  const match = combined.match(TOOL_TAG_RE);

  if (match) {
    const id = match[1] as NonNullable<ConversationEntry["toolCall"]>["id"];
    const remaining = combined.slice(match[0].length);
    return {
      ...lastMessage,
      content: "",
      toolCall: { id, output: remaining },
    };
  }

  // Hold partial tag prefixes in content until the tag completes (or proves ordinary text)
  if (combined.startsWith("[[") && combined.length < 64 && !combined.includes("]]")) {
    return { ...lastMessage, content: combined };
  }

  const parsed = splitOfficialGuidance(combined);
  const pending = parsed.incomplete
    ? combined.slice(combined.lastIndexOf("[["))
    : undefined;
  return {
    ...lastMessage,
    content: parsed.content,
    guidance: parsed.guidance ?? lastMessage.guidance,
    guidancePending: pending,
  };
};

/** Reconstruct an umbil entry from persisted history (may include a tool tag). */
const parseStoredAnswer = (answer: string, question: string): ConversationEntry => {
  const toolMatch = answer.match(/^\[\[TOOL:(referral|safety_netting|digital_triage|discharge_summary|sbar|patient_friendly)\]\]\s*/);
  if (toolMatch) {
    const toolId = toolMatch[1] as NonNullable<ConversationEntry["toolCall"]>["id"];
    const cleanedContent = answer.replace(toolMatch[0], "").trim();
    return {
      type: "umbil",
      content: "",
      question,
      toolCall: { id: toolId, output: cleanedContent },
    };
  }
  const actionMatch = answer.match(ACTION_TAG_RE);
  if (actionMatch) {
    return {
      type: "umbil",
      content: answer.replace(actionMatch[0], "").trim(),
      question,
    };
  }
  const parsed = splitOfficialGuidance(answer);
  return {
    type: "umbil",
    content: parsed.content,
    question,
    guidance: parsed.guidance,
  };
};

type HomeContentProps = { forceStartTour?: boolean; };

export default function HomeContent({ forceStartTour }: HomeContentProps) {
  const [q, setQ] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingMsg, setLoadingMsg] = useState(loadingMessages[0]);
  const [conversation, setConversation] = useState<ConversationEntry[]>([]);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const jumpToLatestRef = useRef(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isToolsOpen, setIsToolsOpen] = useState(false); 
  const [selectedTool, setSelectedTool] = useState<ChatToolId>('referral');
  
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportEntry, setReportEntry] = useState<{ question: string; answer: string } | null>(null);

  const [isProModalOpen, setIsProModalOpen] = useState(false);
  const [proModalFeature, setProModalFeature] = useState<string | undefined>(undefined);
  
  const [currentCpdEntry, setCurrentCpdEntry] = useState<{ question: string; answer: string; } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const { email, loading: userLoading } = useUserEmail();
  const searchParams = useSearchParams();
  const router = useRouter(); 
  const [profile, setProfile] = useState<Profile | null>(null);
  
  const { currentStreak, loading: streakLoading, hasLoggedThisWeek, totalLogs, refetch: refetchStreaks } = useCpdStreaks();
  
  const [answerStyle, setAnswerStyle] = useState<AnswerStyle>("standard");
  const [conversationId, setConversationId] = useState<string | null>(null);

  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [showGuestLimitModal, setShowGuestLimitModal] = useState(false); 
  const [isTourOpen, setIsTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const [showWeeklySummary, setShowWeeklySummary] = useState(false);
  const [weeklySummary, setWeeklySummary] = useState<WeeklySummaryData | null>(null);
  const [weeklySummaryLoading, setWeeklySummaryLoading] = useState(false);
  const weeklySummaryCheckedRef = useRef(false);
  const [showProfilePrompt, setShowProfilePrompt] = useState(false);
  const profilePromptCheckedRef = useRef(false);
  const [focusSignal, setFocusSignal] = useState(0);
  const composerTrackedRef = useRef(false);
  const guestBlockTrackedRef = useRef(false);

  const [isStreakPopupOpen, setIsStreakPopupOpen] = useState(false);
  const [streakToDisplay, setStreakToDisplay] = useState(0);
  const [milestoneToDisplay, setMilestoneToDisplay] = useState<LearningMilestone | null>(null);
  const [dailyNudge, setDailyNudge] = useState<DailyNudgeState>(() => emptyDailyNudge(""));
  const dailyNudgeRef = useRef(dailyNudge);
  const skipAutoScrollRef = useRef(false);

  const qRef = useRef(q);
  qRef.current = q;
  const DAILY_NUDGE_KEY = "umbil_daily_ask_nudge";

  const commitDailyNudge = (next: DailyNudgeState) => {
    dailyNudgeRef.current = next;
    setDailyNudge(next);
    try {
      localStorage.setItem(DAILY_NUDGE_KEY, JSON.stringify(next));
    } catch {
      /* private mode can block storage; the suggestion still works for this page */
    }
  };

  const currentDailyNudge = (): DailyNudgeState => {
    const today = calendarDateKey();
    if (dailyNudgeRef.current.date === today) return dailyNudgeRef.current;
    try {
      return parseDailyNudgeState(localStorage.getItem(DAILY_NUDGE_KEY), today);
    } catch {
      return emptyDailyNudge(today);
    }
  };

  useLayoutEffect(() => {
    commitDailyNudge(currentDailyNudge());
  }, []);

  const { isRecording, isTranscribing, toggleRecording } = useSpeechRecognition({
    onTranscript: (text) => setQ(text),
    onError: (msg) => setToastMessage(msg),
    getPromptContext: () => qRef.current,
  });
  const skipDraftRestoreRef = useRef(false);
  const hadDraftTextRef = useRef(false);
  const [draftHydrated, setDraftHydrated] = useState(false);

  // --- Effects ---
  useEffect(() => {
    let cancelled = false;
    const loadDraft = async () => {
      if (searchParams.get("new-chat") || searchParams.get("tour")) {
        setDraftHydrated(true);
        return;
      }
      const savedDraft = await getDraft(DASHBOARD_DRAFT_ID);
      const pending = peekPendingQuestion();
      if (cancelled) return;
      if (!skipDraftRestoreRef.current && !qRef.current.trim()) {
        if (savedDraft) {
          setQ(savedDraft);
          if (pending) takePendingQuestion();
        } else if (pending) {
          takePendingQuestion();
          setQ(pending);
          setToastMessage("Your question is ready. Press enter to ask.");
          setFocusSignal((current) => current + 1);
        }
      }
      setDraftHydrated(true);
    };
    loadDraft();
    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  useEffect(() => {
    const action = dashboardToolAction(searchParams.get("tool"));
    if (action.type === "open-tool") {
      setSelectedTool(action.tool);
      setIsToolsOpen(true);
      return;
    }
    if (action.type === "redirect") {
      router.replace(action.href);
    }
  }, [searchParams, router]);

  useEffect(() => {
    if (isTourOpen || loading || !draftHydrated) return;
    const timer = setTimeout(() => {
      if (q.trim()) {
        hadDraftTextRef.current = true;
        if (!email) savePendingQuestion(q);
        void saveDraft(DASHBOARD_DRAFT_ID, q);
        return;
      }
      if (!email) savePendingQuestion("");
      if (hadDraftTextRef.current || skipDraftRestoreRef.current) {
        hadDraftTextRef.current = false;
        void clearDraft(DASHBOARD_DRAFT_ID);
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [q, isTourOpen, loading, draftHydrated, email]);

  useEffect(() => { if (email) getMyProfile().then(setProfile); }, [email]);

  useEffect(() => {
    if (email || typeof window === "undefined") return;
    const save = () => savePendingQuestion(qRef.current);
    window.addEventListener("pagehide", save);
    return () => window.removeEventListener("pagehide", save);
  }, [email]);

  useEffect(() => {
    const isCpdSaved = searchParams.get("cpdSaved") === "true";
    if (isCpdSaved) {
       refetchStreaks();
       const streakCount = Number(searchParams.get("streak"));
       if (Number.isFinite(streakCount) && streakCount > 0) {
         setStreakToDisplay(streakCount);
         setMilestoneToDisplay(parseTrophyParam(searchParams.get("trophy")));
         setIsStreakPopupOpen(true);
       } else {
         setToastMessage("✅ Learning entry saved!");
       }
       const currentUrl = new URL(window.location.href);
       currentUrl.searchParams.delete("cpdSaved");
       currentUrl.searchParams.delete("streak");
       currentUrl.searchParams.delete("trophy");
       router.replace(currentUrl.pathname + currentUrl.search, { scroll: false });
       commitDailyNudge(clearDailyNudges(currentDailyNudge(), calendarDateKey()));
    }
  }, [searchParams, router, conversation, refetchStreaks]);

  useEffect(() => {
    if (userLoading) return;
    if (forceStartTour) { setIsTourOpen(true); setTourStep(0); setConversation([]); return; }

    const isNewChat = searchParams.get("new-chat");
    const isTour = searchParams.get("tour") === "true";
    const isForceTour = searchParams.get("forceTour") === "true";

    if (isNewChat) {
      skipDraftRestoreRef.current = true;
      setConversation([]); setQ(""); void clearDraft(DASHBOARD_DRAFT_ID);
      setConversationId(null);
      if (isTour && isForceTour) { setIsTourOpen(true); setTourStep(0); }
      router.replace("/dashboard", { scroll: false });
      return;
    }

    const cid = searchParams.get("c"); 
    if (cid && cid !== conversationId) {
        setConversationId(cid); setLoading(true);
        getConversationMessages(cid).then(items => {
            if (items && items.length > 0) {
                const reconstructed: ConversationEntry[] = [];
                items.forEach(item => {
                    reconstructed.push({ type: "user", content: item.question, question: item.question });
                    if (item.answer) reconstructed.push(parseStoredAnswer(item.answer, item.question));
                });
                setConversation(reconstructed);
                jumpToLatestRef.current = true;
            } else setConversation([]);
            setLoading(false);
        });
    } else if (!cid && !conversationId && !isTour) { setConversation([]); }

    const checkTour = () => {
      const justLoggedIn = sessionStorage.getItem("justLoggedIn") === "true";
      const hasCompletedTour = localStorage.getItem("hasCompletedQuickTour") === "true";
      const hasPendingQuestion = Boolean(peekPendingQuestion());
      if (justLoggedIn) sessionStorage.setItem("umbil_defer_profile", "1");
      if (isTour && isForceTour) {
        setIsTourOpen(true);
        setTourStep(0);
      } else if (hasPendingQuestion) {
        localStorage.setItem("hasCompletedQuickTour", "true");
      } else if (justLoggedIn && !hasCompletedTour) {
        setShowWelcomeModal(true);
      }
      if (justLoggedIn) sessionStorage.removeItem("justLoggedIn");
    };

    checkTour();

    const maybeFetchWeeklySummary = async () => {
      if (weeklySummaryCheckedRef.current) return;
      if (userLoading || !email) return;
      if (!isWeekendSummaryWindow()) return;

      weeklySummaryCheckedRef.current = true;
      setWeeklySummaryLoading(true);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) return;

        const res = await fetch("/api/user/weekly-summary", {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (!res.ok) return;

        const data = (await res.json()) as WeeklySummaryData;
        setWeeklySummary(data);
      } catch (err) {
        console.error("Weekly summary check failed:", err);
      } finally {
        setWeeklySummaryLoading(false);
      }
    };

    maybeFetchWeeklySummary();
  }, [searchParams, email, router, userLoading, conversationId, forceStartTour]);

  useEffect(() => {
    if (
      weeklySummary &&
      !weeklySummary.alreadySeen &&
      hasWeeklyActivity(weeklySummary) &&
      !showWelcomeModal &&
      !isTourOpen &&
      isWeekendSummaryWindow()
    ) {
      setShowWeeklySummary(true);
    }
  }, [weeklySummary, showWelcomeModal, isTourOpen]);

  // Soft prompt for missing name / grade — after tour & weekly summary, never stacked.
  useEffect(() => {
    if (!email || !profile) return;
    if (showWelcomeModal || isTourOpen || showWeeklySummary || weeklySummaryLoading) return;

    // Don't race ahead of an eligible weekend weekly summary.
    const weeklySummaryPending =
      !!weeklySummary &&
      !weeklySummary.alreadySeen &&
      hasWeeklyActivity(weeklySummary) &&
      isWeekendSummaryWindow();
    if (weeklySummaryPending) return;

    if (profilePromptCheckedRef.current) return;
    if (typeof window !== "undefined" && sessionStorage.getItem("umbil_defer_profile") === "1") {
      profilePromptCheckedRef.current = true;
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      const {
        isProfileIncomplete,
        shouldShowProfilePrompt,
      } = await import("@/components/ProfileCompletionModal");

      if (cancelled) return;
      if (!isProfileIncomplete(profile) || !shouldShowProfilePrompt()) {
        profilePromptCheckedRef.current = true;
        return;
      }

      profilePromptCheckedRef.current = true;
      setShowProfilePrompt(true);
    }, 900);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    email,
    profile,
    showWelcomeModal,
    isTourOpen,
    showWeeklySummary,
    weeklySummaryLoading,
    weeklySummary,
  ]);

  const dismissWeeklySummary = async () => {
    setShowWeeklySummary(false);
    setWeeklySummary((prev) => (prev ? { ...prev, alreadySeen: true } : prev));
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return;
      await fetch("/api/user/weekly-summary", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ action: "dismiss" }),
      });
    } catch (err) {
      console.error("Failed to dismiss weekly summary:", err);
    }
  };

  const scrollLastQuestionToTop = () => {
    const container = scrollContainerRef.current;
    if (!container) return;
    let lastUser = -1;
    conversation.forEach((entry, index) => {
      if (entry.type === "user") lastUser = index;
    });
    const question = lastUser >= 0 ? document.getElementById(`chat-msg-${lastUser}`) : null;
    if (!question) {
      messagesEndRef.current?.scrollIntoView({ block: "end", behavior: "auto" });
      return;
    }
    const top = question.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop;
    container.scrollTop = Math.max(0, top - 16);
  };

  const scrollToBottom = (instant = false) => {
    if (skipAutoScrollRef.current) return;
    const container = scrollContainerRef.current;
    if (container) {
      const isNearBottom = container.scrollHeight - container.scrollTop < container.clientHeight + 300;
      if (isNearBottom || instant) messagesEndRef.current?.scrollIntoView({ behavior: instant ? "auto" : "smooth" });
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && window.visualViewport) {
      const handleResize = () => scrollToBottom(true);
      window.visualViewport.addEventListener('resize', handleResize);
      return () => window.visualViewport?.removeEventListener('resize', handleResize);
    }
  }, [conversation.length]);

  useEffect(() => {
    if (conversation.length === 0) return;
    if (jumpToLatestRef.current) {
      jumpToLatestRef.current = false;
      const run = () => scrollLastQuestionToTop();
      const first = setTimeout(run, 60);
      const second = setTimeout(run, 280);
      return () => {
        clearTimeout(first);
        clearTimeout(second);
      };
    }
    const timeoutId = setTimeout(() => scrollToBottom(), 50);
    return () => clearTimeout(timeoutId);
  }, [conversation]);

  useEffect(() => {
    const scrollQuery = searchParams.get("scroll");
    if (scrollQuery == null || conversation.length === 0) return;
    const top = Number(scrollQuery);
    if (!Number.isFinite(top) || top < 0) return;
    skipAutoScrollRef.current = true;
    const apply = () => {
      const container = scrollContainerRef.current;
      if (container) container.scrollTop = top;
    };
    apply();
    const timer = window.setTimeout(() => {
      apply();
      skipAutoScrollRef.current = false;
      const url = new URL(window.location.href);
      if (!url.searchParams.has("scroll")) return;
      url.searchParams.delete("scroll");
      router.replace(url.pathname + url.search, { scroll: false });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [searchParams, conversation.length, router]);

  useEffect(() => {
    if (loading) {
      const interval = setInterval(() => {
        setLoadingMsg((prevMsg) => loadingMessages[(loadingMessages.indexOf(prevMsg) + 1) % loadingMessages.length]);
      }, 2000);
      return () => clearInterval(interval);
    } else setLoadingMsg(loadingMessages[0]);
  }, [loading]);

  const handleOpenAddCpdModal = useCallback((entry: ConversationEntry) => {
    if (isTourOpen) { setCurrentCpdEntry(DUMMY_CPD_ENTRY); setIsModalOpen(true); return; }
    if (!email) { setToastMessage("Please sign in to add learning entries."); return; }
    void (async () => {
      if (await allowanceUsedUp("cpd")) {
        setProModalFeature("learning log");
        setIsProModalOpen(true);
        return;
      }
      if (typeof window !== "undefined") {
        const answerText = entry.toolCall?.output || entry.content;
        sessionStorage.setItem("umbil_cpd_context", JSON.stringify({
          question: entry.question || "",
          answer: answerText,
          conversationId,
          scrollTop: scrollContainerRef.current?.scrollTop ?? 0,
        }));
      }
      router.push("/capture-learning");
    })();
  }, [isTourOpen, email, conversationId, router]);

  // --- Handlers ---
  const handleTourStepChange = useCallback((stepIndex: number) => {
    setTourStep(stepIndex); 
    if (stepIndex === 5) { setCurrentCpdEntry(DUMMY_CPD_ENTRY); setIsModalOpen(true); } 
    else if (isModalOpen) setIsModalOpen(false);
    if (stepIndex === 7) document.getElementById("tour-highlight-sidebar-button")?.click();
  }, [isModalOpen]); 

  const handleTourClose = useCallback(() => {
    setIsTourOpen(false); setTourStep(0); setIsModalOpen(false); setCurrentCpdEntry(null);
    localStorage.setItem("hasCompletedQuickTour", "true");
    trackActivationEvent("tour_finished");
    const sidebar = document.querySelector('.sidebar.is-open');
    if (sidebar) (sidebar.querySelector('.sidebar-header button') as HTMLElement)?.click();
    // Soft profile prompt is handled separately — avoid a hard redirect after the tour.
    profilePromptCheckedRef.current = false;
  }, []);

  const fetchUmbilResponse = async (currentConversation: ConversationEntry[], styleOverride: AnswerStyle | null = null, activeConversationId: string | null) => {
    setLoading(true);
    const lastUserQuestion = [...currentConversation].reverse().find((e) => e.type === "user")?.question;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      const messagesToSend: ClientMessage[] = currentConversation.map((entry) => ({
        role: entry.type === "user" ? "user" : "assistant",
        content: entry.toolCall?.output || entry.content,
        ...(entry.toolCall ? { toolId: entry.toolCall.id } : {}),
      }));
      
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }), "x-device-id": getDeviceId() },
        body: JSON.stringify({ messages: messagesToSend, profile, answerStyle: styleOverride || answerStyle, conversationId: activeConversationId, saveToHistory: true }),
      });

      notifyUsageChanged();
      if (!res.ok) { 
        const data: AskResponse = await res.json(); 
        if (res.status === 403 || data.error === "LIMIT_REACHED") {
            if (!email) {
              setShowGuestLimitModal(true);
            } else {
              setProModalFeature(data.feature || "this answer style"); setIsProModalOpen(true);
            }
            if (!styleOverride) {
              setQ(lastUserQuestion || "");
              setConversation((prev) => prev.slice(0, -1));
              setLoading(false);
              return "rolled-back";
            }
            setLoading(false); return "ok";
        }
        throw new Error(data.error || "Request failed"); 
      }

      const contentType = res.headers.get("Content-Type");
      if (contentType?.includes("application/json")) {
        const data: AskResponse = await res.json();
        setConversation((prev) => [...prev, { type: "umbil", content: data.answer ?? "", question: lastUserQuestion }]);
      } else if (contentType?.includes("text/plain")) {
        if (!res.body) throw new Error("Response body is empty.");

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        
        // --- Throttled Rendering Buffer ---
        let accumulatedBuffer = "";
        let heldPrefix = "";
        let hasFlushedOnce = false;
        let sawCaptureAction = false;
        let flushInterval: ReturnType<typeof setInterval> | null = null;

        const flushBuffer = () => {
            if (accumulatedBuffer.length === 0 && heldPrefix.length === 0) return;
            const chunkToFlush = heldPrefix + accumulatedBuffer;
            accumulatedBuffer = "";
            heldPrefix = "";

            const probe = applyStreamChunk(
                { type: "umbil", content: "", question: lastUserQuestion },
                chunkToFlush
            );
            const isIncompleteTag =
                !probe.toolCall &&
                !probe.action &&
                !!probe.content &&
                probe.content.startsWith("[[") &&
                !probe.content.includes("]]");

            if (!hasFlushedOnce && isIncompleteTag) {
                heldPrefix = probe.content;
                return;
            }

            hasFlushedOnce = true;
            if (probe.action === "capture_learning" || ACTION_TAG_RE.test(chunkToFlush)) {
              sawCaptureAction = true;
            }
            setConversation((prev) => {
                const newConversation = [...prev];
                const lastIndex = newConversation.length - 1;
                const lastMessage = newConversation[lastIndex];
                if (lastMessage && lastMessage.type === "umbil" && lastMessage.question === lastUserQuestion) {
                    newConversation[lastIndex] = applyStreamChunk(lastMessage, chunkToFlush);
                    return newConversation;
                }
                return [...prev, probe];
            });
        };
        
        flushInterval = setInterval(() => {
            flushBuffer();
        }, 20); 

        while (true) {
          const { done, value } = await reader.read();
          if (done) break; 
          const chunk = decoder.decode(value, { stream: true });
          accumulatedBuffer += chunk;
          if (!hasFlushedOnce && (accumulatedBuffer.length > 0 || heldPrefix.length > 0)) {
            flushBuffer();
          }
        }
        
        if (flushInterval) clearInterval(flushInterval);
        flushBuffer();

        if (sawCaptureAction) {
          const priorCase = [...currentConversation]
            .reverse()
            .find((entry) => entry.type === "umbil" && (entry.content || entry.toolCall?.output));
          handleOpenAddCpdModal(
            priorCase ?? { type: "umbil", content: "", question: lastUserQuestion }
          );
        }
      }
    } catch (err: unknown) {
      setConversation((prev) => {
          const lastMsg = prev[prev.length - 1];
          if (lastMsg && lastMsg.type === "umbil" && lastMsg.question === lastUserQuestion) {
              return [...prev.slice(0, -1), { ...lastMsg, content: (lastMsg.content || "") + "\n\n> *⚠️ Network connection interrupted.*" }];
          }
          return [...prev, { type: "umbil", content: `⚠️ ${getErrorMessage(err)}` }];
      });
      return "ok";
    } finally { setLoading(false); }
    return "ok";
  };

  const guestQuestionsBlocked = () => {
    if (email || userLoading || typeof window === "undefined") return false;
    const used = parseInt(localStorage.getItem("umbil_guest_usage_count") || "0", 10);
    if (used >= GUEST_QUESTION_LIMIT) {
      savePendingQuestion(qRef.current);
      if (!guestBlockTrackedRef.current) {
        guestBlockTrackedRef.current = true;
        trackActivationEvent("question_blocked", { reason: "guest_limit" });
      }
      setShowGuestLimitModal(true);
      return true;
    }
    localStorage.setItem("umbil_guest_usage_count", String(used + 1));
    return false;
  };

  const ask = async (preset?: string) => {
    const text = (preset ?? q).trim();
    if (!text || loading) return;
    if (isTourOpen) {
      trackActivationEvent("question_blocked", { reason: "tour" });
      return;
    }
    if (email && (await allowanceUsedUp("questions"))) {
      setProModalFeature("clinical questions");
      setIsProModalOpen(true);
      return;
    }
    
    if (guestQuestionsBlocked()) return;

    let currentCid = conversationId;
    if (!currentCid) { 
        currentCid = uuidv4(); setConversationId(currentCid); 
        // Use history.replaceState — router.replace soft-navigates and can remount
        // HomeContent, aborting the in-flight /api/ask fetch ("Failed to fetch").
        if (typeof window !== "undefined") {
          window.history.replaceState(null, "", `/dashboard?c=${currentCid}`);
        }
    }
    skipDraftRestoreRef.current = true;
    const newQuestion = text;
    setQ("");
    void clearDraft(DASHBOARD_DRAFT_ID);
    const questionIndex = conversation.filter((entry) => entry.type === "user").length + 1;
    commitDailyNudge(recordDailyQuestion(currentDailyNudge(), {
      today: calendarDateKey(),
      conversationId: currentCid,
      questionIndex,
    }));
    const updatedConversation: ConversationEntry[] = [...conversation, { type: "user", content: newQuestion, question: newQuestion }];
    setConversation(updatedConversation); scrollToBottom(true);
    const outcome = await fetchUmbilResponse(updatedConversation, null, currentCid);
    if (outcome === "rolled-back") {
      commitDailyNudge(undoDailyQuestion(dailyNudgeRef.current, calendarDateKey()));
    }
  };

  const convoToShow = isTourOpen && tourStep >= 3 ? DUMMY_TOUR_CONVERSATION : conversation;
  const lastShown = convoToShow[convoToShow.length - 1];
  const showThinkingDots = loading && !(lastShown?.type === "umbil" && Boolean(lastShown.content || lastShown.toolCall?.output));

  const handleSaveCpd = async (reflection: string, tags: string[], duration: number) => {
    if (isTourOpen) { handleTourStepChange(6); return; }
    if (!currentCpdEntry) return;
    const celebration = streakLoading
      ? { show: false, streakCount: currentStreak, milestone: null as LearningMilestone | null }
      : getStreakCelebration({ hasLoggedThisWeek, currentStreak, totalLogs });
    const cpdEntry: Omit<CPDEntry, 'id' | 'user_id'> = { timestamp: new Date().toISOString(), question: currentCpdEntry.question, answer: currentCpdEntry.answer, reflection, tags, duration };
    const { error } = await addCPD(cpdEntry);
    
    if (error) { 
        if (error.message === "LIMIT_REACHED" || (error as any)?.details === "LIMIT_REACHED") { setProModalFeature("Capture Learning"); setIsProModalOpen(true); } 
        else { setToastMessage("❌ Failed to save learning entry."); }
    } else { 
        if (celebration.show) {
          setStreakToDisplay(celebration.streakCount);
          setMilestoneToDisplay(celebration.milestone);
          setIsStreakPopupOpen(true);
        } else {
          setToastMessage("✅ Learning entry saved!");
        }
        refetchStreaks();
        commitDailyNudge(clearDailyNudges(currentDailyNudge(), calendarDateKey()));
    }
    setIsModalOpen(false); setCurrentCpdEntry(null);
  };

  const submitReport = async (reason: string) => {
    if (!reportEntry) return;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(session?.access_token && { Authorization: `Bearer ${session.access_token}` }) },
        body: JSON.stringify({ ...reportEntry, reason }),
      });
      setToastMessage("✅ Report submitted.");
      setIsReportModalOpen(false);
    } catch { setToastMessage("❌ Failed to submit report."); }
  };
  
  const handleToolSelect = (id: ChatToolId) => {
    if (!email && !userLoading) {
      setShowGuestLimitModal(true);
      return;
    }
    if (email) {
      void allowanceUsedUp("tools").then((usedUp) => {
        if (!usedUp) {
          setSelectedTool(id);
          setIsToolsOpen(true);
          return;
        }
        setProModalFeature("clinical tools");
        setIsProModalOpen(true);
      });
      return;
    }
    setSelectedTool(id); 
    setIsToolsOpen(true);
  };

  const onComposerFocus = () => {
    if (composerTrackedRef.current) return;
    composerTrackedRef.current = true;
    trackActivationEvent("composer_focused");
  };

  const searchInputProps = {
    q, setQ, ask, loading, isTourOpen, isRecording, isTranscribing,
    handleMicClick: toggleRecording, answerStyle, setAnswerStyle, 
    onToolSelect: handleToolSelect, 
    handleTourStepChange,
    onComposerFocus,
    focusSignal,
    onQuestionsUsedUp: () => {
      setProModalFeature("clinical questions");
      setIsProModalOpen(true);
    },
  };

  return (
    <>
      {isTourOpen && ( <QuickTour isOpen={isTourOpen} currentStep={tourStep} onClose={handleTourClose} onStepChange={handleTourStepChange} /> )}
      
      <div className="main-content" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', height: '100%' }}>
        {(convoToShow.length > 0) ? (
          <>
            <div ref={scrollContainerRef} className="conversation-container" style={{ flexGrow: 1, overflowY: 'auto', padding: '20px', paddingBottom: '40px' }}>
              <div className="message-thread">
                {convoToShow.map((entry, index) => {
                   const userMsgCount = convoToShow.slice(0, index + 1).filter(m => m.type === 'user').length;
                   const showNudge = entry.type === "umbil" && !loading && !isTourOpen && showsDailyNudge(dailyNudge, calendarDateKey(), conversationId, userMsgCount);
                   return (
                     <MessageBubble 
                       key={index} entry={entry} index={index} isTourOpen={isTourOpen} loading={loading}
                       isLastMessage={index === convoToShow.length - 1} showNudge={showNudge}
                       onShare={() => performShare(convoToShow, setToastMessage)}
                       onSmartCopy={(idx) => performSmartCopy(idx, setToastMessage)}
                       onDeepDive={(e, idx) => {
                         if (guestQuestionsBlocked()) return;
                         void allowanceUsedUp("questions").then((usedUp) => {
                           if (usedUp) {
                             setProModalFeature("clinical questions");
                             setIsProModalOpen(true);
                             return;
                           }
                           void fetchUmbilResponse(conversation.slice(0, idx), "deepDive", conversationId);
                         });
                       }}
                       onRegenerate={() => {
                         if (guestQuestionsBlocked()) return;
                         void allowanceUsedUp("questions").then((usedUp) => {
                           if (usedUp) {
                             setProModalFeature("clinical questions");
                             setIsProModalOpen(true);
                             return;
                           }
                           setConversation(conversation.slice(0, -1));
                           void fetchUmbilResponse(conversation.slice(0, -1), null, conversationId);
                         });
                       }}
                       onLogCpd={handleOpenAddCpdModal}
                       onReport={(e) => { setReportEntry({ question: e.question!, answer: e.toolCall?.output || e.content }); setIsReportModalOpen(true); }}
                       onTourStepChange={handleTourStepChange}
                       onToast={setToastMessage}
                     />
                   );
                })}
                {showThinkingDots && <div className="loading-indicator">{loadingMsg}<span>•</span><span>•</span><span>•</span></div>}
                <div ref={messagesEndRef} />
              </div>
            </div>
            <div className="sticky-input-wrapper" style={{ position: 'relative', flexShrink: 0, background: 'var(--umbil-bg)', borderTop: '1px solid var(--umbil-divider)', zIndex: 50, padding: '20px' }}>
              <div style={{ maxWidth: '800px', margin: '0 auto', width: '100%' }}>
                <SearchInputArea {...searchInputProps} />
              </div>
            </div>
          </>
        ) : ( <HomeHero {...searchInputProps} /> )}
      </div>

      {showWelcomeModal && (
        <TourWelcomeModal
          onAsk={() => {
            setShowWelcomeModal(false);
            localStorage.setItem("hasCompletedQuickTour", "true");
            trackActivationEvent("welcome_skipped");
            setFocusSignal((current) => current + 1);
          }}
          onStart={() => {
            setShowWelcomeModal(false);
            setIsTourOpen(true);
            setTourStep(0);
            trackActivationEvent("tour_started");
          }}
        />
      )}
      
      {showGuestLimitModal && (
        <GuestLimitModal 
          isOpen={showGuestLimitModal} 
          onClose={() => setShowGuestLimitModal(false)}
          onSignUp={() => savePendingQuestion(qRef.current)}
        />
      )}

      <WeeklySummaryModal
        isOpen={showWeeklySummary}
        onClose={dismissWeeklySummary}
        summary={weeklySummary}
        loading={weeklySummaryLoading}
      />

      {(isModalOpen || (isTourOpen && tourStep === 5)) && (
        <ReflectionModal isOpen={isModalOpen} onClose={isTourOpen ? () => {} : () => setIsModalOpen(false)} onSave={handleSaveCpd} currentStreak={streakLoading ? 0 : currentStreak} cpdEntry={isTourOpen ? DUMMY_CPD_ENTRY : currentCpdEntry} tourId={isTourOpen && tourStep === 5 ? "tour-highlight-modal" : undefined} />
      )}
      
      <StreakPopup isOpen={isStreakPopupOpen} streakCount={streakToDisplay} milestone={milestoneToDisplay} onClose={() => setIsStreakPopupOpen(false)} />
      <ToolsModal isOpen={isToolsOpen} onClose={() => setIsToolsOpen(false)} initialTool={selectedTool} />
      <ReportModal isOpen={isReportModalOpen} onClose={() => setIsReportModalOpen(false)} entry={reportEntry} onSubmit={submitReport} />
      <ProUpgradeModal isOpen={isProModalOpen} onClose={() => setIsProModalOpen(false)} featureName={proModalFeature} />
      <ProfileCompletionModal
        isOpen={showProfilePrompt}
        onClose={() => setShowProfilePrompt(false)}
        missingName={!profile?.full_name?.trim()}
        missingGrade={!profile?.grade?.trim()}
      />
      <Toast message={toastMessage} onClose={() => setToastMessage(null)} />
    </>
  );
}