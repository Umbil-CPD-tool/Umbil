import {
  QIA_IMPACT_MIN_CYCLE_N,
  QIA_IMPACT_SHARE_COPY,
  QIA_INTERVENTION_IDEAS,
  QIA_METRIC_LABELS,
  QIA_METRIC_TYPES,
  QIA_PII_WARNING,
  QIA_ROLE_SUGGESTIONS,
  QIA_STATUS_LABELS,
  LEGACY_CLINICAL_QUERY_SMART_AIM,
  buildQiaReport,
  compareCycles,
  comparisonTableRows,
  deriveQiaStatus,
  displayMetricValue,
  evaluateSmartAim,
  formatMetricStat,
  formatPercent,
  formatStat,
  formatStopwatch,
  getQiaStepGuide,
  getQiaTemplate,
  isUmbilImpactTemplate,
  qiaImpactSyncAction,
  qiaReportToHtml,
  reflectionHasContent,
  runningHeadline,
  secondsToMinutes,
  textLooksIdentifiable,
  validateQiaEntryInput,
  valuesForCycle,
  type QiaCycle,
  type QiaEntry,
  type QiaMetricType,
  type QiaProject,
  type QiaReflection,
} from "@umbil/shared";
import { Stack, router, useLocalSearchParams } from "expo-router";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { QiaRunChart } from "@/components/qia/QiaRunChart";
import { useCenteredContentStyle } from "@/components/ScreenSafe";
import { callQiaCoach, setQiaConsent } from "@/lib/qiaApi";
import { getMyProfile } from "@/lib/profile";
import { addCPD } from "@/lib/store/cpd";
import {
  deleteQiaEntry,
  getQiaProject,
  saveQiaEntry,
  updateQiaProject,
} from "@/lib/store/qia";
import { useTheme } from "@/providers/ThemeProvider";
import { radii, spacing, type ColorPalette } from "@/theme/colors";
import { fonts } from "@/theme/typography";

const STEPS = [
  "Plan",
  "Baseline",
  "Change",
  "Re-measure",
  "Results",
  "Reflect",
  "Export",
];

const CPD_MINUTES_OPTIONS = [30, 60, 90, 120, 180, 240] as const;

const defaultUnitForType = (type: QiaMetricType) =>
  type === "duration" ? "minutes" : type === "compliance" ? "%" : type === "score" ? "score" : "count";

