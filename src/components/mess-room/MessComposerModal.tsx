"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  BarChart2,
  BookOpen,
  Handshake,
  Lightbulb,
  Loader2,
  MessageSquare,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  MESS_CHANNELS,
  MESS_COLLAB_TYPES,
  MESS_PII_REMINDER,
  MESS_POST_TYPES,
  type MessChannelId,
  type MessCollabType,
  type MessPostType,
} from "@/lib/mess-room/constants";
import { detectPotentialPii } from "@/lib/mess-room/validation";
import { messApi } from "@/lib/mess-room/client";
import type { MessPostWithAuthor } from "@/lib/mess-room/types";

type Props = {
  open: boolean;
  onClose: () => void;
  defaultType?: MessPostType;
  defaultChannel?: MessChannelId;
  defaultTitle?: string;
  onCreated: (post: MessPostWithAuthor) => void;
};

export function MessComposerModal({
  open,
  onClose,
  defaultType = "discussion",
  defaultChannel = "general-practice",
  defaultTitle = "",
  onCreated,
}: Props) {
  const [postType, setPostType] = useState<MessPostType>(defaultType);
  const [channel, setChannel] = useState<MessChannelId>(defaultChannel);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  // Journal Club fields + DOI/PubMed auto-fill
  const [lookupInput, setLookupInput] = useState("");
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupMessage, setLookupMessage] = useState<string | null>(null);
  const [paperTitle, setPaperTitle] = useState("");
  const [paperJournal, setPaperJournal] = useState("");
  const [paperYear, setPaperYear] = useState("");
  const [paperUrl, setPaperUrl] = useState("");
  const [paperTakeaway, setPaperTakeaway] = useState("");

  // Collaboration fields
  const [collabType, setCollabType] = useState<MessCollabType>("audit_qia");
  const [collabCommitment, setCollabCommitment] = useState("");

  // Optional Quick Clinical Poll
  const [pollEnabled, setPollEnabled] = useState(false);
  const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);

  const [tagsText, setTagsText] = useState("");
  const [piiConfirmed, setPiiConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const resetForm = useCallback(() => {
    setTitle("");
    setBody("");
    setLookupInput("");
    setLookupMessage(null);
    setPaperTitle("");
    setPaperJournal("");
    setPaperYear("");
    setPaperUrl("");
    setPaperTakeaway("");
    setCollabCommitment("");
    setPollEnabled(false);
    setPollOptions(["", ""]);
    setTagsText("");
    setPiiConfirmed(false);
    setError(null);
    setConfirmDiscardOpen(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    setPostType(defaultType);
    setChannel(defaultChannel);
    if (defaultTitle) {
      setTitle(defaultTitle);
    }
    setError(null);
    setConfirmDiscardOpen(false);
  }, [open, defaultType, defaultChannel, defaultTitle]);

  const hasUnsavedDraft =
    open &&
    Boolean(
      (title.trim() && title.trim() !== defaultTitle.trim()) ||
        body.trim() ||
        paperTitle.trim() ||
        paperTakeaway.trim() ||
        collabCommitment.trim() ||
        (pollEnabled && pollOptions.some((o) => o.trim()))
    );

  const requestClose = useCallback(() => {
    if (submitting) return;
    if (hasUnsavedDraft) {
      setConfirmDiscardOpen(true);
      dialogRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    resetForm();
    onClose();
  }, [hasUnsavedDraft, onClose, resetForm, submitting]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        requestClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, requestClose]);

  if (!open) return null;

  const piiFlags = detectPotentialPii(
    title,
    body,
    paperTakeaway,
    collabCommitment,
    ...(pollEnabled ? pollOptions : [])
  );

  const handlePaperLookup = async () => {
    if (!lookupInput.trim()) return;
    setLookingUp(true);
    setLookupMessage(null);
    try {
      const result = await messApi.lookupPaper(lookupInput.trim());
      setPaperTitle(result.paper_title);
      if (result.paper_journal) setPaperJournal(result.paper_journal);
      if (result.paper_year) setPaperYear(String(result.paper_year));
      setPaperUrl(result.paper_url);
      if (!title.trim()) {
        setTitle(result.paper_title.slice(0, 140));
      }
      setLookupMessage("Citation filled from PubMed / Crossref.");
    } catch (err) {
      setLookupMessage(err instanceof Error ? err.message : "Lookup unavailable.");
    } finally {
      setLookingUp(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const tags = tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const cleanedPoll = pollEnabled
        ? pollOptions.map((o) => o.trim()).filter(Boolean)
        : null;

      if (pollEnabled && (!cleanedPoll || cleanedPoll.length < 2)) {
        setError("Add at least 2 poll options, or toggle the poll off.");
        setSubmitting(false);
        return;
      }

      const { post } = await messApi.createPost({
        post_type: postType,
        channel,
        title,
        body,
        paper_title: postType === "journal_club" ? paperTitle || null : null,
        paper_journal: postType === "journal_club" ? paperJournal || null : null,
        paper_year: postType === "journal_club" && paperYear ? Number(paperYear) : null,
        paper_url: postType === "journal_club" ? paperUrl || null : null,
        paper_takeaway: postType === "journal_club" ? paperTakeaway || null : null,
        collab_type: postType === "collaboration" ? collabType : null,
        collab_commitment: postType === "collaboration" ? collabCommitment || null : null,
        poll_options: cleanedPoll,
        tags,
      });
      resetForm();
      onCreated(post);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish thread.");
    } finally {
      setSubmitting(false);
    }
  };

  const typeIcon = (id: MessPostType) => {
    if (id === "journal_club") return <BookOpen size={15} />;
    if (id === "collaboration") return <Handshake size={15} />;
    if (id === "pearl") return <Lightbulb size={15} />;
    return <MessageSquare size={15} />;
  };

  const activeTypeInfo = MESS_POST_TYPES.find((t) => t.id === postType);

  return (
    <div
      className="fixed inset-0 z-[220] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={requestClose}
    >
      <div
        ref={dialogRef}
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[var(--umbil-text)]">Start a Mess Room thread</h2>
            <p className="mt-0.5 text-sm text-[var(--umbil-muted)]">
              {activeTypeInfo?.description}
            </p>
          </div>
          <button
            type="button"
            onClick={requestClose}
            className="rounded-lg p-1.5 text-[var(--umbil-muted)] hover:bg-[var(--umbil-hover-bg)] hover:text-[var(--umbil-text)]"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {confirmDiscardOpen && (
          <div
            role="alertdialog"
            aria-label="Discard draft"
            className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle size={17} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="flex-1">
                <p className="text-sm font-bold text-[var(--umbil-text)]">
                  Discard your unfinished thread?
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDiscardOpen(false)}
                    className="btn btn--primary px-3 py-1.5 text-xs"
                  >
                    Keep writing
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resetForm();
                      onClose();
                    }}
                    className="rounded-lg px-3 py-1.5 text-xs font-semibold text-red-500 hover:bg-red-500/10"
                  >
                    Discard draft
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {MESS_POST_TYPES.map((item) => {
              const active = postType === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPostType(item.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all ${
                    active
                      ? "border-[var(--umbil-brand-teal)] bg-teal-500/12 text-[var(--umbil-brand-teal)] shadow-xs"
                      : "border-[var(--umbil-divider)] text-[var(--umbil-muted)] hover:bg-[var(--umbil-hover-bg)] hover:text-[var(--umbil-text)]"
                  }`}
                >
                  {typeIcon(item.id)}
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="form-label" htmlFor="mess-post-title">
                Headline *
              </label>
              <input
                id="mess-post-title"
                className="form-control"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  postType === "journal_club"
                    ? "e.g. STEP-HFpEF trial: how are you approaching GLP-1s in practice?"
                    : postType === "collaboration"
                      ? "e.g. Seeking 2 trainees for a multi-site QIA on discharge summaries"
                      : postType === "pearl"
                        ? "e.g. Quick tip for interpreting borderline BNP in obese patients"
                        : "e.g. How is your team handling the updated NICE asthma guidance?"
                }
                required
                maxLength={180}
              />
            </div>
            <div>
              <label className="form-label" htmlFor="mess-post-channel">
                Room *
              </label>
              <select
                id="mess-post-channel"
                className="w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] px-3 py-2.5 text-sm text-[var(--umbil-text)] focus:border-[var(--umbil-brand-teal)] focus:outline-none"
                value={channel}
                onChange={(e) => setChannel(e.target.value as MessChannelId)}
              >
                {MESS_CHANNELS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {postType === "journal_club" && (
            <div className="space-y-3 rounded-xl border border-sky-500/25 bg-sky-500/5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                  Paper / Guideline Citation
                </div>
                <span className="text-[11px] text-[var(--umbil-muted)]">
                  Paste a PubMed URL, PMID, or DOI to auto-fill
                </span>
              </div>

              <div className="flex gap-2">
                <input
                  className="w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] px-3 py-2 text-xs text-[var(--umbil-text)] placeholder:text-[var(--umbil-muted)] focus:border-[var(--umbil-brand-teal)] focus:outline-none"
                  value={lookupInput}
                  onChange={(e) => setLookupInput(e.target.value)}
                  placeholder="e.g. 10.1056/NEJMoa2107038 or https://pubmed.ncbi.nlm.nih.gov/34449189/"
                />
                <button
                  type="button"
                  onClick={handlePaperLookup}
                  disabled={lookingUp || !lookupInput.trim()}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-sky-500/35 bg-sky-500/12 px-3 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-500/20 disabled:opacity-50 dark:text-sky-300"
                >
                  {lookingUp ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                  Auto-fill
                </button>
              </div>
              {lookupMessage && (
                <p className="text-xs text-sky-700 dark:text-sky-300">{lookupMessage}</p>
              )}

              <input
                className="form-control"
                value={paperTitle}
                onChange={(e) => setPaperTitle(e.target.value)}
                placeholder="Paper or guideline title (e.g. EMPEROR-Preserved / NICE NG245)"
                maxLength={240}
              />
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  className="form-control sm:col-span-2"
                  value={paperJournal}
                  onChange={(e) => setPaperJournal(e.target.value)}
                  placeholder="Journal or body (e.g. BMJ, Lancet, NEJM, NICE)"
                  maxLength={140}
                />
                <input
                  className="form-control"
                  type="number"
                  min={1900}
                  max={2100}
                  value={paperYear}
                  onChange={(e) => setPaperYear(e.target.value)}
                  placeholder="Year (e.g. 2026)"
                />
              </div>
              <input
                className="form-control"
                type="url"
                value={paperUrl}
                onChange={(e) => setPaperUrl(e.target.value)}
                placeholder="PubMed, DOI, or NICE URL (https://...)"
                maxLength={500}
              />
              <textarea
                className="form-control"
                rows={2}
                value={paperTakeaway}
                onChange={(e) => setPaperTakeaway(e.target.value)}
                placeholder="Clinical bottom line — what's the one key takeaway for day-to-day practice?"
                maxLength={600}
              />
            </div>
          )}

          {postType === "collaboration" && (
            <div className="grid gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4 sm:grid-cols-2">
              <div>
                <label className="form-label" htmlFor="mess-collab-type">
                  Collaboration Type
                </label>
                <select
                  id="mess-collab-type"
                  className="w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] px-3 py-2.5 text-sm text-[var(--umbil-text)] focus:border-[var(--umbil-brand-teal)] focus:outline-none"
                  value={collabType}
                  onChange={(e) => setCollabType(e.target.value as MessCollabType)}
                >
                  {MESS_COLLAB_TYPES.map((ct) => (
                    <option key={ct.id} value={ct.id}>
                      {ct.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="form-label" htmlFor="mess-collab-commit">
                  Estimated Commitment (optional)
                </label>
                <input
                  id="mess-collab-commit"
                  className="form-control"
                  value={collabCommitment}
                  onChange={(e) => setCollabCommitment(e.target.value)}
                  placeholder="e.g. ~2 hrs/wk for 6 weeks · remote"
                  maxLength={120}
                />
              </div>
            </div>
          )}

          <div>
            <label className="form-label" htmlFor="mess-post-body">
              Context &amp; Discussion *
            </label>
            <textarea
              id="mess-post-body"
              className="form-control"
              rows={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Share your perspective, methods, or question for colleagues..."
              required
              maxLength={6000}
            />
          </div>

          {/* Optional Quick Clinical Poll */}
          <div className="rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] p-3.5">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <BarChart2 size={16} className="text-[var(--umbil-brand-teal)]" />
                <div>
                  <div className="text-xs font-bold text-[var(--umbil-text)]">
                    Add a quick clinical poll (optional)
                  </div>
                  <div className="text-[11px] text-[var(--umbil-muted)]">
                    Let colleagues weigh in with 1 tap (2–4 choices).
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={pollEnabled}
                onChange={(e) => setPollEnabled(e.target.checked)}
                className="h-4 w-4 accent-[var(--umbil-brand-teal)]"
              />
            </label>

            {pollEnabled && (
              <div className="mt-3 space-y-2">
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      className="w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] px-3 py-2 text-xs text-[var(--umbil-text)] placeholder:text-[var(--umbil-muted)] focus:border-[var(--umbil-brand-teal)] focus:outline-none"
                      value={opt}
                      onChange={(e) => {
                        const next = [...pollOptions];
                        next[idx] = e.target.value;
                        setPollOptions(next);
                      }}
                      placeholder={`Option ${idx + 1}`}
                      maxLength={100}
                    />
                    {pollOptions.length > 2 && (
                      <button
                        type="button"
                        onClick={() => setPollOptions((prev) => prev.filter((_, i) => i !== idx))}
                        className="rounded-lg p-1.5 text-[var(--umbil-muted)] hover:bg-red-500/10 hover:text-red-500"
                        aria-label="Remove option"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
                {pollOptions.length < 4 && (
                  <button
                    type="button"
                    onClick={() => setPollOptions((prev) => [...prev, ""])}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--umbil-brand-teal)] hover:underline"
                  >
                    <Plus size={13} /> Add option
                  </button>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="form-label" htmlFor="mess-post-tags">
              Topic Tags (optional, comma-separated)
            </label>
            <input
              id="mess-post-tags"
              className="form-control"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="e.g. Cardiology, NICE, Primary Care, QIA"
            />
          </div>

          {piiFlags.length > 0 ? (
            <div className="space-y-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-[var(--umbil-text)]">
              <div className="flex items-start gap-2">
                <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-500" />
                <div>
                  <p className="font-semibold">
                    Possible identifying detail detected ({piiFlags.join(", ")})
                  </p>
                  <p className="mt-0.5 text-[var(--umbil-muted)]">{MESS_PII_REMINDER}</p>
                </div>
              </div>
              <label className="flex cursor-pointer items-center gap-2 font-semibold text-[var(--umbil-text)]">
                <input
                  type="checkbox"
                  checked={piiConfirmed}
                  onChange={(e) => setPiiConfirmed(e.target.checked)}
                  className="h-4 w-4 accent-[var(--umbil-brand-teal)]"
                />
                <span>I confirm this post contains zero patient-identifiable information</span>
              </label>
            </div>
          ) : (
            <p className="text-xs text-[var(--umbil-muted)]">{MESS_PII_REMINDER}</p>
          )}

          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-1">
            <button type="button" className="btn btn--outline" onClick={requestClose} disabled={submitting}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn--primary"
              disabled={submitting || (piiFlags.length > 0 && !piiConfirmed)}
            >
              {submitting ? "Publishing..." : "Publish to Mess Room"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
