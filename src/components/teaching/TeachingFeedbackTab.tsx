'use client';

import { useEffect, useState, useImperativeHandle } from 'react';
import { supabase } from '@/lib/supabase';
import Link from 'next/link';
import { Check, GraduationCap, Trash2, X } from 'lucide-react';
import { useUserEmail } from '@/hooks/useUserEmail';
import {
  TEACHING_FEEDBACK_ACTIVITY_TYPES,
  isTeachingFeedbackActivityType,
} from '@/lib/teaching-feedback-questions';
import styles from '@/components/psq/psq.module.css';

const todayIsoDate = () => new Date().toISOString().slice(0, 10);

export default function TeachingFeedbackTab({ onRef }: { onRef?: (ref: { openModal: () => void }) => void }) {
  const { email } = useUserEmail();
  const [forms, setForms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [activityDate, setActivityDate] = useState(todayIsoDate());
  const [activityType, setActivityType] = useState<(typeof TEACHING_FEEDBACK_ACTIVITY_TYPES)[number]>('Lecture');
  const [creating, setCreating] = useState(false);

  useImperativeHandle(onRef, () => ({
    openModal: () => handleCreateOpen(),
  }));

  useEffect(() => {
    if (email) fetchForms();
  }, [email]);

  const fetchForms = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from('teaching_feedback_forms')
      .select('*, teaching_feedback_responses(count)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (data) setForms(data);
    setLoading(false);
  };

  const handleCreateOpen = () => {
    setTitle(`Teaching session ${new Date().getFullYear()}`);
    setActivityDate(todayIsoDate());
    setActivityType('Lecture');
    setIsModalOpen(true);
  };

  const createForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle || !activityDate || !isTeachingFeedbackActivityType(activityType)) {
      alert('Please add a title, date and type of educational activity.');
      return;
    }

    setCreating(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data, error } = await supabase
        .from('teaching_feedback_forms')
        .insert({
          user_id: user.id,
          title: cleanTitle,
          activity_date: activityDate,
          activity_type: activityType,
          status: 'open',
        })
        .select()
        .single();

      if (error) {
        console.error('Error creating teaching feedback form:', error);
        alert('Failed to create teaching feedback form.');
      } else if (data) {
        setForms([{ ...data, teaching_feedback_responses: [{ count: 0 }] }, ...forms]);
        setIsModalOpen(false);
      }
    }
    setCreating(false);
  };

  const deleteForm = async (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    if (!window.confirm('Are you sure? This will delete the form AND all learner responses.')) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase.from('teaching_feedback_forms').delete().eq('id', id).eq('user_id', user.id);
    if (!error) setForms(forms.filter((form) => form.id !== id));
  };

  return (
    <div className="animate-in fade-in duration-300">
      <div className="bg-[var(--umbil-brand-teal)]/5 border border-[var(--umbil-brand-teal)]/20 rounded-xl p-4 mb-8 flex items-start gap-3">
        <div className="bg-[var(--umbil-brand-teal)]/10 p-2 rounded-lg text-[var(--umbil-brand-teal)] mt-0.5">
          <Check size={18} />
        </div>
        <div>
          <h4 className="font-bold text-[var(--umbil-text)]">Teaching Feedback</h4>
          <p className="text-[var(--umbil-muted)] text-sm mt-1">
            Create a form, share a link or QR code with learners, and download your appraisal report completely <strong>for free</strong>. Collection, results and PDF export are unlimited.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((item) => <div key={item} className="h-24 bg-[var(--umbil-surface)] rounded-xl animate-pulse"></div>)}
        </div>
      ) : forms.length === 0 ? (
        <div className="bg-[var(--umbil-surface)] border-2 border-dashed border-[var(--umbil-divider)] rounded-xl p-12 text-center">
          <div className="w-16 h-16 bg-[var(--umbil-hover-bg)] text-[var(--umbil-brand-teal)] rounded-full flex items-center justify-center mx-auto mb-4">
            <GraduationCap size={32} />
          </div>
          <h3 className="text-xl font-bold mb-2 text-[var(--umbil-text)]">No teaching feedback forms yet</h3>
          <p className="text-[var(--umbil-muted)] mb-6">Create a form to get a unique learner link and QR code.</p>
          <button onClick={handleCreateOpen} className="btn btn--outline">Create First Form</button>
        </div>
      ) : (
        <div className="grid gap-4">
          {forms.map((form) => {
            const responseCount = form.teaching_feedback_responses?.[0]?.count || 0;
            const isClosed = form.status === 'closed';

            return (
              <div key={form.id} className="bg-[var(--umbil-surface)] border border-[var(--umbil-card-border)] rounded-xl p-6 hover:shadow-md transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 group">
                <div className="flex items-center gap-6">
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center ${responseCount > 0 ? 'bg-[var(--umbil-brand-teal)]/10 text-[var(--umbil-brand-teal)]' : 'bg-[var(--umbil-hover-bg)] text-[var(--umbil-brand-teal)]'}`}>
                    <GraduationCap size={24} />
                  </div>
                  <div>
                    <Link href={`/tf/${form.id}`}>
                      <h3 className="text-lg font-bold text-[var(--umbil-text)] hover:text-[var(--umbil-brand-teal)] transition-colors flex items-center gap-2">
                        {form.title}
                        {isClosed && <span className="text-xs bg-[var(--umbil-brand-teal)]/10 text-[var(--umbil-brand-teal)] border border-[var(--umbil-brand-teal)]/20 px-2 py-0.5 rounded font-bold">Closed</span>}
                      </h3>
                    </Link>
                    <div className="flex items-center gap-3 mt-1 flex-wrap">
                      <span className="text-sm text-[var(--umbil-muted)]">
                        {form.activity_type} · {form.activity_date ? new Date(`${form.activity_date}T00:00:00`).toLocaleDateString() : new Date(form.created_at).toLocaleDateString()}
                      </span>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded ${responseCount > 0 ? 'bg-[var(--umbil-brand-teal)]/10 text-[var(--umbil-brand-teal)]' : 'bg-[var(--umbil-hover-bg)] text-[var(--umbil-muted)]'}`}>
                        {responseCount} {responseCount === 1 ? 'Response' : 'Responses'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 w-full sm:w-auto">
                  {responseCount > 0 ? (
                    <Link href={`/tf/${form.id}?tab=results_and_reflection`} className="flex-1 sm:flex-none px-4 py-2 flex items-center justify-center gap-2 bg-[var(--umbil-brand-teal)] !text-white rounded-lg hover:opacity-90 font-bold text-sm transition-opacity shadow-sm whitespace-nowrap">
                      View Results
                    </Link>
                  ) : (
                    <Link href={`/tf/${form.id}?tab=share_and_gather`} className="text-sm font-bold text-[var(--umbil-brand-teal)] hover:underline">
                      Manage & Share Link
                    </Link>
                  )}

                  <button onClick={(e) => deleteForm(form.id, e)} className="p-2 text-[var(--umbil-muted)] hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors ml-auto sm:ml-0">
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`bg-[var(--umbil-surface)] w-full max-w-md rounded-2xl shadow-2xl p-6 ${styles.animateIn} ${styles.zoomIn95} duration-200`}>
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-[var(--umbil-text)]">Create Teaching Feedback Form</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-[var(--umbil-muted)] hover:text-[var(--umbil-text)]">
                <X size={24} />
              </button>
            </div>

            <form onSubmit={createForm}>
              <div className="mb-4">
                <label className="block text-sm font-bold text-[var(--umbil-text)] mb-2">Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Cardiology tutorial"
                  className="w-full p-3 border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] text-[var(--umbil-text)] rounded-xl focus:border-[var(--umbil-brand-teal)] outline-none"
                  autoFocus
                  maxLength={160}
                />
              </div>

              <div className="mb-4">
                <label className="block text-sm font-bold text-[var(--umbil-text)] mb-2">Date</label>
                <input
                  type="date"
                  value={activityDate}
                  onChange={(e) => setActivityDate(e.target.value)}
                  className="w-full p-3 border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] text-[var(--umbil-text)] rounded-xl focus:border-[var(--umbil-brand-teal)] outline-none"
                />
              </div>

              <div className="mb-8">
                <label className="block text-sm font-bold text-[var(--umbil-text)] mb-2">Type of educational activity</label>
                <select
                  value={activityType}
                  onChange={(e) => setActivityType(e.target.value as (typeof TEACHING_FEEDBACK_ACTIVITY_TYPES)[number])}
                  className="w-full p-3 border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] text-[var(--umbil-text)] rounded-xl focus:border-[var(--umbil-brand-teal)] outline-none"
                >
                  {TEACHING_FEEDBACK_ACTIVITY_TYPES.map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              <div className="flex gap-3">
                <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-3 text-[var(--umbil-text)] font-bold hover:bg-[var(--umbil-hover-bg)] rounded-xl transition-colors">Cancel</button>
                <button type="submit" disabled={creating} className="flex-1 py-3 bg-[var(--umbil-brand-teal)] text-white font-bold rounded-xl hover:bg-teal-700 transition-colors">
                  {creating ? 'Creating...' : 'Create Form'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
