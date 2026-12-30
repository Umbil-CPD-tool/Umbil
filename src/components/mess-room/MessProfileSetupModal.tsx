"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Camera, Handshake, Loader2, ShieldCheck, Trash2, X } from "lucide-react";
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

type FormSnapshot = {
  displayName: string;
  handle: string;
  grade: string;
  specialty: string;
  workplace: string;
  nation: string;
  institution: string;
  bio: string;
  interestsText: string;
  openToCollaborate: boolean;
  collabAreasKey: string;
  orcidUrl: string;
  scholarUrl: string;
  avatarColor: string;
  avatarUrl: string;
};

const serializeSnapshot = (s: FormSnapshot) => JSON.stringify(s);

/**
 * Center-crops and downscales a selected photo to 256x256 JPEG/WebP on canvas,
 * stripping EXIF metadata automatically and keeping avatar uploads crisp & lightweight.
 */
async function prepareAvatarBlob(file: File): Promise<{ blob: Blob; filename: string }> {
  const bitmap = await createImageBitmap(file);
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable.");

  const minSide = Math.min(bitmap.width, bitmap.height);
  const sx = Math.floor((bitmap.width - minSide) / 2);
  const sy = Math.floor((bitmap.height - minSide) / 2);
  ctx.drawImage(bitmap, sx, sy, minSide, minSide, 0, 0, size, size);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/webp", 0.86)
  );
  if (blob) return { blob, filename: "avatar.webp" };

  const jpegBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/jpeg", 0.88)
  );
  if (!jpegBlob) throw new Error("Could not process image.");
  return { blob: jpegBlob, filename: "avatar.jpg" };
}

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
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [charterAccepted, setCharterAccepted] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  const initialSnapshotRef = useRef<string>("");
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    let init: FormSnapshot;
    if (existingProfile) {
      const areas = existingProfile.collaboration_areas ?? [];
      init = {
        displayName: existingProfile.display_name,
        handle: existingProfile.handle,
        grade: existingProfile.grade ?? "",
        specialty: existingProfile.specialty ?? "",
        workplace: existingProfile.workplace_setting ?? "",
        nation: existingProfile.nation ?? "",
        institution: existingProfile.institution ?? "",
        bio: existingProfile.bio ?? "",
        interestsText: (existingProfile.interests ?? []).join(", "),
        openToCollaborate: existingProfile.open_to_collaborate,
        collabAreasKey: [...areas].sort().join("|"),
        orcidUrl: existingProfile.orcid_url ?? "",
        scholarUrl: existingProfile.scholar_url ?? "",
        avatarColor: existingProfile.avatar_color || MESS_AVATAR_COLORS[0],
        avatarUrl: existingProfile.avatar_url ?? "",
      };
      setCollabAreas(areas);
      setCharterAccepted(Boolean(existingProfile.charter_accepted_at) || true);
    } else if (bootstrap) {
      init = {
        displayName: bootstrap.display_name,
        handle: bootstrap.handle,
        grade: bootstrap.grade,
        specialty: bootstrap.specialty,
        workplace: bootstrap.workplace_setting,
        nation: bootstrap.nation,
        institution: "",
        bio: "",
        interestsText: "",
        openToCollaborate: true,
        collabAreasKey: "",
        orcidUrl: "",
        scholarUrl: "",
        avatarColor: bootstrap.avatar_color || MESS_AVATAR_COLORS[0],
        avatarUrl: "",
      };
      setCollabAreas([]);
      setCharterAccepted(false);
    } else {
      init = {
        displayName: "",
        handle: "",
        grade: "",
        specialty: "",
        workplace: "",
        nation: "",
        institution: "",
        bio: "",
        interestsText: "",
        openToCollaborate: true,
        collabAreasKey: "",
        orcidUrl: "",
        scholarUrl: "",
        avatarColor: MESS_AVATAR_COLORS[0],
        avatarUrl: "",
      };
      setCollabAreas([]);
      setCharterAccepted(false);
    }

    setDisplayName(init.displayName);
    setHandle(init.handle);
    setGrade(init.grade);
    setSpecialty(init.specialty);
    setWorkplace(init.workplace);
    setNation(init.nation);
    setInstitution(init.institution);
    setBio(init.bio);
    setInterestsText(init.interestsText);
    setOpenToCollaborate(init.openToCollaborate);
    setOrcidUrl(init.orcidUrl);
    setScholarUrl(init.scholarUrl);
    setAvatarColor(init.avatarColor);
    setAvatarUrl(init.avatarUrl || null);
    setError(null);
    setConfirmDiscardOpen(false);
    initialSnapshotRef.current = serializeSnapshot(init);
  }, [open, existingProfile, bootstrap]);

  const currentSnapshot = useMemo(
    () =>
      serializeSnapshot({
        displayName,
        handle,
        grade,
        specialty,
        workplace,
        nation,
        institution,
        bio,
        interestsText,
        openToCollaborate,
        collabAreasKey: [...collabAreas].sort().join("|"),
        orcidUrl,
        scholarUrl,
        avatarColor,
        avatarUrl: avatarUrl ?? "",
      }),
    [
      displayName,
      handle,
      grade,
      specialty,
      workplace,
      nation,
      institution,
      bio,
      interestsText,
      openToCollaborate,
      collabAreas,
      orcidUrl,
      scholarUrl,
      avatarColor,
      avatarUrl,
    ]
  );

  const isDirty = open && initialSnapshotRef.current !== "" && currentSnapshot !== initialSnapshotRef.current;

  const requestClose = useCallback(() => {
    if (saving) return;
    if (isDirty) {
      setConfirmDiscardOpen(true);
      dialogRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    onClose();
  }, [isDirty, onClose, saving]);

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

  const badge = existingProfile?.verified_badge ?? bootstrap?.verified_badge ?? null;

  const toggleArea = (area: string) => {
    setCollabAreas((prev) =>
      prev.includes(area) ? prev.filter((item) => item !== area) : [...prev, area]
    );
  };

  const handlePhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Please choose a JPEG, PNG, or WebP photo.");
      return;
    }
    setUploadingPhoto(true);
    setError(null);
    try {
      const { blob, filename } = await prepareAvatarBlob(file);
      const { avatar_url } = await messApi.uploadAvatar(blob, filename);
      setAvatarUrl(avatar_url);
      if (existingProfile) {
        onSaved({ ...existingProfile, avatar_url });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload profile photo.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    setUploadingPhoto(true);
    setError(null);
    try {
      await messApi.removeAvatar();
      setAvatarUrl(null);
      if (existingProfile) {
        onSaved({ ...existingProfile, avatar_url: null });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove photo.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const saveProfile = async () => {
    if (!existingProfile && !charterAccepted) {
      setError("Please accept the Mess Room Clinical Charter before joining.");
      return;
    }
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
        avatar_url: avatarUrl,
        accept_charter: charterAccepted,
      });
      setConfirmDiscardOpen(false);
      onSaved(profile);
      onClose();
    } catch (err) {
      setConfirmDiscardOpen(false);
      setError(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveProfile();
  };

  return (
    <div
      className="fixed inset-0 z-[220] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={requestClose}
    >
      <div
        ref={dialogRef}
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-[var(--umbil-text)]">
                {existingProfile ? "Edit your Mess Profile" : "Join the Umbil Mess Room"}
              </h2>
              {isDirty && (
                <span className="rounded-full border border-amber-500/35 bg-amber-500/12 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  Unsaved changes
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-[var(--umbil-muted)]">
              Only the fields below are visible inside the Mess Room. Your email &amp; clinical AI memory stay private.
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

        {/* Unsaved Changes Guard Banner */}
        {confirmDiscardOpen && (
          <div
            role="alertdialog"
            aria-label="Unsaved changes"
            className="mb-5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle size={18} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-[var(--umbil-text)]">
                  Save your changes before leaving?
                </p>
                <p className="mt-0.5 text-xs text-[var(--umbil-muted)]">
                  You&apos;ve edited your Mess Profile. Save now so your updates aren&apos;t lost.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={saveProfile}
                    disabled={saving}
                    className="btn btn--primary px-3.5 py-1.5 text-xs"
                  >
                    {saving ? "Saving..." : "Save changes"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDiscardOpen(false)}
                    disabled={saving}
                    className="btn btn--outline px-3.5 py-1.5 text-xs"
                  >
                    Keep editing
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDiscardOpen(false);
                      onClose();
                    }}
                    disabled={saving}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-500 hover:bg-red-500/10"
                  >
                    Discard changes
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center gap-4 rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] p-3.5">
            <div className="relative shrink-0">
              <MessAvatar
                name={displayName || "Clinician"}
                color={avatarColor}
                avatarUrl={avatarUrl}
                size="lg"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingPhoto}
                title="Upload profile photo"
                aria-label="Upload profile photo"
                className="absolute -right-1 -bottom-1 flex h-6 w-6 items-center justify-center rounded-full border border-[var(--umbil-surface)] bg-[var(--umbil-brand-teal)] text-white shadow-sm transition-transform hover:scale-105 disabled:opacity-60"
              >
                {uploadingPhoto ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Camera size={12} />
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoSelected}
                className="hidden"
              />
            </div>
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
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingPhoto}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--umbil-text)] hover:border-[var(--umbil-brand-teal)] hover:text-[var(--umbil-brand-teal)]"
                >
                  <Camera size={11} />
                  {avatarUrl ? "Change photo" : "Upload photo"}
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    disabled={uploadingPhoto}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[var(--umbil-muted)] hover:bg-red-500/10 hover:text-red-500"
                  >
                    <Trash2 size={11} />
                    Remove
                  </button>
                )}
              </div>
              {!avatarUrl && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {MESS_AVATAR_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setAvatarColor(c)}
                      className={`h-4 w-4 rounded-full transition-transform ${
                        avatarColor === c ? "scale-110 ring-2 ring-[var(--umbil-text)] ring-offset-2 ring-offset-[var(--umbil-bg)]" : ""
                      }`}
                      style={{ backgroundColor: c }}
                      aria-label={`Choose colour ${c}`}
                    />
                  ))}
                </div>
              )}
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

          {!existingProfile && (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] p-3.5 text-xs leading-relaxed text-[var(--umbil-muted)]">
              <input
                type="checkbox"
                checked={charterAccepted}
                onChange={(e) => setCharterAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--umbil-brand-teal)]"
                required
              />
              <span>
                <strong className="text-[var(--umbil-text)]">Mess Room Charter:</strong> I agree to keep all posts and messages free of patient-identifiable data, uphold collegial clinical standards, and avoid unsolicited commercial promotion.
              </span>
            </label>
          )}

          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button type="button" className="btn btn--outline" onClick={requestClose} disabled={saving}>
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
