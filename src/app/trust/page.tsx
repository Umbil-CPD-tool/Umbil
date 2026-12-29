import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Trust Centre",
  description:
    "How Umbil handles security, data, and governance. What is in place, and which certifications are not yet held.",
};

const controls = [
  {
    title: "Encryption",
    body: "The site is served over HTTPS. The database is encrypted at rest by Supabase. Umbil does not add a separate encryption layer on each column.",
  },
  {
    title: "Accounts and access",
    body: "Clinicians sign in with email and password. Row-level security limits clinical records to the account that created them. Admin access is a separate flag, and billing fields cannot be self-upgraded.",
  },
  {
    title: "Where data lives",
    body: "The production database is in London (eu-west-2). The application is hosted on Vercel.",
  },
  {
    title: "AI providers",
    body: "Answers, document tools, and dictation are processed by OpenAI or Together. We do not use your inputs to train Umbil's own models. Deleting an account does not delete a copy already sent to a provider.",
  },
  {
    title: "Patient identifiers",
    body: "Umbil is not a patient record. Do not enter patient names, NHS numbers, or other identifiers. Automated checks remove some patterns before certain AI steps. They do not catch every identifier.",
  },
  {
    title: "Your records",
    body: "You can export CPD from the app and delete the account from Settings. Deletion cancels any active Stripe subscription, then removes the profile and the chat, learning, tool, memory, and survey records stored against it.",
  },
];

const subprocessors = [
  ["Supabase", "Authentication and database", "London (eu-west-2)"],
  ["Vercel", "Application hosting and web analytics", "Global edge"],
  ["OpenAI", "Clinical answers and embeddings", "Provider region"],
  ["Together", "Document tools, memory, and dictation", "Provider region"],
  ["Stripe", "Subscriptions", "Provider region"],
  ["Resend", "Transactional email", "Provider region"],
];

const notHeld = [
  "ISO 27001",
  "Cyber Essentials or Cyber Essentials Plus",
  "NHS Data Security and Protection Toolkit (DSPT)",
  "NHS Digital Technology Assessment Criteria (DTAC)",
  "DCB0129 clinical safety case",
];

export default function TrustPage() {
  return (
    <section className="main-content">
      <div className="container max-w-4xl mx-auto py-12 px-4">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold mb-4">Trust Centre</h1>
          <p className="text-slate-500">
            Security and governance for Umbil, operated by Mastering Medicine Ltd (SC677347). Last updated 28 December 2026.
          </p>
        </div>

        <div className="card mb-8">
          <div className="card__body space-y-8">
            <section className="p-5 bg-red-50/50 border border-red-200 rounded-lg dark:bg-red-900/10 dark:border-red-800">
              <h2 className="text-xl font-bold mb-3 text-red-700 dark:text-red-500">
                Not a medical device
              </h2>
              <p className="mb-2">
                Umbil is not a medical device and is not intended for diagnosis, cure, mitigation, treatment, or
                prevention of disease. It does not independently diagnose, prescribe, or make clinical decisions.
              </p>
              <p>
                Clinicians remain responsible for reviewing every output against authoritative sources such as NICE,
                SIGN, and the BNF, and for all decisions about patient care. Umbil is not for emergencies or
                time-critical decisions.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3 text-teal-600">What is in place</h2>
              <ul className="space-y-4">
                {controls.map((item) => (
                  <li key={item.title}>
                    <p className="font-medium">{item.title}</p>
                    <p className="text-sm">{item.body}</p>
                  </li>
                ))}
              </ul>
            </section>

            <section className="p-4 bg-amber-50/50 border border-amber-200 rounded-lg dark:bg-amber-900/10 dark:border-amber-800">
              <h2 className="text-xl font-bold mb-3 text-amber-700 dark:text-amber-500">
                Patient identifiers and PII
              </h2>
              <p className="mb-2 font-medium">
                Umbil is not a patient record. Do not enter patient names, NHS numbers, dates of birth, or other
                identifiable data.
              </p>
              <p>
                Some AI steps pass text through automated checks that remove emails, phone numbers, and long number
                runs. Those checks do not catch every name or identifier. Do not rely on them. You remain responsible
                for anonymising anything you paste into Umbil.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3 text-teal-600">UK GDPR</h2>
              <ul className="list-disc pl-5 space-y-2 text-sm">
                <li>Mastering Medicine Ltd is the data controller for personal information processed through umbil.co.uk and the Umbil app.</li>
                <li>We process account, professional profile, learning, and appraisal-tool data to run the service.</li>
                <li>Conversations and CPD records stay visible to the account holder unless that person exports or shares them.</li>
                <li>You can export learning logs and delete your account from Settings. Deletion cancels any active Stripe subscription and erases the Umbil records stored against that account.</li>
                <li>
                  UK GDPR rights, cookies, and retention are set out in the{" "}
                  <Link href="/privacy" className="underline hover:text-teal-500">Privacy Policy</Link>.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3 text-teal-600">Clinical governance</h2>
              <ul className="list-disc pl-5 space-y-2 text-sm">
                <li>Umbil is built for UK clinicians and draws on sources such as NICE, SIGN, and the BNF.</li>
                <li>Outputs can contain errors, omissions, or outdated information. Check every output before use.</li>
                <li>PSQ, MSF, and Teaching Feedback tools store anonymised survey responses for appraisal evidence.</li>
                <li>Umbil does not replace local clinical governance, appraisal portfolios, or employer information-governance rules.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3 text-teal-600">Subprocessors</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left text-inherit">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700">
                      <th scope="col" className="py-2 pr-4 font-medium">Organisation</th>
                      <th scope="col" className="py-2 pr-4 font-medium">Role</th>
                      <th scope="col" className="py-2 font-medium">Location</th>
                    </tr>
                  </thead>
                  <tbody>
                    {subprocessors.map(([name, role, location]) => (
                      <tr key={name} className="border-b border-slate-100 dark:border-slate-800">
                        <td className="py-2 pr-4">{name}</td>
                        <td className="py-2 pr-4">{role}</td>
                        <td className="py-2">{location}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3 text-teal-600">Certifications we do not hold</h2>
              <p className="mb-3 text-sm">
                These are not claimed. We will list a certification here only after the certificate or submission exists.
              </p>
              <ul className="list-disc pl-5 space-y-1 text-sm">
                {notHeld.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3 text-teal-600">Report a vulnerability</h2>
              <p className="text-sm">
                Email <a href="mailto:support@umbil.co.uk" className="underline hover:text-teal-500">support@umbil.co.uk</a>.
                Please include the page or endpoint, what you observed, and how to reproduce it. Do not include patient information.
                You can also use the{" "}
                <Link href="/settings/contact" className="underline hover:text-teal-500">Contact page</Link>.
              </p>
            </section>

            <section className="text-sm">
              <Link href="/privacy" className="underline hover:text-teal-500">Privacy policy</Link>
              <span className="mx-2 opacity-40">·</span>
              <Link href="/terms" className="underline hover:text-teal-500">Terms of use</Link>
            </section>
          </div>
        </div>
      </div>
    </section>
  );
}
