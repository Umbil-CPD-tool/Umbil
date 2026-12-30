"use client";

import { useEffect, useState } from "react";
import { X, Handshake, ShieldCheck } from "lucide-react";
import { UK_NATIONS, WORKPLACE_SETTINGS } from "@/lib/clinicalProfile";
import { MESS_AVATAR_COLORS, MESS_COLLAB_AREAS } from "@/lib/mess-room/constants";
import { normalizeMessHandle } from "@/lib/mess-room/handle";
import { messApi } from "@/lib/mess-room/client";
import type { MessProfile, MessProfileBootstrap } from "@/lib/mess-room/types";
import { MessAvatar, VerifiedBadgePill } from "./MessShared";

type Props = {
  open: boolean;
  onClose: () => void;
  existingProfile: MessProfile | null;
  bootstrap: MessProfileBootstrap | null;
  onSaved: (profile: MessProfile) => void;
};

export function MessProfileSetupModal({
  open,
  onClose,
  existingProfile,
  bootstrap,
  onSaved,
}: Props) {
  const [displayName, setDisplayName] = useState("");
  const [handle, setHandle] = useState("");
  const [grade, setGrade] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [workplace, setWorkplace] = useState("");
  const [nation, setNation] = useState("");
  const [institution, setInstitution] = useState("");
  const [bio, setBio] = useState("");
  const [interestsText, setInterestsText] = useState("");
  const [openToCollaborate, setOpenToCollaborate] = useState(true);
  const [collabAreas, setCollabAreas] = useState<string[]>([]);
  const [orcidUrl, setOrcidUrl] = useState("");
  const [scholarUrl, setScholarUrl] = useState("");
  const [avatarColor, setAvatarColor] = useState<string>(MESS_AVATAR_COLORS[0]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (existingProfile) {
      setDisplayName(existingProfile.display_name);
      setHandle(existingProfile.handle);
      setGrade(existingProfile.grade ?? "");
      setSpecialty(existingProfile.specialty ?? "");
      setWorkplace(existingProfile.workplace_setting ?? "");
      setNation(existingProfile.nation ?? "");
      setInstitution(existingProfile.institution ?? "");
      setBio(existingProfile.bio ?? "");
      setInterestsText((existingProfile.interests ?? []).join(", "));
      setOpenToCollaborate(existingProfile.open_to_collaborate);
      setCollabAreas(existingProfile.collaboration_areas ?? []);
      setOrcidUrl(existingProfile.orcid_url ?? "");
      setScholarUrl(existingProfile.scholar_url ?? "");
      setAvatarColor(existingProfile.avatar_color || MESS_AVATAR_COLORS[0]);
    } else if (bootstrap) {
      setDisplayName(bootstrap.display_name);
      setHandle(bootstrap.handle);
      setGrade(bootstrap.grade);
      setSpecialty(bootstrap.specialty);
      setWorkplace(bootstrap.workplace_setting);
      setNation(bootstrap.nation);
      setInstitution("");
      setBio("");
      setInterestsText("");
      setOpenToCollaborate(true);
      setCollabAreas([]);
      setOrcidUrl("");
      setScholarUrl("");
      setAvatarColor(bootstrap.avatar_color || MESS_AVATAR_COLORS[0]);
    }
    setError(null);
  }, [open, existingProfile, bootstrap]);

  if (!open) return null;

  const badge = existingProfile?.verified_badge ?? bootstrap?.verified_badge ?? null;

  const toggleArea = (area: string) => {
    setCollabAreas((prev) =>
      prev.includes(area) ? prev.filter((item) => item !== area) : [...prev, area]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const interests = interestsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const { profile } = await messApi.saveProfile({
        display_name: displayName,
        handle: handle ? normalizeMessHandle(handle) : undefined,
        grade: grade || null,
        specialty: specialty || null,
        workplace_setting: workplace || null,
        nation: nation || null,
        institution: institution || null,
        bio: bio || null,
        interests,
        open_to_collaborate: openToCollaborate,
        collaboration_areas: openToCollaborate ? collabAreas : [],
        orcid_url: orcidUrl || null,
        scholar_url: scholarUrl || null,
        avatar_color: avatarColor,
      });
      onSaved(profile);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[220] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[var(--umbil-text)]">
              {existingProfile ? "Edit your Mess Profile" : "Join the Umbil Mess Room"}
            </h2>
            <p className="mt-1 text-sm text-[var(--umbil-muted)]">
              Only the fields below are visible inside the Mess Room. Your email &amp; clinical AI memory stay private.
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
          <div className="flex items-center gap-4 rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] p-3.5">
            <MessAvatar name={displayName || "Clinician"} color={avatarColor} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-[var(--umbil-text)]">
                  {displayName || "Your Name"}
                </span>
                <VerifiedBadgePill badge={badge} />
              </div>
              <p className="text-xs text-[var(--umbil-muted)]">
                @{handle || "your-handle"}
                {grade ? ` · ${grade}` : ""}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {MESS_AVATAR_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setAvatarColor(c)}
                    className={`h-5 w-5 rounded-full transition-transform ${
                      avatarColor === c ? "scale-110 ring-2 ring-[var(--umbil-text)] ring-offset-2 ring-offset-[var(--umbil-bg)]" : ""
                    }`}
                    style={{ backgroundColor: c }}
                    aria-label={`Choose colour ${c}`}
                  />
                ))}
              </div>
            </div>
          </div>

          {badge && (
            <div className="flex items-center gap-2 rounded-lg border border-teal-500/25 bg-teal-500/10 px-3 py-2 text-xs text-[var(--umbil-text)]">
              <ShieldCheck size={15} className="shrink-0 text-[var(--umbil-brand-teal)]" />
              <span>
                Your verified <strong>{badge === "nhs" ? "NHS" : "Academic (.ac.uk)"}</strong> badge is automatically applied from your Umbil account without revealing your email.
              </span>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="form-label" htmlFor="mess-display-name">
                Display Name *
              </label>
              <input
                id="mess-display-name"
                className="form-control"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Dr. Priya Patel"
                required
                maxLength={80}
              />
            </div>
            <div>
              <label className="form-label" htmlFor="mess-handle">
                Profile Handle
              </label>
              <input
                id="mess-handle"
                className="form-control"
                value={handle}
                onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                placeholder="dr-priya-patel"
                maxLength={40}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="form-label" htmlFor="mess-grade">
                Role / Grade
              </label>
              <input
                id="mess-grade"
                className="form-control"
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                placeholder="e.g. ST4 Cardiology, GP Partner, FY2"
                maxLength={80}
              />
            </div>
            <div>
              <label className="form-label" htmlFor="mess-specialty">
                Specialty / Field
              </label>
              <input
                id="mess-specialty"
                className="form-control"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                placeholder="e.g. General Practice, Acute Medicine"
                maxLength={80}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="form-label" htmlFor="mess-nation">
                UK Nation / Region
              </label>
              <select
                id="mess-nation"
                className="w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] px-3 py-2.5 text-sm text-[var(--umbil-text)] focus:border-[var(--umbil-brand-teal)] focus:outline-none"
                value={nation}
                onChange={(e) => setNation(e.target.value)}
              >
                <option value="">Select nation (optional)</option>
                {UK_NATIONS.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="mess-workplace">
                Workplace Setting
              </label>
              <select
                id="mess-workplace"
                className="w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] px-3 py-2.5 text-sm text-[var(--umbil-text)] focus:border-[var(--umbil-brand-teal)] focus:outline-none"
                value={workplace}
                onChange={(e) => setWorkplace(e.target.value)}
              >
                <option value="">Select setting (optional)</option>
                {WORKPLACE_SETTINGS.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="form-label" htmlFor="mess-institution">
              Trust, Practice, or University (optional)
            </label>
            <input
              id="mess-institution"
              className="form-control"
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="e.g. Guy's & St Thomas' / University of Manchester"
              maxLength={120}
            />
          </div>

          <div>
            <label className="form-label" htmlFor="mess-bio">
              Short Bio — what you&apos;re working on or interested in
            </label>
            <textarea
              id="mess-bio"
              className="form-control"
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Keep it real — e.g. GP registrar interested in preventive cardiology, clinical AI, and pragmatic QIAs."
              maxLength={320}
            />
            <p className="mt-1 text-right text-xs text-[var(--umbil-muted)]">{bio.length}/320</p>
          </div>

          <div>
            <label className="form-label" htmlFor="mess-interests">
              Clinical &amp; Academic Interests (comma-separated, up to 8)
            </label>
            <input
              id="mess-interests"
              className="form-control"
              value={interestsText}
              onChange={(e) => setInterestsText(e.target.value)}
              placeholder="Heart failure, Medical Education, QIA, Systematic Reviews"
            />
          </div>

          <div className="rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] p-4">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Handshake size={18} className="text-[var(--umbil-brand-teal)]" />
                <div>
                  <div className="text-sm font-semibold text-[var(--umbil-text)]">
                    Open to collaborate
                  </div>
                  <div className="text-xs text-[var(--umbil-muted)]">
                    Highlight your profile for research, audit/QIA, or teaching collaborations.
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={openToCollaborate}
                onChange={(e) => setOpenToCollaborate(e.target.checked)}
                className="h-4 w-4 accent-[var(--umbil-brand-teal)]"
              />
            </label>

            {openToCollaborate && (
              <div className="mt-3 flex flex-wrap gap-2">
                {MESS_COLLAB_AREAS.map((area) => {
                  const active = collabAreas.includes(area);
                  return (
                    <button
                      key={area}
                      type="button"
                      onClick={() => toggleArea(area)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        active
                          ? "border-[var(--umbil-brand-teal)] bg-teal-500/15 text-[var(--umbil-brand-teal)]"
                          : "border-[var(--umbil-divider)] text-[var(--umbil-muted)] hover:border-[var(--umbil-brand-teal)]"
                      }`}
                    >
                      {area}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="form-label" htmlFor="mess-orcid">
                ORCID URL (optional)
              </label>
              <input
                id="mess-orcid"
                type="url"
                className="form-control"
                value={orcidUrl}
                onChange={(e) => setOrcidUrl(e.target.value)}
                placeholder="https://orcid.org/0000-..."
              />
            </div>
            <div>
              <label className="form-label" htmlFor="mess-scholar">
                Google Scholar / PubMed URL (optional)
              </label>
              <input
                id="mess-scholar"
                type="url"
                className="form-control"
                value={scholarUrl}
                onChange={(e) => setScholarUrl(e.target.value)}
                placeholder="https://scholar.google.com/..."
              />
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button type="button" className="btn btn--outline" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={saving}>
              {saving ? "Saving..." : existingProfile ? "Save Changes" : "Enter the Mess Room"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
