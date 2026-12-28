import { CHAT_TOOL_IDS, type ChatToolId } from "@/lib/tools/types";

export type LandingToolId =
  | ChatToolId
  | "psq"
  | "msf"
  | "tf"
  | "capture"
  | "new";

const APPRAISAL_TABS = {
  psq: "/psq?tab=psq",
  msf: "/psq?tab=msf",
  tf: "/psq?tab=tf",
} as const;

export const isChatToolId = (value: string): value is ChatToolId =>
  (CHAT_TOOL_IDS as string[]).includes(value);

/** In-app path a signed-in clinician should land on from a marketing CTA. */
export const signedInLandingPath = (toolId: string | null | undefined): string => {
  if (!toolId || toolId === "new") return "/dashboard";
  if (toolId === "capture") return "/capture-learning";
  if (toolId === "psq" || toolId === "msf" || toolId === "tf") return APPRAISAL_TABS[toolId];
  if (isChatToolId(toolId)) return `/dashboard?tool=${toolId}`;
  return "/dashboard";
};

/** Marketing CTA href, preserving the intended tool through sign-in. */
export const landingDestination = (toolId: string | null | undefined, signedIn: boolean): string => {
  const path = signedInLandingPath(toolId);
  if (signedIn) return path;
  return `/auth?next=${encodeURIComponent(path)}`;
};

export type DashboardToolAction =
  | { type: "open-tool"; tool: ChatToolId }
  | { type: "redirect"; href: string }
  | { type: "none" };

/** How /dashboard should honour a ?tool= query value. */
export const dashboardToolAction = (tool: string | null | undefined): DashboardToolAction => {
  if (!tool) return { type: "none" };
  if (isChatToolId(tool)) return { type: "open-tool", tool };
  if (tool === "psq" || tool === "msf" || tool === "tf") {
    return { type: "redirect", href: APPRAISAL_TABS[tool] };
  }
  if (tool === "capture") return { type: "redirect", href: "/capture-learning" };
  return { type: "none" };
};
