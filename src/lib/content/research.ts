/**
 * How to add a new publication, conference, or talk
 *
 * 1. Put the pictures in public/research/. A folder named after the presenter is fine.
 *    Use the original photo, not a LinkedIn screenshot.
 * 2. Add an entry to RESEARCH_ENTRIES, or to RESEARCH_TALKS if it is a guest talk
 *    rather than a conference abstract or paper.
 * 3. Give it a unique id, the venue, the year, and a date such as "2026-11-23".
 *    The page sorts by date, newest first.
 * 4. Fill in titles, authors, presentation (for example "Oral presentation"),
 *    and one short summary sentence.
 * 5. Add recognition only for an award or acceptance, such as "Highly Commended".
 * 6. Point photographs and posters at the files, for example
 *    src: "/research/Brayden Ng/1795452052014.jpg"
 *    photographs are people and the room. posters are slides, posters, and title cards.
 * 7. Add links for the journal, conference programme, or LinkedIn post.
 * 8. If a blog or newsletter mentions the work, add its slug to relatedBlogSlugs.
 *    The clinical blogs section also picks up posts that mention Umbil research.
 * 9. Check /research locally before publishing.
 */
export type ResearchMedia = {
  src: string;
  alt: string;
  caption?: string;
};

export type ResearchLink = {
  label: string;
  href: string;
};

export type ResearchEntry = {
  id: string;
  venue: string;
  year: string;
  titles: string[];
  authors?: string;
  recognition?: string;
  presentation: string;
  /** ISO date used to order the page, newest first. */
  date: string;
  summary: string;
  note?: string;
  abstract?: string;
  posters?: ResearchMedia[];
  photographs?: ResearchMedia[];
  links?: ResearchLink[];
  relatedBlogSlugs?: string[];
};

export const RESEARCH_CONTACT_EMAIL = "support@umbil.co.uk";

/** Newsletters that discuss Umbil research later in the body, past the preview. */
export const RESEARCH_BLOG_SLUGS = ["could-glp-1s-have-a-role-in-mental-health-2026-08-31"] as const;

export const RESEARCH_ABOUT_PARAGRAPHS = [
  "Umbil is being built by frontline clinicians, for clinicians. Our ambitions extend beyond developing a commercial product.",
  "We are committed to exploring the role of artificial intelligence in clinical practice, medical education and professional development, critically evaluating its benefits, limitations and wider implications for healthcare.",
  "Research is central to what we are building. We collaborate with medical students, doctors and other healthcare professionals, sharing our findings through academic publications and national and international conferences.",
] as const;

