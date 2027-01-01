export type {
  CPDEntry,
  PDPGoal,
  ChatHistoryItem,
  ChatConversation,
  UsagePeriod,
} from "./types/domain";

export { WORKFLOW_TOOLS, TOOL_TAG_REGEX } from "./constants/tools";
export type { WorkflowToolId } from "./constants/tools";

export {
  SUGGESTED_ACTIONS,
  activeSuggestedAction,
  applySuggestedAction,
  stripSuggestedPrefix,
  suggestClinicalActions,
  suggestedActionIntent,
} from "./suggestedActions";
export type {
  SuggestedAction,
  SuggestedActionId,
  SuggestedActionIntent,
} from "./suggestedActions";

export { WEB_PATHS, API_PATHS, APP_SCHEME } from "./constants/routes";

export { createApiClient, ApiError } from "./api/client";
export type { ApiClient, ApiClientConfig, ApiRequestOptions } from "./api/client";

export {
  ANSWER_STYLES,
  ASK_MODE_DISPLAY_NAMES,
  ASK_MODE_FEATURE_KEYS,
  ASK_MODE_LIMITS,
  resolveAskAnswerStyle,
} from "./constants/chat";
export type { AnswerStyle } from "./constants/chat";

export {
  ENABLE_OFFICIAL_GUIDANCE,
  encodeOfficialGuidanceTag,
  formatOfficialGuidanceShare,
  GUIDANCE_CLOSE,
  GUIDANCE_OPEN,
  isTrustedOfficialUrl,
  publisherForHost,
  splitOfficialGuidance,
} from "./officialGuidance";
export type { OfficialGuidanceLink } from "./officialGuidance";

export {
  GUIDED_REFLECTION_PROMPTS,
  emptyGuidedReflectionAnswers,
  hasGuidedReflectionAnswer,
  isStructuredReflection,
  seedLearnedFromNotes,
} from "./constants/reflection";
export type {
  GuidedReflectionAnswers,
  GuidedReflectionField,
  GuidedReflectionPrompt,
} from "./constants/reflection";

export {
  APPRAISAL_SECTION,
  parseAppraisalPack,
  reflectionBodyFromPack,
  appraisalPackSystemInstructions,
  buildAppraisalPackPdfSections,
  escapeHtmlPlain,
  hasAppraisalThemes,
} from "./appraisalAi";
export type {
  AppraisalPack,
  AppraisalGmcMapping,
  GmcMappingLevel,
} from "./appraisalAi";

export {
  UK_NATIONS,
  WORKPLACE_SETTINGS,
  GRADE_SUGGESTIONS,
  GRADE_PLACEHOLDER,
  CLINICAL_PROFILE_HINT,
  MEMORY_FIELD_HINT,
  getMissingProfileFields,
  isProfileIncomplete,
  profileCompletionTitle,
  validateSignupClinicalProfile,
  inferAudienceBand,
  resolveSpecialty,
  formatClinicianSignOff,
  buildClinicianContext,
  buildClinicianPromptBlock,
  signupMetadataFromClinicalProfile,
  isUkNation,
  isWorkplaceSetting,
} from "./clinicalProfile";
export type {
  UkNation,
  WorkplaceSetting,
  AudienceBand,
  ClinicianContextInput,
  MissingProfileFields,
} from "./clinicalProfile";

export {
  MEMORY_SOURCES,
  MEMORY_CATEGORIES,
  MAX_MEMORY_ITEMS,
  MAX_MEMORY_ITEM_CHARS,
  MIN_MEMORY_ITEM_CHARS,
  normaliseMemoryText,
  containsUnsafeMemory,
  memoryKey,
  canonicalMemoryBody,
  categoryForMemory,
  memorySourceLabel,
  validateManualMemory,
  splitMemoryItems,
  diffMemoryBodies,
  joinMemoryBodies,
  memoryBoxText,
  parseMemoryBox,
  formatUserMemoryPrompt,
  formatWorkingPortrait,
  formatToolMemoryNote,
} from "./memoryItems";
export type {
  MemorySource,
  MemoryCategory,
  MemoryItemBody,
  ManualMemoryVerdict,
} from "./memoryItems";

export {
  CORRECTION_PROMOTION_COUNT,
  STYLE_SIGNALS,
  styleSignalByKey,
  isExplicitPreference,
  detectStyleCorrection,
  correctionToCount,
  scopeStyleSignal,
  detectEditSignal,
  revisionBrief,
} from "./memoryCorrections";
export type { StyleSignal } from "./memoryCorrections";