const QiaWorkspaceScreen = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const contentStyle = useCenteredContentStyle();
  const scrollRef = useRef<ScrollView | null>(null);

  const [loading, setLoading] = useState(true);
  const [project, setProject] = useState<QiaProject | null>(null);
  const [entries, setEntries] = useState<QiaEntry[]>([]);
  const [step, setStep] = useState(1);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cpdMinutes, setCpdMinutes] = useState<number>(60);
  const [clinicianName, setClinicianName] = useState("Clinician");
  const [coachText, setCoachText] = useState("");
  const [suggestedRewrite, setSuggestedRewrite] = useState("");
  const [summaryText, setSummaryText] = useState("");
  const [questions, setQuestions] = useState<string[]>([]);
  const [previousReflection, setPreviousReflection] = useState<Partial<Record<keyof QiaReflection, string>>>({});
  const [busy, setBusy] = useState(false);

  const updateProjectDraft = (next: QiaProject) => {
    setProject(next);
    setDirty(true);
  };

  const load = useCallback(async () => {
    if (!id) return;
    const result = await getQiaProject(id);
    if (!result.project) {
      router.replace("/(app)/(drawer)/portfolio?tab=qia");
      return;
    }
    const nextProject = { ...result.project };
    if (
      nextProject.template_key === "clinical_query" &&
      nextProject.smart_aim === LEGACY_CLINICAL_QUERY_SMART_AIM
    ) {
      nextProject.smart_aim = getQiaTemplate("clinical_query").smartAim;
      void updateQiaProject(nextProject.id, { smart_aim: nextProject.smart_aim });
    }
    setProject(nextProject);
    setEntries(result.entries);
    setStep(nextProject.current_step || 1);
    setDirty(false);
    const profile = await getMyProfile();
    if (profile?.full_name) setClinicianName(profile.full_name);
    if (nextProject.consent_shared) {
      const action = qiaImpactSyncAction(
        true,
        result.entries.filter((entry) => entry.cycle === "baseline").length,
        result.entries.filter((entry) => entry.cycle === "post").length,
        QIA_IMPACT_MIN_CYCLE_N
      );
      if (action !== "none") {
        try {
          await setQiaConsent(nextProject.id, action === "resync");
          if (action === "revoke") {
            setProject({
              ...nextProject,
              consent_shared: false,
              consent_at: null,
              consent_version: null,
            });
            Alert.alert(
              "Impact sharing updated",
              "Anonymised impact sharing was turned off because a cycle now has fewer than 3 cases."
            );
          }
        } catch {
          // Keep workspace usable if silent refresh fails.
        }
      }
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const comparison = useMemo(
    () => (project ? compareCycles(entries, project.metric_config) : null),
    [entries, project]
  );

  const smartCheck = useMemo(
    () => evaluateSmartAim(project?.smart_aim ?? ""),
    [project?.smart_aim]
  );

  const persist = async (patch: Partial<QiaProject> = {}, nextStep = step) => {
    if (!project) return;
    setSaving(true);
    const merged = { ...project, ...patch };
    const status = deriveQiaStatus({
      entries,
      intervention: merged.intervention_details,
      reflection: merged.reflection,
      markedComplete: patch.status === "completed",
    });
    const { error } = await updateQiaProject(project.id, {
      title: merged.title,
      role_label: merged.role_label,
      problem: merged.problem,
      smart_aim: merged.smart_aim,
      metric_config: merged.metric_config,
      target_sample_size: merged.target_sample_size,
      intervention_details: merged.intervention_details,
      reflection: merged.reflection,
      current_step: nextStep,
      status,
    });
    setSaving(false);
    if (error) {
      Alert.alert("Could not save progress.");
      return;
    }
    setProject({ ...merged, status, current_step: nextStep });
    setDirty(false);
    if (nextStep !== step) {
      setStep(nextStep);
      requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ y: 0, animated: true });
      });
    }
  };

  if (loading || !project || !comparison) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: "My QIA" }} />
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const stepGuide = getQiaStepGuide(
    step,
    project.metric_config.type,
    isUmbilImpactTemplate(project.template_key)
  );
  const isCompliance = project.metric_config.type === "compliance";
  const statDigits = isCompliance ? 1 : 2;
  const baselineDisplay = displayMetricValue(comparison.baselineHeadline, project.metric_config.type);
  const postDisplay = displayMetricValue(comparison.postHeadline, project.metric_config.type);
  const barMax = isCompliance ? 100 : Math.max(baselineDisplay ?? 0, postDisplay ?? 0, 0.01);
  const runningMetricWord = isCompliance
    ? "compliance rate"
    : project.metric_config.type === "duration"
      ? "median"
      : "average";

  return (
    <View style={styles.flex}>
      <Stack.Screen options={{ title: project.title }} />
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.content, contentStyle]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.statusRow}>
          <Text style={styles.status}>
            {QIA_STATUS_LABELS[project.status]} · Step {step} of 7
          </Text>
          <View style={styles.statusRight}>
            <Text style={[styles.saveBadge, dirty ? styles.saveBadgeDirty : styles.saveBadgeSaved]}>
              {saving ? "Saving…" : dirty ? "Unsaved changes" : "Saved ✓"}
            </Text>
            {dirty ? (
              <Pressable style={styles.saveMiniBtn} onPress={() => void persist({}, step)} disabled={saving}>
                <Text style={styles.saveMiniBtnText}>Save</Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        <View style={styles.guide}>
          <Text style={styles.guideTitle}>{stepGuide.title}</Text>
          <Text style={styles.guideBody}>{stepGuide.body}</Text>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.stepRow}>
          {STEPS.map((label, index) => (
            <Pressable
              key={label}
              onPress={() => void persist({}, index + 1)}
              style={[styles.stepChip, step === index + 1 && styles.stepChipActive]}
            >
              <Text style={[styles.stepChipText, step === index + 1 && styles.stepChipTextActive]}>
                {index + 1}. {label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {step === 1 && (
          <View style={styles.card}>
            <Text style={styles.label}>Project title</Text>
            <TextInput
              style={styles.input}
              value={project.title}
              onChangeText={(title) => updateProjectDraft({ ...project, title })}
            />

            <Text style={styles.label}>Clinical setting / role</Text>
            <TextInput
              style={styles.input}
              value={project.role_label ?? ""}
              placeholder="e.g. GP, Ward Nurse, FY2, Pharmacist, Medical Student"
              placeholderTextColor={colors.textMuted}
              onChangeText={(role_label) => updateProjectDraft({ ...project, role_label })}
            />
            <View style={styles.wrapRow}>
              {QIA_ROLE_SUGGESTIONS.map((role) => (
                <Pressable
                  key={role}
                  onPress={() => updateProjectDraft({ ...project, role_label: role })}
                  style={[styles.pillChip, project.role_label === role && styles.choiceActive]}
                >
                  <Text style={styles.pillChipText}>{role}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.label}>Problem description</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              multiline
              value={project.problem ?? ""}
              placeholder="Describe the local clinical or workflow gap in 1–2 sentences..."
              placeholderTextColor={colors.textMuted}
              onChangeText={(problem) => updateProjectDraft({ ...project, problem })}
            />

            <Text style={styles.label}>SMART aim</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              multiline
              value={project.smart_aim ?? ""}
              placeholder="What will you improve, by how much, for whom, and by when?"
              placeholderTextColor={colors.textMuted}
              onChangeText={(smart_aim) => updateProjectDraft({ ...project, smart_aim })}
            />

            {/* Live IHI 5-part SMART Aim Checker */}
            <View style={styles.smartBox}>
              <View style={styles.wrapRow}>
                {(
                  [
                    ["Specific", smartCheck.specific],
                    ["Measurable", smartCheck.measurable],
                    ["Achievable (Sample)", smartCheck.achievable],
                    ["Relevant", smartCheck.relevant],
                    ["Time-bound", smartCheck.timeBound],
                  ] as const
                ).map(([label, ok]) => (
                  <View key={label} style={[styles.smartPill, ok ? styles.smartPillOk : styles.smartPillPending]}>
                    <Text style={[styles.smartPillText, ok ? styles.smartPillTextOk : styles.smartPillTextPending]}>
                      {ok ? "✓ " : "○ "}
                      {label}
                    </Text>
                  </View>
                ))}
              </View>
              <Text style={[styles.meta, { fontSize: 12, marginTop: 6 }]}>
                {smartCheck.score}/5 · {smartCheck.tip}
              </Text>
            </View>

            {/* Measure & Data Collection Setup */}
            <View style={styles.subSection}>
              <Text style={styles.subSectionTitle}>Measure &amp; Data Collection Setup</Text>

              <Text style={styles.label}>Metric type</Text>
              <View style={styles.wrapRow}>
                {QIA_METRIC_TYPES.map((type) => (
                  <Pressable
                    key={type}
                    onPress={() => {
                      if (entries.length > 0) {
                        Alert.alert(
                          "Metric locked",
                          "Metric type is locked after cases are logged so Cycle 1 and Cycle 2 stay comparable."
                        );
                        return;
                      }
                      updateProjectDraft({
                        ...project,
                        metric_config: {
                          ...project.metric_config,
                          type,
                          unit: defaultUnitForType(type),
                          lowerIsBetter: type === "duration" || type === "count",
                        },
                      });
                    }}
                    style={[styles.choice, project.metric_config.type === type && styles.choiceActive]}
                  >
                    <Text style={[styles.body, { fontSize: 12 }]}>
                      {QIA_METRIC_LABELS[type as QiaMetricType]}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.label}>Primary measure label</Text>
              <TextInput
                style={styles.input}
                value={project.metric_config.primaryLabel}
                placeholder="e.g. VTE assessment completed within 24h"
                placeholderTextColor={colors.textMuted}
                onChangeText={(primaryLabel) =>
                  updateProjectDraft({
                    ...project,
                    metric_config: { ...project.metric_config, primaryLabel },
                  })
                }
              />

              <Text style={styles.label}>Improvement direction</Text>
              <View style={styles.row}>
                <Pressable
                  style={[styles.choice, { flex: 1, alignItems: "center" }, project.metric_config.lowerIsBetter && styles.choiceActive]}
                  onPress={() =>
                    updateProjectDraft({
                      ...project,
                      metric_config: { ...project.metric_config, lowerIsBetter: true },
                    })
                  }
                >
                  <Text style={[styles.body, { fontSize: 12 }]}>Lower is better ↓</Text>
                </Pressable>
                <Pressable
                  style={[styles.choice, { flex: 1, alignItems: "center" }, !project.metric_config.lowerIsBetter && styles.choiceActive]}
                  onPress={() =>
                    updateProjectDraft({
                      ...project,
                      metric_config: { ...project.metric_config, lowerIsBetter: false },
                    })
                  }
                >
                  <Text style={[styles.body, { fontSize: 12 }]}>Higher is better ↑</Text>
                </Pressable>
              </View>

              <Text style={styles.label}>Target sample size per cycle</Text>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                value={String(project.target_sample_size)}
                onChangeText={(value) =>
                  updateProjectDraft({ ...project, target_sample_size: Math.max(1, Number(value) || 1) })
                }
              />

              <Text style={styles.label}>Balancing / secondary 1–5 score (optional)</Text>
              <TextInput
                style={styles.input}
                value={project.metric_config.secondaryLabel ?? ""}
                placeholder="e.g. Documentation clarity (1-5)"
                placeholderTextColor={colors.textMuted}
                onChangeText={(val) =>
                  updateProjectDraft({
                    ...project,
                    metric_config: { ...project.metric_config, secondaryLabel: val || undefined },
                  })
                }
              />

              <Text style={styles.label}>Case category label (optional)</Text>
              <TextInput
                style={styles.input}
                value={project.metric_config.categoryLabel ?? ""}
                placeholder="e.g. Ward / Shift, Urgency"
                placeholderTextColor={colors.textMuted}
                onChangeText={(val) =>
                  updateProjectDraft({
                    ...project,
                    metric_config: { ...project.metric_config, categoryLabel: val || undefined },
                  })
                }
              />

              {project.metric_config.categoryLabel ? (
                <>
                  <Text style={styles.label}>Quick category chips (comma-separated)</Text>
                  <TextInput
                    style={styles.input}
                    value={(project.metric_config.categoryQuickChips ?? []).join(", ")}
                    placeholder="e.g. Day shift, Night shift, Weekend, AMU"
                    placeholderTextColor={colors.textMuted}
                    onChangeText={(val) => {
                      const chips = val
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean)
                        .slice(0, 8);
                      updateProjectDraft({
                        ...project,
                        metric_config: {
                          ...project.metric_config,
                          categoryQuickChips: chips.length > 0 ? chips : undefined,
                        },
                      });
                    }}
                  />
                </>
              ) : null}
            </View>

            <Text style={styles.label}>Measurable outcomes</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              multiline
              value={project.metric_config.measurableOutcomes ?? ""}
              onChangeText={(val) =>
                updateProjectDraft({
                  ...project,
                  metric_config: { ...project.metric_config, measurableOutcomes: val },
                })
              }
            />

            <Text style={styles.label}>Data collection plan</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              multiline
              value={project.metric_config.dataCollectionSchema ?? ""}
              onChangeText={(val) =>
                updateProjectDraft({
                  ...project,
                  metric_config: { ...project.metric_config, dataCollectionSchema: val },
                })
              }
            />

            <Pressable
              style={styles.outlineBtn}
              disabled={busy}
              onPress={async () => {
                setBusy(true);
                try {
                  const json = await callQiaCoach({
                    mode: "refine_aim",
                    projectId: project.id,
                    title: project.title,
                    smartAim: project.smart_aim,
                    metricType: project.metric_config.type,
                  });
                  setCoachText(String(json.critique || ""));
                  setSuggestedRewrite(json.suggestedRewrite ? String(json.suggestedRewrite) : "");
                } catch (error) {
                  Alert.alert(error instanceof Error ? error.message : "AI helper unavailable.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Text style={styles.outlineBtnText}>
                {busy ? "Checking your aim…" : "✨ AI QIA Coach: Refine Aim & Measures"}
              </Text>
            </Pressable>

            {coachText ? (
              <View style={styles.coachCard}>
                <Text style={styles.body}>{coachText}</Text>
                {suggestedRewrite ? (
                  <View style={styles.rewriteBox}>
                    <Text style={[styles.label, { marginTop: 0 }]}>Suggested SMART aim rewrite</Text>
                    <Text style={styles.body}>{suggestedRewrite}</Text>
                    <Pressable
                      style={[styles.outlineBtn, { marginTop: 8 }]}
                      onPress={() => {
                        updateProjectDraft({ ...project, smart_aim: suggestedRewrite });
                        setSuggestedRewrite("");
                      }}
                    >
                      <Text style={styles.outlineBtnText}>Apply suggested rewrite</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            ) : null}

            <Pressable style={styles.primaryBtn} onPress={() => void persist({}, 2)}>
              <Text style={styles.primaryBtnText}>Save and continue</Text>
            </Pressable>
          </View>
        )}

        {step === 2 && (
          <EntryStep
            cycle="baseline"
            project={project}
            entries={entries}
            colors={colors}
            styles={styles}
            onChanged={load}
            onContinue={() => void persist({}, 3)}
          />
        )}

        {step === 3 && (
          <View style={styles.card}>
            {project.template_key === "referral_writer" ? (
              <>
                <Text style={styles.meta}>
                  Referral Writer is limited on the free plan. Start a 7-day Umbil Pro trial (if eligible) or upgrade to Pro/Student if you need enough drafts for Cycle 2.
                </Text>
                <Pressable
                  style={styles.outlineBtn}
                  onPress={() => router.push({ pathname: "/(app)/tools", params: { tool: "referral" } })}
                >
                  <Text style={styles.outlineBtnText}>Open Referral Writer</Text>
                </Pressable>
              </>
            ) : null}
            {project.template_key === "clinical_query" ? (
              <>
                <Text style={styles.meta}>Open Umbil Ask while you try the structured lookup routine.</Text>
                <Pressable
                  style={styles.outlineBtn}
                  onPress={() => router.push("/(app)/(drawer)/chat")}
                >
                  <Text style={styles.outlineBtnText}>Open Umbil Ask</Text>
                </Pressable>
              </>
            ) : null}

            {(project.metric_config.suggestedIntervention || getQiaTemplate(project.template_key).suggestedIntervention) ? (
              <View style={styles.smartBox}>
                <Text style={[styles.label, { marginTop: 0 }]}>Suggested starting point</Text>
                <Text style={[styles.meta, { marginBottom: 6 }]}>
                  {project.metric_config.suggestedIntervention || getQiaTemplate(project.template_key).suggestedIntervention}
                </Text>
                <Pressable
                  style={[styles.outlineBtn, { marginTop: 0 }]}
                  onPress={() =>
                    updateProjectDraft({
                      ...project,
                      intervention_details: {
                        ...project.intervention_details,
                        changeIntroduced:
                          project.metric_config.suggestedIntervention ||
                          getQiaTemplate(project.template_key).suggestedIntervention ||
                          project.intervention_details.changeIntroduced,
                      },
                    })
                  }
                >
                  <Text style={styles.outlineBtnText}>Use suggested change</Text>
                </Pressable>
              </View>
            ) : null}

            <Text style={styles.label}>Common QI change ideas (tap to add)</Text>
            <View style={styles.wrapRow}>
              {QIA_INTERVENTION_IDEAS.map((idea) => (
                <Pressable
                  key={idea}
                  style={styles.pillChip}
                  onPress={() => {
                    const current = project.intervention_details.changeIntroduced.trim();
                    const nextText = current ? `${current}\n• ${idea}` : idea;
                    updateProjectDraft({
                      ...project,
                      intervention_details: {
                        ...project.intervention_details,
                        changeIntroduced: nextText,
                      },
                    });
                  }}
                >
                  <Text style={styles.pillChipText}>+ {idea}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.label}>What change did you introduce?</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              multiline
              placeholder="Describe the single practical change you introduced between Cycle 1 and Cycle 2..."
              placeholderTextColor={colors.textMuted}
              value={project.intervention_details.changeIntroduced}
              onChangeText={(changeIntroduced) =>
                updateProjectDraft({
                  ...project,
                  intervention_details: { ...project.intervention_details, changeIntroduced },
                })
              }
            />

            <Text style={styles.label}>Date implemented (YYYY-MM-DD)</Text>
            <View style={styles.row}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={project.intervention_details.implementedOn}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.textMuted}
                onChangeText={(implementedOn) =>
                  updateProjectDraft({
                    ...project,
                    intervention_details: { ...project.intervention_details, implementedOn },
                  })
                }
              />
              <Pressable
                style={[styles.outlineBtn, { marginTop: 0, justifyContent: "center" }]}
                onPress={() =>
                  updateProjectDraft({
                    ...project,
                    intervention_details: {
                      ...project.intervention_details,
                      implementedOn: new Date().toISOString().slice(0, 10),
                    },
                  })
                }
              >
                <Text style={styles.outlineBtnText}>Today</Text>
              </Pressable>
            </View>

            <Text style={styles.label}>Who was involved / resources used</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              multiline
              value={project.intervention_details.peopleAndResources}
              onChangeText={(peopleAndResources) =>
                updateProjectDraft({
                  ...project,
                  intervention_details: { ...project.intervention_details, peopleAndResources },
                })
              }
            />

            <Text style={styles.label}>Any early barriers noticed</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              multiline
              value={project.intervention_details.earlyBarriers}
              onChangeText={(earlyBarriers) =>
                updateProjectDraft({
                  ...project,
                  intervention_details: { ...project.intervention_details, earlyBarriers },
                })
              }
            />

            <Pressable style={styles.primaryBtn} onPress={() => void persist({}, 4)}>
              <Text style={styles.primaryBtnText}>Save and continue</Text>
            </Pressable>
          </View>
        )}

        {step === 4 && (
          <View>
            {project.template_key === "referral_writer" ? (
              <View style={styles.guide}>
                <Text style={styles.meta}>
                  Open Referral Writer while you time Cycle 2. Free accounts get 1 draft a month. Start a 7-day Umbil Pro trial (if eligible) or upgrade to Pro/Student if you need enough runs.
                </Text>
                <Pressable
                  style={styles.outlineBtn}
                  onPress={() => router.push({ pathname: "/(app)/tools", params: { tool: "referral" } })}
                >
                  <Text style={styles.outlineBtnText}>Open Referral Writer</Text>
                </Pressable>
              </View>
            ) : null}
            {project.template_key === "clinical_query" ? (
              <View style={styles.guide}>
                <Text style={styles.meta}>Open Umbil Ask while you time Cycle 2 queries.</Text>
                <Pressable
                  style={styles.outlineBtn}
                  onPress={() => router.push("/(app)/(drawer)/chat")}
                >
                  <Text style={styles.outlineBtnText}>Open Umbil Ask</Text>
                </Pressable>
              </View>
            ) : null}
            {entries.some((entry) => entry.cycle === "post") ? (
              <View style={styles.guide}>
                <Text style={styles.body}>
                  Cycle 2 {runningMetricWord}:{" "}
                  {formatMetricStat(
                    runningHeadline(valuesForCycle(entries, "post"), project.metric_config.type),
                    project.metric_config.type
                  )}
                  {isCompliance ? "%" : ` ${project.metric_config.unit}`}
                  {" · "}
                  Cycle 1 baseline {runningMetricWord}:{" "}
                  {formatMetricStat(
                    runningHeadline(valuesForCycle(entries, "baseline"), project.metric_config.type),
                    project.metric_config.type
                  )}
                  {isCompliance ? "%" : ` ${project.metric_config.unit}`}
                </Text>
              </View>
            ) : null}
            <EntryStep
              cycle="post"
              project={project}
              entries={entries}
              colors={colors}
              styles={styles}
              onChanged={load}
              onContinue={() => void persist({}, 5)}
            />
          </View>
        )}

        {step === 5 && (
          <View style={styles.card}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
              <Text style={styles.sectionTitle}>Cycle 1 vs Cycle 2</Text>
              {comparison.improved === true ? (
                <View style={styles.improvedBadge}>
                  <Text style={styles.improvedBadgeText}>Moved toward aim ✓</Text>
                </View>
              ) : null}
            </View>

            {comparisonTableRows(comparison, project.metric_config).map((row) => (
              <View key={row.label} style={styles.tableRow}>
                <Text style={styles.meta}>{row.label}</Text>
                <Text style={[styles.body, { fontFamily: fonts.semiBold }]}>
                  {row.baseline} → {row.post}
                </Text>
              </View>
            ))}

            <Text style={[styles.body, { marginTop: 4 }]}>
              {comparison.headlineLabel} change:{" "}
              {comparison.absoluteChange === null
                ? "—"
                : `${comparison.absoluteChange > 0 ? "+" : ""}${formatStat(comparison.absoluteChange, statDigits)}`}{" "}
              {isCompliance ? "percentage points" : project.metric_config.unit}
              {" · "}Relative change {formatPercent(comparison.percentChange)}.
            </Text>
            <Text style={styles.meta}>{comparison.sampleNote}</Text>

            <Bar
              label={`Cycle 1 ${comparison.headlineLabel.toLowerCase()}`}
              value={baselineDisplay}
              max={barMax}
              digits={statDigits}
              unit={isCompliance ? "%" : ` ${project.metric_config.unit}`}
              colors={colors}
            />
            <Bar
              label={`Cycle 2 ${comparison.headlineLabel.toLowerCase()}`}
              value={postDisplay}
              max={barMax}
              digits={statDigits}
              unit={isCompliance ? "%" : ` ${project.metric_config.unit}`}
              colors={colors}
            />

            <QiaRunChart
              entries={entries}
              metric={project.metric_config}
              baselineHeadline={comparison.baselineHeadline}
            />

            <Pressable
              style={styles.outlineBtn}
              disabled={busy}
              onPress={async () => {
                if (comparison.baseline.n === 0 || comparison.post.n === 0) {
                  Alert.alert("Log cases first", "Log at least one case in both cycles before requesting a data summary.");
                  return;
                }
                setBusy(true);
                try {
                  const json = await callQiaCoach({ mode: "data_summary", projectId: project.id });
                  setSummaryText(String(json.summary || ""));
                } catch (error) {
                  Alert.alert(error instanceof Error ? error.message : "AI helper unavailable.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Text style={styles.outlineBtnText}>{busy ? "Summarising results…" : "✨ AI Data Summary"}</Text>
            </Pressable>
            {summaryText ? <Text style={styles.body}>{summaryText}</Text> : null}

            <Pressable style={styles.primaryBtn} onPress={() => void persist({}, 6)}>
              <Text style={styles.primaryBtnText}>Continue to reflection</Text>
            </Pressable>
          </View>
        )}

        {step === 6 && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Results recap</Text>
            <Text style={styles.meta}>{project.smart_aim || "No SMART aim recorded yet."}</Text>
            <Text style={styles.body}>
              Cycle 1 {comparison.headlineLabel.toLowerCase()}{" "}
              {formatMetricStat(comparison.baselineHeadline, project.metric_config.type)}
              {isCompliance ? "%" : ""} · Cycle 2{" "}
              {formatMetricStat(comparison.postHeadline, project.metric_config.type)}
              {isCompliance ? "%" : ""} · {formatPercent(comparison.percentChange)}
            </Text>

            <Pressable
              style={styles.outlineBtn}
              disabled={busy}
              onPress={async () => {
                if (comparison.baseline.n === 0 || comparison.post.n === 0) {
                  Alert.alert("Log cases first", "Log at least one case in both cycles before requesting reflection questions.");
                  return;
                }
                setBusy(true);
                try {
                  const json = await callQiaCoach({
                    mode: "reflection_questions",
                    projectId: project.id,
                    smartAim: project.smart_aim,
                  });
                  setQuestions(Array.isArray(json.questions) ? (json.questions as string[]) : []);
                } catch (error) {
                  Alert.alert(error instanceof Error ? error.message : "AI helper unavailable.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Text style={styles.outlineBtnText}>
                {busy ? "Preparing questions…" : "✨ AI Reflection Coach"}
              </Text>
            </Pressable>

            {questions.map((question) => (
              <Text key={question} style={styles.body}>• {question}</Text>
            ))}

            {(
              [
                ["dataShowed", "What did the data show, and did you meet your aim?"],
                ["workedAndChallenges", "What worked well and what challenges/limitations occurred?"],
                ["sustainAndNext", "How will you sustain this improvement or plan a further PDSA cycle?"],
              ] as [keyof QiaReflection, string][]
            ).map(([field, label]) => (
              <View key={field}>
                <Text style={styles.label}>{label}</Text>
                <TextInput
                  style={[styles.input, styles.multiline]}
                  multiline
                  value={project.reflection[field]}
                  onChangeText={(value) =>
                    updateProjectDraft({
                      ...project,
                      reflection: { ...project.reflection, [field]: value },
                    })
                  }
                />
                <View style={styles.row}>
                  <Pressable
                    onPress={async () => {
                      const original = project.reflection[field];
                      if (!original.trim()) return;
                      try {
                        const json = await callQiaCoach({
                          mode: "polish_wording",
                          projectId: project.id,
                          userText: original,
                        });
                        if (json.polished) {
                          setPreviousReflection((prev) => ({ ...prev, [field]: original }));
                          updateProjectDraft({
                            ...project,
                            reflection: { ...project.reflection, [field]: String(json.polished) },
                          });
                        }
                      } catch (error) {
                        Alert.alert(error instanceof Error ? error.message : "AI helper unavailable.");
                      }
                    }}
                  >
                    <Text style={styles.link}>Tighten / Polish my wording</Text>
                  </Pressable>
                  {previousReflection[field] !== undefined ? (
                    <Pressable
                      onPress={() => {
                        const restore = previousReflection[field] ?? "";
                        updateProjectDraft({
                          ...project,
                          reflection: { ...project.reflection, [field]: restore },
                        });
                        setPreviousReflection((prev) => {
                          const next = { ...prev };
                          delete next[field];
                          return next;
                        });
                      }}
                    >
                      <Text style={[styles.link, { color: colors.textMuted }]}>Undo polish</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ))}

            <Pressable style={styles.primaryBtn} onPress={() => void persist({}, 7)}>
              <Text style={styles.primaryBtnText}>Save and continue</Text>
            </Pressable>
          </View>
        )}

        {step === 7 && (
          <View style={styles.card}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
              <Text style={styles.sectionTitle}>Export, CPD &amp; Share</Text>
              {project.status === "completed" ? (
                <View style={styles.improvedBadge}>
                  <Text style={styles.improvedBadgeText}>Completed ✓</Text>
                </View>
              ) : null}
            </View>

            <Pressable
              style={styles.primaryBtn}
              onPress={async () => {
                try {
                  const html = qiaReportToHtml(buildQiaReport({ project, entries, clinicianName }));
                  const file = await Print.printToFileAsync({ html });
                  if (await Sharing.isAvailableAsync()) {
                    await Sharing.shareAsync(file.uri, {
                      mimeType: "application/pdf",
                      dialogTitle: "Share QIA report",
                    });
                  } else {
                    Alert.alert("Export ready", "PDF generated but sharing is unavailable on this device.");
                  }
                } catch {
                  Alert.alert("Could not create the PDF.");
                }
              }}
            >
              <Text style={styles.primaryBtnText}>Download / share PDF</Text>
            </Pressable>

            <Text style={styles.label}>CPD time spent on this QIA</Text>
            <View style={styles.wrapRow}>
              {CPD_MINUTES_OPTIONS.map((mins) => (
                <Pressable
                  key={mins}
                  onPress={() => setCpdMinutes(mins)}
                  style={[styles.choice, cpdMinutes === mins && styles.choiceActive]}
                >
                  <Text style={[styles.body, { fontSize: 12 }]}>
                    {mins >= 60 ? `${mins / 60}h (${mins}m)` : `${mins}m`}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Pressable
              style={styles.outlineBtn}
              disabled={
                !entries.some((entry) => entry.cycle === "post") &&
                !reflectionHasContent(project.reflection)
              }
              onPress={async () => {
                if (
                  !entries.some((entry) => entry.cycle === "post") &&
                  !reflectionHasContent(project.reflection)
                ) {
                  Alert.alert(
                    "Add a Cycle 2 case or reflection",
                    "Log at least one Cycle 2 case or write a reflection before saving to the Learning Log."
                  );
                  return;
                }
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
                Alert.alert(error ? error.message : "Saved to Learning Log.");
              }}
            >
              <Text style={styles.outlineBtnText}>Save to Learning Log</Text>
            </Pressable>

            <Pressable
              style={styles.outlineBtn}
              onPress={() =>
                router.push({
                  pathname: "/(app)/(drawer)/mess-room",
                  params: { tab: "collaboration" },
                })
              }
            >
              <Text style={styles.outlineBtnText}>Share learnings in Mess Room</Text>
            </Pressable>

            {project.status !== "completed" ? (
              <Pressable
                style={styles.outlineBtn}
                onPress={() => void persist({ status: "completed" }, 7)}
              >
                <Text style={styles.outlineBtnText}>Mark QIA as Completed</Text>
              </Pressable>
            ) : null}

            {isUmbilImpactTemplate(project.template_key) ? (
              <View style={styles.consent}>
                <Text style={styles.sectionTitle}>Optional impact sharing</Text>
                <Text style={styles.meta}>{QIA_IMPACT_SHARE_COPY}</Text>
                <Text style={styles.meta}>
                  Progress: {Math.min(comparison.baseline.n, QIA_IMPACT_MIN_CYCLE_N)}/{QIA_IMPACT_MIN_CYCLE_N} Cycle 1 ·{" "}
                  {Math.min(comparison.post.n, QIA_IMPACT_MIN_CYCLE_N)}/{QIA_IMPACT_MIN_CYCLE_N} Cycle 2
                </Text>
                <Pressable
                  style={styles.outlineBtn}
                  onPress={async () => {
                    if (
                      !project.consent_shared &&
                      (comparison.baseline.n < QIA_IMPACT_MIN_CYCLE_N || comparison.post.n < QIA_IMPACT_MIN_CYCLE_N)
                    ) {
                      Alert.alert(
                        "Keep logging",
                        `Share anonymised metrics after at least ${QIA_IMPACT_MIN_CYCLE_N} cases in each cycle.`
                      );
                      return;
                    }
                    try {
                      await setQiaConsent(project.id, !project.consent_shared);
                      await load();
                    } catch (error) {
                      Alert.alert(error instanceof Error ? error.message : "Could not update consent.");
                    }
                  }}
                >
                  <Text style={styles.outlineBtnText}>
                    {project.consent_shared ? "Revoke consent" : "Share anonymised metrics"}
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const EntryStep = ({
  cycle,
  project,
  entries,
  colors,
  styles,
  onChanged,
  onContinue,
}: {
  cycle: QiaCycle;
  project: QiaProject;
  entries: QiaEntry[];
  colors: ColorPalette;
  styles: ReturnType<typeof makeStyles>;
  onChanged: () => Promise<void>;
  onContinue: () => void;
}) => {
  const cycleEntries = entries.filter((entry) => entry.cycle === cycle);
  const [value, setValue] = useState("");
  const [secondary, setSecondary] = useState("");
  const [category, setCategory] = useState("");
  const [note, setNote] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const startedAt = useRef<number | null>(null);
  const accumulated = useRef(0);

  const quickChips =
    project.metric_config.categoryQuickChips && project.metric_config.categoryQuickChips.length > 0
      ? project.metric_config.categoryQuickChips
      : getQiaTemplate(project.template_key).categoryQuickChips;

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      if (startedAt.current === null) return;
      setElapsed(accumulated.current + (Date.now() - startedAt.current) / 1000);
    }, 200);
    return () => clearInterval(timer);
  }, [running]);

  const logCase = async () => {
    const numeric = Number(value);
    const secondaryValue = secondary.trim() ? Number(secondary) : null;
    const validationError = validateQiaEntryInput({
      value_numeric: numeric,
      secondary_value: secondaryValue,
      metric_type: project.metric_config.type,
    });
    if (validationError) {
      Alert.alert(validationError);
      return;
    }
    if (textLooksIdentifiable(note) || textLooksIdentifiable(category)) {
      Alert.alert(
        "Check this case",
        "This note or category looks like it may contain a name, date of birth, email, or NHS/CHI number. Save only if it is fully anonymised.",
        [
          { text: "Edit", style: "cancel" },
          { text: "Save anyway", onPress: () => void persistCase(numeric, secondaryValue) },
        ]
      );
      return;
    }
    await persistCase(numeric, secondaryValue);
  };

  const persistCase = async (numeric: number, secondaryValue: number | null) => {
    const editing = cycleEntries.find((entry) => entry.id === editingId);
    const nextCase =
      editing?.case_number ??
      Math.max(0, ...cycleEntries.map((entry) => entry.case_number)) + 1;
    const { error } = await saveQiaEntry({
      id: editingId ?? undefined,
      project_id: project.id,
      cycle,
      case_number: nextCase,
      value_numeric: numeric,
      secondary_value: secondaryValue,
      category_label: category.trim() || null,
      note: note.trim() || null,
    });
    if (error) {
      Alert.alert("Could not log this case.");
      return;
    }
    setValue("");
    setSecondary("");
    setCategory("");
    setNote("");
    setEditingId(null);
    await onChanged();
  };

  return (
    <View style={styles.card}>
      <Text style={styles.banner}>{QIA_PII_WARNING}</Text>
      <Text style={styles.meta}>
        {cycleEntries.length} / {project.target_sample_size}{" "}
        {cycle === "baseline" ? "baseline" : "post-intervention"} cases logged
      </Text>

      {project.metric_config.type === "duration" ? (
        <View style={styles.timer}>
          <Text style={styles.timerValue}>{formatStopwatch(elapsed)}</Text>
          <View style={styles.row}>
            <Pressable
              style={[styles.outlineBtn, { flex: 1, marginTop: 0 }]}
              onPress={() => {
                if (running) {
                  if (startedAt.current !== null) {
                    accumulated.current += (Date.now() - startedAt.current) / 1000;
                    startedAt.current = null;
                  }
                  setRunning(false);
                  setElapsed(accumulated.current);
                } else {
                  startedAt.current = Date.now();
                  setRunning(true);
                }
              }}
            >
              <Text style={styles.outlineBtnText}>{running ? "Pause" : "Start"}</Text>
            </Pressable>
            <Pressable
              style={[styles.outlineBtn, { flex: 1, marginTop: 0 }]}
              onPress={() => {
                setValue(String(secondsToMinutes(elapsed)));
                accumulated.current = 0;
                startedAt.current = null;
                setElapsed(0);
                setRunning(false);
              }}
            >
              <Text style={styles.outlineBtnText}>Use this time</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <Text style={styles.label}>
        Case #
        {editingId
          ? cycleEntries.find((entry) => entry.id === editingId)?.case_number
          : cycleEntries.length + 1}{" "}
        · {project.metric_config.primaryLabel}{" "}
        {project.metric_config.type === "compliance" ? "" : `(${project.metric_config.unit})`}
      </Text>

      {project.metric_config.type === "compliance" ? (
        <View style={styles.row}>
          <Pressable
            style={[
              styles.complianceBtn,
              value === "1" && { backgroundColor: "#059669", borderColor: "#059669" },
            ]}
            onPress={() => setValue("1")}
          >
            <Text style={[styles.complianceBtnText, value === "1" && { color: "#fff" }]}>
              ✓ Yes (Met)
            </Text>
          </Pressable>
          <Pressable
            style={[
              styles.complianceBtn,
              value === "0" && { backgroundColor: "#d97706", borderColor: "#d97706" },
            ]}
            onPress={() => setValue("0")}
          >
            <Text style={[styles.complianceBtnText, value === "0" && { color: "#fff" }]}>
              ✕ No (Missed)
            </Text>
          </Pressable>
        </View>
      ) : project.metric_config.type === "score" ? (
        <View style={styles.row}>
          {[1, 2, 3, 4, 5].map((score) => (
            <Pressable
              key={score}
              style={[
                styles.scoreBtn,
                value === String(score) && { backgroundColor: colors.primary, borderColor: colors.primary },
              ]}
              onPress={() => setValue(String(score))}
            >
              <Text style={[styles.body, { fontFamily: fonts.bold }, value === String(score) && { color: "#fff" }]}>
                {score}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <TextInput
          style={styles.input}
          keyboardType="decimal-pad"
          value={value}
          onChangeText={setValue}
          placeholder={project.metric_config.type === "duration" ? "e.g. 4.5" : "e.g. 2"}
          placeholderTextColor={colors.textMuted}
        />
      )}

      {project.metric_config.secondaryLabel ? (
        <>
          <Text style={styles.label}>{project.metric_config.secondaryLabel}</Text>
          <View style={styles.row}>
            {[1, 2, 3, 4, 5].map((score) => (
              <Pressable
                key={score}
                style={[
                  styles.scoreBtn,
                  secondary === String(score) && { backgroundColor: colors.primary, borderColor: colors.primary },
                ]}
                onPress={() => setSecondary(String(score))}
              >
                <Text
                  style={[
                    styles.body,
                    { fontFamily: fonts.bold },
                    secondary === String(score) && { color: "#fff" },
                  ]}
                >
                  {score}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.meta}>1 = Low · 5 = High</Text>
        </>
      ) : null}

      {project.metric_config.categoryLabel ? (
        <>
          <Text style={styles.label}>{project.metric_config.categoryLabel}</Text>
          <TextInput
            style={styles.input}
            value={category}
            onChangeText={setCategory}
            placeholder={getQiaTemplate(project.template_key).categoryPlaceholder || "e.g. Day shift"}
            placeholderTextColor={colors.textMuted}
          />
          {quickChips.length > 0 ? (
            <View style={styles.wrapRow}>
              {quickChips.map((chip) => (
                <Pressable
                  key={chip}
                  style={[styles.pillChip, category === chip && styles.choiceActive]}
                  onPress={() => setCategory(chip)}
                >
                  <Text style={styles.pillChipText}>{chip}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </>
      ) : null}

      <Text style={styles.label}>Brief anonymised note (optional)</Text>
      <TextInput
        style={styles.input}
        value={note}
        onChangeText={setNote}
        placeholder="e.g. Missed on night handover"
        placeholderTextColor={colors.textMuted}
      />

      <Pressable style={styles.primaryBtn} onPress={() => void logCase()}>
        <Text style={styles.primaryBtnText}>{editingId ? "Update case" : "Log case"}</Text>
      </Pressable>

      {cycleEntries.map((entry) => (
        <View key={entry.id} style={styles.entryRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.body}>
              Case #{entry.case_number}:{" "}
              {project.metric_config.type === "compliance"
                ? Number(entry.value_numeric) === 1
                  ? "Yes (Met)"
                  : "No (Missed)"
                : `${formatMetricStat(Number(entry.value_numeric), project.metric_config.type)} ${project.metric_config.unit}`}
            </Text>
            {entry.category_label || entry.note ? (
              <Text style={[styles.meta, { fontSize: 12 }]}>
                {[entry.category_label, entry.note].filter(Boolean).join(" · ")}
              </Text>
            ) : null}
          </View>
          <View style={styles.row}>
            <Pressable
              onPress={() => {
                setEditingId(entry.id);
                setValue(String(entry.value_numeric));
                setSecondary(entry.secondary_value == null ? "" : String(entry.secondary_value));
                setCategory(entry.category_label ?? "");
                setNote(entry.note ?? "");
              }}
            >
              <Text style={styles.link}>Edit</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                Alert.alert("Delete this case?", "", [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Delete",
                    style: "destructive",
                    onPress: () => {
                      void deleteQiaEntry(entry.id).then(onChanged);
                    },
                  },
                ]);
              }}
            >
              <Text style={styles.danger}>Delete</Text>
            </Pressable>
          </View>
        </View>
      ))}

      <Pressable style={styles.outlineBtn} onPress={onContinue}>
        <Text style={styles.outlineBtnText}>Save and continue</Text>
      </Pressable>
    </View>
  );
};

const Bar = ({
  label,
  value,
  max,
  digits,
  unit,
  colors,
}: {
  label: string;
  value: number | null;
  max: number;
  digits: number;
  unit: string;
  colors: ColorPalette;
}) => (
  <View style={{ marginTop: 8 }}>
    <Text style={{ color: colors.textMuted, marginBottom: 4, fontFamily: fonts.medium, fontSize: 13 }}>
      {label}: {value === null ? "—" : `${formatStat(value, digits)}${unit}`}
    </Text>
    <View style={{ height: 10, backgroundColor: colors.hoverBg, borderRadius: 8, overflow: "hidden" }}>
      <View
        style={{
          height: 10,
          width: `${value === null ? 0 : Math.min(100, Math.round((value / max) * 100))}%`,
          backgroundColor: colors.primary,
          borderRadius: 8,
        }}
      />
    </View>
  </View>
);

const makeStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    flex: { flex: 1, backgroundColor: colors.background },
    center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
    content: { padding: spacing.md, paddingBottom: 48 },
    statusRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      flexWrap: "wrap",
      gap: 8,
      marginBottom: spacing.sm,
    },
    status: { fontFamily: fonts.medium, color: colors.textMuted, fontSize: 13 },
    statusRight: { flexDirection: "row", alignItems: "center", gap: 8 },
    saveBadge: {
      fontFamily: fonts.semiBold,
      fontSize: 11,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 999,
      overflow: "hidden",
    },
    saveBadgeSaved: { backgroundColor: colors.successMuted, color: colors.success },
    saveBadgeDirty: { backgroundColor: "#fef3c7", color: "#92400e" },
    saveMiniBtn: {
      backgroundColor: colors.primary,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    saveMiniBtnText: { color: "#fff", fontFamily: fonts.bold, fontSize: 11 },
    guide: {
      backgroundColor: colors.primaryMuted,
      borderRadius: radii.lg,
      padding: spacing.md,
      marginBottom: spacing.md,
    },
    guideTitle: { fontFamily: fonts.bold, color: colors.text, marginBottom: 4 },
    guideBody: { fontFamily: fonts.regular, color: colors.textMuted, lineHeight: 20 },
    stepRow: { marginBottom: spacing.md },
    stepChip: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 6,
      marginRight: 8,
      backgroundColor: colors.surface,
    },
    stepChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    stepChipText: { fontFamily: fonts.medium, color: colors.textMuted, fontSize: 12 },
    stepChipTextActive: { color: "#fff" },
    card: {
      backgroundColor: colors.surface,
      borderRadius: radii.lg,
      padding: spacing.md,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      gap: 8,
    },
    subSection: {
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
      borderRadius: radii.lg,
      padding: 12,
      marginTop: 6,
      gap: 6,
    },
    subSectionTitle: { fontFamily: fonts.bold, color: colors.text, fontSize: 14 },
    smartBox: {
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
      borderRadius: radii.sm,
      padding: 10,
    },
    smartPill: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 999,
    },
    smartPillOk: { backgroundColor: colors.successMuted },
    smartPillPending: { backgroundColor: colors.hoverBg },
    smartPillText: { fontFamily: fonts.semiBold, fontSize: 11 },
    smartPillTextOk: { color: colors.success },
    smartPillTextPending: { color: colors.textMuted },
    coachCard: {
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
      borderRadius: radii.sm,
      padding: 12,
      gap: 8,
    },
    rewriteBox: {
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 8,
    },
    label: { fontFamily: fonts.medium, color: colors.text, marginTop: 6 },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.sm,
      paddingHorizontal: 12,
      paddingVertical: 10,
      color: colors.text,
      backgroundColor: colors.background,
    },
    multiline: { minHeight: 88, textAlignVertical: "top" },
    choice: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.sm,
      paddingHorizontal: 10,
      paddingVertical: 8,
      backgroundColor: colors.surface,
    },
    choiceActive: { borderColor: colors.primary, backgroundColor: colors.primaryMuted },
    pillChip: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 5,
      backgroundColor: colors.background,
    },
    pillChipText: { fontFamily: fonts.medium, color: colors.textMuted, fontSize: 12 },
    complianceBtn: {
      flex: 1,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.sm,
      paddingVertical: 12,
      alignItems: "center",
      backgroundColor: colors.background,
    },
    complianceBtnText: { fontFamily: fonts.bold, color: colors.text, fontSize: 14 },
    scoreBtn: {
      flex: 1,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.sm,
      paddingVertical: 10,
      alignItems: "center",
      backgroundColor: colors.background,
    },
    primaryBtn: {
      backgroundColor: colors.primary,
      borderRadius: radii.sm,
      paddingVertical: 12,
      alignItems: "center",
      marginTop: 8,
    },
    primaryBtnText: { color: "#fff", fontFamily: fonts.bold },
    outlineBtn: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.sm,
      paddingVertical: 10,
      paddingHorizontal: 12,
      alignItems: "center",
      marginTop: 8,
    },
    outlineBtnText: { color: colors.primary, fontFamily: fonts.medium },
    body: { fontFamily: fonts.regular, color: colors.text, lineHeight: 20 },
    meta: { fontFamily: fonts.regular, color: colors.textMuted, lineHeight: 20 },
    sectionTitle: { fontFamily: fonts.bold, color: colors.text, fontSize: 18 },
    tableRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 6,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    improvedBadge: {
      backgroundColor: colors.successMuted,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    improvedBadgeText: { color: colors.success, fontFamily: fonts.bold, fontSize: 12 },
    banner: {
      backgroundColor: "#fffbeb",
      color: "#92400e",
      padding: 10,
      borderRadius: radii.sm,
      overflow: "hidden",
      fontSize: 12,
      lineHeight: 18,
    },
    timer: { backgroundColor: colors.hoverBg, borderRadius: radii.sm, padding: 12 },
    timerValue: { fontFamily: fonts.bold, fontSize: 28, color: colors.text, marginBottom: 8 },
    row: { flexDirection: "row", gap: 8, alignItems: "center" },
    wrapRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
    entryRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: 8,
    },
    danger: { color: colors.danger, fontFamily: fonts.medium },
    link: { color: colors.primary, fontFamily: fonts.medium, marginTop: 4 },
    consent: { marginTop: 16, gap: 8 },
  });

export default QiaWorkspaceScreen;