export const RESEARCH_ENTRIES: ResearchEntry[] = [
  {
    id: "rcp-london-2026",
    venue: "Royal College of Physicians, London",
    year: "2026",
    date: "2026-11-23",
    titles: ["Beyond the Chatbot: Real-World Use of a Clinician-Designed AI Clinical Workflow Companion."],
    authors: "Brayden Ng, Paul McNamara.",
    presentation: "Poster presentation",
    summary: "A look at how clinicians actually use a tool built for the working day, rather than a general chatbot.",
    photographs: [
      {
        src: "/research/Brayden Ng/1795452052014.jpg",
        alt: "Brayden Ng beside the Royal College of Physicians poster, Beyond the Chatbot.",
        caption: "Brayden Ng with the poster at the Royal College of Physicians, London.",
      },
      {
        src: "/research/Brayden Ng/1795452052063.jpg",
        alt: "Brayden Ng presenting the Beyond the Chatbot poster.",
        caption: "Presenting the poster.",
      },
      {
        src: "/research/Brayden Ng/1795452052278.jpg",
        alt: "Brayden Ng in front of the Royal College of Physicians session screen.",
        caption: "Session screen at the Royal College of Physicians.",
      },
    ],
    links: [
      {
        label: "LinkedIn",
        href: "https://www.linkedin.com/posts/paul-mcnamara-210605126_umbil-clinicalai-medicalresearch-activity-7530671731636789248-F0Nt",
      },
    ],
  },
  {
    id: "oxford-clinical-ai-2026",
    venue: "Oxford Clinical AI for Healthcare Leaders Conference",
    year: "2026",
    date: "2026-06-25",
    titles: ["From Friction to Flow: Supporting IMGs with AI in UK Primary Care."],
    authors: "Iona Kelly, Paul McNamara.",
    presentation: "Oral presentation",
    recognition: "Second place",
    summary: "Award-winning work on how AI can support international medical graduates finding their feet in UK primary care.",
    posters: [
      {
        src: "/research/Iona Kelly/1782407701298.jpg",
        alt: "Cover of the Oxford Clinical AI for Healthcare Leaders Summer 2026 conference programme.",
        caption: "Conference programme, Summer 2026.",
      },
    ],
    photographs: [
      {
        src: "/research/Iona Kelly/1782407701576.jpg",
        alt: "Iona Kelly at the Oxford Clinical AI for Healthcare Leaders Conference.",
        caption: "Iona Kelly at the conference.",
      },
    ],
    links: [
      {
        label: "LinkedIn",
        href: "https://www.linkedin.com/posts/paul-mcnamara-210605126_umbil-medicaleducation-artificialintelligence-activity-7475959761713270784-BuVb",
      },
    ],
    relatedBlogSlugs: ["can-a-mushroom-help-someone-with-dementia-speak-again-2026-06-29"],
  },
  {
    id: "eusem-2026",
    venue: "European Society for Emergency Medicine (EUSEM)",
    year: "2026",
    date: "2026-09-27",
    titles: [
      "Early Evaluation of the Feasibility of an AI Supported Clinical Workflow Tool in Real World Clinical Practice.",
    ],
    authors: "Nabihah Afzal, Paul McNamara.",
    presentation: "ePoster and short talk",
    summary: "An early test of whether an AI workflow tool can earn its place in real emergency practice.",
    photographs: [
      {
        src: "/research/Nabihah Afzal/1790685447633.jpg",
        alt: "Nabihah Afzal beside the EUSEM 2026 Umbil poster.",
        caption: "Nabihah Afzal with the e-poster at EUSEM 2026.",
      },
    ],
    links: [
      {
        label: "LinkedIn",
        href: "https://www.linkedin.com/posts/paul-mcnamara-210605126_eusem2026-medicaleducation-clinicalai-activity-7510679139117355008-UCVE",
      },
    ],
  },
  {
    id: "rcgp-glasgow-2026",
    venue: "RCGP Annual Conference, Glasgow",
    year: "2026",
    date: "2026-10-30",
    titles: [
      "Innovation at the Deep End: Early Feasibility Evaluation of an AI Enabled Clinical Workflow Optimisation Approach in UK General Practice.",
    ],
    authors: "Vidhi Saraf, Paul McNamara.",
    recognition: "Highly Commended",
    presentation: "Oral presentation and ePoster",
    summary: "Early work from Deep End general practice in Glasgow, Highly Commended in the Innovation category.",
    posters: [
      {
        src: "/research/Fadilla Refin/1793296182448.jpg",
        alt: "RCGP 2026 title slide, Early Feasibility Evaluation of an AI-Enabled Clinical Workflow Optimisation Approach in UK General Practice, by Vidhi Saraf and Paul McNamara.",
        caption: "Innovation at the Deep End, RCGP Annual Conference 2026.",
      },
    ],
    links: [
      { label: "Conference programme", href: "https://www.rcgpac.org.uk/programme" },
      {
        label: "LinkedIn",
        href: "https://www.linkedin.com/posts/paul-mcnamara-210605126_from-glasgow-to-the-international-stage-activity-7521629359204540417-HDtH",
      },
    ],
    relatedBlogSlugs: ["youre-probably-missing-this-cancer-pathway-2026-04-20"],
  },
  {
    id: "bmj-future-health-2026",
    venue: "BMJ Future Health Europe",
    year: "2026",
    date: "2026-10-29",
    titles: ["Beyond AI Assistants: The Case for a Clinical Workflow Companion."],
    authors: "Fadilla Refin.",
    presentation: "Problem clinic",
    summary: "Fadilla Refin made the case for a clinical workflow companion, in a room of people shaping the future of care.",
    photographs: [
      {
        src: "/research/Fadilla Refin/1793296182525.jpg",
        alt: "Fadilla Refin at BMJ Future Health Europe.",
        caption: "Fadilla Refin at BMJ Future Health Europe.",
      },
    ],
    links: [
      {
        label: "Conference programme",
        href: "https://futurehealth.bmj.com/2026-europe-conference-programme/problem-clinic-help-shape-future-healthcare",
      },
      {
        label: "LinkedIn",
        href: "https://www.linkedin.com/posts/paul-mcnamara-210605126_from-glasgow-to-the-international-stage-activity-7521629359204540417-HDtH",
      },
    ],
  },
  {
    id: "asme-birmingham-2026",
    venue: "ASME Annual Scholarship Meeting, Birmingham",
    year: "2026",
    date: "2026-07-02",
    titles: ["Embedding Reflective Practice into Clinical Workflow."],
    authors: "Vidhi Saraf, Paul McNamara.",
    presentation: "Oral presentation, Innovation Stream",
    summary: "Delivered at Beyond Boundaries, on making reflection part of clinical work rather than a task left until later.",
    posters: [
      {
        src: "/research/Asme 2026/1772560135880.jpg",
        alt: "Title slide for Embedding Reflective Practice into Clinical Workflow, ASME 2026.",
        caption: "Embedding Reflective Practice into Clinical Workflow.",
      },
      {
        src: "/research/Vidhi Saraf/1783598544345.jpg",
        alt: "The ASME presentation screen showing Embedding Reflective Practice into Clinical Workflow.",
        caption: "The presentation in the room.",
      },
    ],
    photographs: [
      {
        src: "/research/Vidhi Saraf/1783598540408.jpg",
        alt: "Vidhi Saraf at ASME 2026, Beyond Boundaries, in Birmingham.",
        caption: "Vidhi Saraf at Beyond Boundaries, ASME 2026.",
      },
      {
        src: "/research/Vidhi Saraf/1783598540586.jpg",
        alt: "Vidhi Saraf’s delegate badge for the ASME Annual Scholarship Meeting 2026, Beyond Boundaries.",
        caption: "Beyond Boundaries, Eastside Rooms, Birmingham.",
      },
    ],
    links: [
      {
        label: "Vidhi Saraf on LinkedIn",
        href: "https://www.linkedin.com/posts/vidhi-saraf-21b0aa269_medicaleducation-healthtech-asme-activity-7480954519024017408-Jf_g",
      },
      {
        label: "Paul McNamara on LinkedIn",
        href: "https://www.linkedin.com/posts/paul-mcnamara-210605126_asme2026-medicaleducation-ai-activity-7478115514041688065-RzG8",
      },
    ],
    relatedBlogSlugs: ["should-this-patient-stop-their-sglt2-inhibitor-today-2026-07-06"],
  },
  {
    id: "ai-in-health-imperial-2026",
    venue: "AI in Health, Imperial College London",
    year: "2026",
    date: "2026-08-28",
    titles: ["Innovation at the Deep End.", "Supporting International Medical Graduates."],
    presentation: "Poster and spotlight oral presentations",
    summary: "Peer-reviewed acceptance at Imperial, spanning early evaluation in UK general practice and support for international medical graduates.",
    photographs: [
      {
        src: "/research/1783446611737.jpg",
        alt: "International Conference on AI in Healthcare, 26 to 28 August 2026, Imperial College London.",
        caption: "AI in Health, Imperial College London, 26–28 August 2026.",
      },
    ],
    links: [
      {
        label: "LinkedIn",
        href: "https://www.linkedin.com/posts/paul-mcnamara-210605126_artificialintelligence-primarycare-medicaleducation-activity-7480317261619306497-qXSS",
      },
    ],
  },
  {
    id: "rise-uk-2026",
    venue: "RISE-UK",
    year: "2026",
    date: "2026-09-24",
    titles: [
      "AI Enabled Clinical Workflow Optimisation in UK Healthcare: Early Real-World Evaluation of a Clinician Led Platform.",
    ],
    authors: "Hannah Taylor, Paul McNamara.",
    presentation: "Poster",
    summary: "A student-led poster on the first real-world evaluation of a platform built by clinicians.",
    posters: [
      {
        src: "/research/Hannah Taylor/1790244664223.jpg",
        alt: "Poster for AI Enabled Clinical Workflow Optimisation in UK Healthcare, by Hannah Taylor and Paul McNamara.",
        caption: "Poster presented at RISE-UK.",
      },
    ],
    photographs: [
      {
        src: "/research/Hannah Taylor/1790244664490.jpg",
        alt: "Hannah Taylor beside the RISE-UK Umbil poster.",
        caption: "Hannah Taylor with the poster.",
      },
    ],
    links: [
      {
        label: "LinkedIn",
        href: "https://www.linkedin.com/posts/paul-mcnamara-210605126_proud-to-see-university-of-glasgow-medical-activity-7508830365063507968-ViDI",
      },
    ],
  },
  {
    id: "jbima-2026",
    venue: "Journal of the British Islamic Medical Association (JBIMA)",
    year: "2026",
    date: "2026-08-30",
    titles: [
      "Supporting International Medical Graduates Through AI Enabled Clinical Workflow and Learning Support in UK Primary Care.",
    ],
    authors: "Paul McNamara, Rachel Dalby, Nabihah Afzal.",
    presentation: "Published article",
    summary: "Our published early evaluation of workflow and learning support for international medical graduates in UK primary care.",
    posters: [
      {
        src: "/research/1788951602390.jpg",
        alt: "Title of the JBIMA article, Supporting International Medical Graduates Through AI-Enabled Clinical Workflow and Learning Support in UK Primary Care.",
        caption: "Published in JBIMA.",
      },
    ],
    abstract:
      "International Medical Graduates (IMGs) are a key component of the NHS workforce, particularly in primary care, but often face challenges adapting to UK clinical systems, workflows, and guideline-based practice. Umbil is an AI-enabled workflow and learning support platform designed to provide rapid access to UK guideline-aligned information while supporting workplace learning and clinical workflow tasks. This early feasibility evaluation used real-world usage data from Umbil users across UK clinical settings. The platform demonstrated substantial clinician engagement, including 818 registered clinicians, more than 28,000 clinical queries, and 957 learning events captured, with AI infrastructure costs of approximately £18.37 during the evaluation period. Early real-world evaluation demonstrated meaningful clinician engagement, successful early adoption, and low operational costs. These findings support the feasibility of AI-enabled workflow and learning support within UK primary care and justify further evaluation of educational and clinical outcomes.",
    links: [
      {
        label: "Read the publication",
        href: "https://jbima.com/article/supporting-international-medical-graduates-through-ai-enabled-clinical-workflow-and-learning-support-in-uk-primary-care/",
      },
      {
        label: "LinkedIn",
        href: "https://www.linkedin.com/posts/paul-mcnamara-210605126_medicaleducation-primarycare-internationalmedicalgraduates-activity-7503406868036317185-CEBp",
      },
    ],
  },
  {
    id: "stfm-chicago-2027",
    venue: "Society of Teachers of Family Medicine (STFM) Annual Spring Conference, Chicago",
    year: "2027",
    date: "2027-05-01",
    titles: [
      "AI-Enabled Clinical Workflow Support in Primary Care: Early Real-World Evaluation of a Clinician-Led Platform.",
    ],
    recognition: "Accepted",
    presentation: "Oral presentation",
    summary: "Accepted for Chicago, taking this early UK evaluation to an international primary care audience.",
    photographs: [
      {
        src: "/research/1795473887614.jpg",
        alt: "Umbil graphic announcing the Chicago presentation in May 2027.",
        caption: "Accepted for presentation in Chicago, May 2027.",
      },
    ],
    links: [
      {
        label: "LinkedIn",
        href: "https://www.linkedin.com/posts/paul-mcnamara-210605126_familymedicine-medicaleducation-aiinhealthcare-activity-7531008768659361792-mvGo",
      },
    ],
  },
];

