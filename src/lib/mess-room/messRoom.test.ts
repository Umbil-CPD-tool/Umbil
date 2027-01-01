import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildMessHandle, getInitials, isValidMessHandle, normalizeMessHandle } from "./handle";
import { resolveVerifiedBadge } from "./badge";
import {
  detectAvatarImageFormat,
  detectPotentialPii,
  messPostCreateSchema,
  messProfileUpsertSchema,
  safeExternalUrl,
} from "./validation";
import { buildAskUmbilPrompt, buildCpdDraftFromMessPost } from "./cpdBridge";
import { parsePaperIdentifier } from "./paperLookup";
import { getWeeklyMessPrompt } from "./prompts";

describe("Mess Room handles & initials", () => {
  it("normalizes clinician names cleanly", () => {
    assert.equal(normalizeMessHandle("Dr. Sarah Patel"), "dr-sarah-patel");
    assert.equal(normalizeMessHandle("  O'Connor ST4!  "), "o-connor-st4");
    assert.equal(isValidMessHandle("dr-sarah-patel"), true);
    assert.equal(isValidMessHandle("-invalid-"), false);
  });

  it("builds deterministic unique-ish handles from name + userId", () => {
    const handle = buildMessHandle("Dr. Alex Chen", "a1b2c3d4-1111-2222-3333-444455556666");
    assert.equal(handle, "dr-alex-chen-a1b2");
    assert.equal(isValidMessHandle(handle), true);
  });

  it("extracts clean initials ignoring honorifics", () => {
    assert.equal(getInitials("Dr. Sarah Patel"), "SP");
    assert.equal(getInitials("Prof James O'Neil"), "JO");
    assert.equal(getInitials("Amina"), "AM");
  });
});

describe("Verified NHS & Academic badge resolution", () => {
  it("awards nhs badge for UK NHS domains", () => {
    assert.equal(resolveVerifiedBadge("j.smith@nhs.net"), "nhs");
    assert.equal(resolveVerifiedBadge("j.smith@doctors.nhs.uk"), "nhs");
    assert.equal(resolveVerifiedBadge("j.smith@ggc.nhs.scot"), "nhs");
    assert.equal(resolveVerifiedBadge("j.smith@wales.nhs.uk"), "nhs");
    assert.equal(resolveVerifiedBadge("j.smith@belfasttrust.hscni.net"), "nhs");
  });

  it("awards academic badge for .ac.uk emails", () => {
    assert.equal(resolveVerifiedBadge("j.doe@gmail.com", "j.doe@ucl.ac.uk"), "academic");
    assert.equal(resolveVerifiedBadge("j.doe@ox.ac.uk"), "academic");
  });

  it("prefers nhs over academic if both exist and returns null for personal domains", () => {
    assert.equal(resolveVerifiedBadge("j.doe@nhs.uk", "j.doe@ucl.ac.uk"), "nhs");
    assert.equal(resolveVerifiedBadge("doctor@gmail.com", null), null);
  });
});

describe("Mess Room validation & PII guardrails", () => {
  it("flags realistic patient identifiers without false-positiving on discussing the NHS", () => {
    assert.deepEqual(
      detectPotentialPii("Thoughts on NHS winter pressures and NICE NG136 hypertension targets?"),
      []
    );
    assert.ok(detectPotentialPii("Patient NHS number 485 777 3456 presented yesterday").length >= 1);
    assert.ok(detectPotentialPii("DOB: 14/05/1978 female with chest pain").length >= 1);
    assert.ok(detectPotentialPii("Contact patient at john.smith@gmail.com").length >= 1);
    assert.ok(detectPotentialPii("Patient lives at SW1A 1AA").length >= 1);
  });

  it("validates real JPEG/PNG/WebP magic bytes and rejects disguised files", () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const jpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const svgBytes = new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'></svg>");
    assert.equal(detectAvatarImageFormat(pngBytes)?.ext, "png");
    assert.equal(detectAvatarImageFormat(jpgBytes)?.ext, "jpg");
    assert.equal(detectAvatarImageFormat(svgBytes), null);
  });

  it("rejects unsafe javascript: URLs and accepts https URLs", () => {
    assert.equal(safeExternalUrl("javascript:alert(1)"), null);
    assert.equal(safeExternalUrl("https://pubmed.ncbi.nlm.nih.gov/12345678/"), "https://pubmed.ncbi.nlm.nih.gov/12345678/");
  });

  it("validates a Journal Club post cleanly", () => {
    const parsed = messPostCreateSchema.safeParse({
      post_type: "journal_club",
      channel: "general-practice",
      title: "SGLT2 inhibitors in HFpEF — practical primary care takeaways",
      body: "Worth discussing how practices are structuring initiation and renal monitoring in primary care.",
      paper_title: "Empagliflozin in Heart Failure with a Preserved Ejection Fraction",
      paper_journal: "NEJM",
      paper_year: 2021,
      paper_url: "https://www.nejm.org/doi/full/10.1056/NEJMoa2107038",
      paper_takeaway: "Reduced cardiovascular death or HF hospitalisation across LVEF subgroups.",
      tags: ["Cardiology", "cardiology", "HFpEF"],
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.deepEqual(parsed.data.tags, ["Cardiology", "HFpEF"]);
    }

    const collabParsed = messPostCreateSchema.safeParse({
      post_type: "collaboration",
      channel: "research-qia",
      title: "Seeking 2 GP trainees for a two-cycle referral QIA",
      body: "Happy to share our baseline audit template and protocol.",
      collab_type: "audit_qia",
      collab_commitment: "2 hrs/week",
    });
    assert.equal(collabParsed.success, true);
  });

  it("validates profile upsert and requires https for ORCID", () => {
    const bad = messProfileUpsertSchema.safeParse({
      display_name: "Dr. Samira Ali",
      orcid_url: "http://orcid.org/0000-0001-2345-6789",
    });
    assert.equal(bad.success, false);

    const good = messProfileUpsertSchema.safeParse({
      display_name: "Dr. Samira Ali",
      grade: "ST4 Cardiology",
      open_to_collaborate: true,
      collaboration_areas: ["Research & Reviews", "QIA & Audit"],
      orcid_url: "https://orcid.org/0000-0001-2345-6789",
    });
    assert.equal(good.success, true);
  });
});

