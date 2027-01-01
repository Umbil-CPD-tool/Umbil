"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  Coffee,
  Handshake,
  Lightbulb,
  Lock,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { getInitials } from "@/lib/mess-room/handle";
import type { VerifiedBadge } from "@/lib/mess-room/types";
import type { MessPostType } from "@/lib/mess-room/constants";

export function MessAvatar({
  name,
  color = "#1fb8cd",
  avatarUrl = null,
  size = "md",
}: {
  name: string;
  color?: string;
  avatarUrl?: string | null;
  size?: "sm" | "md" | "lg";
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const sizeClass =
    size === "sm"
      ? "h-8 w-8 text-xs"
      : size === "lg"
        ? "h-14 w-14 text-lg"
        : "h-10 w-10 text-sm";

  if (avatarUrl && !imgFailed) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        onError={() => setImgFailed(true)}
        className={`${sizeClass} shrink-0 rounded-full border border-[var(--umbil-divider)] object-cover shadow-sm select-none`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white shadow-sm select-none`}
      style={{ backgroundColor: color || "#1fb8cd" }}
      aria-hidden="true"
    >
      {getInitials(name)}
    </div>
  );
}

export function VerifiedBadgePill({ badge }: { badge: VerifiedBadge }) {
  if (!badge) return null;
  if (badge === "nhs") {
    return (
      <span
        title="Verified NHS email domain"
        className="inline-flex items-center gap-1 rounded-full border border-teal-500/30 bg-teal-500/10 px-2 py-0.5 text-[11px] font-semibold text-[var(--umbil-brand-teal)]"
      >
        <ShieldCheck size={12} />
        NHS
      </span>
    );
  }
  return (
    <span
      title="Verified UK Academic (.ac.uk) email domain"
      className="inline-flex items-center gap-1 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-300"
    >
      <ShieldCheck size={12} />
      Academic
    </span>
  );
}

export function PostTypeBadge({ type }: { type: MessPostType }) {
  if (type === "journal_club") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/25 bg-sky-500/10 px-2.5 py-0.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
        <BookOpen size={12} />
        Journal Club
      </span>
    );
  }
  if (type === "collaboration") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
        <Handshake size={12} />
        Collaboration
      </span>
    );
  }
  if (type === "pearl") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
        <Lightbulb size={12} />
        Clinical Pearl
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[var(--umbil-divider)] bg-[var(--umbil-hover-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--umbil-muted)]">
      <MessageSquare size={12} />
      Discussion
    </span>
  );
}

export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 86400 * 7) return `${Math.floor(diffSec / 86400)}d ago`;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function MessLoggedOutGate() {
  return (
    <section className="main-content">
      <div className="mx-auto w-full max-w-4xl px-5 py-12 md:py-16">
        <div className="rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-8 shadow-sm md:p-12">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[var(--umbil-brand-teal)]">
            <Coffee size={14} />
            Umbil Mess Room · Free for Clinicians
          </div>

          <h1 className="mb-4 text-3xl font-extrabold tracking-tight text-[var(--umbil-text)] md:text-5xl">
            The digital doctors&apos; mess.
          </h1>
          <p className="mb-8 max-w-2xl text-lg leading-relaxed text-[var(--umbil-muted)]">
            A calm, clinician-only space inside Umbil to discuss developments in medicine, dissect new
            papers, find academic &amp; QIA collaborators, and make meaningful professional connections —
            without LinkedIn&apos;s self-promotion noise.
          </p>

          <div className="mb-8 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] p-4">
              <div className="mb-2 flex items-center gap-2 font-semibold text-[var(--umbil-text)]">
                <BookOpen size={18} className="text-[var(--umbil-brand-teal)]" />
                Journal Club &amp; Clinical Debates
              </div>
              <p className="text-sm leading-relaxed text-[var(--umbil-muted)]">
                Share trials, NICE updates, and practical pearls — and log peer learning straight to your CPD portfolio.
              </p>
            </div>
            <div className="rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] p-4">
              <div className="mb-2 flex items-center gap-2 font-semibold text-[var(--umbil-text)]">
                <Handshake size={18} className="text-[var(--umbil-brand-teal)]" />
                Academic &amp; QIA Collaborators
              </div>
              <p className="text-sm leading-relaxed text-[var(--umbil-muted)]">
                Post open audit, QIA, systematic review, or teaching calls and connect with clinicians across the UK.
              </p>
            </div>
            <div className="rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] p-4">
              <div className="mb-2 flex items-center gap-2 font-semibold text-[var(--umbil-text)]">
                <Users size={18} className="text-[var(--umbil-brand-teal)]" />
                Signal Over Self-Promotion
              </div>
              <p className="text-sm leading-relaxed text-[var(--umbil-muted)]">
                No vanity follower counts or algorithmic bait. Just credible clinical profiles and mutual connections.
              </p>
            </div>
            <div className="rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] p-4">
              <div className="mb-2 flex items-center gap-2 font-semibold text-[var(--umbil-text)]">
                <Lock size={18} className="text-[var(--umbil-brand-teal)]" />
                Keypad on the Door
              </div>
              <p className="text-sm leading-relaxed text-[var(--umbil-muted)]">
                Signed-in Umbil members only, completely free to access, and never indexed publicly.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/auth?next=%2Fmess-room"
              className="btn btn--primary inline-flex items-center gap-2 px-6 py-3"
            >
              <Sparkles size={16} />
              Sign in or join free
            </Link>
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--umbil-muted)]">
              <CheckCircle2 size={15} className="text-[var(--umbil-brand-teal)]" />
              Ask. Learn. Log. Connect.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
