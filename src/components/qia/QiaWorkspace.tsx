"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Download, Lock, Printer, Sparkles } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { addCPD } from "@/lib/store";
import { useUserEmail } from "@/hooks/useUserEmail";
import { getMyProfile } from "@/lib/profile";
import { QiaEntryLogger } from "./QiaEntryLogger";
import { QiaComparisonChart } from "./QiaComparisonChart";
import { qiaAuthHeaders } from "@/lib/qia/client";
import { canExportQiaReport, canUseQiaAi } from "@/lib/qia/gating";
import { getQiaTemplate, isUmbilImpactTemplate } from "@/lib/qia/templates";
import { normalizeEntry, normalizeProject } from "@/lib/qia/normalize";
import { deriveQiaStatus } from "@/lib/qia/status";
import { compareCycles, formatPercent, formatStat, runningMean, valuesForCycle } from "@/lib/qia/stats";
import { buildQiaReport, qiaReportToHtml } from "@/lib/qia/report";
import {
  QIA_METRIC_LABELS,
  QIA_METRIC_TYPES,
  QIA_STATUS_LABELS,
  type QiaEntry,
  type QiaInterventionDetails,
  type QiaMetricType,
  type QiaProject,
  type QiaReflection,
} from "@/lib/qia/types";
import { entrySchema, parseOrError } from "@/lib/qia/validation";
import { QIA_STEP_GUIDES } from "@umbil/shared";

const STEPS = [
  "Problem & SMART Aim",
  "Baseline (Cycle 1)",
  "Intervention",
  "Re-measurement (Cycle 2)",
  "Results",
  "Reflection",
  "Export",
];

