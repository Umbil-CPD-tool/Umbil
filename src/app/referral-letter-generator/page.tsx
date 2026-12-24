import type { Metadata } from "next";
import WorkflowLandingPage from "@/components/landing/WorkflowLandingPage";

export const metadata: Metadata = {
  title: "AI Referral Letter Generator for UK Clinicians",
  description: "Convert rough clinical notes into consultant-ready referral letters instantly. Compliant with NHS standards and secure.",
  keywords: ["referral letter generator", "GP referral template", "AI medical scribe", "clinical letter writer"],
};

export default function ReferralGeneratorPage() {
  return (
    <WorkflowLandingPage
      title="AI Referral Letter Generator"
      subtitle="Paste rough notes. Get a consultant-ready referral letter in seconds."
      description="Writing referrals is one of the biggest time-sinks for GPs and hospital doctors. Umbil takes your shorthand notes, observations, and history, and formats them into a professional, structured letter ready for sending via e-Referral Service (e-RS). You still read the letter, correct anything that is wrong, and decide whether it should be sent."
      bulletPoints={[
        "Converts shorthand to professional medical prose automatically.",
        "Structures output into standard NHS referral formats.",
        "Highlights Red Flags clearly to justify urgency.",
        "Do not paste patient names, NHS numbers, or other identifiers.",
        "Copy the finished letter into EMIS, SystmOne, or e-RS. Umbil does not connect to those systems.",
      ]}
      example={{
        heading: "A worked example",
        inputLabel: "Rough notes you paste in",
        input: "68M. 3/12 change in bowel habit. Weight down 4kg. PR bleeding mixed with stool. FIT pending. PMH HTN. Meds amlodipine. No red-flag exam documented.",
        outputLabel: "What the draft is for",
        output: "A structured referral letter: reason for referral, relevant history, red flags, current medicines, and what you are asking the receiving team to do. You check every line against the record before it is used.",
      }}
      faqs={[
        {
          question: "Is this safe for patient data?",
          answer: "Do not enter patient names, NHS numbers, dates of birth, or other identifiers. Notes are sent to our AI provider to draft the letter, and a copy can be stored in your account so you can revisit it. Delete the account in Settings to erase the records Umbil holds.",
        },
        {
          question: "Can I use this for 2WW referrals?",
          answer: "Yes. The tool is trained to structure information clearly, making it ideal for highlighting the 'Red Flags' required for 2-week wait pathways. You remain responsible for checking the pathway criteria.",
        },
        {
          question: "Does it work with messy notes?",
          answer: "Absolutely. You can paste unstructured, bulleted, or even dictated notes, and Umbil will organize them into a coherent clinical narrative.",
        },
        {
          question: "Does Umbil send the referral?",
          answer: "No. Umbil drafts the letter. You copy it into the clinical system or e-Referral Service and send it yourself.",
        },
      ]}
      toolId="referral"
      imageSrc="/workflow/v5/referral.png"
      imageAlt="Example Umbil Referral Writer window, with Quick and Detailed modes and a two-week-wait letter"
    />
  );
}
