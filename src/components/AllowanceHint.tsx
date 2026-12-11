"use client";

import { useEffect, useState } from "react";
import { allowanceHint, type AllowanceKind } from "@umbil/shared";
import { supabase } from "@/lib/supabase";

export type AllowanceTransition = {
  offer: "student" | "clinician";
  accessUntil: string;
  endsLabel: string;
};

export type AllowanceSnapshot = {
  unlimited: boolean;
  questions: { used: number; limit: number; remaining: number };
  tools: { used: number; limit: number; remaining: number };
  cpd: { used: number; limit: number; remaining: number };
  transition: AllowanceTransition | null;
};

let snapshot: AllowanceSnapshot | null = null;
let inflight: Promise<AllowanceSnapshot | null> | null = null;

const loadAllowance = async (): Promise<AllowanceSnapshot | null> => {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return null;
  const response = await fetch("/api/usage/allowance", {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) return null;
  return (await response.json()) as AllowanceSnapshot;
};

/** True only when we know the free monthly cap for this action is already used. */
export const allowanceUsedUp = async (kind: AllowanceKind): Promise<boolean> => {
  try {
    const data = snapshot ?? (await loadAllowance());
    if (data) snapshot = data;
    if (!data || data.unlimited || kind === "questions") return false;
    return data[kind].remaining <= 0;
  } catch {
    return false;
  }
};

export const notifyUsageChanged = () => {
  snapshot = null;
  inflight = null;
  window.dispatchEvent(new Event("umbil-usage-changed"));
};

export const useAllowance = () => {
  const [data, setData] = useState<AllowanceSnapshot | null>(snapshot);

  useEffect(() => {
    let active = true;
    const pull = () => {
      const request = inflight ?? loadAllowance();
      inflight = request;
      void request
        .then((next) => {
          if (inflight === request) inflight = null;
          snapshot = next;
          if (active) setData(next);
        })
        .catch(() => {
          if (inflight === request) inflight = null;
        });
    };

    pull();
    const onChange = () => {
      snapshot = null;
      inflight = null;
      pull();
    };
    window.addEventListener("umbil-usage-changed", onChange);
    return () => {
      active = false;
      window.removeEventListener("umbil-usage-changed", onChange);
    };
  }, []);

  return data;
};

type AllowanceHintProps = {
  kind: AllowanceKind;
  align?: "center" | "left";
  onUsedUp?: () => void;
};

export const AllowanceHint = ({ kind, align = "center", onUsedUp }: AllowanceHintProps) => {
  const data = useAllowance();
  if (!data || data.unlimited || kind === "questions") return null;
  const remaining = data[kind].remaining;
  const label = allowanceHint(kind, remaining);
  const alignClass = align === "center" ? "text-center" : "text-left";
  if (remaining <= 0 && onUsedUp) {
    return (
      <button
        type="button"
        onClick={onUsedUp}
        className={`text-xs text-[var(--umbil-brand-teal)] underline ${alignClass}`}
        style={{ marginTop: 8, background: "none", border: "none", padding: 0, cursor: "pointer" }}
      >
        {label} See Pro
      </button>
    );
  }
  return (
    <p
      className={`text-xs text-[var(--umbil-muted)] ${alignClass}`}
      style={{ marginTop: 8, marginBottom: 0 }}
      aria-live="polite"
    >
      {label}
    </p>
  );
};