export {
  redactClinicalIdentifiers,
  clipNoteText,
  buildTurnPoint,
  mergeConversationNote,
  parseWorkDecision,
  applyWorkDecision,
  wantsPriorWork,
  priorWindowDays,
  selectRelatedNotes,
  formatContinuityBlock,
  noteMatchesMessage,
  workTopics,
} from "./conversationNotes";
export type { ConversationNote } from "./conversationNotes";

export { isLearningTask, formatLearningContext } from "./learningContext";
export type { LearningGoal, LearningEntry } from "./learningContext";

export {
  acceptDailyStarters,
  shouldShowDailyStarters,
  STARTER_EVERY,
  londonDateKey,
  parseStarterJson,
  prepareAskedQuestions,
  previousLondonDate,
  sameStarter,
} from "./dailyStarters";
export type { StarterPrompt } from "./dailyStarters";

export { chatSearchTerms, searchChatRows } from "./chatSearch";
export type { ChatSearchHit, ChatSearchRow } from "./chatSearch";

export { acceptPortrait, portraitFingerprint } from "./workingPortrait";

export { prepareMemoryReview, shouldReviewMemory, stripPatientMemory } from "./memoryReview";
export type { MemoryReviewInput } from "./memoryReview";

export {
  ACQUISITION_STORAGE_KEY,
  ACQUISITION_DEVICE_KEY,
  ACQUISITION_TTL_DAYS,
  ACQUISITION_TTL_SECONDS,
  blankToNull,
  isAcquisitionTouch,
  deserializeAcquisitionTouch,
  serializeAcquisitionTouch,
  pickFirstTouch,
  parseAcquisitionTouch,
  acquisitionProfileFields,
  acquisitionAuthMetadata,
  isValidAcquisitionDeviceId,
} from "./acquisition";
export type { AcquisitionTouch } from "./acquisition";

export {
  LEARNING_MILESTONES,
  MILESTONE_FREEZES,
  toLocalDateKey,
  mondayOfLocal,
  toWeekKey,
  mondayFromWeekKey,
  formatWeekOf,
  weekLabel,
  formatWeekStreak,
  countedRunLength,
  streakRunLabel,
  freezesFromMilestones,
  getNewlyUnlockedMilestone,
  getStreakCelebration,
  activeDaysThisWeek,
  computeLearningStreaks,
  parseTrophyParam,
} from "./streaks";
export type {
  LearningMilestone,
  LearningStreaks,
  StreakCelebration,
  FreezeOffer,
} from "./streaks";

export { DIGITAL_TRIAGE_TEMPLATES } from "./digitalTriage/templates";
export { STANDARD_SAFETY_CLOSER } from "./digitalTriage/types";
export type { TriageScaffold } from "./digitalTriage/types";
export {
  analyzeTriageInput,
  detectContextTags,
  detectHighRiskPhrases,
  matchTriagePresentations,
  mergeTriageScaffolds,
} from "./digitalTriage/analyze";
export type { HighRiskFlag, TriageAnalysis } from "./digitalTriage/analyze";

export { STUDENT_PRO_OFFER } from "./proOffer";

export {
  CLINICIAN_TRANSITION_GBP,
  CLINICIAN_TRANSITION_MONTHS,
  CPD_USAGE_FEATURE,
  FREE_CPD_LIMIT,
  FREE_QUESTION_LIMIT,
  FREE_TOOL_LIMIT,
  GUEST_QUESTION_LIMIT,
  PRO_MONTHLY_GBP,
  PRO_TRIAL_DAYS,
  QUESTION_USAGE_FEATURE,
  QUESTION_USAGE_FEATURES,
  STUDENT_MONTHLY_GBP,
  TOOL_USAGE_FEATURE,
  allowanceHint,
  countInCurrentMonth,
  isStudentMailbox,
  isUkAcademicEmail,
  questionIncrementRoom,
  remainingOf,
  summedMonthlyUsage,
  transitionOfferFor,
  trialPeriodDays,
} from "./freeLimits";
export type { AllowanceKind, TransitionOffer, UsageCountRow } from "./freeLimits";

export {
  ANNUAL_CREDIT_TARGET,
  DEFAULT_LOG_MINUTES,
  MINUTES_PER_CREDIT,
  creditsFromMinutes,
  getLearningAdvisorMessage,
  sumCredits,
} from "./cpdCredits";

export {
  DAILY_NUDGE_EVERY,
  calendarDateKey,
  clearDailyNudges,
  dashboardReturnPath,
  emptyDailyNudge,
  parseDailyNudgeState,
  recordDailyQuestion,
  showsDailyNudge,
  undoDailyQuestion,
} from "./dailyAskNudge";
export type { DailyNudgeAnchor, DailyNudgeState } from "./dailyAskNudge";

export * from "./qia";
export * from "./messRoom";
