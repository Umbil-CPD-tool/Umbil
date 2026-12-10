export const ACTIVATION_EVENTS = [
  "signup_form_opened",
  "signup_submitted",
  "signup_verified",
  "welcome_skipped",
  "tour_started",
  "tour_finished",
  "composer_focused",
  "question_blocked",
] as const;

export type ActivationEvent = (typeof ACTIVATION_EVENTS)[number];

export const BLOCK_REASONS = ["guest_limit", "tour"] as const;

export type BlockReason = (typeof BLOCK_REASONS)[number];

const EVENT_SET = new Set<string>(ACTIVATION_EVENTS);
const DEVICE_RE = /^[A-Za-z0-9_-]{8,128}$/;
const BLOCKED_DEVICES = new Set(["unknown", "server-side"]);

export const isActivationEvent = (value: unknown): value is ActivationEvent =>
  typeof value === "string" && EVENT_SET.has(value);

export const isBlockReason = (value: unknown): value is BlockReason =>
  value === "guest_limit" || value === "tour";

/** Browser id stored on guest questions. Rejects placeholders the ask route uses when it has no id. */
export const isActivationDeviceId = (value: unknown): value is string =>
  typeof value === "string" && !BLOCKED_DEVICES.has(value) && DEVICE_RE.test(value);
