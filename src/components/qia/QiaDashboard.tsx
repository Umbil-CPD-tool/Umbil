"use client";

import { useCallback, useEffect, useImperativeHandle, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ClipboardList, Plus, Sparkles, Trash2, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useUserEmail } from "@/hooks/useUserEmail";
import { QIA_TEMPLATES, qiaRoleLabelFromProfile } from "@/lib/qia/templates";
import { getMyProfile } from "@/lib/profile";
import { canStartQiaTemplate } from "@/lib/qia/gating";
import {
  QIA_METRIC_LABELS,
  QIA_METRIC_TYPES,
  QIA_STATUS_LABELS,
  type QiaMetricType,
  type QiaProject,
  type QiaTemplate,
} from "@/lib/qia/types";
import { normalizeProject } from "@/lib/qia/normalize";
import { deleteQiaProject, qiaAuthHeaders } from "@/lib/qia/client";
import { createProjectSchema, parseOrError } from "@/lib/qia/validation";
import { QIA_CUSTOM_PRESETS, type QiaCustomPreset } from "@umbil/shared";

type ModalTab = "presets" | "umbil";

const defaultUnitForType = (type: QiaMetricType): string => {
  if (type === "duration") return "minutes";
  if (type === "compliance") return "%";
  if (type === "score") return "score";
  return "count";
};

