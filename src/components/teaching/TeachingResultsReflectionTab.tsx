'use client';

import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { Printer, Download, TrendingUp, Award, Activity, MessageSquareQuote, Info, FileText } from 'lucide-react';
import { TeachingFeedbackAnalyticsResult, teachingFeedbackCommentItems } from '@/lib/teaching-feedback-analytics';
import { TEACHING_FEEDBACK_FOOTER_TEXT } from '@/lib/teaching-feedback-questions';
import { addCPD } from '@/lib/store';
import { useCpdStreaks } from '@/hooks/useCpdStreaks';
import StreakPopup from '@/components/home/StreakPopup';
import { getStreakCelebration, type LearningMilestone } from '@umbil/shared';
import { parseAppraisalPack } from '@/lib/appraisalAi';
import { buildFeedbackReport, cycleReportFileName, feedbackReportToHtml, gmcBenchmarkNote } from '@/lib/feedbackReport';
import { ReflectionPanel, type ReflectionPanelHandle } from '@/components/feedback/ReflectionPanel';
import { reflectionHasContent, reflectionToPlainText, sanitizeReflectionHtml } from '@/lib/reflectionHtml';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell, ReferenceLine,
} from 'recharts';

export default function TeachingResultsReflectionTab({
  form,
  analytics,
}: {
  form: any;
  analytics: TeachingFeedbackAnalyticsResult;
}) {
  const { hasLoggedThisWeek, currentStreak, totalLogs, loading: streaksLoading, refetch: refetchStreaks } = useCpdStreaks();
  const [isStreakPopupOpen, setIsStreakPopupOpen] = useState(false);
  const [streakToDisplay, setStreakToDisplay] = useState(0);
  const [milestoneToDisplay, setMilestoneToDisplay] = useState<LearningMilestone | null>(null);
  const [reflection, setReflection] = useState('');
  const [isSavingReflection, setIsSavingReflection] = useState(false);
  const [reflectionSaved, setReflectionSaved] = useState(false);
  const reflectionRef = useRef<ReflectionPanelHandle>(null);
  const reflectionLoaded = useRef(false);
  const [isSavingLog, setIsSavingLog] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  const responses = analytics.stats.totalResponses;
  const resultsReady = analytics.stats.resultsReady;
  const effectiveComments = teachingFeedbackCommentItems(analytics, 'effective');
  const improveComments = teachingFeedbackCommentItems(analytics, 'improve');
  const learnedComments = teachingFeedbackCommentItems(analytics, 'learned');
  const additionalComments = teachingFeedbackCommentItems(analytics, 'additional');

  useEffect(() => {
    if (reflectionLoaded.current || !form?.id) return;
    reflectionLoaded.current = true;
    if (typeof form.clinician_reflection === 'string' && reflectionHasContent(form.clinician_reflection)) {
      setReflection(form.clinician_reflection);
    }
  }, [form?.id, form?.clinician_reflection]);

  const handleSaveToLog = async () => {
    if (!reflectionHasContent(reflection)) return;
    setIsSavingLog(true);
    const celebration = streaksLoading
      ? { show: false, streakCount: currentStreak, milestone: null as LearningMilestone | null }
      : getStreakCelebration({ hasLoggedThisWeek, currentStreak, totalLogs });

    const { error } = await addCPD({
      timestamp: new Date().toISOString(),
      question: `Teaching Feedback Review - ${form.title}`,
      answer: `Reviewed teaching feedback from ${responses} learners. Overall score: ${analytics.stats.averageScore}/5.0.`,
      reflection: reflectionToPlainText(reflection),
      tags: ['Teaching Feedback', 'Education', 'Appraisal', 'Domain 1', 'Domain 3'],
      duration: 10,
    }, { exemptFromFreeLimit: true });

    if (error) {
      alert('Could not save to Capture learning. Please try again.');
    } else if (celebration.show) {
      setStreakToDisplay(celebration.streakCount);
      setMilestoneToDisplay(celebration.milestone);
      setIsStreakPopupOpen(true);
      void refetchStreaks();
    } else {
      alert('Saved to Capture learning successfully!');
      void refetchStreaks();
    }

    setIsSavingLog(false);
  };

  const buildReport = () => {
    const activityDate = form?.activity_date
      ? new Date(`${form.activity_date}T00:00:00`).toLocaleDateString('en-GB')
      : form?.created_at
        ? new Date(form.created_at).toLocaleDateString('en-GB')
        : new Date().toLocaleDateString('en-GB');
    const writtenReflection = sanitizeReflectionHtml(reflectionRef.current?.getHtml() || reflection);

    return buildFeedbackReport({
      docTitle: cycleReportFileName('TF', form?.title || 'Teaching Feedback'),
      title: form?.title || 'Teaching Feedback',
      kindLabel: 'Teaching Feedback Report',
      dateRange: activityDate,
      responseCount: analytics.stats.totalResponses,
      averageScore: String(analytics.stats.averageScore),
      topArea: analytics.stats.topArea,
      scoreTitle: 'Question Scores',
      scoreRows: analytics.questionBreakdown.map((row) => ({
        name: row.name,
        score: typeof row.score === 'number' ? row.score.toFixed(2) : String(row.score ?? ''),
      })),
      contextTitle: 'Educational Activity',
      contextRows: [
        { name: 'Activity type', value: form?.activity_type || 'Not recorded' },
        { name: 'Activity date', value: activityDate },
        { name: 'Responses', value: String(analytics.stats.totalResponses) },
      ],
      benchmarkNote: gmcBenchmarkNote(analytics.stats.averageScore),
      pack: parseAppraisalPack(''),
      breakdown: analytics.breakdown,
      useScoreGmcFallback: true,
      separatePdp: false,
      reflection: writtenReflection,
      commentsTitle: 'Learner Comments',
      commentColumns: [
        {
          groups: [
            { title: 'Particularly Effective', tone: 'good', items: effectiveComments },
            { title: 'Learning to Apply', tone: 'good', items: learnedComments },
          ],
        },
        {
          groups: [
            { title: 'How Teaching Could Improve', tone: 'improve', items: improveComments },
            { title: 'Additional Comments', tone: 'neutral', items: additionalComments },
          ],
        },
      ],
      customTitle: 'Custom Questions',
      customFeedback: analytics.customFeedback ?? [],
    });
  };

  const saveReflection = async () => {
    const html = sanitizeReflectionHtml(reflectionRef.current?.getHtml() || reflection);
    if (!reflectionHasContent(html)) return;
    setReflection(html);
    setIsSavingReflection(true);
    setReflectionSaved(false);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { error } = await supabase
        .from('teaching_feedback_forms')
        .update({ clinician_reflection: html, updated_at: new Date().toISOString() })
        .eq('id', form.id)
        .eq('user_id', user.id);
      if (error) throw error;
      setReflectionSaved(true);
    } catch (error) {
      console.error(error);
      alert('Could not save your reflection. Please try again.');
    } finally {
      setIsSavingReflection(false);
    }
  };

  const printReport = () => {
    const report = buildReport();
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Please allow popups to print your report.');
      return;
    }
    printWindow.document.open();
    printWindow.document.write(feedbackReportToHtml(report, { autoPrint: true }));
    printWindow.document.title = report.docTitle;
    printWindow.document.close();
  };

  const downloadReport = async () => {
    setIsDownloadingPdf(true);
    try {
      const { downloadFeedbackReport } = await import('@/components/feedback/downloadFeedbackReport');
      await downloadFeedbackReport(buildReport());
    } catch (error) {
      console.error(error);
      alert('Could not create the PDF. Please try again.');
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const StatCard = ({ label, value, sub, icon, isText = false }: any) => (
    <div className="bg-[var(--umbil-surface)] p-5 rounded-[var(--umbil-radius-lg)] shadow-[var(--umbil-shadow-sm)] border border-[var(--umbil-card-border)] flex flex-col justify-between h-full">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-xs font-bold text-[var(--umbil-muted)] uppercase tracking-wider">{label}</h3>
        <div className="text-[var(--umbil-brand-teal)] opacity-80">{icon}</div>
      </div>
      <div>
        <span className={`font-extrabold text-[var(--umbil-text)] ${isText ? 'text-xl line-clamp-2' : 'text-3xl'}`} title={isText ? value : ''}>
          {value}
        </span>
        {sub && <div className="text-xs font-medium text-[var(--umbil-muted)] mt-1">{sub}</div>}
      </div>
    </div>
  );

  if (!resultsReady) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-8 text-center max-w-2xl mx-auto mt-8">
        <h3 className="text-xl font-bold text-amber-900 mb-2">Waiting for learner feedback</h3>
        <p className="text-amber-800">
          Aggregated results and written comments will appear here after the first anonymous response.
        </p>
      </div>
    );
  }

  return (
    <div className="animate-in fade-in duration-300 space-y-8 mt-4">
      <div className="flex justify-between items-end mb-2 gap-3 flex-wrap">
        <div>
          <h2 className="text-2xl font-bold text-[var(--umbil-text)]">Results & Reflection</h2>
          <p className="text-[var(--umbil-muted)] mt-1">Aggregated learner feedback for this teaching session.</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button type="button" onClick={printReport} className="btn btn--outline flex items-center gap-2">
            <Printer size={16} /> Print
          </button>
          <button type="button" onClick={() => void downloadReport()} disabled={isDownloadingPdf} className="btn btn--primary flex items-center gap-2">
            <Download size={16} /> {isDownloadingPdf ? 'Preparing PDF…' : 'Download PDF'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard label="Total Responses" value={analytics.stats.totalResponses} sub="Learners" icon={<Activity size={20} />} />
        <StatCard label="Overall Score" value={analytics.stats.averageScore} sub="/ 5.0" icon={<TrendingUp size={20} />} />
        <StatCard label="Highest Rated Item" value={analytics.stats.topArea} sub="Question" icon={<Award size={20} />} isText />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[var(--umbil-surface)] border border-[var(--umbil-card-border)] rounded-xl p-6 shadow-sm flex flex-col">
          <div className="mb-4">
            <h3 className="font-bold flex items-center gap-2 text-[var(--umbil-text)]">
              <FileText size={18} className="text-[var(--umbil-brand-teal)]" />
              Breakdown by Domain
            </h3>
            <p className="text-xs text-[var(--umbil-muted)] mt-1 flex items-center gap-1">
              <Info size={12} /> The dotted line indicates the standard GMC target score (4.0).
            </p>
          </div>
          <div className="h-72 w-full text-xs flex-grow">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.breakdown} layout="vertical" margin={{ top: 20, left: 100, right: 30, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="var(--umbil-card-border)" />
                <XAxis type="number" domain={[0, 5]} hide />
                <YAxis type="category" dataKey="name" width={110} axisLine={false} tickLine={false} tick={{ fill: 'var(--umbil-text)', fontWeight: 500 }} />
                <Tooltip cursor={{ fill: 'var(--umbil-hover-bg)' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', background: 'var(--umbil-surface)' }} />
                <ReferenceLine x={4.0} stroke="var(--umbil-muted)" strokeDasharray="3 3" label={{ position: 'top', value: 'GMC Target (4.0)', fill: 'var(--umbil-muted)', fontSize: 10, fontWeight: 600 }} />
                <Bar dataKey="score" radius={4} barSize={20} background={{ fill: 'var(--umbil-hover-bg)', radius: 4 }}>
                  {analytics.breakdown.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={typeof entry.score === 'number' && entry.score < 4.0 ? '#d97706' : 'var(--umbil-brand-teal)'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[var(--umbil-surface)] border border-[var(--umbil-card-border)] rounded-xl p-6 shadow-sm">
          <h3 className="font-bold flex items-center gap-2 text-[var(--umbil-text)] mb-4">
            <FileText size={18} className="text-[var(--umbil-brand-teal)]" />
            Question Scores
          </h3>
          <ul className="space-y-3">
            {analytics.questionBreakdown.map((row) => (
              <li key={row.id} className="flex items-start justify-between gap-4 text-sm">
                <span className="text-[var(--umbil-text)]">{row.name}</span>
                <strong className="text-[var(--umbil-brand-teal)] whitespace-nowrap">
                  {typeof row.score === 'number' ? row.score.toFixed(2) : row.score}
                </strong>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {(effectiveComments.length > 0 || improveComments.length > 0 || learnedComments.length > 0 || additionalComments.length > 0) && (
        <div className="bg-[var(--umbil-surface)] border border-[var(--umbil-card-border)] rounded-xl overflow-hidden shadow-sm">
          <div className="p-5 border-b border-[var(--umbil-card-border)] bg-[var(--umbil-bg)]/50">
            <h3 className="font-bold flex items-center gap-2 text-[var(--umbil-text)]">
              <MessageSquareQuote size={18} className="text-[var(--umbil-brand-teal)]" />
              Learner Comments
            </h3>
            <p className="text-xs text-[var(--umbil-muted)] mt-1">Displayed randomly to protect anonymity.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[var(--umbil-divider)]">
            <div className="p-6 space-y-8">
              <CommentGroup title="Particularly Effective" tone="good" items={effectiveComments} />
              <CommentGroup title="Learning to Apply" tone="good" items={learnedComments} />
            </div>
            <div className="p-6 space-y-8">
              <CommentGroup title="How Teaching Could Improve" tone="improve" items={improveComments} />
              <CommentGroup title="Additional Comments" tone="neutral" items={additionalComments} />
            </div>
          </div>
        </div>
      )}

      {analytics.customFeedback?.length > 0 && (
        <div className="bg-[var(--umbil-surface)] border border-[var(--umbil-card-border)] rounded-xl p-6 shadow-sm">
          <h3 className="font-bold text-[var(--umbil-text)] mb-4">Custom Questions</h3>
          <div className="space-y-4">
            {analytics.customFeedback.map((entry) => (
              <div key={entry.question} className="bg-[var(--umbil-bg)] p-4 rounded-lg border border-[var(--umbil-divider)]">
                <p className="text-xs font-bold text-[var(--umbil-muted)] uppercase mb-3">Q: {entry.question}</p>
                <ul className="space-y-2 text-sm text-[var(--umbil-text)]">
                  {entry.answers.map((answer, index) => (
                    <li key={index} className="pl-3 border-l-2 border-[var(--umbil-divider)]">"{answer}"</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <h3 className="text-lg font-bold text-[var(--umbil-text)] mb-2">Personal reflection</h3>
        <p className="text-sm text-[var(--umbil-muted)] mb-4">
          Reflect on this feedback, identify areas for improvement, and document any planned changes to your teaching.
        </p>
        <ReflectionPanel
          ref={reflectionRef}
          value={reflection}
          onChange={(html) => {
            setReflectionSaved(false);
            setReflection(html);
          }}
          onSaveReflection={() => void saveReflection()}
          isSavingReflection={isSavingReflection}
          reflectionSaved={reflectionSaved}
          onSave={handleSaveToLog}
          isSaving={isSavingLog}
          footer={<div className="px-6 pb-6 text-xs text-gray-400 text-right">{TEACHING_FEEDBACK_FOOTER_TEXT}</div>}
        />
      </div>

      <StreakPopup
        isOpen={isStreakPopupOpen}
        streakCount={streakToDisplay}
        milestone={milestoneToDisplay}
        onClose={() => setIsStreakPopupOpen(false)}
      />
    </div>
  );
}

const CommentGroup = ({ title, tone, items }: { title: string; tone: 'good' | 'improve' | 'neutral'; items: string[] }) => (
  <div>
    <h4 className={`text-sm font-bold uppercase tracking-wide mb-4 ${tone === 'good' ? 'text-emerald-700' : tone === 'improve' ? 'text-amber-700' : 'text-[var(--umbil-muted)]'}`}>
      {title}
    </h4>
    {items.length > 0 ? (
      <ul className="space-y-4">
        {items.map((item, index) => (
          <li
            key={index}
            className={`text-sm text-[var(--umbil-text)] leading-relaxed p-3 rounded-lg border ${
              tone === 'good'
                ? 'bg-emerald-50/50 border-emerald-100'
                : tone === 'improve'
                  ? 'bg-amber-50/50 border-amber-100'
                  : 'bg-[var(--umbil-bg)] border-[var(--umbil-divider)]'
            }`}
          >
            "{item}"
          </li>
        ))}
      </ul>
    ) : (
      <p className="text-sm text-gray-400 italic">No comments in this category.</p>
    )}
  </div>
);
