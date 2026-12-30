import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildMessHandle, getInitials, isValidMessHandle, normalizeMessHandle } from "./handle";
import { resolveVerifiedBadge } from "./badge";
import {
  detectPotentialPii,
  messPostCreateSchema,
  messProfileUpsertSchema,
  safeExternalUrl,
} from "./validation";
import { buildAskUmbilPrompt, buildCpdDraftFromMessPost } from "./cpdBridge";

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
