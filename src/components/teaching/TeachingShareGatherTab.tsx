'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Copy, ExternalLink, CheckCircle2, QrCode, Check, Plus, Trash2, Tablet, Send } from 'lucide-react';
import {
  TEACHING_CUSTOM_QUESTION_LIMIT,
  TEACHING_FEEDBACK_FREE_TEXT,
  TEACHING_FEEDBACK_INTRO,
  TEACHING_FEEDBACK_QUESTIONS,
  TEACHING_FEEDBACK_SCALE,
  normalizeCustomQuestions,
  normalizeOptionalQuestionIds,
} from '@/lib/teaching-feedback-questions';
import { CANONICAL_SITE_ORIGIN, escapeHtml, publicShareOrigin } from '@/lib/security';

export default function TeachingShareGatherTab({ id, form, responses }: { id: string; form: any; responses: number }) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [optionalIds, setOptionalIds] = useState<string[]>(normalizeOptionalQuestionIds(form?.optional_questions));
  const [customQuestions, setCustomQuestions] = useState<string[]>(Array.isArray(form?.custom_questions) ? form.custom_questions : []);
  const [savingQuestions, setSavingQuestions] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [sendingInvite, setSendingInvite] = useState(false);
  const [inviteStatus, setInviteStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [origin, setOrigin] = useState(CANONICAL_SITE_ORIGIN);
  const publicUrl = `${origin}/t/${id}`;

  useEffect(() => {
    setOrigin(publicShareOrigin(window.location.origin));
    let cancelled = false;
    fetch('/api/public/share-origin', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data: { origin?: string }) => {
        if (!cancelled && typeof data.origin === 'string' && data.origin.startsWith('http')) {
          setOrigin(data.origin.replace(/\/$/, ''));
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  const isClosed = form?.status === 'closed';
  const included = TEACHING_FEEDBACK_FREE_TEXT.filter((question) => optionalIds.includes(question.id));
  const available = TEACHING_FEEDBACK_FREE_TEXT.filter((question) => !optionalIds.includes(question.id));

  useEffect(() => {
    if (isClosed) return;
    const handle = window.setTimeout(() => {
      void saveCustomQuestions(customQuestions);
    }, 500);
    return () => window.clearTimeout(handle);
    // Save after typing pauses so a custom question is stored even if the field never blurs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customQuestions, isClosed]);

  const saveOptionalQuestions = async (next: string[]) => {
    const cleaned = normalizeOptionalQuestionIds(next);
    setOptionalIds(cleaned);
    setSavingQuestions(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setSavingQuestions(false);
      return;
    }
    const { error } = await supabase
      .from('teaching_feedback_forms')
      .update({ optional_questions: cleaned, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', user.id);
    setSavingQuestions(false);
    if (error) alert('Could not update the optional questions. Please try again.');
  };

  const saveCustomQuestions = async (next: string[]) => {
    const limited = next.slice(0, TEACHING_CUSTOM_QUESTION_LIMIT);
    setCustomQuestions((current) =>
      current.length === limited.length && current.every((item, index) => item === limited[index]) ? current : limited
    );
    setSavingQuestions(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setSavingQuestions(false);
      return;
    }
    const { error } = await supabase
      .from('teaching_feedback_forms')
      .update({ custom_questions: normalizeCustomQuestions(limited), updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', user.id);
    setSavingQuestions(false);
    if (error) alert('Could not update the custom questions. Please try again.');
  };

  const sendInvite = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!inviteEmail) return;
    setSendingInvite(true);
    setInviteStatus('idle');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Not signed in');
      const response = await fetch('/api/teaching/invite', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ email: inviteEmail, link: publicUrl, title: form?.title || 'Teaching Feedback' }),
      });
      if (!response.ok) throw new Error('Failed to send');
      setInviteStatus('success');
      setInviteEmail('');
    } catch {
      setInviteStatus('error');
    } finally {
      setSendingInvite(false);
    }
  };

  const copyLink = () => {
    navigator.clipboard.writeText(publicUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const printQR = () => {
    const url = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(publicUrl)}`;
    const win = window.open('', '_blank');
    win?.document.write(`
      <html>
      <head><title>Print QR Code</title></head>
      <body style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;text-align:center;">
        <h2 style="color:#1fb8cd;margin-bottom:20px;font-size:24px;">Scan for Teaching Feedback</h2>
        <img src="${escapeHtml(url)}" style="width:300px;height:300px;" />
        <p style="margin-top:20px;color:#6b7280;">Open the camera on your phone and point it at this code.</p>
        <script>setTimeout(() => { window.print(); window.close(); }, 500);</script>
      </body>
      </html>
    `);
    win?.document.close();
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 space-y-12">
      <div>
        <h2 className="text-xl font-bold mb-6 text-[var(--umbil-text)]">Share Form</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
          <div className="space-y-8">
            <div className="bg-[var(--umbil-surface)] border border-[var(--umbil-card-border)] rounded-2xl p-6 shadow-sm">
              <h3 className="font-bold text-lg text-[var(--umbil-text)] mb-2">Share via Link</h3>
              <p className="text-sm text-[var(--umbil-muted)] mb-6">Learners can open this without an Umbil account.</p>
              <div className="w-full flex flex-col sm:flex-row gap-2">
                <input readOnly value={publicUrl} className="flex-1 min-w-0 bg-[var(--umbil-bg)] border border-[var(--umbil-divider)] rounded-xl px-4 py-3 text-sm text-[var(--umbil-text)] outline-none font-mono" />
                <button
                  onClick={copyLink}
                  className="btn btn--outline flex items-center justify-center gap-2 shrink-0 whitespace-nowrap"
                  style={copiedLink ? { borderColor: 'var(--umbil-brand-teal)', color: 'var(--umbil-brand-teal)', backgroundColor: 'rgba(31, 184, 205, 0.08)' } : {}}
                >
                  {copiedLink ? <Check size={18} /> : <Copy size={18} />} {copiedLink ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className="border-t border-[var(--umbil-divider)] pt-6 mt-6">
                <h3 className="font-bold text-[var(--umbil-text)] mb-2">Email invite</h3>
                <p className="text-sm text-[var(--umbil-muted)] mb-4">Send the anonymous form to a learner who was not in the room, or who needs the link again.</p>
                <form onSubmit={sendInvite} className="flex flex-col gap-3">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="email"
                      required
                      value={inviteEmail}
                      onChange={(event) => setInviteEmail(event.target.value)}
                      placeholder="learner@example.com"
                      className="flex-1 min-w-0 px-4 py-2.5 bg-[var(--umbil-bg)] border border-[var(--umbil-divider)] rounded-xl text-[var(--umbil-text)] outline-none text-sm focus:border-[var(--umbil-brand-teal)]"
                    />
                    <button type="submit" disabled={sendingInvite || isClosed} className="btn btn--primary flex items-center justify-center gap-2 whitespace-nowrap">
                      <Send size={16} /> {sendingInvite ? 'Sending…' : 'Send'}
                    </button>
                  </div>
                  {inviteStatus === 'success' && <p className="text-sm font-medium text-[var(--umbil-brand-teal)]">Invitation sent.</p>}
                  {inviteStatus === 'error' && <p className="text-sm font-medium text-red-600">Could not send the invitation. Please try again.</p>}
                </form>
              </div>
            </div>

            <div className="bg-[var(--umbil-surface)] border border-[var(--umbil-card-border)] rounded-2xl p-6 shadow-sm flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-12 h-12 shrink-0 bg-[var(--umbil-brand-teal)]/10 text-[var(--umbil-brand-teal)] rounded-full flex items-center justify-center">
                  <Tablet size={24} />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-lg text-[var(--umbil-text)]">Kiosk mode</h3>
                  <p className="text-sm text-[var(--umbil-muted)]">Resets for the next learner.</p>
                </div>
              </div>
              <button type="button" className="btn btn--outline shrink-0 self-start sm:self-auto" onClick={() => window.open(`${publicUrl}?kiosk=true`, '_blank')} disabled={isClosed}>
                Launch kiosk
              </button>
            </div>
          </div>

          <div className="space-y-8">
            <div className="bg-[var(--umbil-surface)] border border-[var(--umbil-card-border)] rounded-2xl p-6 shadow-sm">
              <h2 className="text-xl font-bold text-[var(--umbil-text)] mb-6">Progress Tracking</h2>
              <div className="flex justify-between items-end mb-4">
                <span className="text-4xl font-black text-[var(--umbil-brand-teal)]">{responses}</span>
                <span className="text-[var(--umbil-muted)] font-bold mb-1">{responses === 1 ? 'Response' : 'Responses'}</span>
              </div>
              {isClosed ? (
                <div className="bg-[var(--umbil-brand-teal)]/10 text-[var(--umbil-text)] p-4 rounded-xl flex items-start gap-3">
                  <CheckCircle2 className="shrink-0 mt-0.5 text-[var(--umbil-brand-teal)]" />
                  <div>
                    <p className="font-bold">Form closed</p>
                    <p className="text-sm mt-1 text-[var(--umbil-muted)]">Learners can no longer submit feedback using this link or QR code.</p>
                  </div>
                </div>
              ) : (
                <div className="bg-[var(--umbil-brand-teal)]/10 text-[var(--umbil-text)] p-4 rounded-xl">
                  <p className="font-bold">Collecting anonymous feedback</p>
                  <p className="text-sm mt-1 text-[var(--umbil-muted)]">Results appear as soon as the first learner submits. Close the form when the session is finished.</p>
                </div>
              )}
            </div>

            <div className="bg-[var(--umbil-surface)] border border-[var(--umbil-card-border)] rounded-xl p-8 flex flex-col items-center text-center shadow-sm">
              <h3 className="font-bold text-lg mb-4 flex items-center gap-2 text-[var(--umbil-text)]"><QrCode size={18} className="text-[var(--umbil-brand-teal)]" /> Scan to Start</h3>
              <div className="bg-white p-2 border border-[var(--umbil-divider)] rounded-lg mb-4">
                <img src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(publicUrl)}`} alt="QR Code" className="w-32 h-32" />
              </div>
              <p className="text-xs text-[var(--umbil-muted)] mb-4">Display this at the end of the teaching session.</p>
              <button onClick={printQR} className="text-xs font-bold text-[var(--umbil-brand-teal)] hover:underline">Print QR Card</button>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-[var(--umbil-divider)] pt-12">
        <h2 className="text-xl font-bold mb-6 text-[var(--umbil-text)]">Questionnaire Preview</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-1 space-y-6">
            <div className="bg-[var(--umbil-surface)] border border-[var(--umbil-card-border)] rounded-xl p-6">
              <h3 className="font-bold text-sm uppercase text-[var(--umbil-muted)] mb-4">Core Questions</h3>
              <p className="text-sm text-[var(--umbil-text)]">The 10 scored questions are fixed and aligned with GMC Good Medical Practice.</p>
            </div>

            <div className="bg-[var(--umbil-surface)] border border-[var(--umbil-card-border)] rounded-xl p-6">
              <h3 className="font-bold text-sm uppercase text-[var(--umbil-muted)] mb-4">Optional Written Questions</h3>
              <div className="space-y-3 mb-4">
                {included.map((question) => (
                  <div key={question.id} className="flex items-start gap-2">
                    <p className="flex-1 text-sm text-[var(--umbil-text)]">{question.text}</p>
                    <button type="button" onClick={() => void saveOptionalQuestions(optionalIds.filter((item) => item !== question.id))} className="text-[var(--umbil-muted)] hover:text-red-500" aria-label={`Remove ${question.text}`}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                {available.map((question) => (
                  <button
                    key={question.id}
                    type="button"
                    onClick={() => void saveOptionalQuestions([...optionalIds, question.id])}
                    className="w-full py-2 px-3 border border-dashed border-[var(--umbil-divider)] rounded-lg text-sm text-[var(--umbil-muted)] hover:text-[var(--umbil-brand-teal)] hover:border-[var(--umbil-brand-teal)] flex items-center justify-center gap-2 text-left"
                  >
                    <Plus size={16} className="shrink-0" /> {question.text}
                  </button>
                ))}
              </div>
              {savingQuestions && <p className="text-xs text-[var(--umbil-muted)] mt-2 text-center">Saving...</p>}
            </div>

            <div className="bg-[var(--umbil-surface)] border border-[var(--umbil-card-border)] rounded-xl p-6">
              <h3 className="font-bold text-sm uppercase text-[var(--umbil-muted)] mb-2">Custom Questions</h3>
              <p className="text-sm text-[var(--umbil-text)] mb-4">Add up to 2 optional questions for this session.</p>
              <div className="space-y-3 mb-4">
                {customQuestions.map((question, index) => (
                  <div key={index} className="relative">
                    <input
                      type="text"
                      value={question}
                      disabled={isClosed}
                      onChange={(event) => {
                        const next = [...customQuestions];
                        next[index] = event.target.value;
                        setCustomQuestions(next);
                      }}
                      onBlur={(event) => {
                        const next = [...customQuestions];
                        next[index] = event.target.value;
                        void saveCustomQuestions(next);
                      }}
                      placeholder="e.g. Which case should we cover next time?"
                      className="w-full p-3 pr-10 border border-[var(--umbil-divider)] rounded-xl text-sm focus:border-[var(--umbil-brand-teal)] outline-none bg-[var(--umbil-bg)] text-[var(--umbil-text)]"
                    />
                    <button type="button" onClick={() => void saveCustomQuestions(customQuestions.filter((_, itemIndex) => itemIndex !== index))} className="absolute right-2 top-2.5 text-[var(--umbil-muted)] hover:text-red-500">
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
              {customQuestions.length < TEACHING_CUSTOM_QUESTION_LIMIT && !isClosed && (
                <button type="button" onClick={() => setCustomQuestions([...customQuestions, ''])} className="w-full py-2 border border-dashed border-[var(--umbil-divider)] rounded-lg text-sm text-[var(--umbil-muted)] hover:text-[var(--umbil-brand-teal)] flex items-center justify-center gap-2">
                  <Plus size={16} /> Add Question
                </button>
              )}
            </div>

            <a href={publicUrl} target="_blank" rel="noopener noreferrer" className="btn btn--primary w-full flex items-center justify-center gap-2">
              View Live Form <ExternalLink size={14} />
            </a>
          </div>

          <div className="md:col-span-2">
            <div className="bg-[var(--umbil-surface)] border border-[var(--umbil-card-border)] rounded-xl p-8 shadow-sm">
              <div className="text-center pb-6 border-b border-[var(--umbil-divider)] mb-6">
                <h4 className="font-bold text-xl text-[var(--umbil-text)]">{form?.title || TEACHING_FEEDBACK_INTRO.title}</h4>
                <p className="text-sm text-[var(--umbil-muted)] mt-2">{TEACHING_FEEDBACK_INTRO.body}</p>
              </div>

              <div className="space-y-6">
                {TEACHING_FEEDBACK_QUESTIONS.map((question, index) => (
                  <div key={question.id} className="flex gap-4">
                    <span className="text-xs font-bold text-[var(--umbil-muted)] mt-1 w-6">{index + 1}.</span>
                    <div className="flex-1">
                      <p className="font-medium text-[var(--umbil-text)] text-sm">{question.text}</p>
                      <div className="flex gap-1 mt-2">
                        {TEACHING_FEEDBACK_SCALE.slice(0, 5).map((scale) => <div key={scale.value} className="h-2 flex-1 bg-[var(--umbil-hover-bg)] rounded-sm"></div>)}
                      </div>
                    </div>
                  </div>
                ))}

                {normalizeCustomQuestions(customQuestions).length > 0 && (
                  <div className="border-t border-dashed border-[var(--umbil-divider)] pt-6 mt-6">
                    <p className="text-xs font-bold uppercase text-[var(--umbil-brand-teal)] mb-4">Custom questions</p>
                    {normalizeCustomQuestions(customQuestions).map((question) => (
                      <div key={question} className="flex gap-4 mb-4">
                        <span className="text-xs font-bold text-[var(--umbil-muted)] mt-1 w-6">+</span>
                        <p className="font-medium text-[var(--umbil-text)] text-sm">{question}</p>
                      </div>
                    ))}
                  </div>
                )}

                {included.length > 0 && (
                  <div className="border-t border-dashed border-[var(--umbil-divider)] pt-6 mt-6">
                    <p className="text-xs font-bold uppercase text-[var(--umbil-brand-teal)] mb-4">Optional written questions</p>
                    {included.map((question) => (
                      <div key={question.id} className="flex gap-4 mb-4">
                        <span className="text-xs font-bold text-[var(--umbil-muted)] mt-1 w-6">+</span>
                        <p className="font-medium text-[var(--umbil-text)] text-sm">{question.text}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