describe("Mess Room → CPD & Ask Umbil bridges", () => {
  const samplePost = {
    title: "Updated NICE NG28 HbA1c targets in older frail adults",
    body: "Great discussion around individualising targets and avoiding hypoglycaemia in care home residents.",
    post_type: "journal_club" as const,
    channel: "general-practice" as const,
    paper_title: "NICE NG28 Type 2 Diabetes Update",
    paper_journal: "NICE",
    paper_year: 2025,
    paper_url: "https://www.nice.org.uk/guidance/ng28",
    paper_takeaway: "Relax HbA1c targets in moderate-to-severe frailty to minimise hypoglycaemia risk.",
    tags: ["Diabetes", "Frailty"],
    author: {
      user_id: "u1",
      handle: "dr-patel",
      display_name: "Dr. Priya Patel",
      grade: "GP Partner",
      specialty: "General Practice",
      workplace_setting: "Primary Care / GP",
      nation: "England",
      institution: null,
      open_to_collaborate: true,
      verified_badge: "nhs" as const,
      avatar_color: "#1fb8cd",
      avatar_url: null,
    },
  };

  it("maps a thread to a structured CPD entry", () => {
    const draft = buildCpdDraftFromMessPost(
      samplePost,
      "Will review frail patients on sulfonylureas during next medication review clinic.",
      20
    );
    assert.match(draft.question, /Mess Room:/);
    assert.match(draft.answer, /NICE NG28/);
    assert.equal(draft.duration, 20);
    assert.ok(draft.tags.includes("Mess Room"));
    assert.ok(draft.tags.includes("Journal Club"));
  });

  it("builds a focused Ask Umbil clinical prompt", () => {
    const prompt = buildAskUmbilPrompt(samplePost);
    assert.match(prompt, /NICE NG28/);
    assert.match(prompt, /UK \/ NICE/);
  });
});

describe("Journal Club DOI / PubMed lookup & Polls", () => {
  it("extracts PMIDs and DOIs from URLs or raw identifiers", () => {
    assert.deepEqual(parsePaperIdentifier("https://pubmed.ncbi.nlm.nih.gov/34449189/"), {
      kind: "pmid",
      id: "34449189",
    });
    assert.deepEqual(parsePaperIdentifier("PMID: 34449189"), {
      kind: "pmid",
      id: "34449189",
    });
    assert.deepEqual(parsePaperIdentifier("https://www.nejm.org/doi/full/10.1056/NEJMoa2107038."), {
      kind: "doi",
      id: "10.1056/NEJMoa2107038",
    });
    assert.equal(parsePaperIdentifier("not a citation"), null);
  });

  it("validates 2–4 option quick clinical polls and rejects 1-option polls", () => {
    const badPoll = messPostCreateSchema.safeParse({
      post_type: "discussion",
      channel: "general-practice",
      title: "Quick poll on BP follow-up",
      body: "Curious how long colleagues leave between starting amlodipine and reviewing BP.",
      poll_options: ["Only 1 option"],
    });
    assert.equal(badPoll.success, false);

    const goodPoll = messPostCreateSchema.safeParse({
      post_type: "discussion",
      channel: "general-practice",
      title: "Quick poll on BP follow-up",
      body: "Curious how long colleagues leave between starting amlodipine and reviewing BP.",
      poll_options: ["2 weeks", "4 weeks", "6–8 weeks"],
    });
    assert.equal(goodPoll.success, true);
  });

  it("returns a rotating weekly prompt", () => {
    const p1 = getWeeklyMessPrompt(new Date("2026-01-05T10:00:00Z"));
    const p2 = getWeeklyMessPrompt(new Date("2026-01-12T10:00:00Z"));
    assert.ok(p1.question.length > 10);
    assert.notEqual(p1.id, p2.id);
  });
});
