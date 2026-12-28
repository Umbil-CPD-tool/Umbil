import { Resend } from "resend";
import { PLAN_LABELS, isStripePlanType } from "@/lib/stripePrices";

const FROM = "Umbil <hello@notifications.umbil.co.uk>";
const REPLY_TO = "support@umbil.co.uk";
const DEFAULT_RECIPIENTS = ["masteringmedicineltd@gmail.com"];

const parseList = (value: string | undefined): string[] =>
  (value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

export const isTeamPlanType = (planType: string | null | undefined): boolean =>
  planType === "team_monthly" || planType === "team_annual";

export const resolveTeamAlertRecipients = (): string[] => {
  const dedicated = parseList(process.env.TEAM_PURCHASE_ALERT_TO);
  if (dedicated.length > 0) return dedicated;
  const fromReport = parseList(process.env.ENGAGEMENT_REPORT_TO);
  if (fromReport.length > 0) return fromReport;
  return DEFAULT_RECIPIENTS;
};

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export type TeamPurchaseAlertInput = {
  planType: string;
  buyerEmail?: string | null;
  buyerName?: string | null;
  userId: string;
  checkoutSessionId: string;
  customerId?: string | null;
};

export const teamPurchaseAlertSubject = (planType: string): string => {
  const label = isStripePlanType(planType) ? PLAN_LABELS[planType] : planType;
  return `Umbil Team purchase: ${label}`;
};

export const sendTeamPurchaseAlert = async (input: TeamPurchaseAlertInput): Promise<void> => {
  if (!isTeamPlanType(input.planType)) return;

  const planLabel = isStripePlanType(input.planType) ? PLAN_LABELS[input.planType] : input.planType;
  const buyer = input.buyerEmail?.trim() || "unknown buyer";
  const name = input.buyerName?.trim() || "Unknown";
  const subject = teamPurchaseAlertSubject(input.planType);
  const text = [
    "A practice bought Umbil Team.",
    `Plan: ${planLabel}`,
    `Buyer: ${name} <${buyer}>`,
    `User ID: ${input.userId}`,
    `Stripe customer: ${input.customerId || "unknown"}`,
    `Checkout session: ${input.checkoutSessionId}`,
    "Seat setup is still manual. Open Stripe or /admin/engagement if you need the billing record.",
  ].join("\n");

  const slackWebhook = process.env.ENGAGEMENT_REPORT_SLACK_WEBHOOK;
  if (slackWebhook) {
    const slackRes = await fetch(slackWebhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: `*${subject}*\n${text}` }),
    });
    if (!slackRes.ok) {
      const body = await slackRes.text();
      console.error("Team purchase Slack alert failed:", slackRes.status, body);
    }
  }

  if (!process.env.RESEND_API_KEY) {
    console.error("Team purchase email skipped: RESEND_API_KEY is not set");
    return;
  }

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px 16px; color: #111827;">
      <p style="font-size: 13px; font-weight: 700; letter-spacing: 0.06em; color: #1fb8cd; margin: 0 0 16px;">UMBIL TEAM PURCHASE</p>
      <h1 style="font-size: 22px; margin: 0 0 16px;">${escapeHtml(planLabel)}</h1>
      <p style="margin: 0 0 8px;"><strong>Buyer:</strong> ${escapeHtml(name)} (${escapeHtml(buyer)})</p>
      <p style="margin: 0 0 8px;"><strong>User ID:</strong> ${escapeHtml(input.userId)}</p>
      <p style="margin: 0 0 8px;"><strong>Stripe customer:</strong> ${escapeHtml(input.customerId || "unknown")}</p>
      <p style="margin: 0 0 16px;"><strong>Checkout session:</strong> ${escapeHtml(input.checkoutSessionId)}</p>
      <p style="margin: 0; color: #4b5563;">Seat setup is still manual. Check Stripe or the engagement dashboard if you need the billing record.</p>
    </div>
  `;

  const resend = new Resend(process.env.RESEND_API_KEY);
  const { error } = await resend.emails.send(
    {
      from: FROM,
      replyTo: REPLY_TO,
      to: resolveTeamAlertRecipients(),
      subject,
      html,
      text,
    },
    { idempotencyKey: `team-purchase-${input.checkoutSessionId}` }
  );

  if (error) {
    console.error("Team purchase email failed:", error);
    throw error;
  }
};
