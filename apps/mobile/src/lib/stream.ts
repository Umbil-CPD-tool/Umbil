import {
  splitOfficialGuidance,
  TOOL_TAG_REGEX,
  type OfficialGuidanceLink,
} from "@umbil/shared";

export type ChatRole = "user" | "assistant";

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  toolId?: string;
  action?: "capture_learning";
  question?: string;
  guidance?: OfficialGuidanceLink[];
};

export type StreamPrefix = {
  toolId?: string;
  action?: "capture_learning";
  content: string;
  guidance?: OfficialGuidanceLink[];
};

const ACTION_TAG_RE = /^\[\[ACTION:capture_learning\]\]\s*/;

/** Matches the website chat buffer: enough for smooth typing, not a re-render per byte. */
export const STREAM_UI_INTERVAL_MS = 32;

export const parseStreamPrefix = (text: string): StreamPrefix => {
  if (text.startsWith("[[") && text.length < 64 && !text.includes("]]")) {
    return { content: text };
  }

  const actionMatch = text.match(ACTION_TAG_RE);
  if (actionMatch) {
    return {
      action: "capture_learning",
      content: text.replace(ACTION_TAG_RE, "").replace(/^\n+/, ""),
    };
  }

  const match = text.match(TOOL_TAG_REGEX);
  if (match) {
    return {
      toolId: match[1],
      content: text.replace(TOOL_TAG_REGEX, "").replace(/^\n+/, ""),
    };
  }

  const parsed = splitOfficialGuidance(text);
  return {
    content: parsed.content,
    guidance: parsed.guidance,
  };
};

export const parseToolPrefix = (text: string): StreamPrefix =>
  parseStreamPrefix(text);

type StreamOptions = {
  /** Minimum time between onChunk calls while bytes are still arriving. Final text always flushes. */
  minIntervalMs?: number;
};

export const readTextStream = async (
  response: {
    body?: ReadableStream<Uint8Array> | null;
    text?: () => Promise<string>;
  },
  onChunk: (fullText: string) => void,
  options: StreamOptions = {}
): Promise<string> => {
  const minIntervalMs = options.minIntervalMs ?? STREAM_UI_INTERVAL_MS;

  if (!response.body) {
    const text = (await response.text?.()) ?? "";
    onChunk(text);
    return text;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let full = "";
  let lastEmit = 0;
  let pending: string | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const clearTimer = () => {
    if (!timer) return;
    clearTimeout(timer);
    timer = null;
  };

  const emit = (text: string, force = false) => {
    const now = Date.now();
    if (!force && now - lastEmit < minIntervalMs) {
      pending = text;
      if (!timer) {
        timer = setTimeout(() => {
          timer = null;
          if (pending != null) {
            const next = pending;
            pending = null;
            lastEmit = Date.now();
            onChunk(next);
          }
        }, minIntervalMs - (now - lastEmit));
      }
      return;
    }
    clearTimer();
    pending = null;
    lastEmit = now;
    onChunk(text);
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    full += decoder.decode(value, { stream: true });
    emit(full);
  }

  full += decoder.decode();
  clearTimer();
  onChunk(full);
  return full;
};
