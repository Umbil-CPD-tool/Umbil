export const MESS_CHANNELS = [
  { id: "general-practice", label: "General Practice", shortLabel: "GP" },
  { id: "acute-medicine", label: "General & Acute Medicine", shortLabel: "Medicine" },
  { id: "surgery-anaesthetics", label: "Surgery & Anaesthetics", shortLabel: "Surgery" },
  { id: "paeds-og", label: "Paediatrics & O&G", shortLabel: "Paeds & O&G" },
  { id: "psychiatry", label: "Psychiatry", shortLabel: "Psychiatry" },
  { id: "med-ed-training", label: "Medical Education & Training", shortLabel: "Med Ed" },
  { id: "research-qia", label: "Research, QIA & Audit", shortLabel: "Research & QIA" },
  { id: "digital-health-ai", label: "Digital Health & Clinical AI", shortLabel: "Digital & AI" },
] as const;

export type MessChannelId = (typeof MESS_CHANNELS)[number]["id"];

export const MESS_CHANNEL_IDS = MESS_CHANNELS.map((c) => c.id) as [
  MessChannelId,
  ...MessChannelId[],
];

export const MESS_POST_TYPES = [
  {
    id: "discussion",
    label: "Discussion",
    description: "Guidelines, developments in medicine, clinical systems, or training perspectives.",
  },
  {
    id: "journal_club",
    label: "Journal Club",
    description: "Share a paper, trial, or guideline update with key findings and clinical bottom line.",
  },
  {
    id: "collaboration",
    label: "Collaboration",
    description: "Find co-authors, QIA/audit partners, systematic review collaborators, or speakers.",
  },
  {
    id: "pearl",
    label: "Clinical Pearl",
    description: "Non-patient-identifiable clinical learning points, practical pearls, or peer questions.",
  },
] as const;

export type MessPostType = (typeof MESS_POST_TYPES)[number]["id"];

export const MESS_POST_TYPE_IDS = MESS_POST_TYPES.map((t) => t.id) as [
  MessPostType,
  ...MessPostType[],
];

export const MESS_COLLAB_TYPES = [
  { id: "audit_qia", label: "Audit / QIA" },
  { id: "research", label: "Research / Review" },
  { id: "case_report", label: "Case Report" },
  { id: "teaching", label: "Teaching / Workshop" },
  { id: "digital_innovation", label: "Digital / Innovation" },
] as const;

export type MessCollabType = (typeof MESS_COLLAB_TYPES)[number]["id"];

export const MESS_COLLAB_TYPE_IDS = MESS_COLLAB_TYPES.map((c) => c.id) as [
  MessCollabType,
  ...MessCollabType[],
];

export const MESS_COLLAB_AREAS = [
  "Research & Reviews",
  "QIA & Audit",
  "Medical Education",
  "Case Reports",
  "Mentoring",
  "Digital Health & AI",
] as const;

export const MESS_REPORT_REASONS = [
  { id: "pii", label: "Contains patient-identifiable information" },
  { id: "conduct", label: "Unprofessional or disrespectful conduct" },
  { id: "spam", label: "Self-promotion or spam" },
  { id: "misinformation", label: "Unsafe or misleading clinical claim" },
  { id: "other", label: "Other concern" },
] as const;

export type MessReportReason = (typeof MESS_REPORT_REASONS)[number]["id"];

export const MESS_AVATAR_COLORS = [
  "#1fb8cd",
  "#0ea5e9",
  "#0d9488",
  "#2563eb",
  "#6366f1",
  "#7c3aed",
  "#db2777",
  "#d97706",
  "#059669",
] as const;

export const MESS_PII_REMINDER =
  "Please keep all posts free of patient-identifiable information (no names, NHS/CHI numbers, dates of birth, or rare identifying combinations).";

export const getChannelLabel = (channelId: string): string =>
  MESS_CHANNELS.find((c) => c.id === channelId)?.label ?? channelId;

export const getPostTypeLabel = (postType: string): string =>
  MESS_POST_TYPES.find((t) => t.id === postType)?.label ?? postType;

export const getCollabTypeLabel = (collabType: string | null | undefined): string =>
  MESS_COLLAB_TYPES.find((c) => c.id === collabType)?.label ?? "Collaboration";
