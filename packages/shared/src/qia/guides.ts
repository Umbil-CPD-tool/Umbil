import type { QiaMetricType } from "./types";

export const QIA_STEP_GUIDES: { title: string; body: string }[] = [
  {
    title: "Step 1 of 7 · Plan the project",
    body: "Write the problem in plain language, configure your measure, and set a SMART aim with a target, sample size, and timeframe. You can edit every field later.",
  },
  {
    title: "Step 2 of 7 · Collect baseline cases",
    body: "Log how things work now, before any change. Never enter names, dates of birth, or NHS/CHI numbers.",
  },
  {
    title: "Step 3 of 7 · Record the change",
    body: "Describe the single change you introduced, when you started, who helped, and any early barriers. This is the intervention in the PDSA cycle.",
  },
  {
    title: "Step 4 of 7 · Measure again",
    body: "Log Cycle 2 using the exact same measure definition as Cycle 1 so the comparison is fair. A running comparison appears after your first Cycle 2 case.",
  },
  {
    title: "Step 5 of 7 · Compare the two cycles",
    body: "Review the run chart and cycle comparison. Small local samples show practical signal, not statistical significance.",
  },
  {
    title: "Step 6 of 7 · Reflect for appraisal",
    body: "Answer the three prompts in your own words. The AI coach asks Socratic questions and can tighten wording — it never writes your reflection for you.",
  },
  {
    title: "Step 7 of 7 · Export & portfolio",
    body: "Download your appraisal-ready PDF, print, log CPD minutes, or add a follow-up PDP goal.",
  },
];

export const getQiaStepGuide = (
  step: number,
  metricType: QiaMetricType,
  isUmbilImpact: boolean
): { title: string; body: string } => {
  const base = QIA_STEP_GUIDES[step - 1] ?? QIA_STEP_GUIDES[0];
  if (step === 2) {
    if (metricType === "duration") {
      return {
        title: base.title,
        body: "Log how long cases take right now before any change. Use the built-in case timer or type minutes directly. Never enter patient identifiers.",
      };
    }
    if (metricType === "compliance") {
      return {
        title: base.title,
        body: "Audit how consistently the standard is met right now (tap Yes or No for each anonymised case). Never enter names, dates of birth, or NHS/CHI numbers.",
      };
    }
  }
  if (step === 5 && metricType === "compliance") {
    return {
      title: base.title,
      body: "Review compliance rate (%), Yes/n counts, percentage-point change, and the case-by-case run chart. Small samples are local observations, not statistical proof.",
    };
  }
  if (step === 7 && isUmbilImpact) {
    return {
      title: "Step 7 of 7 · Export and optionally share impact",
      body: "Download the appraisal PDF. Sharing anonymised Umbil impact metrics is optional and never required to export.",
    };
  }
  return base;
};
