import { MESS_AVATAR_COLORS } from "./constants";

const HANDLE_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])?$/;

export const normalizeMessHandle = (raw: string): string => {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/^dr\.?\s+/i, "dr-")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 40)
    .replace(/-+$/g, "");

  return cleaned;
};

export const isValidMessHandle = (value: string): boolean => HANDLE_REGEX.test(value);

export const buildMessHandle = (
  displayName: string | null | undefined,
  userId: string
): string => {
  const suffix = userId.replace(/[^a-z0-9]/gi, "").toLowerCase().slice(0, 4) || "doc1";
  const base = normalizeMessHandle(displayName || "");
  if (base.length >= 3) {
    return `${base.slice(0, 34).replace(/-+$/g, "")}-${suffix}`;
  }
  return `clinician-${suffix}`;
};

export const pickAvatarColor = (seed: string): string => {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return MESS_AVATAR_COLORS[hash % MESS_AVATAR_COLORS.length];
};

export const getInitials = (name: string | null | undefined): string => {
  const cleaned = String(name ?? "")
    .replace(/^(dr|prof|mr|ms|mrs|miss)\.?\s+/i, "")
    .trim();
  if (!cleaned) return "CL";
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};