export const QiaWorkspace = () => {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;
  const { isPro } = useUserEmail();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [project, setProject] = useState<QiaProject | null>(null);
  const [entries, setEntries] = useState<QiaEntry[]>([]);
  const [step, setStep] = useState(1);
  const [clinicianName, setClinicianName] = useState("Clinician");
  const [coachText, setCoachText] = useState("");
  const [summaryText, setSummaryText] = useState("");
  const [questions, setQuestions] = useState<string[]>([]);
  const [aiBusy, setAiBusy] = useState(false);
  const [consentBusy, setConsentBusy] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);

  const load = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      router.push("/psq?tab=qia");
      return;
    }
    const { data, error } = await supabase
      .from("qia_projects")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (error || !data) {
      router.push("/psq?tab=qia");
      return;
    }
    const nextProject = normalizeProject(data as Record<string, unknown>);
    const { data: entryRows } = await supabase
      .from("qia_entries")
      .select("*")
      .eq("project_id", id)
      .eq("user_id", user.id)
      .order("case_number", { ascending: true });
    setProject(nextProject);
    setEntries((entryRows ?? []).map((row) => normalizeEntry(row as Record<string, unknown>)));
    setStep(nextProject.current_step || 1);
    const profile = await getMyProfile();
    if (profile?.full_name) setClinicianName(profile.full_name);
    setLoading(false);
  }, [id, router]);

  useEffect(() => {
    void load();
  }, [load]);

  const comparison = useMemo(
    () => (project ? compareCycles(entries, project.metric_config) : null),
    [entries, project]
  );

  const persistProject = async (patch: Partial<QiaProject> & { current_step?: number }) => {
    if (!project) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const nextEntries = entries;
    const merged = { ...project, ...patch };
    const status = deriveQiaStatus({
      entries: nextEntries,
      intervention: merged.intervention_details,
      reflection: merged.reflection,
      markedComplete: merged.status === "completed",
    });
    setSaving(true);
    const { error } = await supabase
      .from("qia_projects")
      .update({
        title: merged.title,
        role_label: merged.role_label,
        problem: merged.problem,
        smart_aim: merged.smart_aim,
        metric_config: merged.metric_config,
        target_sample_size: merged.target_sample_size,
        intervention_details: merged.intervention_details,
        reflection: merged.reflection,
        current_step: patch.current_step ?? step,
        status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", project.id)
      .eq("user_id", user.id);
    setSaving(false);
    if (error) {
      console.error(error);
      alert("Could not save progress.");
      return;
    }
    setProject({ ...merged, status, current_step: patch.current_step ?? step });
  };

  const goToStep = async (next: number) => {
    setStep(next);
    await persistProject({ current_step: next });
  };

  const saveEntry = async (
    cycle: "baseline" | "post",
    draft: {
      id?: string;
      value_numeric: number;
      secondary_value: number | null;
      category_label: string | null;
      note: string | null;
    }
  ) => {
    if (!project) return;
    const parsed = parseOrError(entrySchema, {
      cycle,
      case_number: draft.id
        ? entries.find((entry) => entry.id === draft.id)?.case_number ?? 1
        : Math.max(0, ...entries.filter((entry) => entry.cycle === cycle).map((entry) => entry.case_number)) + 1,
      value_numeric: draft.value_numeric,
      secondary_value: draft.secondary_value,
      category_label: draft.category_label,
      note: draft.note,
      metric_type: project.metric_config.type,
    });
    if (!parsed.data) {
      alert(parsed.error);
      return;
    }
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    if (draft.id) {
      const { error } = await supabase
        .from("qia_entries")
        .update({
          value_numeric: parsed.data.value_numeric,
          secondary_value: parsed.data.secondary_value ?? null,
          category_label: parsed.data.category_label ?? null,
          note: parsed.data.note ?? null,
        })
        .eq("id", draft.id)
        .eq("user_id", user.id);
      if (error) {
        alert("Could not update this case.");
        return;
      }
    } else {
      const { error } = await supabase.from("qia_entries").insert({
        project_id: project.id,
        user_id: user.id,
        cycle,
        case_number: parsed.data.case_number,
        value_numeric: parsed.data.value_numeric,
        secondary_value: parsed.data.secondary_value ?? null,
        category_label: parsed.data.category_label ?? null,
        note: parsed.data.note ?? null,
      });
      if (error) {
        alert("Could not log this case.");
        return;
      }
    }
    await refreshAndSyncStatus();
  };

  const deleteEntry = async (entryId: string) => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from("qia_entries").delete().eq("id", entryId).eq("user_id", user.id);
    await refreshAndSyncStatus();
  };

  const refreshAndSyncStatus = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user || !project) {
      await load();
      return;
    }
    const { data: entryRows } = await supabase
      .from("qia_entries")
      .select("*")
      .eq("project_id", project.id)
      .eq("user_id", user.id)
      .order("case_number", { ascending: true });
    const nextEntries = (entryRows ?? []).map((row) => normalizeEntry(row as Record<string, unknown>));
    const status = deriveQiaStatus({
      entries: nextEntries,
      intervention: project.intervention_details,
      reflection: project.reflection,
      markedComplete: project.status === "completed",
    });
    await supabase
      .from("qia_projects")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", project.id)
      .eq("user_id", user.id);
    setEntries(nextEntries);
    setProject({ ...project, status });
  };

  const callCoach = async (mode: string, extra: Record<string, unknown> = {}) => {
    if (!canUseQiaAi(isPro)) {
      if (window.confirm("AI QIA coaching is included with Umbil Pro. Open plans?")) router.push("/pro");
      return null;
    }
    setAiBusy(true);
    try {
      const response = await fetch("/api/qia/coach", {
        method: "POST",
        headers: await qiaAuthHeaders(),
        body: JSON.stringify({ mode, projectId: project?.id, ...extra }),
      });
      const json = await response.json();
      if (!response.ok) {
        alert(json.error === "LIMIT_REACHED" ? "Upgrade to Pro to use the AI QIA coach." : json.error || "AI helper unavailable.");
        return null;
      }
      return json;
    } catch (error) {
      console.error(error);
      alert("AI helper unavailable. You can continue without it.");
      return null;
    } finally {
      setAiBusy(false);
    }
  };

  const toggleConsent = async (share: boolean) => {
    if (!project) return;
    setConsentBusy(true);
    try {
      const response = await fetch("/api/qia/consent", {
        method: "POST",
        headers: await qiaAuthHeaders(),
        body: JSON.stringify({ projectId: project.id, share }),
      });
      const json = await response.json();
      if (!response.ok) {
        alert(json.error || "Could not update consent.");
        return;
      }
      await load();
    } finally {
      setConsentBusy(false);
    }
  };

  const exportPdf = async () => {
    if (!project || !comparison) return;
    if (!canExportQiaReport(isPro)) {
      if (window.confirm("The appraisal PDF is included with Umbil Pro. Open plans?")) router.push("/pro");
      return;
    }
    setPdfBusy(true);
    try {
      const report = buildQiaReport({ project, entries, clinicianName });
      const { downloadQiaReport } = await import("./downloadQiaReport");
      await downloadQiaReport(report);
    } catch (error) {
      console.error(error);
      alert("Could not create the PDF. Please try again.");
    } finally {
      setPdfBusy(false);
    }
  };

  const printReport = () => {
    if (!project) return;
    if (!canExportQiaReport(isPro)) {
      if (window.confirm("The appraisal PDF is included with Umbil Pro. Open plans?")) router.push("/pro");
      return;
    }
    const report = buildQiaReport({ project, entries, clinicianName });
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      alert("Please allow popups to print your report.");
      return;
    }
    printWindow.document.open();
    printWindow.document.write(qiaReportToHtml(report));
    printWindow.document.title = report.docTitle;
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  };

  const saveToLog = async () => {
    if (!project) return;
    const { error } = await addCPD({
      timestamp: new Date().toISOString(),
      question: `Quality Improvement Activity - ${project.title}`,
      answer: project.smart_aim || project.problem || "Completed a two-cycle QIA.",
      reflection: [
        project.reflection.dataShowed,
        project.reflection.workedAndChallenges,
        project.reflection.sustainAndNext,
      ]
        .filter(Boolean)
        .join("\n\n"),
      tags: ["QIA", "PDSA", "Appraisal", "Domain 2"],
      duration: 30,
    });
    if (error) {
      alert(error.message === "LIMIT_REACHED" ? "You've used this month's free learning log." : "Could not save to the Learning Log.");
      return;
    }
    alert("Saved to Learning Log.");
  };

  if (loading || !project || !comparison) {
    return (
      <div className="p-10 flex justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-teal-500 rounded-full border-t-transparent" />
      </div>
    );
  }

  const baselineMean = runningMean(valuesForCycle(entries, "baseline"));
  const postMean = runningMean(valuesForCycle(entries, "post"));
  const postCount = entries.filter((entry) => entry.cycle === "post").length;

  return (
    <section className="bg-[var(--umbil-bg)] min-h-screen pb-20">
      <div className="container mx-auto max-w-[1000px] px-5 py-8">
        <Link href="/psq?tab=qia" className="inline-flex items-center gap-2 text-[var(--umbil-muted)] hover:text-[var(--umbil-brand-teal)] text-sm font-medium mb-4">
          <ArrowLeft size={16} /> Back to Appraisals
        </Link>
        <div className="flex justify-between items-start gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-[var(--umbil-text)]">{project.title}</h1>
            <p className="text-sm text-[var(--umbil-muted)] mt-1">
              {QIA_STATUS_LABELS[project.status]} · Step {step} of 7
            </p>
          </div>
          <button type="button" onClick={() => void persistProject({})} className="btn btn--outline text-sm">
            {saving ? "Saving…" : "Save progress"}
          </button>
        </div>

        <div className="rounded-xl border border-[var(--umbil-brand-teal)]/20 bg-[var(--umbil-brand-teal)]/5 p-4 mb-6">
          <p className="font-bold text-[var(--umbil-text)]">{QIA_STEP_GUIDES[step - 1]?.title}</p>
          <p className="text-sm text-[var(--umbil-muted)] mt-1">{QIA_STEP_GUIDES[step - 1]?.body}</p>
        </div>

        <div className="flex gap-2 overflow-x-auto mb-8 pb-2">
          {STEPS.map((label, index) => {
            const number = index + 1;
            return (
              <button
                key={label}
                type="button"
                onClick={() => void goToStep(number)}
                className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold ${
                  step === number
                    ? "bg-[var(--umbil-brand-teal)] text-white"
                    : "bg-[var(--umbil-surface)] text-[var(--umbil-muted)] border border-[var(--umbil-divider)]"
                }`}
              >
                {number}. {label}
              </button>
            );
          })}
        </div>

        {step === 1 && (
          <div className="space-y-4 bg-[var(--umbil-surface)] border border-[var(--umbil-card-border)] rounded-xl p-6">
            <label className="block text-sm">
              <span className="font-semibold">Title</span>
              <input
                value={project.title}
                onChange={(event) => setProject({ ...project, title: event.target.value })}
                className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] px-3 py-2"
              />
            </label>
            <label className="block text-sm">
              <span className="font-semibold">Clinical setting / role</span>
              <input
                value={project.role_label ?? ""}
                onChange={(event) => setProject({ ...project, role_label: event.target.value })}
                placeholder="GP, Registrar, Hospital Doctor"
                className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] px-3 py-2"
              />
            </label>
            <label className="block text-sm">
              <span className="font-semibold">Problem description</span>
              <textarea
                value={project.problem ?? ""}
                onChange={(event) => setProject({ ...project, problem: event.target.value })}
                rows={4}
                className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] px-3 py-2"
              />
            </label>
            <label className="block text-sm">
              <span className="font-semibold">SMART aim</span>
              <textarea
                value={project.smart_aim ?? ""}
                onChange={(event) => setProject({ ...project, smart_aim: event.target.value })}
                rows={4}
                className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] px-3 py-2"
              />
            </label>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block text-sm">
                <span className="font-semibold">Target metric type</span>
                <select
                  value={project.metric_config.type}
                  onChange={(event) => {
                    const type = event.target.value as QiaMetricType;
                    setProject({
                      ...project,
                      metric_config: {
                        ...project.metric_config,
                        type,
                        unit:
                          type === "duration"
                            ? "minutes"
                            : type === "compliance"
                              ? "%"
                              : type === "score"
                                ? "score"
                                : "count",
                        lowerIsBetter: type === "duration",
                      },
                    });
                  }}
                  className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] px-3 py-2"
                >
                  {QIA_METRIC_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {QIA_METRIC_LABELS[type]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                <span className="font-semibold">Target sample size per cycle</span>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={project.target_sample_size}
                  onChange={(event) =>
                    setProject({ ...project, target_sample_size: Number(event.target.value) || 1 })
                  }
                  className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] px-3 py-2"
                />
              </label>
            </div>
            <button
              type="button"
              disabled={aiBusy}
              onClick={async () => {
                const json = await callCoach("refine_aim", {
                  title: project.title,
                  smartAim: project.smart_aim,
                  metricType: project.metric_config.type,
                });
                if (json?.critique) setCoachText(json.critique);
              }}
              className="btn btn--outline flex items-center gap-2 text-sm"
            >
              <Sparkles size={16} /> AI QIA Coach: Refine Aim & Measures
            </button>
            {coachText && (
              <p className="text-sm bg-[var(--umbil-hover-bg)] rounded-lg p-3 text-[var(--umbil-text)]">{coachText}</p>
            )}
            <button type="button" onClick={() => void goToStep(2)} className="btn btn--primary">
              Save and continue
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="bg-[var(--umbil-surface)] border border-[var(--umbil-card-border)] rounded-xl p-6">
            <h2 className="text-xl font-bold mb-4">Baseline Data Collection (Cycle 1)</h2>
            <QiaEntryLogger
              cycle="baseline"
              entries={entries}
              metric={project.metric_config}
              targetSampleSize={project.target_sample_size}
              onSave={(draft) => saveEntry("baseline", draft)}
              onDelete={deleteEntry}
            />
            <button type="button" onClick={() => void goToStep(3)} className="btn btn--primary mt-6">
              Continue to intervention
            </button>
          </div>
        )}

        {step === 3 && (
          <InterventionStep
            project={project}
            setProject={setProject}
            onContinue={() => void goToStep(4)}
          />
        )}

        {step === 4 && (
          <div className="bg-[var(--umbil-surface)] border border-[var(--umbil-card-border)] rounded-xl p-6 space-y-4">
            <h2 className="text-xl font-bold">Repeat Measurements (Cycle 2)</h2>
            {postCount > 0 && (
              <div className="rounded-xl border border-[var(--umbil-brand-teal)]/20 bg-[var(--umbil-brand-teal)]/5 p-4 text-sm">
                Cycle 2 running average: <strong>{formatStat(postMean)}</strong> {project.metric_config.unit}
                {" · "}
                Cycle 1 baseline average: <strong>{formatStat(baselineMean)}</strong> {project.metric_config.unit}
              </div>
            )}
            <QiaEntryLogger
              cycle="post"
              entries={entries}
              metric={project.metric_config}
              targetSampleSize={project.target_sample_size}
              onSave={(draft) => saveEntry("post", draft)}
              onDelete={deleteEntry}
            />
            <button type="button" onClick={() => void goToStep(5)} className="btn btn--primary">
              Continue to results
            </button>
          </div>
        )}

        {step === 5 && (
          <div className="bg-[var(--umbil-surface)] border border-[var(--umbil-card-border)] rounded-xl p-6 space-y-5">
            <h2 className="text-xl font-bold">Results Comparison & Analysis</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[var(--umbil-muted)]">
                    <th className="py-2">Measure</th>
                    <th>Cycle 1</th>
                    <th>Cycle 2</th>
                  </tr>
                </thead>
                <tbody>
                  <tr><td className="py-1">n</td><td>{comparison.baseline.n}</td><td>{comparison.post.n}</td></tr>
                  <tr><td className="py-1">Mean</td><td>{formatStat(comparison.baseline.mean)}</td><td>{formatStat(comparison.post.mean)}</td></tr>
                  <tr><td className="py-1">Median</td><td>{formatStat(comparison.baseline.median)}</td><td>{formatStat(comparison.post.median)}</td></tr>
                  <tr><td className="py-1">Min</td><td>{formatStat(comparison.baseline.min)}</td><td>{formatStat(comparison.post.min)}</td></tr>
                  <tr><td className="py-1">Max</td><td>{formatStat(comparison.baseline.max)}</td><td>{formatStat(comparison.post.max)}</td></tr>
                </tbody>
              </table>
            </div>
            <p className="text-sm">
              Absolute change: <strong>{formatStat(comparison.absoluteChange)}</strong> {project.metric_config.unit}.
              Percentage change: <strong>{formatPercent(comparison.percentChange)}</strong>.
            </p>
            <p className="text-sm text-[var(--umbil-muted)]">{comparison.sampleNote}</p>
            <QiaComparisonChart
              baselineMean={comparison.baseline.mean}
              postMean={comparison.post.mean}
              unit={project.metric_config.unit}
            />
            <button
              type="button"
              disabled={aiBusy}
              onClick={async () => {
                const json = await callCoach("data_summary", {
                  comparison: {
                    baselineN: comparison.baseline.n,
                    postN: comparison.post.n,
                    baselineMean: comparison.baseline.mean,
                    postMean: comparison.post.mean,
                    percentChange: comparison.percentChange,
                    unit: project.metric_config.unit,
                  },
                });
                if (json?.summary) setSummaryText(json.summary);
              }}
              className="btn btn--outline flex items-center gap-2 text-sm"
            >
              <Sparkles size={16} /> AI Data Summary
            </button>
            {summaryText && <p className="text-sm bg-[var(--umbil-hover-bg)] rounded-lg p-3">{summaryText}</p>}
            <button type="button" onClick={() => void goToStep(6)} className="btn btn--primary">
              Continue to reflection
            </button>
          </div>
        )}

        {step === 6 && (
          <ReflectionStep
            project={project}
            setProject={setProject}
            questions={questions}
            aiBusy={aiBusy}
            onCoach={async () => {
              const json = await callCoach("reflection_questions", { smartAim: project.smart_aim });
              if (json?.questions) setQuestions(json.questions);
            }}
            onPolish={async (field) => {
              const json = await callCoach("polish_wording", { userText: project.reflection[field] });
              if (json?.polished) {
                setProject({
                  ...project,
                  reflection: { ...project.reflection, [field]: json.polished },
                });
              }
            }}
            onContinue={() => void goToStep(7)}
          />
        )}

        {step === 7 && (
          <div className="space-y-5">
            <div className="bg-[var(--umbil-surface)] border border-[var(--umbil-card-border)] rounded-xl p-6">
              <h2 className="text-xl font-bold mb-2">Export Appraisal PDF</h2>
              {!canExportQiaReport(isPro) ? (
                <div className="text-center py-6">
                  <Lock className="mx-auto mb-3 text-[var(--umbil-brand-teal)]" />
                  <p className="text-[var(--umbil-muted)] mb-4">
                    Your QIA data is saved. Upgrade to Umbil Pro to download the appraisal-ready PDF, matching PSQ and MSF reports.
                  </p>
                  <button type="button" onClick={() => router.push("/pro")} className="btn btn--primary">
                    View Pro Plans
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={printReport} className="btn btn--outline flex items-center gap-2">
                    <Printer size={16} /> Print
                  </button>
                  <button type="button" onClick={() => void exportPdf()} disabled={pdfBusy} className="btn btn--primary flex items-center gap-2">
                    <Download size={16} /> {pdfBusy ? "Preparing PDF…" : "Download PDF"}
                  </button>
                  <button type="button" onClick={() => void saveToLog()} className="btn btn--outline">
                    Save to Learning Log
                  </button>
                  <button
                    type="button"
                    onClick={() => void persistProject({ status: "completed", current_step: 7 })}
                    className="btn btn--outline"
                  >
                    Mark completed
                  </button>
                </div>
              )}
            </div>

            {isUmbilImpactTemplate(project.template_key) && (
              <div className="bg-[var(--umbil-surface)] border border-[var(--umbil-card-border)] rounded-xl p-6">
                <h3 className="font-bold text-[var(--umbil-text)] mb-2">Optional impact sharing</h3>
                <p className="text-sm text-[var(--umbil-muted)] mb-4">
                  Opting in shares only anonymised aggregate metrics (role, sample size, baseline mean, post-intervention mean, percentage change, and template type). It never shares your name, email, case notes, or free-text reflections. This is optional and is not required to download the PDF.
                </p>
                <label className="flex items-start gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={project.consent_shared}
                    disabled={consentBusy}
                    onChange={(event) => void toggleConsent(event.target.checked)}
                    className="mt-1"
                  />
                  <span>
                    I agree to share anonymised aggregate metrics from this Umbil-related QIA so Umbil can evaluate real-world clinical impact.
                    {project.consent_shared && project.consent_at
                      ? ` Shared on ${new Date(project.consent_at).toLocaleString("en-GB")}.`
                      : ""}
                  </span>
                </label>
                {project.consent_shared && (
                  <button
                    type="button"
                    disabled={consentBusy}
                    onClick={() => void toggleConsent(false)}
                    className="btn btn--outline text-sm mt-4"
                  >
                    Revoke consent
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

const InterventionStep = ({
  project,
  setProject,
  onContinue,
}: {
  project: QiaProject;
  setProject: (project: QiaProject) => void;
  onContinue: () => void;
}) => {
  const details = project.intervention_details;
  const update = (patch: Partial<QiaInterventionDetails>) =>
    setProject({ ...project, intervention_details: { ...details, ...patch } });

  return (
    <div className="bg-[var(--umbil-surface)] border border-[var(--umbil-card-border)] rounded-xl p-6 space-y-4">
      <h2 className="text-xl font-bold">Intervention / Change Introduced</h2>
      <p className="text-sm text-[var(--umbil-muted)]">
        Suggested starting point: {getQiaTemplate(project.template_key).suggestedIntervention || "Describe the one change you introduced."}
      </p>
      {project.template_key === "referral_writer" && (
        <a
          href="/dashboard?tool=referral"
          target="_blank"
          rel="noreferrer"
          className="btn btn--outline inline-flex"
        >
          Open Referral Writer in a new tab
        </a>
      )}
      <label className="block text-sm">
        <span className="font-semibold">What change did you introduce?</span>
        <textarea
          value={details.changeIntroduced}
          onChange={(event) => update({ changeIntroduced: event.target.value })}
          rows={3}
          className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] px-3 py-2"
        />
      </label>
      <label className="block text-sm">
        <span className="font-semibold">Date implemented</span>
        <input
          type="date"
          value={details.implementedOn}
          onChange={(event) => update({ implementedOn: event.target.value })}
          className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] px-3 py-2"
        />
      </label>
      <label className="block text-sm">
        <span className="font-semibold">Who was involved / resources used</span>
        <textarea
          value={details.peopleAndResources}
          onChange={(event) => update({ peopleAndResources: event.target.value })}
          rows={3}
          className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] px-3 py-2"
        />
      </label>
      <label className="block text-sm">
        <span className="font-semibold">Any early barriers noticed</span>
        <textarea
          value={details.earlyBarriers}
          onChange={(event) => update({ earlyBarriers: event.target.value })}
          rows={3}
          className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] px-3 py-2"
        />
      </label>
      <button type="button" onClick={onContinue} className="btn btn--primary">
        Save and continue
      </button>
    </div>
  );
};

const ReflectionStep = ({
  project,
  setProject,
  questions,
  aiBusy,
  onCoach,
  onPolish,
  onContinue,
}: {
  project: QiaProject;
  setProject: (project: QiaProject) => void;
  questions: string[];
  aiBusy: boolean;
  onCoach: () => Promise<void>;
  onPolish: (field: keyof QiaReflection) => Promise<void>;
  onContinue: () => void;
}) => {
  const update = (field: keyof QiaReflection, value: string) =>
    setProject({ ...project, reflection: { ...project.reflection, [field]: value } });

  const fields: { key: keyof QiaReflection; label: string }[] = [
    { key: "dataShowed", label: "What did the data show, and did you meet your aim?" },
    { key: "workedAndChallenges", label: "What worked well and what challenges/limitations occurred?" },
    { key: "sustainAndNext", label: "How will you sustain this improvement or plan a further PDSA cycle?" },
  ];

  return (
    <div className="bg-[var(--umbil-surface)] border border-[var(--umbil-card-border)] rounded-xl p-6 space-y-4">
      <h2 className="text-xl font-bold">Structured Reflection & Sustainability</h2>
      <button type="button" disabled={aiBusy} onClick={() => void onCoach()} className="btn btn--outline flex items-center gap-2 text-sm">
        <Sparkles size={16} /> AI Reflection Coach
      </button>
      {questions.length > 0 && (
        <ul className="list-disc pl-5 text-sm space-y-1">
          {questions.map((question) => (
            <li key={question}>{question}</li>
          ))}
        </ul>
      )}
      {fields.map((field) => (
        <label key={field.key} className="block text-sm">
          <span className="font-semibold">{field.label}</span>
          <textarea
            value={project.reflection[field.key]}
            onChange={(event) => update(field.key, event.target.value)}
            rows={4}
            className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] px-3 py-2"
          />
          <button
            type="button"
            disabled={aiBusy || !project.reflection[field.key].trim()}
            onClick={() => void onPolish(field.key)}
            className="mt-2 text-xs font-bold text-[var(--umbil-brand-teal)]"
          >
            Tighten / Polish my wording
          </button>
        </label>
      ))}
      <button type="button" onClick={onContinue} className="btn btn--primary">
        Save and continue
      </button>
    </div>
  );
};
