'use client';

import { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import {
  TEACHING_FEEDBACK_FREE_TEXT,
  TEACHING_FEEDBACK_INTRO,
  TEACHING_FEEDBACK_QUESTIONS,
  TEACHING_FEEDBACK_SCALE,
  normalizeCustomQuestions,
  normalizeOptionalQuestionIds,
} from '@/lib/teaching-feedback-questions';
import { Check, ChevronRight, AlertCircle, ShieldCheck } from 'lucide-react';

export default function PublicTeachingFeedbackPage() {
  const params = useParams();
  const id = params?.id as string;
  const searchParams = useSearchParams();
  const isKiosk = searchParams.get('kiosk') === 'true';

  const [loading, setLoading] = useState(true);
  const [formValid, setFormValid] = useState(false);
  const [formClosed, setFormClosed] = useState(false);
  const [formTitle, setFormTitle] = useState('');
  const [activityType, setActivityType] = useState('');
  const [optionalIds, setOptionalIds] = useState<string[]>([]);
  const [customQuestions, setCustomQuestions] = useState<string[]>([]);
  const [timeLeft, setTimeLeft] = useState(5);
  const [started, setStarted] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string | number>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function checkForm() {
      if (!id) return;

      try {
        const res = await fetch(`/api/public/teaching-feedback?id=${id}`, { cache: 'no-store' });
        const data = await res.json().catch(() => ({}));

        if (res.ok) {
          setFormValid(true);
          setFormTitle(typeof data.title === 'string' ? data.title : '');
          setActivityType(typeof data.activity_type === 'string' ? data.activity_type : '');
          setOptionalIds(normalizeOptionalQuestionIds(data.optional_questions));
          setCustomQuestions(normalizeCustomQuestions(data.custom_questions));
        } else {
          setFormValid(false);
          setFormClosed(data?.status === 'closed');
        }
      } catch (error) {
        console.error('Connection error:', error);
        setFormValid(false);
      } finally {
        setLoading(false);
      }
    }
    checkForm();
  }, [id]);

  const optionalQuestions = TEACHING_FEEDBACK_FREE_TEXT.filter((question) => optionalIds.includes(question.id));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    const missing = TEACHING_FEEDBACK_QUESTIONS.filter((question) => answers[question.id] === undefined);
    if (missing.length > 0) {
      alert('Please answer all scored questions, or choose Not applicable.');
      setSubmitting(false);
      return;
    }

    const payload: Record<string, string | number> = {};
    TEACHING_FEEDBACK_QUESTIONS.forEach((question) => {
      payload[question.id] = answers[question.id];
    });
    optionalQuestions.forEach((question) => {
      const value = answers[question.id];
      if (typeof value === 'string' && value.trim()) payload[question.id] = value;
    });
    customQuestions.forEach((_, index) => {
      const value = answers[`custom_${index}`];
      if (typeof value === 'string' && value.trim()) payload[`custom_${index}`] = value;
    });

    try {
      const res = await fetch('/api/public/teaching-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          form_id: id,
          answers: payload,
        }),
      });

      if (res.ok) {
        setCompleted(true);
        window.scrollTo(0, 0);
      } else {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Submission failed');
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Submission failed';
      alert(`Error: ${message}`);
      setSubmitting(false);
    }
  };

  const setAnswer = (questionId: string, value: string | number) => {
    setAnswers((current) => ({ ...current, [questionId]: value }));
  };

  useEffect(() => {
    if (!completed || !isKiosk) return;
    const timer = setInterval(() => {
      setTimeLeft((current) => {
        if (current <= 1) {
          clearInterval(timer);
          window.location.reload();
          return 0;
        }
        return current - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [completed, isKiosk]);

  if (loading) return <div className="min-h-screen bg-[var(--umbil-bg)]" />;

  if (!formValid) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--umbil-bg)] text-center">
        <div className="max-w-sm">
          <AlertCircle className="w-12 h-12 text-[var(--umbil-muted)] mx-auto mb-4" />
          <h1 className="text-lg font-bold text-[var(--umbil-text)]">
            {formClosed ? 'This teaching feedback form is now closed' : 'Feedback Form Not Found'}
          </h1>
          <p className="text-[var(--umbil-muted)] mt-2">
            {formClosed
              ? 'Thank you — this educator has already closed the form.'
              : 'This form may have been closed or the link may be incorrect.'}
          </p>
        </div>
      </div>
    );
  }

  if (completed) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--umbil-bg)] text-center">
        <div className="max-w-md w-full">
          <div className="w-16 h-16 bg-[var(--umbil-brand-teal)]/10 text-[var(--umbil-brand-teal)] rounded-full flex items-center justify-center mx-auto mb-6">
            <Check size={32} strokeWidth={3} />
          </div>
          <h2 className="text-2xl font-bold text-[var(--umbil-text)] mb-4">Thank you</h2>
          <p className="text-[var(--umbil-muted)] mb-8">Your feedback has been recorded anonymously.</p>
          {isKiosk && (
            <p className="text-sm text-[var(--umbil-muted)]">Next learner in {timeLeft}s...</p>
          )}
        </div>
      </div>
    );
  }

  if (!started) {
    return (
      <div className="min-h-screen bg-[var(--umbil-bg)] flex items-center justify-center p-4">
        <div className="max-w-lg w-full bg-[var(--umbil-surface)] rounded-xl shadow-sm border border-[var(--umbil-card-border)] p-8 text-center">
          <h1 className="text-2xl font-bold text-[var(--umbil-text)] mb-2">{TEACHING_FEEDBACK_INTRO.title}</h1>
          {formTitle && (
            <p className="text-sm font-semibold text-[var(--umbil-brand-teal)] mb-4">
              {formTitle}{activityType ? ` · ${activityType}` : ''}
            </p>
          )}
          <p className="text-[var(--umbil-muted)] mb-8 leading-relaxed">{TEACHING_FEEDBACK_INTRO.body}</p>

          <div className="flex items-center justify-center gap-2 text-sm text-[var(--umbil-brand-teal)] bg-[var(--umbil-brand-teal)]/10 p-3 rounded-lg mb-8 border border-[var(--umbil-brand-teal)]/20">
            <ShieldCheck size={16} /> 100% Anonymous • No Umbil account needed
          </div>

          <button
            onClick={() => setStarted(true)}
            className="w-full py-4 bg-[var(--umbil-brand-teal)] text-white font-bold rounded-lg hover:opacity-90 transition-opacity"
          >
            Start Feedback
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--umbil-bg)] py-12 px-4">
      <form onSubmit={handleSubmit} className="max-w-2xl mx-auto space-y-8 pb-20">
        {TEACHING_FEEDBACK_QUESTIONS.map((question, index) => (
          <div key={question.id} className="bg-[var(--umbil-surface)] p-6 sm:p-8 rounded-xl border border-[var(--umbil-card-border)] shadow-sm">
            <div className="mb-6">
              <span className="text-xs font-bold text-[var(--umbil-muted)] uppercase tracking-wide">Question {index + 1}</span>
              <h3 className="text-lg font-semibold text-[var(--umbil-text)] mt-1">{question.text}</h3>
            </div>
            <div className="space-y-3">
              {TEACHING_FEEDBACK_SCALE.map((option) => {
                const selected = answers[question.id] === option.value;
                return (
                  <label
                    key={option.value}
                    className={`flex items-center gap-4 p-4 rounded-lg border cursor-pointer transition-colors ${
                      selected
                        ? 'border-[var(--umbil-brand-teal)] bg-[var(--umbil-brand-teal)]/10 text-[var(--umbil-text)]'
                        : 'border-[var(--umbil-divider)] bg-[var(--umbil-bg)] text-[var(--umbil-text)] hover:border-[var(--umbil-brand-teal)]/40'
                    }`}
                  >
                    <input
                      type="radio"
                      name={question.id}
                      value={option.value}
                      checked={selected}
                      onChange={() => setAnswer(question.id, option.value)}
                      className="w-5 h-5 accent-[var(--umbil-brand-teal)]"
                    />
                    <span>{option.label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}

        {customQuestions.map((question, index) => (
          <div key={`custom_${index}`} className="bg-[var(--umbil-surface)] p-6 sm:p-8 rounded-xl border border-[var(--umbil-card-border)] shadow-sm relative overflow-hidden">
            <div className="absolute top-0 right-0 bg-[var(--umbil-hover-bg)] text-[var(--umbil-muted)] text-[10px] font-bold px-3 py-1 rounded-bl-lg uppercase tracking-wide">
              Optional
            </div>
            <div className="mb-6">
              <span className="text-xs font-bold text-[var(--umbil-brand-teal)] uppercase tracking-wide">Session question</span>
              <h3 className="text-lg font-semibold text-[var(--umbil-text)] mt-1">{question}</h3>
            </div>
            <div className="mb-2 text-xs text-amber-600 font-medium flex items-center gap-1">
              <AlertCircle size={12} /> Please do not include names or other identifying details.
            </div>
            <textarea
              className="w-full p-4 bg-[var(--umbil-bg)] text-[var(--umbil-text)] border border-[var(--umbil-divider)] rounded-lg h-32 focus:border-[var(--umbil-brand-teal)] outline-none"
              placeholder="Optional..."
              value={typeof answers[`custom_${index}`] === 'string' ? answers[`custom_${index}`] : ''}
              onChange={(e) => setAnswer(`custom_${index}`, e.target.value)}
            />
          </div>
        ))}

        {optionalQuestions.map((question) => (
          <div key={question.id} className="bg-[var(--umbil-surface)] p-6 sm:p-8 rounded-xl border border-[var(--umbil-card-border)] shadow-sm relative overflow-hidden">
            <div className="absolute top-0 right-0 bg-[var(--umbil-hover-bg)] text-[var(--umbil-muted)] text-[10px] font-bold px-3 py-1 rounded-bl-lg uppercase tracking-wide">
              Optional
            </div>
            <div className="mb-6">
              <span className="text-xs font-bold text-[var(--umbil-brand-teal)] uppercase tracking-wide">Written Feedback</span>
              <h3 className="text-lg font-semibold text-[var(--umbil-text)] mt-1">{question.text}</h3>
            </div>
            <div>
              <div className="mb-2 text-xs text-amber-600 font-medium flex items-center gap-1">
                <AlertCircle size={12} /> Please do not include names or other identifying details.
              </div>
              <textarea
                className="w-full p-4 bg-[var(--umbil-bg)] text-[var(--umbil-text)] border border-[var(--umbil-divider)] rounded-lg h-32 focus:border-[var(--umbil-brand-teal)] outline-none"
                placeholder="Optional..."
                value={typeof answers[question.id] === 'string' ? answers[question.id] : ''}
                onChange={(e) => setAnswer(question.id, e.target.value)}
              />
            </div>
          </div>
        ))}

        <button
          type="submit"
          disabled={submitting}
          className={`w-full py-5 bg-[var(--umbil-brand-teal)] text-white font-bold text-lg rounded-xl shadow-lg shadow-teal-500/20 transition-all flex items-center justify-center gap-2 ${submitting ? 'opacity-70' : 'hover:opacity-90'}`}
        >
          {submitting ? 'Submitting...' : 'Submit Feedback'} <ChevronRight />
        </button>
      </form>
    </div>
  );
}
