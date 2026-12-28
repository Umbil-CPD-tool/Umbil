export const COOKIE_CONSENT_KEY = "umbil_cookie_consent";
export const COOKIE_CONSENT_EVENT = "umbil-cookie-consent";

export type CookieConsentChoice = "all" | "essential";

export const isCookieConsentChoice = (value: unknown): value is CookieConsentChoice =>
  value === "all" || value === "essential";

export const allowsAnalytics = (choice: string | null | undefined): boolean => choice === "all";

export const readCookieConsent = (): CookieConsentChoice | null => {
  if (typeof window === "undefined") return null;
  const stored = window.localStorage.getItem(COOKIE_CONSENT_KEY);
  return isCookieConsentChoice(stored) ? stored : null;
};

export const writeCookieConsent = (choice: CookieConsentChoice): void => {
  window.localStorage.setItem(COOKIE_CONSENT_KEY, choice);
  window.dispatchEvent(new Event(COOKIE_CONSENT_EVENT));
};
