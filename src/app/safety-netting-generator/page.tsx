import type { Metadata } from "next";
import WorkflowLandingPage from "@/components/landing/WorkflowLandingPage";

export const metadata: Metadata = {
  title: "Safety Netting Advice Generator for Clinicians",
  description: "Generate robust, medico-legally sound safety netting advice and red flags for your patients. Protect your practice and your patients.",
  keywords: ["safety netting advice examples", "GP safety netting template", "discharge advice generator", "clinical red flags"],
};

export default function SafetyNettingPage() {
  return (
    <WorkflowLandingPage
      title="Safety Netting Advice Generator"
      subtitle="Robust, specific, and documented safety netting in seconds."
      description="Generic 'worsening advice' isn't enough. Umbil generates specific Red Flags based on the patient's presentation (e.g., 'fever in a child' or 'head injury'), ensuring your documentation is medico-legally watertight and your patient is safe. You still check the advice against the presentation in front of you, and against NICE, SIGN, or local guidance, before you give it to the patient or paste it into the record."
      bulletPoints={[
        "Generates condition-specific Red Flags (e.g., meningitis signs).",
        "Provides clear 'When to call 999 vs 111' guidance.",
        "Formats advice for easy pasting into notes or text messages.",
        "Based on NICE, SIGN and local UK guidelines.",
        "Do not paste patient names, NHS numbers, or other identifiers.",
      ]}
      example={{
        heading: "A worked example",
        inputLabel: "The presentation you enter",
        input: "Child, 3 years. Fever 38.6 since this morning. Drinking less. No rash. Parent asks what to watch for overnight.",
        outputLabel: "What the draft separates",
        output: "What can usually be managed at home, which symptoms mean calling NHS 111 or the GP, and which symptoms mean calling 999. You check that the red flags match this child before the advice is given.",
      }}
      faqs={[
        {
          question: "Can I give this to the patient?",
          answer: "Yes, after you have checked it. The output is written in clear, patient-friendly language suitable for printing or texting.",
        },
        {
          question: "Does it cover all conditions?",
          answer: "It covers the vast majority of common primary care and emergency presentations, deriving safety flags from established clinical guidelines. It will not know local pathways unless you add them.",
        },
        {
          question: "Is this safe for patient data?",
          answer: "Do not enter patient names, NHS numbers, dates of birth, or other identifiers. The notes are sent to our AI provider to draft the advice, and a copy can be stored in your account. Delete the account in Settings to erase the records Umbil holds.",
        },
      ]}
      toolId="safety_netting"
      imageSrc="/workflow/v4/safety.png"
      imageAlt="Example Umbil safety-netting advice separating 999 signs from GP or NHS 111 advice"
    />
  );
}
