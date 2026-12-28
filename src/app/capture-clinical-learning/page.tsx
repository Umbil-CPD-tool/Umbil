import type { Metadata } from "next";
import WorkflowLandingPage from "@/components/landing/WorkflowLandingPage";

export const metadata: Metadata = {
  title: "Capture Clinical Learning Automatically",
  description: "The effortless way to log CPD. Umbil identifies learning points from your clinical queries and logs them to your portfolio automatically.",
  keywords: ["log clinical learning portfolio", "CPD logging doctors", "automatic CPD tracker", "medical portfolio builder"],
};

export default function CaptureLearningPage() {
  return (
    <WorkflowLandingPage
      title="Capture Clinical Learning Automatically"
      subtitle="Turn your daily work into a finished CPD portfolio."
      description="Every time you check a dose or look up a guideline, you are learning. Umbil runs silently in the background of your queries, identifying potential CPD entries. With one click, you can generate a structured reflection aligned with GMC domains and save it to your log. Umbil does not replace FourteenFish, Agilio Clarity, SOAR, or Turas. You export the learning record and upload it to the portfolio you already use."
      bulletPoints={[
        "Converts quick questions into structured reflection logs.",
        "Maps entries to GMC Good Medical Practice domains.",
        "Tracks your learning streaks to build a habit.",
        "Export your full log for annual appraisal.",
        "Upload the export to FourteenFish, Clarity, SOAR, or Turas.",
      ]}
      example={{
        heading: "A worked example",
        inputLabel: "A question asked during clinic",
        input: "When should a patient with type 2 diabetes and heart failure start an SGLT2 inhibitor?",
        outputLabel: "What Umbil can draft",
        output: "A short reflection: what you looked up, what the guidance changed in your thinking, and which GMC domain the learning sits under. You edit it, save it, and export the log when appraisal comes round.",
      }}
      faqs={[
        {
          question: "Do I have to write the reflection myself?",
          answer: "No. Umbil drafts the reflection for you based on the clinical question you asked, which you can then edit or approve in seconds.",
        },
        {
          question: "Is this accepted for appraisals?",
          answer: "The output is formatted to the usual headings for UK medical appraisal and revalidation. Your appraiser decides what evidence to accept. Umbil does not submit the portfolio for you.",
        },
        {
          question: "Does this replace FourteenFish or Clarity?",
          answer: "No. Umbil helps you capture the learning. You export it and upload it to FourteenFish, Agilio Clarity, SOAR, Turas, or whichever portfolio your nation or employer uses.",
        },
      ]}
      toolId="capture"
      imageSrc="/workflow/v5/learning.png"
      imageAlt="Example Umbil capture-learning screen, with a reflection box and GMC domain tags"
    />
  );
}
