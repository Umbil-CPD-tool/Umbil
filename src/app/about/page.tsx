// src/app/about/page.tsx
"use client";

import Link from "next/link";
import { ArrowLeft, ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";

// FAQ Data
const FAQ_ITEMS = [
  {
    q: "What is Umbil?",
    a: "Umbil is an AI powered clinical workflow assistant designed for doctors, trainees, allied health professionals, and medical students. It helps clinicians draft referral letters, summarise trusted clinical guidance, generate patient information, and capture learning automatically during everyday clinical work."
  },
  {
    q: "Who can use Umbil?",
    a: "Umbil is intended for healthcare professionals, trainees, and medical students who practise or train in the United Kingdom, including international medical graduates working in UK healthcare."
  },
  {
    q: "How does Umbil help reduce clinical admin workload?",
    a: "Umbil automates common documentation tasks such as referral letters, safety netting advice, clinical summaries, and patient information leaflets, helping clinicians save time and reduce administrative burden."
  },
  {
    q: "Is Umbil based on trusted UK clinical guidance?",
    a: "Yes. Umbil collates information from trusted UK sources including NICE and SIGN, presenting structured summaries as clinical reference for the clinician to review."
  },
  {
    q: "Can Umbil generate referral letters automatically?",
    a: "Yes. Clinicians can enter short clinical details and Umbil will generate a structured referral letter ready for editing or copying into the clinical record."
  },
  {
    q: "Can Umbil create patient information leaflets?",
    a: "Yes. Umbil can generate clear patient friendly information and safety netting advice tailored to the clinical situation."
  },
  {
    q: "Does Umbil replace clinical judgement?",
    a: "No. Umbil is designed as a clinical co-pilot that supports clinicians with workflow tasks and information retrieval, while all clinical decisions remain with the clinician."
  },
  {
    q: "How does Umbil help with appraisal and portfolio learning?",
    a: "Umbil captures learning automatically while clinicians work. Clinical questions can be converted into structured learning entries that can later be exported for appraisal, portfolio, or training requirements. The export can be uploaded to FourteenFish, Agilio Clarity, SOAR, or Turas. Umbil does not replace those portfolios."
  },
  {
    q: "Is Umbil useful for medical students and trainees?",
    a: "Yes. Medical students and trainees use Umbil to review guideline summaries, understand clinical presentations, and log learning encountered during placements and clinical work."
  },
  {
    q: "Does Umbil support multiple languages?",
    a: "Yes. Umbil includes multilingual functionality that allows clinicians to generate patient advice, workflow documentation, and clinical summaries in multiple languages, supporting diverse healthcare environments."
  },
  {
    q: "Can Umbil translate patient advice into other languages?",
    a: "Yes. Clinicians can generate patient information and safety netting advice in a range of languages to support communication with patients who do not speak English as their first language."
  },
  {
    q: "Can international clinicians use Umbil?",
    a: "Umbil is designed for UK clinical practice. International medical graduates working in UK healthcare can use it. We make no representation that it is appropriate for use outside the UK."
  },
  {
    q: "Is Umbil secure to use in clinical environments?",
    a: "Umbil is designed with healthcare data protection principles in mind. Workflow tools can be used without storing identifiable patient information."
  },
  {
    q: "How is Umbil different from general AI tools?",
    a: "Umbil is designed specifically for healthcare workflows and clinical learning, combining trusted guideline sources with tools that generate real clinical documentation and capture learning in real time."
  },
  {
    q: "Is Umbil a medical device?",
    a: "Umbil is not currently classified or certified as a medical device.\n\nUmbil is an AI-powered clinical workflow and learning companion designed by clinicians, for clinicians. It supports healthcare professionals by helping them access and understand clinical information, streamline administrative tasks, prepare clinical documentation and manage their continuing professional development.\n\nUmbil is designed to support clinical practice, not replace professional judgement. It does not independently diagnose patients, prescribe treatments or make clinical decisions. Clinicians remain responsible for reviewing its outputs and making decisions about patient care."
  }
];

export default function AboutPage() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const toggleFAQ = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <section className="main-content">
      <div className="container" style={{ maxWidth: '800px', margin: '0 auto', paddingBottom: '40px' }}>
        
        {/* Navigation / Back - Changed to Home */}
        <div style={{ marginBottom: 20 }}>
             <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', color: 'var(--umbil-muted)', fontSize: '0.9rem', fontWeight: 500, textDecoration: 'none' }}>
                <ArrowLeft size={16} /> Back to Home
             </Link>
        </div>

        <h1 style={{ 
            fontSize: '3rem', 
            fontWeight: 800, 
            letterSpacing: '-0.03em', 
            marginBottom: 32, // Reduced from 40
            color: 'var(--umbil-text)'
        }}>About Umbil</h1>

        {/* Intro Section - Reduced marginBottom to 20 */}
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card__body" style={{ padding: '32px' }}>
            <h3 style={{ marginBottom: 24, fontSize: '1.75rem', fontWeight: 700, color: 'var(--umbil-brand-teal)' }}>Clinical Workflow Assistant</h3>
            <p className="section-description" style={{ marginBottom: 16, fontSize: '1.05rem', lineHeight: 1.6 }}>
              Umbil is a clinical workflow assistant designed to support doctors, trainees, allied health professionals, and medical students in everyday clinical practice.
            </p>
            <p className="section-description" style={{ marginBottom: 16, fontSize: '1.05rem', lineHeight: 1.6 }}>
              Modern healthcare is information dense and administratively heavy. Clinicians often work across multiple systems, search several guideline sources, and spend large amounts of time producing referral letters, documentation, patient information, and portfolio learning records. Umbil was created to reduce this friction by bringing key clinical workflows into one place.
            </p>
            <p className="section-description" style={{ marginBottom: 16, fontSize: '1.05rem', lineHeight: 1.6 }}>
              The platform helps clinicians retrieve trusted guidance from NICE and SIGN, draft structured clinical documentation in seconds, generate patient friendly advice, and capture clinical learning automatically while working. Learning can be exported and uploaded to FourteenFish, Agilio Clarity, SOAR, or Turas. The aim is simple: reduce cognitive load, save time, and allow clinicians to focus more fully on patient care.
            </p>
            <p className="section-description" style={{ fontSize: '1.05rem', lineHeight: 1.6 }}>
              Umbil is intended for healthcare professionals, trainees, and medical students who practise or train in the United Kingdom, including international medical graduates working in UK healthcare.
            </p>
          </div>
        </div>

        {/* Our Mission - Reduced marginBottom to 20 */}
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card__body" style={{ padding: '32px' }}>
            <h3 style={{ marginBottom: 24, fontSize: '1.75rem', fontWeight: 700 }}>Our Mission</h3>
            <p className="section-description" style={{ fontSize: '1.05rem', lineHeight: 1.6 }}>
              Our mission is to make clinical work simpler, faster, and safer by embedding intelligent workflow support directly into everyday practice. By reducing unnecessary administrative burden and improving access to trusted clinical knowledge, Umbil helps clinicians spend more time where it matters most, with patients.
            </p>
          </div>
        </div>

        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card__body" style={{ padding: '32px' }}>
            <h3 style={{ marginBottom: 24, fontSize: '1.75rem', fontWeight: 700 }}>Research & Publications</h3>
            <p className="section-description" style={{ marginBottom: 16, fontSize: '1.05rem', lineHeight: 1.6 }}>
              Research is central to what we are building. We collaborate with medical students, doctors and other healthcare professionals, sharing our findings through academic publications and national and international conferences.
            </p>
            <Link href="/research" style={{ fontWeight: 600, color: 'var(--umbil-brand-teal)', textDecoration: 'underline' }}>
              View our research
            </Link>
          </div>
        </div>

        {/* Who uses Umbil - Reduced marginBottom to 20 */}
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card__body" style={{ padding: '32px' }}>
            <h3 style={{ marginBottom: 24, fontSize: '1.75rem', fontWeight: 700 }}>Who uses Umbil</h3>
            <p className="section-description" style={{ marginBottom: 24, fontSize: '1.05rem' }}>
              Umbil is used by:
            </p>
            
            {/* Reduced Grid Gap from 12px to 8px */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '8px', marginBottom: 24 }}>
                {[
                    "General practitioners", 
                    "Hospital doctors", 
                    "Trainees and foundation doctors", 
                    "Allied health professionals", 
                    "Medical students"
                ].map((item, i) => (
                    <div key={i} style={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        padding: '10px 14px', // Slightly reduced padding
                        backgroundColor: 'var(--umbil-bg)', 
                        borderRadius: '8px',
                        border: '1px solid var(--umbil-border)',
                        fontWeight: 600,
                        fontSize: '0.95rem'
                    }}>
                        <span style={{ color: 'var(--umbil-brand-teal)', marginRight: '10px' }}>•</span> {item}
                    </div>
                ))}
            </div>

            <p className="section-description" style={{ fontSize: '1.05rem', lineHeight: 1.6 }}>
              The platform supports clinicians from training through to consultant level, helping them learn, document, and manage clinical workflows more efficiently.
            </p>
          </div>
        </div>

        {/* What makes Umbil different - Reduced marginBottom to 20 */}
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card__body" style={{ padding: '32px' }}>
            <h3 style={{ marginBottom: 24, fontSize: '1.75rem', fontWeight: 700 }}>What makes Umbil different</h3>
            <p className="section-description" style={{ fontSize: '1.05rem', lineHeight: 1.6 }}>
              Umbil is designed specifically for real clinical workflows rather than general artificial intelligence use. It combines trusted UK guideline sources with tools that generate real clinical outputs such as referral letters, summaries, safety netting advice, and patient information. Learning can be captured automatically as clinicians work, allowing portfolio evidence and professional development records to build naturally over time.
            </p>
          </div>
        </div>

        {/* Frequently Asked Questions - Reduced marginBottom to 20 */}
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card__body" style={{ padding: '32px' }}>
            <h3 style={{ marginBottom: 32, fontSize: '1.75rem', fontWeight: 700 }}>Frequently Asked Questions</h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {FAQ_ITEMS.map((faq, index) => {
                    const isOpen = openIndex === index;
                    return (
                        <div 
                            key={index} 
                            style={{ 
                                border: '1px solid var(--umbil-divider)', 
                                borderRadius: '8px',
                                overflow: 'hidden',
                                backgroundColor: isOpen ? 'var(--umbil-surface-hover)' : 'transparent',
                                transition: 'background-color 0.2s ease'
                            }}
                        >
                            <button 
                                onClick={() => toggleFAQ(index)}
                                style={{
                                    width: '100%',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    padding: '20px',
                                    background: 'none',
                                    border: 'none',
                                    cursor: 'pointer',
                                    textAlign: 'left'
                                }}
                            >
                                <span style={{ 
                                    fontSize: '1.1rem', 
                                    fontWeight: 700, 
                                    color: isOpen ? 'var(--umbil-brand-teal)' : 'var(--umbil-text)',
                                    marginRight: '16px'
                                }}>
                                    {faq.q}
                                </span>
                                {isOpen ? <ChevronUp size={20} className="text-teal-600" /> : <ChevronDown size={20} style={{ opacity: 0.5 }} />}
                            </button>
                            
                            {isOpen && (
                                <div style={{ 
                                    padding: '0 20px 24px 20px', 
                                    animation: 'fadeIn 0.3s ease-in-out'
                                }}>
                                    {faq.a.split("\n\n").map((paragraph, paragraphIndex) => (
                                        <p
                                            key={paragraphIndex}
                                            className="section-description"
                                            style={{
                                                fontSize: '1rem',
                                                lineHeight: 1.6,
                                                margin: paragraphIndex === 0 ? 0 : '12px 0 0'
                                            }}
                                        >
                                            {paragraph}
                                        </p>
                                    ))}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            <div style={{ marginTop: 40, paddingTop: 32, borderTop: '1px solid var(--umbil-divider)' }}>
                    <h4 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: 10, color: 'var(--umbil-brand-teal)' }}>Where can I try Umbil?</h4>
                    <p className="section-description" style={{ fontSize: '1rem', lineHeight: 1.6 }}>Clinicians and students can explore Umbil by visiting <Link href="https://www.umbil.co.uk" target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'underline', fontWeight: 600, color: 'var(--umbil-brand-teal)' }}>www.umbil.co.uk</Link> and creating an account to begin using the platform.</p>
            </div>
            
          </div>
        </div>

        {/* Closing Section - Reduced marginBottom to 20 */}
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card__body" style={{ padding: '32px' }}>
            <h3 style={{ marginBottom: 24, fontSize: '1.75rem', fontWeight: 700 }}>Our Philosophy</h3>
            <p className="section-description" style={{ fontSize: '1.05rem', lineHeight: 1.6 }}>
              Umbil is built around the belief that technology should quietly support clinicians rather than distract from care. By simplifying documentation, improving access to trusted knowledge, and capturing learning in the background, the platform aims to make everyday clinical work smoother for healthcare professionals at every stage of their career.
            </p>
            <p className="section-description" style={{ marginTop: 20, fontSize: '0.9rem', lineHeight: 1.6, opacity: 0.7 }}>
              Umbil is owned and operated by Mastering Medicine Ltd (company number SC677347).
            </p>
          </div>
        </div>
        
        <style jsx>{`
            @keyframes fadeIn {
                from { opacity: 0; transform: translateY(-5px); }
                to { opacity: 1; transform: translateY(0); }
            }
        `}</style>

      </div>
    </section>
  );
}