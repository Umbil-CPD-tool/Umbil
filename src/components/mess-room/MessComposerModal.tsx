"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, BookOpen, Handshake, Lightbulb, MessageSquare, X } from "lucide-react";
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
  onCreated: (post: MessPostWithAuthor) => void;
};

export function MessComposerModal({
  open,
  onClose,
  defaultType = "discussion",
  defaultChannel = "general-practice",
  onCreated,
}: Props) {
  const [postType, setPostType] = useState<MessPostType>(defaultType);
  const [channel, setChannel] = useState<MessChannelId>(defaultChannel);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [paperTitle, setPaperTitle] = useState("");
  const [paperJournal, setPaperJournal] = useState("");
  const [paperYear, setPaperYear] = useState("");
  const [paperUrl, setPaperUrl] = useState("");
  const [paperTakeaway, setPaperTakeaway] = useState("");
  const [collabType, setCollabType] = useState<MessCollabType>("audit_qia");
  const [collabCommitment, setCollabCommitment] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPostType(defaultType);
    setChannel(defaultChannel);
    setError(null);
  }, [open, defaultType, defaultChannel]);

  if (!open) return null;

  const piiFlags = detectPotentialPii(title, body, paperTakeaway, collabCommitment);

  const resetForm = () => {
    setTitle("");
    setBody("");
    setPaperTitle("");
    setPaperJournal("");
    setPaperYear("");
    setPaperUrl("");
    setPaperTakeaway("");
    setCollabCommitment("");
    setTagsText("");
    setError(null);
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
      onClick={onClose}
    >
      <div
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
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--umbil-muted)] hover:bg-[var(--umbil-hover-bg)] hover:text-[var(--umbil-text)]"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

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
              <div className="text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                Paper / Guideline Citation
              </div>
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
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">
                  Possible identifying detail detected ({piiFlags.join(", ")})
                </p>
                <p className="mt-0.5 opacity-90">{MESS_PII_REMINDER}</p>
              </div>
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
            <button type="button" className="btn btn--outline" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={submitting}>
              {submitting ? "Publishing..." : "Publish to Mess Room"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
