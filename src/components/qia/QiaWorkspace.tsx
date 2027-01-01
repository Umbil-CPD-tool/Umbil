"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Download, ExternalLink, Loader2, Printer, Sparkles } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { addCPD, addPDP } from "@/lib/store";
import { getMyProfile } from "@/lib/profile";
import { QiaEntryLogger } from "./QiaEntryLogger";
import { QiaComparisonChart } from "./QiaComparisonChart";
import { qiaAuthHeaders } from "@/lib/qia/client";
import { getQiaTemplate, isUmbilImpactTemplate, LEGACY_CLINICAL_QUERY_SMART_AIM } from "@/lib/qia/templates";
import { normalizeEntry, normalizeProject } from "@/lib/qia/normalize";
import { deriveQiaStatus } from "@/lib/qia/status";
import {
  comparisonTableRows,
  compareCycles,
  displayMetricValue,
  formatMetricStat,
  formatPercent,
  formatStat,
  runningHeadline,
  valuesForCycle,
} from "@/lib/qia/stats";
import { QIA_IMPACT_MIN_CYCLE_N } from "@/lib/qia/gating";
import { printQiaReportHtml } from "@/lib/qia/printReport";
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
import { QIA_IMPACT_SHARE_COPY, QIA_STEP_GUIDES, reflectionHasContent } from "@umbil/shared";
import { syncSharedQiaImpact } from "@/lib/qia/impactSync";

const STEPS = [
  "Aim",
  "Baseline",
  "Change",
  "Re-measure",
  "Results",
  "Reflect",
  "Export",
];

