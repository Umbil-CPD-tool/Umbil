'use client';

import { useEffect, useState, Suspense } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import Link from 'next/link';
import { ArrowLeft, Share2, BarChart3 } from 'lucide-react';
import { calculateTeachingFeedbackAnalytics, TeachingFeedbackAnalyticsResult } from '@/lib/teaching-feedback-analytics';
import TeachingShareGatherTab from '@/components/teaching/TeachingShareGatherTab';
import TeachingResultsReflectionTab from '@/components/teaching/TeachingResultsReflectionTab';

function TeachingFeedbackFormContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const id = params?.id as string;
  const router = useRouter();

  const tabParam = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<'share_and_gather' | 'results_and_reflection'>(
    tabParam === 'results_and_reflection' ? 'results_and_reflection' : 'share_and_gather'
  );

  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(null);
  const [analytics, setAnalytics] = useState<TeachingFeedbackAnalyticsResult | null>(null);

  useEffect(() => {
    fetchFormData();
  }, [id]);

  const fetchFormData = async () => {
    if (!id) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.push('/psq?tab=tf');
      return;
    }

    const { data, error } = await supabase
      .from('teaching_feedback_forms')
      .select('*, teaching_feedback_responses(id, answers, created_at)')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (error || !data) {
      console.error('Error fetching teaching feedback form', error);
      router.push('/psq?tab=tf');
      return;
    }

    setForm(data);
    setAnalytics(calculateTeachingFeedbackAnalytics(data, data.teaching_feedback_responses || []));
    setLoading(false);
  };

  const handleCloseForm = async () => {
    if (!window.confirm('Close this form? Learners will no longer be able to submit feedback using your link or QR code.')) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase
      .from('teaching_feedback_forms')
      .update({ status: 'closed', updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', user.id);

    if (error) {
      console.error('Error closing teaching feedback form', error);
      alert('Could not close this form. Please try again.');
      return;
    }

    fetchFormData();
  };

  if (loading) return <div className="p-10 flex justify-center"><div className="animate-spin w-8 h-8 border-4 border-teal-500 rounded-full border-t-transparent"></div></div>;

  const responses = analytics?.stats.totalResponses || 0;
  const isClosed = form?.status === 'closed';

  return (
    <section className="bg-[var(--umbil-bg)] min-h-screen pb-20">
      <div className="container mx-auto max-w-[1000px] px-5 py-8">
        <div className="mb-6">
          <Link href="/psq?tab=tf" className="inline-flex items-center gap-2 text-[var(--umbil-muted)] hover:text-[var(--umbil-brand-teal)] text-sm font-medium mb-4">
            <ArrowLeft size={16} /> Back to Appraisals Hub
          </Link>
          <div className="flex justify-between items-start gap-4">
            <div>
              <h1 className="text-2xl font-bold text-[var(--umbil-text)] flex items-center gap-3">
                {form.title}
                {isClosed && (
                  <span className="px-3 py-1 bg-[var(--umbil-brand-teal)]/10 text-[var(--umbil-brand-teal)] border border-[var(--umbil-brand-teal)]/20 text-xs font-bold rounded-full align-middle">Closed</span>
                )}
              </h1>
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                {!isClosed && (
                  <span className="px-2 py-0.5 rounded text-xs font-bold uppercase bg-[var(--umbil-brand-teal)]/10 text-[var(--umbil-brand-teal)] border border-[var(--umbil-brand-teal)]/20">
                    Collecting Responses
                  </span>
                )}
                <span className="text-sm text-[var(--umbil-muted)]">
                  • {form.activity_type} • {form.activity_date ? new Date(`${form.activity_date}T00:00:00`).toLocaleDateString() : new Date(form.created_at).toLocaleDateString()}
                </span>
              </div>
            </div>

            {!isClosed && (
              <button onClick={handleCloseForm} className="btn btn--primary bg-emerald-600 hover:bg-emerald-700 shadow-sm whitespace-nowrap">
                Close Form
              </button>
            )}
          </div>
        </div>

        <div className="flex border-b border-[var(--umbil-divider)] mb-8 overflow-x-auto">
          <TabButton id="share_and_gather" label="Share & Gather" icon={<Share2 size={16} />} active={activeTab} set={setActiveTab} />
          <TabButton id="results_and_reflection" label="Results & Reflection" icon={<BarChart3 size={16} />} active={activeTab} set={setActiveTab} />
        </div>

        {activeTab === 'share_and_gather' && (
          <TeachingShareGatherTab id={id} form={form} responses={responses} />
        )}

        {activeTab === 'results_and_reflection' && analytics && (
          <TeachingResultsReflectionTab form={form} analytics={analytics} />
        )}
      </div>
    </section>
  );
}

function TabButton({ id, label, icon, active, set }: any) {
  return (
    <button
      onClick={() => set(id)}
      className={`
        flex items-center gap-2 px-6 py-4 border-b-2 transition-all whitespace-nowrap
        ${active === id
          ? 'border-[var(--umbil-brand-teal)] text-[var(--umbil-brand-teal)] font-bold'
          : 'border-transparent text-[var(--umbil-muted)] hover:text-[var(--umbil-text)] font-medium'}
      `}
    >
      {icon} {label}
    </button>
  );
}

export default function TeachingFeedbackFormPage() {
  return (
    <Suspense fallback={<div className="p-10 flex justify-center"><div className="animate-spin w-8 h-8 border-4 border-teal-500 rounded-full border-t-transparent"></div></div>}>
      <TeachingFeedbackFormContent />
    </Suspense>
  );
}