export const RESEARCH_TALKS: ResearchEntry[] = [
  {
    id: "glasgow-medtech-2026",
    venue: "University of Glasgow Annual MedTech Conference",
    year: "2026",
    date: "2026-03-28",
    titles: ["Presenting Umbil at the University of Glasgow Annual MedTech Conference."],
    authors: "Angel Lian.",
    presentation: "Guest speaker",
    summary: "Angel Lian spoke to the next generation of clinicians about why the workflow is broken, and what Umbil was built to change.",
    photographs: [
      {
        src: "/research/1774727548398.jpg",
        alt: "Angel Lian presenting Umbil at the University of Glasgow Annual MedTech Conference 2026.",
        caption: "Angel Lian presenting at the Annual MedTech Conference 2026.",
      },
    ],
    links: [
      {
        label: "Angel Lian on LinkedIn",
        href: "https://www.linkedin.com/posts/angel-lian_a-month-ago-i-had-the-amazing-opportunity-activity-7462861869146329088-LUgP",
      },
      {
        label: "Paul McNamara on LinkedIn",
        href: "https://www.linkedin.com/feed/update/urn:li:activity:7443746858440523776",
      },
    ],
    relatedBlogSlugs: ["presenting-umbil-at-the-university-of-glasgow-2026-03-30"],
  },
];