export const QiaWorkspace = () => {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;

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
  const [cpdMinutes, setCpdMinutes] = useState(30);
  const [logSaved, setLogSaved] = useState(false);
  const [pdpSaved, setPdpSaved] = useState(false);
  const [impactNotice, setImpactNotice] = useState("");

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
    const template = getQiaTemplate(nextProject.template_key);
    if (!nextProject.metric_config.measurableOutcomes && template.metricConfig.measurableOutcomes) {
      nextProject.metric_config.measurableOutcomes = template.metricConfig.measurableOutcomes;
    }
    if (!nextProject.metric_config.dataCollectionSchema && template.metricConfig.dataCollectionSchema) {
      nextProject.metric_config.dataCollectionSchema = template.metricConfig.dataCollectionSchema;
    }
    if (
      nextProject.template_key === "clinical_query" &&
      nextProject.smart_aim === LEGACY_CLINICAL_QUERY_SMART_AIM
    ) {
      nextProject.smart_aim = template.smartAim;
      void supabase
        .from("qia_projects")
        .update({ smart_aim: template.smartAim, updated_at: new Date().toISOString() })
        .eq("id", nextProject.id)
        .eq("user_id", user.id);
    }
    const { data: entryRows } = await supabase
      .from("qia_entries")
      .select("*")
      .eq("project_id", id)
      .eq("user_id", user.id)
      .order("case_number", { ascending: true });
    const nextEntries = (entryRows ?? []).map((row) => normalizeEntry(row as Record<string, unknown>));
    setProject(nextProject);
    setEntries(nextEntries);
    setStep(nextProject.current_step || 1);
    const profile = await getMyProfile();
    if (profile?.full_name) setClinicianName(profile.full_name);
    if (nextProject.consent_shared) {
      const sync = await syncSharedQiaImpact({ project: nextProject, entries: nextEntries });
      if (sync.revoked) {
        setProject({ ...nextProject, consent_shared: false, consent_at: null, consent_version: null });
        setImpactNotice("Anonymised impact sharing was turned off because a cycle now has fewer than 3 cases.");
      }
    }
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
      markedComplete: patch.status === "completed",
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
      markedComplete: false,
    });
    await supabase
      .from("qia_projects")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", project.id)
      .eq("user_id", user.id);
    setEntries(nextEntries);
    const nextProject = { ...project, status };
    setProject(nextProject);
    if (nextProject.consent_shared) {
      const sync = await syncSharedQiaImpact({ project: nextProject, entries: nextEntries });
      if (sync.revoked) {
        setProject({ ...nextProject, consent_shared: false, consent_at: null, consent_version: null });
        setImpactNotice("Anonymised impact sharing was turned off because a cycle now has fewer than 3 cases.");
      } else if (!sync.error) {
        setImpactNotice("");
      }
    }
  };

  const callCoach = async (mode: string, extra: Record<string, unknown> = {}) => {
    setAiBusy(true);
    try {
      const response = await fetch("/api/qia/coach", {
        method: "POST",
        headers: await qiaAuthHeaders(),
        body: JSON.stringify({ mode, projectId: project?.id, ...extra }),
      });
      const json = await response.json();
      if (!response.ok) {
        alert(json.error || "AI helper unavailable.");
        return null;
      }
      if (!json.fallback && project) {
        const nextConfig = { ...project.metric_config, aiAssisted: true };
        setProject({ ...project, metric_config: nextConfig });
        void persistProject({ metric_config: nextConfig });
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
    const report = buildQiaReport({ project, entries, clinicianName });
    printQiaReportHtml(qiaReportToHtml(report), report.docTitle);
  };

  const saveToLog = async () => {
    if (!project) return;
    const canSaveLog =
      entries.some((entry) => entry.cycle === "post") || reflectionHasContent(project.reflection);
    if (!canSaveLog) return;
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
      duration: cpdMinutes,
    });
    if (error) {
      alert(error.message === "LIMIT_REACHED" ? "You've used this month's free learning log." : "Could not save to the Learning Log.");
      return;
    }
    setLogSaved(true);
  };

  if (loading || !project || !comparison) {
    return (
      <div className="p-10 flex justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-teal-500 rounded-full border-t-transparent" />
      </div>
    );
  }

  const baselineMean = runningHeadline(valuesForCycle(entries, "baseline"), project.metric_config.type);
  const postMean = runningHeadline(valuesForCycle(entries, "post"), project.metric_config.type);
  const resultsReady = comparison.baseline.n > 0 && comparison.post.n > 0;
  const impactReady =
    comparison.baseline.n >= QIA_IMPACT_MIN_CYCLE_N && comparison.post.n >= QIA_IMPACT_MIN_CYCLE_N;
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
          <div className="flex items-center gap-3">
            <span className="text-xs text-[var(--umbil-muted)]">{saving ? "Saving…" : "Saved"}</span>
            <button type="button" onClick={() => void persistProject({})} className="btn btn--outline text-sm">
              {saving ? "Saving…" : "Save progress"}
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--umbil-brand-teal)]/20 bg-[var(--umbil-brand-teal)]/5 p-4 mb-6">
          <p className="font-bold text-[var(--umbil-text)]">{QIA_STEP_GUIDES[step - 1]?.title}</p>
          <p className="text-sm text-[var(--umbil-muted)] mt-1">{QIA_STEP_GUIDES[step - 1]?.body}</p>
        </div>

        <div className="flex flex-wrap gap-2 mb-8">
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
            <label className="block text-sm">
              <span className="font-semibold">Measurable outcomes</span>
              <textarea
                value={project.metric_config.measurableOutcomes ?? ""}
                onChange={(event) =>
                  setProject({
                    ...project,
                    metric_config: { ...project.metric_config, measurableOutcomes: event.target.value },
                  })
                }
                rows={2}
                className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] px-3 py-2"
              />
            </label>
            <label className="block text-sm">
              <span className="font-semibold">Data collection notes</span>
              <textarea
                value={project.metric_config.dataCollectionSchema ?? ""}
                onChange={(event) =>
                  setProject({
                    ...project,
                    metric_config: { ...project.metric_config, dataCollectionSchema: event.target.value },
                  })
                }
                rows={2}
                className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] px-3 py-2"
              />
            </label>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block text-sm">
                <span className="font-semibold">Target metric type</span>
                <select
                  value={project.metric_config.type}
                  disabled={entries.length > 0}
                  title={entries.length > 0 ? "Metric type is locked after cases are logged so Cycle 1 and Cycle 2 stay comparable." : undefined}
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
                  className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] px-3 py-2 disabled:opacity-60"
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
              className="btn btn--outline inline-flex flex-row items-center gap-2 text-sm"
            >
              {aiBusy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
              {aiBusy ? "Checking your aim…" : "AI QIA Coach: Refine Aim & Measures"}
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
              templateKey={project.template_key}
              targetSampleSize={project.target_sample_size}
              onSave={(draft) => saveEntry("baseline", draft)}
              onDelete={deleteEntry}
            />
            <button type="button" onClick={() => void goToStep(3)} className="btn btn--outline mt-6">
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
            {project.template_key === "referral_writer" && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 space-y-2">
                <p>Open Referral Writer while you time Cycle 2 cases. Free accounts get 1 Referral Writer draft a month. Start a 7-day Umbil Pro trial (if eligible) or upgrade to Pro/Student if you need enough runs for this cycle.</p>
                <a
                  href="/dashboard?tool=referral"
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn--outline inline-flex flex-row items-center gap-2"
                >
                  Open Referral Writer in a new tab <ExternalLink size={14} />
                </a>
              </div>
            )}
            {project.template_key === "clinical_query" && (
              <div className="rounded-xl border border-[var(--umbil-brand-teal)]/20 bg-[var(--umbil-brand-teal)]/5 p-4 text-sm space-y-2">
                <p>Open Umbil Ask while you time Cycle 2 queries.</p>
                <a
                  href="/dashboard"
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn--outline inline-flex flex-row items-center gap-2"
                >
                  Open Umbil Ask in a new tab <ExternalLink size={14} />
                </a>
              </div>
            )}
            {postCount > 0 && (
              <div className="rounded-xl border border-[var(--umbil-brand-teal)]/20 bg-[var(--umbil-brand-teal)]/5 p-4 text-sm">
                Cycle 2 running {project.metric_config.type === "duration" ? "median" : "average"}: <strong>{formatMetricStat(postMean, project.metric_config.type)}</strong> {project.metric_config.unit}
                {" · "}
                Cycle 1 baseline {project.metric_config.type === "duration" ? "median" : "average"}: <strong>{formatMetricStat(baselineMean, project.metric_config.type)}</strong> {project.metric_config.unit}
              </div>
            )}
            <QiaEntryLogger
              cycle="post"
              entries={entries}
              metric={project.metric_config}
              templateKey={project.template_key}
              targetSampleSize={project.target_sample_size}
              onSave={(draft) => saveEntry("post", draft)}
              onDelete={deleteEntry}
            />
            <button type="button" onClick={() => void goToStep(5)} className="btn btn--outline">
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
                  {comparisonTableRows(comparison, project.metric_config).map((row) => (
                    <tr key={row.label}>
                      <td className="py-1">{row.label}</td>
                      <td>{row.baseline}</td>
                      <td>{row.post}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-sm">
              {comparison.headlineLabel} change: <strong>{formatStat(comparison.absoluteChange)}</strong> {project.metric_config.type === "compliance" ? "percentage points" : project.metric_config.unit}.
              Percentage change: <strong>{formatPercent(comparison.percentChange)}</strong>.
              {comparison.secondary ? (
                <>
                  {" "}
                  {comparison.secondary.label}: <strong>{formatStat(comparison.secondary.baselineMean)}</strong> → <strong>{formatStat(comparison.secondary.postMean)}</strong>.
                </>
              ) : null}
            </p>
            <p className="text-sm text-[var(--umbil-muted)]">{comparison.sampleNote}</p>
            <QiaComparisonChart
              baselineMean={displayMetricValue(comparison.baselineHeadline, project.metric_config.type)}
              postMean={displayMetricValue(comparison.postHeadline, project.metric_config.type)}
              unit={project.metric_config.type === "compliance" ? "%" : project.metric_config.unit}
              label={comparison.headlineLabel}
            />
            <button
              type="button"
              disabled={aiBusy || !resultsReady}
              title={!resultsReady ? "Log at least one case in both cycles before requesting a data summary." : undefined}
              onClick={async () => {
                const json = await callCoach("data_summary", {
                  comparison: {
                    baselineN: comparison.baseline.n,
                    postN: comparison.post.n,
                    baselineMean: comparison.baselineHeadline,
                    postMean: comparison.postHeadline,
                    percentChange: comparison.percentChange,
                    unit: project.metric_config.unit,
                  },
                });
                if (json?.summary) setSummaryText(json.summary);
              }}
              className="btn btn--outline inline-flex flex-row items-center gap-2 text-sm"
            >
              {aiBusy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
              {aiBusy ? "Summarising results…" : "AI Data Summary"}
            </button>
            {!resultsReady && (
              <p className="text-xs text-[var(--umbil-muted)]">Log at least one Cycle 1 case and one Cycle 2 case to summarise the results.</p>
            )}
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
            comparison={comparison}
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
              <h2 className="text-xl font-bold mb-4">Export Appraisal PDF</h2>
              {(comparison.baseline.n === 0 || comparison.post.n === 0 || !reflectionHasContent(project.reflection)) && (
                <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  Cycle 1, Cycle 2, or the three core reflections are still incomplete. You can still export, but the appraisal report will show gaps.
                </p>
              )}
              <div className="space-y-4">
                <div>
                  <p className="text-sm font-semibold mb-2">Appraisal Report</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" onClick={() => void exportPdf()} disabled={pdfBusy} className="btn btn--primary inline-flex flex-row items-center gap-2">
                      <Download size={16} /> {pdfBusy ? "Preparing PDF…" : "Download PDF"}
                    </button>
                    <button type="button" onClick={printReport} className="btn btn--outline inline-flex flex-row items-center gap-2">
                      <Printer size={16} /> Print
                    </button>
                  </div>
                </div>
                <div>
                  <p className="text-sm font-semibold mb-2">Portfolio & Status</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="text-sm flex items-center gap-2">
                      CPD minutes
                      <select
                        value={cpdMinutes}
                        onChange={(event) => setCpdMinutes(Number(event.target.value))}
                        className="rounded-lg border border-[var(--umbil-divider)] px-2 py-1"
                      >
                        <option value={30}>30</option>
                        <option value={60}>60</option>
                        <option value={90}>90</option>
                      </select>
                    </label>
                    <button
                      type="button"
                      onClick={() => void saveToLog()}
                      disabled={
                        logSaved ||
                        !(entries.some((entry) => entry.cycle === "post") || reflectionHasContent(project.reflection))
                      }
                      title={
                        logSaved
                          ? undefined
                          : entries.some((entry) => entry.cycle === "post") || reflectionHasContent(project.reflection)
                            ? undefined
                            : "Log at least one Cycle 2 case or write a reflection before saving to the Learning Log."
                      }
                      className="btn btn--outline"
                    >
                      {logSaved ? "Saved to Learning Log ✓" : "Save to Learning Log"}
                    </button>
                    <button
                      type="button"
                      disabled={pdpSaved}
                      onClick={async () => {
                        const { error } = await addPDP({
                          title: `Follow up QIA: ${project.title}`,
                          timeline: "3 months",
                          activities: [
                            project.reflection.sustainAndNext || "Repeat the same measure and review whether the change has been sustained.",
                          ],
                        });
                        if (error) {
                          alert("Could not add a PDP goal.");
                          return;
                        }
                        setPdpSaved(true);
                      }}
                      className="btn btn--outline"
                    >
                      {pdpSaved ? "Added to PDP ✓" : "Add PDP follow-up"}
                    </button>
                    <button
                      type="button"
                      disabled={comparison.post.n < 1 || !reflectionHasContent(project.reflection)}
                      title={
                        comparison.post.n < 1 || !reflectionHasContent(project.reflection)
                          ? "Log at least one Cycle 2 case and complete the three core reflections first."
                          : undefined
                      }
                      onClick={() => void persistProject({ status: "completed", current_step: 7 })}
                      className="btn btn--outline"
                    >
                      Mark completed
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {isUmbilImpactTemplate(project.template_key) && (
              <div className="bg-[var(--umbil-surface)] border border-[var(--umbil-card-border)] rounded-xl p-6">
                <h3 className="font-bold text-[var(--umbil-text)] mb-2">Optional impact sharing</h3>
                <p className="text-sm text-[var(--umbil-muted)] mb-4">
                  {QIA_IMPACT_SHARE_COPY}
                </p>
                <p className="text-sm text-[var(--umbil-muted)] mb-3">
                  Progress: {Math.min(comparison.baseline.n, QIA_IMPACT_MIN_CYCLE_N)}/{QIA_IMPACT_MIN_CYCLE_N} Cycle 1 · {Math.min(comparison.post.n, QIA_IMPACT_MIN_CYCLE_N)}/{QIA_IMPACT_MIN_CYCLE_N} Cycle 2
                </p>
                <label className="flex items-start gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={project.consent_shared}
                    disabled={consentBusy || (!impactReady && !project.consent_shared)}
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
                {impactNotice && (
                  <p className="mt-3 text-sm text-amber-800">{impactNotice}</p>
                )}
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
      {getQiaTemplate(project.template_key).suggestedIntervention && (
        <button
          type="button"
          onClick={() => update({ changeIntroduced: getQiaTemplate(project.template_key).suggestedIntervention })}
          className="btn btn--outline text-sm"
        >
          Use suggested change
        </button>
      )}
      {project.template_key === "referral_writer" && (
        <div className="space-y-2">
          <p className="text-sm text-[var(--umbil-muted)]">
            Referral Writer is limited on the free plan. You can start a 7-day Umbil Pro trial (if eligible) or upgrade to Pro/Student if you want enough drafts for Cycle 2.
          </p>
          <a
            href="/dashboard?tool=referral"
            target="_blank"
            rel="noreferrer"
            className="btn btn--outline inline-flex flex-row items-center gap-2"
          >
            Open Referral Writer in a new tab <ExternalLink size={14} />
          </a>
        </div>
      )}
      {project.template_key === "clinical_query" && (
        <div className="space-y-2">
          <p className="text-sm text-[var(--umbil-muted)]">
            Open Umbil Ask while you try the structured lookup routine.
          </p>
          <a
            href="/dashboard"
            target="_blank"
            rel="noreferrer"
            className="btn btn--outline inline-flex flex-row items-center gap-2"
          >
            Open Umbil Ask in a new tab <ExternalLink size={14} />
          </a>
        </div>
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
  comparison,
  questions,
  aiBusy,
  onCoach,
  onPolish,
  onContinue,
}: {
  project: QiaProject;
  setProject: (project: QiaProject) => void;
  comparison: NonNullable<ReturnType<typeof compareCycles>>;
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
      <div className="rounded-xl border border-[var(--umbil-brand-teal)]/20 bg-[var(--umbil-brand-teal)]/5 p-4 text-sm">
        <p className="font-semibold text-[var(--umbil-text)]">Results recap</p>
        <p className="text-[var(--umbil-muted)] mt-1">{project.smart_aim || "No SMART aim recorded yet."}</p>
        <p className="mt-2">
          Cycle 1 {comparison.headlineLabel.toLowerCase()} {formatMetricStat(comparison.baselineHeadline, project.metric_config.type)} {project.metric_config.unit}
          {" · "}
          Cycle 2 {comparison.headlineLabel.toLowerCase()} {formatMetricStat(comparison.postHeadline, project.metric_config.type)} {project.metric_config.unit}
          {" · "}
          {formatPercent(comparison.percentChange)}
        </p>
      </div>
      <button
        type="button"
        disabled={aiBusy || comparison.baseline.n === 0 || comparison.post.n === 0}
        title={comparison.baseline.n === 0 || comparison.post.n === 0 ? "Log at least one case in both cycles before requesting reflection questions." : undefined}
        onClick={() => void onCoach()}
        className="btn btn--outline inline-flex flex-row items-center gap-2 text-sm"
      >
        <Sparkles size={16} className={aiBusy ? "animate-spin" : undefined} />
        {aiBusy ? "Preparing questions…" : "AI Reflection Coach"}
      </button>
      {(comparison.baseline.n === 0 || comparison.post.n === 0) && (
        <p className="text-xs text-[var(--umbil-muted)]">Log at least one Cycle 1 case and one Cycle 2 case to get reflection questions.</p>
      )}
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
            className="mt-2 text-xs font-bold text-[var(--umbil-brand-teal)] disabled:opacity-40 disabled:cursor-not-allowed disabled:text-slate-400"
          >
            {aiBusy ? "Polishing…" : "Tighten / Polish my wording"}
          </button>
        </label>
      ))}
      <label className="block text-sm">
        <span className="font-semibold">How will you share these findings with the practice or team? (optional)</span>
        <textarea
          value={project.metric_config.teamSharing ?? ""}
          onChange={(event) =>
            setProject({
              ...project,
              metric_config: { ...project.metric_config, teamSharing: event.target.value },
            })
          }
          rows={3}
          className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] px-3 py-2"
        />
      </label>
      <label className="block text-sm">
        <span className="font-semibold">Good practice maintained (optional)</span>
        <textarea
          value={project.metric_config.practiceMaintained ?? ""}
          onChange={(event) =>
            setProject({
              ...project,
              metric_config: { ...project.metric_config, practiceMaintained: event.target.value },
            })
          }
          rows={3}
          placeholder="If Cycle 2 confirms good practice was already maintained, note that here."
          className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] px-3 py-2"
        />
      </label>
      <button type="button" onClick={onContinue} className="btn btn--primary">
        Save and continue
      </button>
    </div>
  );
};
