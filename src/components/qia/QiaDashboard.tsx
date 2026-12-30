"use client";

import { useEffect, useImperativeHandle, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClipboardList, Plus, Sparkles, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useUserEmail } from "@/hooks/useUserEmail";
import { QIA_TEMPLATES, qiaRoleLabelFromProfile } from "@/lib/qia/templates";
import { getMyProfile } from "@/lib/profile";
import { canStartQiaTemplate } from "@/lib/qia/gating";
import { QIA_STATUS_LABELS, type QiaProject, type QiaTemplate } from "@/lib/qia/types";
import { normalizeProject } from "@/lib/qia/normalize";
import { deleteQiaProject, qiaAuthHeaders } from "@/lib/qia/client";
import { createProjectSchema, parseOrError } from "@/lib/qia/validation";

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
  const [selected, setSelected] = useState<QiaTemplate>(QIA_TEMPLATES[0]);
  const [problemDraft, setProblemDraft] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [usedAiDraft, setUsedAiDraft] = useState(false);
  const [creating, setCreating] = useState(false);
  const [customAim, setCustomAim] = useState("");
  const [customOutcomes, setCustomOutcomes] = useState("");
  const [customSchema, setCustomSchema] = useState("");
  const [customTitle, setCustomTitle] = useState("Custom QIA");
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

  const openStart = () => {
    setSelected(QIA_TEMPLATES[0]);
    setProblemDraft("");
    setCustomAim("");
    setCustomOutcomes("");
    setCustomSchema("");
    setCustomTitle("Custom QIA");
    setUsedAiDraft(false);
    setModalOpen(true);
  };

  useImperativeHandle(onRef, () => ({
    openModal: openStart,
  }));

  const draftWithAi = async () => {
    if (!problemDraft.trim()) {
      alert("Describe the problem in one or two sentences first.");
      return;
    }
    setAiBusy(true);
    try {
      const response = await fetch("/api/qia/coach", {
        method: "POST",
        headers: await qiaAuthHeaders(),
        body: JSON.stringify({ mode: "draft_plan", problem: problemDraft }),
      });
      const json = await response.json();
      if (!response.ok) {
        alert(json.error || "Could not draft a plan.");
        return;
      }
      setCustomAim(json.smartAim || "");
      setCustomOutcomes(json.measurableOutcomes || "");
      setCustomSchema(json.dataCollectionSchema || "");
      setUsedAiDraft(!json.fallback);
    } catch (error) {
      console.error(error);
      alert("Could not draft a plan. You can still write the aim yourself.");
    } finally {
      setAiBusy(false);
    }
  };

  const createProject = async () => {
    if (!canStartQiaTemplate(selected.key, isPro)) {
      if (window.confirm("This template needs Umbil Pro. Open plans?")) router.push("/pro");
      return;
    }
    if (selected.key === "custom" && !problemDraft.trim()) {
      alert("Describe the problem in one or two sentences before creating a custom QIA.");
      return;
    }
    const profile = await getMyProfile();
    const payload = {
      title: selected.key === "custom" ? customTitle.trim() || "Custom QIA" : selected.title,
      template_key: selected.key,
      role_label: qiaRoleLabelFromProfile(profile?.grade, selected.roleLabel),
      problem: selected.key === "custom" ? problemDraft : selected.problem,
      smart_aim: selected.key === "custom" ? customAim : selected.smartAim,
      metric_config: {
        ...selected.metricConfig,
        measurableOutcomes:
          selected.key === "custom"
            ? customOutcomes
            : selected.metricConfig.measurableOutcomes,
        dataCollectionSchema:
          selected.key === "custom"
            ? customSchema
            : selected.metricConfig.dataCollectionSchema,
        aiAssisted: usedAiDraft,
      },
      target_sample_size: selected.targetSampleSize,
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
      alert("Could not start this QIA. If this is a new feature, run the QIA database migration first.");
      return;
    }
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

  return (
    <div>
      {!embedded && (
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-[var(--umbil-text)] mb-2">Quality Improvement Activity</h1>
            <p className="text-[var(--umbil-muted)] text-lg">
              A QIA is a short improvement project for appraisal: measure something now, try a change, measure again, then reflect.
            </p>
          </div>
          <button
            type="button"
            onClick={openStart}
            className="btn btn--primary flex items-center gap-2 px-6 py-3 shadow-lg shadow-teal-500/20 whitespace-nowrap"
          >
            <Plus size={20} /> Start New QIA
          </button>
        </div>
      )}

      <div className="bg-[var(--umbil-brand-teal)]/5 border border-[var(--umbil-brand-teal)]/20 rounded-xl p-5 mb-8">
        <h2 className="font-bold text-[var(--umbil-text)] mb-2">How a two-cycle QIA works</h2>
        <ol className="grid gap-2 sm:grid-cols-2 text-sm text-[var(--umbil-muted)] list-decimal pl-5">
          <li>Pick a template or describe your own problem.</li>
          <li>Log baseline cases with no patient identifiers.</li>
          <li>Introduce one change, then log the same measure again.</li>
          <li>Compare the cycles, reflect, and export an appraisal PDF.</li>
        </ol>
        <p className="text-sm text-[var(--umbil-muted)] mt-3">
          You can save at any step and come back days later. Most clinicians start with the featured Referral Writer template.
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
            Start from a ready-made template or describe your own local problem.
          </p>
          <button type="button" onClick={openStart} className="btn btn--outline">
            Start New QIA
          </button>
        </div>
      ) : (
        <div className="grid gap-4">
          {projects.map((project) => (
            <div
              key={project.id}
              className="bg-[var(--umbil-surface)] border border-[var(--umbil-card-border)] rounded-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
            >
              <div>
                <Link href={`/qia/${project.id}`}>
                  <h3 className="text-lg font-bold text-[var(--umbil-text)] hover:text-[var(--umbil-brand-teal)]">
                    {project.title}
                  </h3>
                </Link>
                <div className="flex items-center gap-3 mt-1">
                  <span className="text-sm text-[var(--umbil-muted)]">
                    {new Date(project.created_at).toLocaleDateString("en-GB")}
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded bg-[var(--umbil-brand-teal)]/10 text-[var(--umbil-brand-teal)]">
                    {QIA_STATUS_LABELS[project.status]}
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
                  className="text-[var(--umbil-muted)] hover:text-red-600"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-[var(--umbil-surface)] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden shadow-xl flex flex-col">
            <div className="p-6 pb-3 border-b border-[var(--umbil-divider)]">
            <h2 className="text-xl font-bold text-[var(--umbil-text)] mb-2">Start New QIA</h2>
            <p className="text-sm text-[var(--umbil-muted)]">
              Choose a ready-made project if you want the aim and measures filled in. Choose Custom if you already know the local problem you want to improve.
            </p>
            </div>
            <div className="p-6 overflow-y-auto">
            <div className="space-y-3 mb-5">
              {QIA_TEMPLATES.map((template) => (
                <button
                  key={template.key}
                  type="button"
                  onClick={() => setSelected(template)}
                  className={`w-full text-left rounded-xl border p-4 ${
                    selected.key === template.key
                      ? "border-[var(--umbil-brand-teal)] bg-[var(--umbil-brand-teal)]/5"
                      : "border-[var(--umbil-divider)]"
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-bold text-[var(--umbil-text)]">{template.title}</span>
                    {template.featured && (
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[var(--umbil-brand-teal)] text-white">
                        Featured
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[var(--umbil-muted)]">{template.summary}</p>
                </button>
              ))}
            </div>

            {selected.key !== "custom" && (
              <div className="rounded-xl bg-[var(--umbil-hover-bg)] p-4 mb-5 text-sm text-[var(--umbil-text)] space-y-2">
                <p><strong>Aim:</strong> {selected.smartAim}</p>
                <p><strong>Measure:</strong> {selected.metricConfig.primaryLabel} ({selected.metricConfig.unit}), {selected.targetSampleSize} cases per cycle.</p>
                <p><strong>Suggested change:</strong> {selected.suggestedIntervention}</p>
                {selected.key === "referral_writer" && (
                  <p className="text-[var(--umbil-muted)]">
                    QIA itself is free. Referral Writer is limited on the free plan (1 draft a month). You can start a 7-day Umbil Pro trial (if eligible) or upgrade to Pro/Student if you want enough Referral Writer runs for Cycle 2.
                  </p>
                )}
              </div>
            )}

            {selected.key === "custom" && (
              <div className="space-y-3 mb-5">
                <label className="block text-sm">
                  <span className="font-semibold">Project title</span>
                  <input
                    value={customTitle}
                    onChange={(event) => setCustomTitle(event.target.value)}
                    className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] px-3 py-2"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-semibold">Describe the problem in 1–2 sentences</span>
                  <textarea
                    value={problemDraft}
                    onChange={(event) => setProblemDraft(event.target.value)}
                    rows={3}
                    className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] px-3 py-2"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => void draftWithAi()}
                  disabled={aiBusy}
                  className="btn btn--outline inline-flex flex-row items-center gap-2 text-sm"
                >
                  <Sparkles size={16} className={aiBusy ? "animate-spin" : undefined} /> {aiBusy ? "Drafting your aim…" : "AI-guided draft"}
                </button>
                <p className="text-xs text-[var(--umbil-muted)]">
                  You can write the aim yourself, or use the AI draft. Everything stays editable.
                </p>
                {(customAim || selected.key === "custom") && (
                  <>
                    <label className="block text-sm">
                      <span className="font-semibold">SMART aim (editable)</span>
                      <textarea
                        value={customAim}
                        onChange={(event) => setCustomAim(event.target.value)}
                        rows={3}
                        className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] px-3 py-2"
                      />
                    </label>
                    <label className="block text-sm">
                      <span className="font-semibold">Measurable outcomes (editable)</span>
                      <textarea
                        value={customOutcomes}
                        onChange={(event) => setCustomOutcomes(event.target.value)}
                        rows={2}
                        className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] px-3 py-2"
                      />
                    </label>
                    <label className="block text-sm">
                      <span className="font-semibold">Data collection schema (editable)</span>
                      <textarea
                        value={customSchema}
                        onChange={(event) => setCustomSchema(event.target.value)}
                        rows={2}
                        className="mt-1 w-full rounded-lg border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] px-3 py-2"
                      />
                    </label>
                  </>
                )}
              </div>
            )}

            </div>
            <div className="flex justify-end gap-2 p-4 border-t border-[var(--umbil-divider)]">
              <button type="button" onClick={() => setModalOpen(false)} className="btn btn--outline">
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