const RESEARCH_POST_PATTERNS = [
  /research side of umbil/i,
  /umbil related work/i,
  /umbil research/i,
  /rcgp annual conference/i,
  /\beusem\b/i,
  /asme annual/i,
  /ai in health/i,
  /rise[- ]?uk/i,
  /rcp medicine/i,
  /royal college of physicians/i,
  /\bjbima\b/i,
  /\bstfm\b/i,
  /oxford conference on ai/i,
  /clinical ai for healthcare leaders/i,
  /innovation at the deep end/i,
  /beyond the chatbot/i,
  /embedding reflective practice/i,
  /iona kelly/i,
  /nabihah afzal/i,
  /vidhi saraf/i,
  /brayden ng/i,
  /hannah taylor/i,
];

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function formatResearchDate(iso: string) {
  const [year, month] = iso.split("-");
  const name = MONTHS[Number(month) - 1];
  return name ? `${name} ${year}` : year;
}

export function byMostRecent(entries: ResearchEntry[]) {
  return [...entries].sort((a, b) => b.date.localeCompare(a.date) || a.venue.localeCompare(b.venue));
}

export function researchEntryHasMedia(entry: ResearchEntry) {
  return Boolean(entry.posters?.length || entry.photographs?.length);
}

export function postMentionsUmbilResearch(post: {
  title?: string | null;
  excerpt?: string | null;
  teaser?: string | null;
  slug?: string | null;
}) {
  const haystack = [post.title, post.excerpt, post.teaser, post.slug].filter(Boolean).join(" ");
  return RESEARCH_POST_PATTERNS.some((pattern) => pattern.test(haystack));
}

export function relatedBlogSlugsForEntry(entry: ResearchEntry) {
  return entry.relatedBlogSlugs ?? [];
}

export function isJbimaPublicationUrl(href: string) {
  try {
    const hostname = new URL(href).hostname.toLowerCase();
    return hostname === "jbima.com" || hostname.endsWith(".jbima.com");
  } catch {
    return false;
  }
}