export const QiaDashboard = ({
  embedded = false,
  onRef,
}: {
  embedded?: boolean;
  onRef?: (ref: { openModal: () => void }) => void;
}) => {
  const router = useRouter();
  const { email, isPro } = useUserEmail();
  const [projects, setProjects] = useState<QiaProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<ModalTab>("umbil");
  const [selected, setSelected] = useState<QiaTemplate>(QIA_TEMPLATES[0]);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);

  // Configurable fields (shared cleanly for Custom & Presets)
  const [customTitle, setCustomTitle] = useState("");
  const [problemDraft, setProblemDraft] = useState("");
  const [customAim, setCustomAim] = useState("");
  const [customOutcomes, setCustomOutcomes] = useState("");
  const [customSchema, setCustomSchema] = useState("");
  const [customMetricType, setCustomMetricType] = useState<QiaMetricType>("compliance");
  const [customPrimaryLabel, setCustomPrimaryLabel] = useState("Standard met (Yes/No)");
  const [customUnit, setCustomUnit] = useState("%");
  const [customLowerIsBetter, setCustomLowerIsBetter] = useState(false);
  const [customSecondaryLabel, setCustomSecondaryLabel] = useState("");
  const [customCategoryLabel, setCustomCategoryLabel] = useState("");
  const [customQuickChips, setCustomQuickChips] = useState<string[]>([]);
  const [customSuggestedIntervention, setCustomSuggestedIntervention] = useState("");
  const [sampleSize, setSampleSize] = useState(10);

  const [aiBusy, setAiBusy] = useState(false);
  const [usedAiDraft, setUsedAiDraft] = useState(false);
  const [creating, setCreating] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    if (email) void fetchProjects();
  }, [email]);

  const fetchProjects = async () => {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }
    const { data, error } = await supabase
      .from("qia_projects")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (error) {
      console.error(error);
      setProjects([]);
      setLoadError("Could not load your QIA projects. Refresh the page and try again.");
    } else {
      setLoadError("");
      setProjects((data ?? []).map((row) => normalizeProject(row as Record<string, unknown>)));
    }
    setLoading(false);
  };

  const resetCustomFields = () => {
    setActivePresetId(null);
    setCustomTitle("");
    setProblemDraft("");
    setCustomAim("");
    setCustomOutcomes("");
    setCustomSchema("");
    setCustomMetricType("compliance");
    setCustomPrimaryLabel("Standard met (Yes/No)");
    setCustomUnit("%");
    setCustomLowerIsBetter(false);
    setCustomSecondaryLabel("");
    setCustomCategoryLabel("");
    setCustomQuickChips([]);
    setCustomSuggestedIntervention("");
    setSampleSize(10);
    setUsedAiDraft(false);
  };

  const openStart = useCallback(() => {
    setModalTab("umbil");
    setSelected(QIA_TEMPLATES[0]);
    resetCustomFields();
    setConfirmDiscardOpen(false);
    setModalOpen(true);
  }, []);

  useImperativeHandle(onRef, () => ({
    openModal: openStart,
  }));

  const applyPreset = (preset: QiaCustomPreset) => {
    setSelected(QIA_TEMPLATES[2]); // custom template_key
    setActivePresetId(preset.id);
    setCustomTitle(preset.title);
    setProblemDraft(preset.problem);
    setCustomAim(preset.smartAim);
    setCustomOutcomes(preset.metricConfig.measurableOutcomes ?? "");
    setCustomSchema(preset.metricConfig.dataCollectionSchema ?? "");
    setCustomMetricType(preset.metricConfig.type);
    setCustomPrimaryLabel(preset.metricConfig.primaryLabel);
    setCustomUnit(preset.metricConfig.unit);
    setCustomLowerIsBetter(preset.metricConfig.lowerIsBetter);
    setCustomSecondaryLabel(preset.metricConfig.secondaryLabel ?? "");
    setCustomCategoryLabel(preset.metricConfig.categoryLabel ?? "");
    setCustomQuickChips(preset.metricConfig.categoryQuickChips ?? []);
    setCustomSuggestedIntervention(preset.metricConfig.suggestedIntervention ?? "");
    setSampleSize(preset.targetSampleSize);
    setUsedAiDraft(false);
  };

  const hasUnsavedCustom =
    modalOpen &&
    modalTab === "presets" &&
    Boolean(customTitle.trim() || problemDraft.trim() || customAim.trim());

  const requestCloseModal = () => {
    if (creating) return;
    if (hasUnsavedCustom) {
      setConfirmDiscardOpen(true);
      return;
    }
    setModalOpen(false);
  };

  const draftWithAi = async () => {
    if (!problemDraft.trim()) {
      alert("Describe the problem in one or two sentences first.");
      return;
    }
    setAiBusy(true);
    try {
      const profile = await getMyProfile();
      const response = await fetch("/api/qia/coach", {
        method: "POST",
        headers: await qiaAuthHeaders(),
        body: JSON.stringify({
          mode: "draft_plan",
          problem: problemDraft,
          roleLabel: profile?.grade ?? undefined,
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        alert(json.error || "Could not draft a plan.");
        return;
      }
      setCustomAim(json.smartAim || "");
      setCustomOutcomes(json.measurableOutcomes || "");
      setCustomSchema(json.dataCollectionSchema || "");
      if (json.metricType && QIA_METRIC_TYPES.includes(json.metricType)) {
        setCustomMetricType(json.metricType);
        setCustomUnit(json.unit || defaultUnitForType(json.metricType));
      }
      if (json.primaryLabel) setCustomPrimaryLabel(json.primaryLabel);
      if (typeof json.lowerIsBetter === "boolean") setCustomLowerIsBetter(json.lowerIsBetter);
      if (json.secondaryLabel) setCustomSecondaryLabel(json.secondaryLabel);
      if (json.suggestedIntervention) setCustomSuggestedIntervention(json.suggestedIntervention);
      setUsedAiDraft(!json.fallback);
    } catch (error) {
      console.error(error);
      alert("Could not draft a plan. You can still write the aim yourself.");
    } finally {
      setAiBusy(false);
    }
  };

  const createProject = async () => {
    const isCustom = modalTab === "presets" || selected.key === "custom";
    const templateKey = isCustom ? "custom" : selected.key;

    if (!canStartQiaTemplate(templateKey, isPro)) {
      if (window.confirm("This template needs Umbil Pro. Open plans?")) router.push("/pro");
      return;
    }
    if (isCustom && !problemDraft.trim()) {
      alert("Describe the local problem in one or two sentences before creating your QIA.");
      return;
    }

    const profile = await getMyProfile();
    const boundedSample = Math.max(1, Math.min(200, Math.round(sampleSize || 10)));

    const payload = isCustom
      ? {
          title: customTitle.trim() || "Custom QIA",
          template_key: "custom" as const,
          role_label: qiaRoleLabelFromProfile(profile?.grade, ""),
          problem: problemDraft.trim(),
          smart_aim: customAim.trim(),
          metric_config: {
            type: customMetricType,
            primaryLabel: customPrimaryLabel.trim() || "Primary measure",
            unit: customUnit.trim() || defaultUnitForType(customMetricType),
            lowerIsBetter: customLowerIsBetter,
            ...(customSecondaryLabel.trim() ? { secondaryLabel: customSecondaryLabel.trim() } : {}),
            ...(customCategoryLabel.trim() ? { categoryLabel: customCategoryLabel.trim() } : {}),
            ...(customQuickChips.length > 0 ? { categoryQuickChips: customQuickChips } : {}),
            ...(customSuggestedIntervention.trim()
              ? { suggestedIntervention: customSuggestedIntervention.trim() }
              : {}),
            measurableOutcomes: customOutcomes.trim() || undefined,
            dataCollectionSchema: customSchema.trim() || undefined,
            aiAssisted: usedAiDraft,
          },
          target_sample_size: boundedSample,
        }
      : {
          title: selected.title,
          template_key: selected.key,
          role_label: qiaRoleLabelFromProfile(profile?.grade, selected.roleLabel),
          problem: selected.problem,
          smart_aim: selected.smartAim,
          metric_config: {
            ...selected.metricConfig,
            aiAssisted: false,
          },
          target_sample_size: boundedSample,
        };

    const parsed = parseOrError(createProjectSchema, payload);
    if (!parsed.data) {
      alert(parsed.error);
      return;
    }
    setCreating(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setCreating(false);
      return;
    }
    const { data, error } = await supabase
      .from("qia_projects")
      .insert({
        user_id: user.id,
        ...parsed.data,
        status: "planning",
        current_step: 1,
        intervention_details: {
          changeIntroduced: "",
          implementedOn: "",
          peopleAndResources: "",
          earlyBarriers: "",
        },
      })
      .select()
      .single();
    setCreating(false);
    if (error || !data) {
      console.error(error);
      alert("Could not start this QIA. Please check your details and try again.");
      return;
    }
    setModalOpen(false);
    router.push(`/qia/${data.id}`);
  };

  const deleteProject = async (id: string) => {
    if (!window.confirm("Delete this QIA, its logged cases, and any anonymised impact share?")) return;
    const { error } = await deleteQiaProject(id);
    if (error) {
      alert(error);
      return;
    }
    setProjects((current) => current.filter((project) => project.id !== id));
  };

  const featuredTemplates = QIA_TEMPLATES.filter((t) => t.key !== "custom");

  return (
    <div>
      {!embedded && (
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-[var(--umbil-text)] mb-2">Quality Improvement Activity</h1>
            <p className="text-[var(--umbil-muted)] text-lg">
              For doctors, nurses, pharmacists, AHPs &amp; students: measure a baseline, introduce one change, re-measure, and export an appraisal-ready PDF.
            </p>
          </div>
          <button
            type="button"
            onClick={openStart}
            className="btn btn--primary inline-flex items-center gap-2 px-6 py-3 shadow-lg shadow-teal-500/20 whitespace-nowrap"
          >
            <Plus size={20} /> Start New QIA
          </button>
        </div>
      )}

      <div className="bg-[var(--umbil-brand-teal)]/5 border border-[var(--umbil-brand-teal)]/20 rounded-xl p-5 mb-8">
        <h2 className="font-bold text-[var(--umbil-text)] mb-3">How a two-cycle QIA (PDSA) works</h2>
        <ol className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2 text-sm text-[var(--umbil-muted)] list-none p-0 m-0">
          {[
            "Pick an Umbil template, a clinical QI preset (VTE, discharge, prescribing, safety-netting), or build a custom QIA.",
            "Log anonymised Cycle 1 baseline cases (Yes/No compliance, timer, score, or count).",
            "Record one practical change, then re-measure Cycle 2 with the exact same measure.",
            "Review your QI run chart, reflect in your own words, and export an appraisal PDF.",
          ].map((stepText, idx) => (
            <li key={idx} className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--umbil-brand-teal)]/15 text-[11px] font-bold text-[var(--umbil-brand-teal)]">
                {idx + 1}
              </span>
              <span className="leading-snug">{stepText}</span>
            </li>
          ))}
        </ol>
        <p className="text-sm text-[var(--umbil-muted)] mt-3.5">
          Free for every clinician and student — save at any step and return whenever your next cycle is ready.
        </p>
      </div>

      {loadError && (
        <p className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">{loadError}</p>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((item) => (
            <div key={item} className="h-24 bg-[var(--umbil-surface)] rounded-xl animate-pulse" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="bg-[var(--umbil-surface)] border-2 border-dashed border-[var(--umbil-divider)] rounded-xl p-12 text-center">
          <div className="w-16 h-16 bg-[var(--umbil-hover-bg)] text-[var(--umbil-brand-teal)] rounded-full flex items-center justify-center mx-auto mb-4">
            <ClipboardList size={32} />
          </div>
          <h3 className="text-xl font-bold mb-2 text-[var(--umbil-text)]">No QIA projects yet</h3>
          <p className="text-[var(--umbil-muted)] mb-6">
            Start from a multidisciplinary ward/clinic preset, an Umbil workflow template, or describe your own local problem.
          </p>
          <button type="button" onClick={openStart} className="btn btn--primary">
            Start New QIA
          </button>
        </div>
      ) : (
        <div className="grid gap-4">
          {projects.map((project) => (
            <div
              key={project.id}
              className="bg-[var(--umbil-surface)] border border-[var(--umbil-card-border)] rounded-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-colors hover:border-[var(--umbil-brand-teal)]/40"
            >
              <div>
                <Link href={`/qia/${project.id}`}>
                  <h3 className="text-lg font-bold text-[var(--umbil-text)] hover:text-[var(--umbil-brand-teal)]">
                    {project.title}
                  </h3>
                </Link>
                <div className="flex flex-wrap items-center gap-2.5 mt-1.5">
                  <span className="text-xs text-[var(--umbil-muted)]">
                    {new Date(project.created_at).toLocaleDateString("en-GB")}
                  </span>
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[var(--umbil-brand-teal)]/12 text-[var(--umbil-brand-teal)]">
                    {QIA_STATUS_LABELS[project.status]}
                  </span>
                  <span className="text-xs text-[var(--umbil-muted)]">
                    {QIA_METRIC_LABELS[project.metric_config.type]} · Step {project.current_step || 1}/7
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Link href={`/qia/${project.id}`} className="btn btn--primary text-sm">
                  Continue
                </Link>
                <button
                  type="button"
                  onClick={() => void deleteProject(project.id)}
                  aria-label={`Delete ${project.title}`}
                  title="Delete QIA project"
                  className="rounded-lg p-2 text-[var(--umbil-muted)] hover:bg-red-500/10 hover:text-red-600"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="start-qia-title"
          className="fixed inset-0 z-[220] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={requestCloseModal}
        >
          <div
            className="bg-[var(--umbil-surface)] border border-[var(--umbil-divider)] rounded-2xl max-w-3xl w-full max-h-[88vh] overflow-hidden shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 p-5 pb-3 border-b border-[var(--umbil-divider)]">
              <div>
                <h2 id="start-qia-title" className="text-xl font-bold text-[var(--umbil-text)]">
                  Start New QIA
                </h2>
                <p className="text-sm text-[var(--umbil-muted)] mt-0.5">
                  Pick a ready-made clinical QI preset, an Umbil workflow template, or draft your own.
                </p>
              </div>
              <button
                type="button"
                onClick={requestCloseModal}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-[var(--umbil-muted)] hover:bg-[var(--umbil-hover-bg)]"
              >
                <X size={20} />
              </button>
            </div>

            {/* Clean Mode Switcher */}
            <div className="px-5 pt-3">
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setModalTab("umbil");
                    setSelected(QIA_TEMPLATES[0]);
                    setSampleSize(QIA_TEMPLATES[0].targetSampleSize);
                  }}
                  className={`rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                    modalTab === "umbil"
                      ? "bg-[var(--umbil-surface)] text-[var(--umbil-brand-teal)] shadow-xs"
                      : "text-[var(--umbil-muted)] hover:text-[var(--umbil-text)]"
                  }`}
                >
                  Featured Umbil Templates
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModalTab("presets");
                    setSelected(QIA_TEMPLATES[2]);
                  }}
                  className={`rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                    modalTab === "presets"
                      ? "bg-[var(--umbil-surface)] text-[var(--umbil-brand-teal)] shadow-xs"
                      : "text-[var(--umbil-muted)] hover:text-[var(--umbil-text)]"
                  }`}
                >
                  Ward / Clinic Presets &amp; Custom QIA
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {confirmDiscardOpen && (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-[var(--umbil-text)]">
                  <div className="flex items-start gap-2">
                    <AlertCircle size={16} className="mt-0.5 shrink-0 text-amber-500" />
                    <div className="flex-1">
                      <p className="font-bold">Discard your QIA draft?</p>
                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDiscardOpen(false)}
                          className="btn btn--primary px-3 py-1 text-xs"
                        >
                          Keep editing
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDiscardOpen(false);
                            setModalOpen(false);
                          }}
                          className="rounded-lg px-2.5 py-1 text-xs font-semibold text-red-500 hover:bg-red-500/10"
                        >
                          Discard
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {modalTab === "umbil" ? (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {featuredTemplates.map((template) => (
                      <button
                        key={template.key}
                        type="button"
                        onClick={() => {
                          setSelected(template);
                          setSampleSize(template.targetSampleSize);
                        }}
                        className={`text-left rounded-xl border p-4 transition-colors ${
                          selected.key === template.key
                            ? "border-[var(--umbil-brand-teal)] bg-[var(--umbil-brand-teal)]/5"
                            : "border-[var(--umbil-divider)] hover:border-[var(--umbil-brand-teal)]/50"
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-bold text-sm text-[var(--umbil-text)]">
                            {template.title}
                          </span>
                          {template.featured && (
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[var(--umbil-brand-teal)] text-white">
                              Featured
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[var(--umbil-muted)] leading-relaxed">
                          {template.summary}
                        </p>
                      </button>
                    ))}
                  </div>

                  {selected.key !== "custom" && (
                    <div className="rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] p-4 text-sm text-[var(--umbil-text)] space-y-2">
                      <p>
                        <strong>SMART Aim:</strong> {selected.smartAim}
                      </p>
                      <p>
                        <strong>Measure:</strong> {selected.metricConfig.primaryLabel} ({selected.metricConfig.unit})
                        {selected.metricConfig.secondaryLabel
                          ? ` · Balancing: ${selected.metricConfig.secondaryLabel}`
                          : ""}
                      </p>
                      <p>
                        <strong>Suggested change:</strong> {selected.suggestedIntervention}
                      </p>
                      <div className="pt-2 flex items-center gap-3">
                        <label className="text-xs font-semibold text-[var(--umbil-muted)]" htmlFor="qia-template-sample">
                          Target cases per cycle:
                        </label>
                        <input
                          id="qia-template-sample"
                          type="number"
                          min={3}
                          max={200}
                          value={sampleSize}
                          onChange={(e) => setSampleSize(Number(e.target.value) || 10)}
                          className="w-20 rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] px-2.5 py-1 text-xs"
                        />
                      </div>
                      {selected.key === "referral_writer" && (
                        <p className="text-xs text-[var(--umbil-muted)] pt-1">
                          QIA itself is free. Referral Writer includes 1 free draft/month — start a 7-day Umbil Pro trial or Student plan if you want enough runs for Cycle 2.
                        </p>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-4">
                  {/* Multidisciplinary Clinical QI Presets */}
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-[var(--umbil-muted)]">
                        Quick-start presets (click to fill &amp; customise)
                      </span>
                      {activePresetId && (
                        <button
                          type="button"
                          onClick={resetCustomFields}
                          className="text-xs font-semibold text-[var(--umbil-brand-teal)] hover:underline"
                        >
                          Clear to blank
                        </button>
                      )}
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {QIA_CUSTOM_PRESETS.map((preset) => {
                        const active = activePresetId === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => applyPreset(preset)}
                            className={`rounded-xl border p-3 text-left transition-colors ${
                              active
                                ? "border-[var(--umbil-brand-teal)] bg-[var(--umbil-brand-teal)]/8"
                                : "border-[var(--umbil-divider)] bg-[var(--umbil-bg)] hover:border-[var(--umbil-brand-teal)]/50"
                            }`}
                          >
                            <div className="text-xs font-bold text-[var(--umbil-text)]">
                              {preset.title}
                            </div>
                            <div className="mt-0.5 text-[11px] font-medium text-[var(--umbil-brand-teal)]">
                              {preset.audience} · {QIA_METRIC_LABELS[preset.metricConfig.type]}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Custom Project Form */}
                  <div className="space-y-3 border-t border-[var(--umbil-divider)] pt-4">
                    <label className="block text-sm">
                      <span className="font-semibold">Project title</span>
                      <input
                        value={customTitle}
                        onChange={(event) => setCustomTitle(event.target.value)}
                        placeholder="e.g. Improving VTE Assessment Compliance on Acute Medical Ward"
                        className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] px-3 py-2 text-sm"
                      />
                    </label>

                    <label className="block text-sm">
                      <span className="font-semibold">Describe the local problem in 1–2 sentences *</span>
                      <textarea
                        value={problemDraft}
                        onChange={(event) => setProblemDraft(event.target.value)}
                        rows={2}
                        placeholder="e.g. Patients admitted to AMU often miss documented VTE risk assessments within 24 hours of admission."
                        className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] px-3 py-2 text-sm"
                      />
                    </label>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => void draftWithAi()}
                        disabled={aiBusy}
                        className="btn btn--outline inline-flex items-center gap-2 text-xs py-2 px-3.5"
                      >
                        <Sparkles size={15} className={aiBusy ? "animate-spin" : undefined} />
                        {aiBusy ? "Drafting your aim & measure…" : "AI-guided draft (aim + measure)"}
                      </button>
                      <span className="text-xs text-[var(--umbil-muted)]">
                        Auto-picks metric type &amp; SMART aim — everything stays editable.
                      </span>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-12 rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] p-3.5">
                      <label className="block text-xs sm:col-span-4">
                        <span className="font-semibold text-[var(--umbil-text)]">Metric type</span>
                        <select
                          value={customMetricType}
                          onChange={(e) => {
                            const next = e.target.value as QiaMetricType;
                            setCustomMetricType(next);
                            setCustomUnit(defaultUnitForType(next));
                            setCustomLowerIsBetter(next === "duration" || next === "count");
                            if (
                              !customPrimaryLabel.trim() ||
                              customPrimaryLabel === "Time per case" ||
                              customPrimaryLabel === "Standard met (Yes/No)"
                            ) {
                              setCustomPrimaryLabel(
                                next === "duration"
                                  ? "Time per case"
                                  : next === "compliance"
                                    ? "Standard met (Yes/No)"
                                    : next === "score"
                                      ? "Quality score (1-5)"
                                      : "Events per case"
                              );
                            }
                          }}
                          className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] px-2.5 py-2 text-xs text-[var(--umbil-text)]"
                        >
                          {QIA_METRIC_TYPES.map((type) => (
                            <option key={type} value={type}>
                              {QIA_METRIC_LABELS[type]}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block text-xs sm:col-span-6">
                        <span className="font-semibold text-[var(--umbil-text)]">Measure label</span>
                        <input
                          value={customPrimaryLabel}
                          onChange={(e) => setCustomPrimaryLabel(e.target.value)}
                          placeholder="e.g. VTE completed within 24h"
                          maxLength={80}
                          className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] px-2.5 py-2 text-xs"
                        />
                      </label>

                      <label className="block text-xs sm:col-span-2">
                        <span className="font-semibold text-[var(--umbil-text)]">Cases/cycle</span>
                        <input
                          type="number"
                          min={3}
                          max={200}
                          value={sampleSize}
                          onChange={(e) => setSampleSize(Number(e.target.value) || 10)}
                          className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-surface)] px-2.5 py-2 text-xs"
                        />
                      </label>
                    </div>

                    <label className="block text-sm">
                      <span className="font-semibold">SMART aim (editable)</span>
                      <textarea
                        value={customAim}
                        onChange={(event) => setCustomAim(event.target.value)}
                        rows={2}
                        placeholder="e.g. Increase documented VTE risk assessment compliance within 24h to at least 90% within 4 weeks across 10 baseline and 10 post-intervention admissions."
                        className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] px-3 py-2 text-sm"
                      />
                    </label>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-sm">
                        <span className="font-semibold">Measurable outcomes</span>
                        <textarea
                          value={customOutcomes}
                          onChange={(event) => setCustomOutcomes(event.target.value)}
                          rows={3}
                          placeholder="Primary outcome & optional balancing measure..."
                          className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] px-3 py-2 text-xs"
                        />
                      </label>
                      <label className="block text-sm">
                        <span className="font-semibold">Data collection plan</span>
                        <textarea
                          value={customSchema}
                          onChange={(event) => setCustomSchema(event.target.value)}
                          rows={3}
                          placeholder="How you will log anonymised cases consistently across both cycles..."
                          className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] px-3 py-2 text-xs"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 p-4 border-t border-[var(--umbil-divider)]">
              <button type="button" onClick={requestCloseModal} className="btn btn--outline">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void createProject()}
                disabled={creating}
                className="btn btn--primary"
              >
                {creating ? "Creating…" : "Create QIA"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
