// src/app/privacy/page.tsx

import Link from "next/link";
import { Metadata } from 'next'

// this page's title
export const metadata: Metadata = {
  title: 'Privacy',
}

export default function PrivacyPage() {
  return (
    <section className="main-content">
      <div className="container max-w-4xl mx-auto py-12 px-4">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold mb-4">Privacy Policy</h1>
          <p className="text-slate-500">Last updated: 29 December 2026</p>
        </div>

        <div className="card mb-8">
          <div className="card__body space-y-6">
            
            {/* 1. Introduction */}
            <section>
              <h2 className="text-xl font-semibold mb-3 text-teal-600">1. Introduction</h2>
              <p className="mb-2">
                Welcome to Umbil (&quot;we,&quot; &quot;our,&quot; or &quot;us&quot;). Umbil is owned and operated by Mastering Medicine Ltd, a UK company (company number SC677347), which is the data controller for personal information processed through umbil.co.uk and the Umbil app.
                We are committed to protecting your privacy and ensuring the security of your professional learning data.
                This policy outlines how we collect, use, and safeguard your information when you use our clinical workflow and learning platform.
              </p>
              <p>
                By using Umbil, you agree to the collection and use of information in accordance with this policy. 
                Our services are designed for UK healthcare professionals, trainees, and medical students.
              </p>
            </section>

            {/* 2. Critical: Patient Data Policy */}
            <section className="p-4 bg-amber-50/50 border border-amber-200 rounded-lg dark:bg-amber-900/10 dark:border-amber-800">
              <h2 className="text-xl font-bold mb-3 text-amber-700 dark:text-amber-500">
                2. IMPORTANT: Patient Data Policy
              </h2>
              <p className="font-medium mb-2">
                Umbil is a learning and workflow tool, NOT a patient record system.
              </p>
              <ul className="list-disc pl-5 space-y-2 text-sm">
                <li>
                  <strong>Do not upload real patient names, NHS numbers, or identifiable data.</strong>
                </li>
                <li>
                  Automated pre-processing helps strip common personal identifiers before AI processing as an additional safeguard. Because automated filters cannot catch every identifier, clinicians remain responsible for ensuring no patient-identifiable information is entered.
                </li>
                <li>
                  <strong>User Responsibility:</strong> You are responsible for ensuring that any content you input into Umbil is appropriately anonymised and does not contain patient-identifiable information.
                </li>
              </ul>
            </section>

            {/* 3. Data We Collect & Appraisals */}
            <section>
              <h2 className="text-xl font-semibold mb-3 text-teal-600">3. Data We Collect & Appraisals</h2>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong>Account Information:</strong> When you sign up, we collect your email address and authentication credentials (managed securely via Supabase), plus the professional details you choose to add — name, role/grade (which may include specialty), UK nation, and workplace setting.
                </li>
                <li>
                  <strong>Appraisal Tools (PSQ, MSF, Teaching Feedback & QIA):</strong> The app collects patient survey data for the Patient Satisfaction Questionnaire (PSQ), doctor or staff survey data for the Multi-Source Feedback (MSF), and learner survey data for Teaching Feedback. Quality Improvement Activity (QIA) projects store the clinician&apos;s own aim, anonymised case measures, intervention notes, and reflection. Responses are stored without respondent names, emails, or IP addresses. The submission time is recorded with the anonymised response. No identifiable patient, colleague, or learner details are recorded. If you opt in on an Umbil-related QIA, we store only anonymised aggregate metrics (role, sample size, means, percentage change, and template type). You can revoke that sharing at any time.
                </li>
                <li>
                  <strong>Usage Data:</strong> We store the reflections, PDP goals, and clinical questions you generate to build your personal learning portfolio. 
                  This content is visible only to you unless you choose to export or share it.
                </li>
                <li>
                  <strong>Technical Data:</strong> We collect standard log information (IP address, browser type) for security monitoring and fraud prevention.
                </li>
              </ul>
            </section>

            {/* 4. How We Use Your Data */}
            <section>
              <h2 className="text-xl font-semibold mb-3 text-teal-600">4. How We Use Your Data</h2>
              <p className="mb-2">We use your data solely to:</p>
              <ul className="list-disc pl-5 space-y-2">
                <li>Provide and maintain the Umbil service.</li>
                <li>Generate AI-driven reflections, clinical summaries, and Appraisal reports requested by you.</li>
                <li>Maintain your persistent CPD (Continuing Professional Development) logs.</li>
                <li>Improve product usability, prompts, and workflows using aggregate, non-identifiable usage metrics.</li>
                <li>
                  Personalise clinical answers to your role/grade, nation, and setting (for example, primary-care pathways for GPs, more specialist depth for specialty registrars, SIGN-aware answers in Scotland).
                </li>
                <li>
                  Understand, in aggregate and without naming you, how different clinician groups use Umbil. We do not sell this data. If we ever share de-identified summaries with the NHS or a public body, we will update this policy first.
                </li>
                <li>
                  <strong>AI Processing:</strong> Text you submit may be sent to OpenAI or Together through their commercial APIs to generate the answer, letter, or summary you asked for. Those API inputs are not used to train the providers&apos; models by default. We do not use your inputs to train Umbil&apos;s own models. Providers may retain data for a limited period for abuse monitoring and service operation, under their own terms. Deleting your Umbil account does not delete a copy already sent to a provider.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3 text-teal-600">Lawful bases</h2>
              <ul className="list-disc pl-5 space-y-2">
                <li><strong>Contract:</strong> running your account, Ask and tools, CPD and appraisals, and Stripe billing.</li>
                <li><strong>Legitimate interests:</strong> security monitoring, fraud prevention, rate limiting, and anonymised aggregate product analytics.</li>
                <li><strong>Consent:</strong> optional Vercel Web Analytics cookies, and marketing or newsletter emails where you have opted in.</li>
              </ul>
            </section>

            {/* 5. Data Security & Storage */}
            <section>
              <h2 className="text-xl font-semibold mb-3 text-teal-600">5. Security & Storage</h2>
              <p className="mb-2">
                All traffic is encrypted in transit (HTTPS/TLS). Data is encrypted at rest within our UK database infrastructure.
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong>Supabase:</strong> Authentication and the database, in London, UK.
                </li>
                <li>
                  <strong>Vercel:</strong> Application hosting and web analytics.
                </li>
                <li>
                  <strong>OpenAI and Together:</strong> AI answers, document tools, and dictation, through commercial APIs.
                </li>
                <li>
                  <strong>Stripe:</strong> Subscription billing. <strong>Resend:</strong> Transactional email.
                </li>
              </ul>
              <p className="mt-2">
                The production database is in London, UK. OpenAI, Together, Vercel, Stripe, and Resend may process data outside the UK, primarily in the United States. Where personal data is transferred internationally, we rely on appropriate safeguards, such as the UK International Data Transfer Addendum, Standard Contractual Clauses, or the UK-US data bridge where it applies.
              </p>
              <p className="mt-2">
                A current summary of controls and governance is on the <Link href="/trust" className="underline hover:text-teal-500">Trust Centre</Link>.
              </p>
            </section>

            {/* 6. Cookies */}
            <section>
              <h2 className="text-xl font-semibold mb-3 text-teal-600">6. Cookies</h2>
              <p className="mb-2">
                Umbil uses cookies to keep you signed in, and a device cookie so guest limits and acquisition measurement stay attached to the same browser.
              </p>
              <p>
                We also use Vercel Web Analytics for aggregate page views if you choose Accept All on the cookie banner. Essential Only keeps analytics off. We do not use advertising or marketing cookies.
              </p>
            </section>

            {/* 7. Data Retention */}
            <section>
              <h2 className="text-xl font-semibold mb-3 text-teal-600">7. Data Retention</h2>
              <p className="mb-2">
                We retain your personal profile data, CPD logs, and anonymized appraisal cycles only for as long as your account remains active with us. This ensures your historical data is reliably available for your annual appraisals.
              </p>
              <p>
                You may delete your account via the <strong>Settings</strong> page. That cancels any active Stripe subscription, then removes your profile and the chat, CPD, PDP, tool history, memories, PSQ/MSF/Teaching Feedback, and QIA records stored against it. A content report you submitted may be kept so we can review the issue. Deletion does not reach copies already sent to an AI provider.
              </p>
            </section>

            {/* 8. Your Rights */}
            <section>
              <h2 className="text-xl font-semibold mb-3 text-teal-600">8. Your Rights (UK GDPR)</h2>
              <p className="mb-2">Under the UK Data Protection Act 2018, you have robust rights regarding your information:</p>
              <ul className="list-disc pl-5 space-y-2">
                <li><strong>Right of Access:</strong> Request a copy of all data we hold about you (you can export your CPD, PSQ, MSF, and Teaching Feedback reports directly from the app).</li>
                <li><strong>Right to Rectification:</strong> Request correction of personal information you believe is inaccurate.</li>
                <li><strong>Right to Erasure:</strong> Delete your account and erase your personal information held by Umbil.</li>
                <li><strong>Right to Restriction:</strong> Request that we restrict the processing of your personal data under certain conditions.</li>
                <li><strong>Right to Portability:</strong> Export your learning logs and reflections in structured formats for your appraisal.</li>
                <li><strong>Right to complain:</strong> You can complain to the Information Commissioner&apos;s Office at <a href="https://ico.org.uk" className="underline hover:text-teal-500">ico.org.uk</a>.</li>
              </ul>
            </section>

            {/* 9. Contact */}
            <section>
              <h2 className="text-xl font-semibold mb-3 text-teal-600">9. Contact Us</h2>
              <p>
                If you have questions about this privacy policy, or you want to report a security issue, email <a href="mailto:support@umbil.co.uk" className="underline hover:text-teal-500">support@umbil.co.uk</a>. Security and governance are summarised on the <Link href="/trust" className="underline hover:text-teal-500">Trust Centre</Link>.
              </p>
            </section>

          </div>
        </div>

        <div className="text-center mt-8">
          <Link href="/" className="text-sm font-medium hover:underline opacity-70 hover:opacity-100">
            &larr; Back to Home
          </Link>
        </div>
      </div>
    </section>
  );
}
