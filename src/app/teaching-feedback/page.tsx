import type { Metadata } from "next";
import WorkflowLandingPage from "@/components/landing/WorkflowLandingPage";

export const metadata: Metadata = {
  title: "Collect anonymous teaching feedback from learners",
  description: "Create a teaching feedback form, share a QR code with learners, and download a free appraisal report.",
  keywords: ["teaching feedback", "medical education", "learner feedback", "GMC", "appraisal", "QR code"],
};

export default function TeachingFeedbackMarketingPage() {
  return (
    <WorkflowLandingPage
      title="Teaching Feedback"
      subtitle="Share a QR code at the end of a lecture or tutorial. Collect anonymous learner feedback. Keep a free appraisal report."
      description="Doctors and medical students who teach often finish a session without a simple way to collect structured feedback. Umbil Teaching Feedback lets you create a form, display a unique link or QR code, and gather anonymous comments without learners needing an account. Results, reflection, PDF download and portfolio save are free and unlimited."
      bulletPoints={[
        "Create a form with the title, date and type of educational activity.",
        "Share a unique link and QR code that learners can open without an Umbil account.",
        "Collect anonymous feedback aligned with GMC Good Medical Practice.",
        "Review aggregated scores and written comments, add a personal reflection, and download a PDF for your appraisal portfolio.",
      ]}
      faqs={[
        {
          question: "Do learners need an Umbil account?",
          answer: "No. Learners open the unique link or scan the QR code and submit anonymous feedback without signing in.",
        },
        {
          question: "Is Teaching Feedback free?",
          answer: "Yes. Creating forms, collecting responses, viewing results, downloading PDF reports and saving reflections to your appraisal portfolio are free and unlimited.",
        },
        {
          question: "What does the questionnaire cover?",
          answer: "Learners rate ten statements on a five-point scale from strongly disagree to strongly agree, with a Not applicable option. Optional written questions ask what worked well, how teaching could improve, what they learned, and any additional comments.",
        },
        {
          question: "Can I use this for a small tutorial?",
          answer: "Yes. Results appear after the first response, so the form works for lectures, tutorials, bedside teaching and other educational activities. You can close the form when the session is finished.",
        },
      ]}
      toolId="tf"
    />
  );
}
