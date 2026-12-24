import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  RESEARCH_ABOUT_PARAGRAPHS,
  RESEARCH_ENTRIES,
  RESEARCH_TALKS,
  byMostRecent,
  isJbimaPublicationUrl,
  postMentionsUmbilResearch,
} from "./research";

describe("research catalogue", () => {
  it("keeps a unique id for every publication or presentation", () => {
    const ids = RESEARCH_ENTRIES.map((entry) => entry.id);
    assert.equal(new Set(ids).size, ids.length);
  });

  it("includes the current Umbil research record", () => {
    const venues = RESEARCH_ENTRIES.map((entry) => `${entry.venue} ${entry.year}`);
    assert.ok(venues.includes("Royal College of Physicians, London 2026"));
    assert.ok(venues.includes("Oxford Clinical AI for Healthcare Leaders Conference 2026"));
    assert.ok(venues.includes("European Society for Emergency Medicine (EUSEM) 2026"));
    assert.ok(venues.includes("RCGP Annual Conference, Glasgow 2026"));
    assert.ok(venues.includes("BMJ Future Health Europe 2026"));
    assert.ok(venues.includes("ASME Annual Scholarship Meeting, Birmingham 2026"));
    assert.ok(venues.includes("AI in Health, Imperial College London 2026"));
    assert.ok(venues.includes("RISE-UK 2026"));
    assert.ok(venues.includes("Journal of the British Islamic Medical Association (JBIMA) 2026"));
    assert.ok(venues.includes("Society of Teachers of Family Medicine (STFM) Annual Spring Conference, Chicago 2027"));
  });

  it("links the JBIMA paper to the published article", () => {
    const jbima = RESEARCH_ENTRIES.find((entry) => entry.id === "jbima-2026");
    assert.ok(jbima);
    assert.equal(
      jbima?.links?.[0]?.href,
      "https://jbima.com/article/supporting-international-medical-graduates-through-ai-enabled-clinical-workflow-and-learning-support-in-uk-primary-care/"
    );
    assert.match(jbima?.abstract ?? "", /818 registered clinicians/);
    assert.equal(jbima?.links?.[1]?.label, "LinkedIn");
    assert.equal(isJbimaPublicationUrl(jbima?.links?.[0]?.href ?? ""), true);
    assert.equal(isJbimaPublicationUrl("https://evil.example/jbima.com/article"), false);
    assert.equal(isJbimaPublicationUrl("https://jbima.com.evil.example/article"), false);
  });

  it("links conference presentations to their public record", () => {
    const rcp = RESEARCH_ENTRIES.find((entry) => entry.id === "rcp-london-2026");
    assert.equal(rcp?.links?.[0]?.label, "LinkedIn");
    assert.match(rcp?.links?.[0]?.href ?? "", /linkedin\.com\/posts\//);
    assert.equal(rcp?.photographs?.length, 3);
  });

  it("links Vidhi Saraf's ASME presentation to her post and Paul's presentation post", () => {
    const asme = RESEARCH_ENTRIES.find((entry) => entry.id === "asme-birmingham-2026");
    assert.equal(asme?.venue, "ASME Annual Scholarship Meeting, Birmingham");
    assert.equal(asme?.links?.[0]?.label, "Vidhi Saraf on LinkedIn");
    assert.match(asme?.links?.[0]?.href ?? "", /vidhi-saraf/);
    assert.match(asme?.links?.[1]?.href ?? "", /asme2026-medicaleducation-ai-activity-7478115514041688065/);
    assert.equal(asme?.photographs?.length, 2);
  });

  it("records the RCGP commendation and the BMJ Future Health problem clinic", () => {
    const rcgp = RESEARCH_ENTRIES.find((entry) => entry.id === "rcgp-glasgow-2026");
    const bmj = RESEARCH_ENTRIES.find((entry) => entry.id === "bmj-future-health-2026");
    assert.equal(rcgp?.recognition, "Highly Commended");
    assert.equal(bmj?.authors, "Fadilla Refin.");
    assert.match(bmj?.links?.[0]?.href ?? "", /futurehealth\.bmj\.com/);
  });

  it("lists the newest work first", () => {
    const ordered = byMostRecent(RESEARCH_ENTRIES).map((entry) => entry.id);
    assert.equal(ordered[0], "stfm-chicago-2027");
    assert.equal(ordered[1], "rcp-london-2026");
    assert.ok(ordered.indexOf("rcgp-glasgow-2026") < ordered.indexOf("bmj-future-health-2026"));
    assert.ok(ordered.indexOf("eusem-2026") < ordered.indexOf("oxford-clinical-ai-2026"));
    assert.equal(byMostRecent(RESEARCH_TALKS)[0]?.authors, "Angel Lian.");
    assert.equal(byMostRecent(RESEARCH_TALKS)[0]?.presentation, "Guest speaker");
  });

  it("gives every entry the same shape", () => {
    for (const entry of [...RESEARCH_ENTRIES, ...RESEARCH_TALKS]) {
      assert.ok(entry.date);
      assert.ok(entry.presentation);
      assert.ok(entry.summary);
    }
  });

  it("opens with the agreed research introduction", () => {
    assert.match(RESEARCH_ABOUT_PARAGRAPHS[0], /frontline clinicians, for clinicians/);
    assert.equal(RESEARCH_ABOUT_PARAGRAPHS.length, 3);
  });
});

describe("research blog matching", () => {
  it("recognises newsletters that refer to Umbil research", () => {
    assert.equal(
      postMentionsUmbilResearch({
        title: "Could GLP 1s have a role in mental health?",
        excerpt: "Our work is being presented at EUSEM 2026 in Paris.",
      }),
      true
    );
    assert.equal(
      postMentionsUmbilResearch({
        title: "Could vitamin D protect blood vessels in the brain?",
        excerpt: "A possible link between vitamin D deficiency and brain aneurysms.",
      }),
      false
    );
  });
});

describe("research entry points", () => {
  it("exposes Research from the website footer, app menus, and sitemap", () => {
    const landing = readFileSync(path.resolve("src/components/landing/LandingSections.tsx"), "utf8");
    const webMenu = readFileSync(path.resolve("src/components/MobileNav.tsx"), "utf8");
    const appMenu = readFileSync(path.resolve("apps/mobile/src/components/SideMenu.tsx"), "utf8");
    const sitemap = readFileSync(path.resolve("src/app/sitemap.ts"), "utf8");

    assert.match(landing, /href="\/research"/);
    assert.match(webMenu, /href="\/research"/);
    assert.match(appMenu, /\$\{origin\}\/research/);
    assert.match(sitemap, /\/research/);
  });
});
