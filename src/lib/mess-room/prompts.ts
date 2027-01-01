import type { MessChannelId, MessPostType } from "./constants";

export type MessWeeklyPrompt = {
  id: string;
  kicker: string;
  question: string;
  subtitle: string;
  ctaLabel: string;
  postType: MessPostType;
  channel: MessChannelId;
  starterTitle: string;
};

export const MESS_WEEKLY_PROMPTS: MessWeeklyPrompt[] = [
  {
    id: "guideline-shift",
    kicker: "This week in the Mess",
    question: "Which guideline update actually changed your day-to-day clinic this year?",
    subtitle: "Share one practical shift in prescribing, investigation, or follow-up that colleagues should know about.",
    ctaLabel: "Share your take",
    postType: "discussion",
    channel: "general-practice",
    starterTitle: "Guideline change that shifted my practice: ",
  },
  {
    id: "paper-worth-reading",
    kicker: "This week in the Mess",
    question: "What paper or trial have you recommended to a colleague recently?",
    subtitle: "Paste a PubMed link or DOI to auto-fill the citation and share your 2-line clinical bottom line.",
    ctaLabel: "Post a Journal Club note",
    postType: "journal_club",
    channel: "acute-medicine",
    starterTitle: "Journal Club: ",
  },
  {
    id: "qia-collab",
    kicker: "This week in the Mess",
    question: "Working on a QIA, audit, or paper and want a co-author?",
    subtitle: "Post a short collaboration call — clinicians across UK trusts & practices can connect in one click.",
    ctaLabel: "Post a collaboration call",
    postType: "collaboration",
    channel: "research-qia",
    starterTitle: "Looking for collaborators: ",
  },
  {
    id: "clinical-pearl",
    kicker: "This week in the Mess",
    question: "What's a clinical pearl you wish you'd learnt earlier in training?",
    subtitle: "One pragmatic, non-patient-identifiable lesson that saves time or prevents a classic pitfall.",
    ctaLabel: "Share a pearl",
    postType: "pearl",
    channel: "med-ed-training",
    starterTitle: "Clinical pearl: ",
  },
];

export const getWeeklyMessPrompt = (now = new Date()): MessWeeklyPrompt => {
  const startOfYear = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  const diffDays = Math.floor((now.getTime() - startOfYear.getTime()) / 86400000);
  const weekNum = Math.floor((diffDays + startOfYear.getUTCDay()) / 7);
  return MESS_WEEKLY_PROMPTS[Math.abs(weekNum) % MESS_WEEKLY_PROMPTS.length];
};
