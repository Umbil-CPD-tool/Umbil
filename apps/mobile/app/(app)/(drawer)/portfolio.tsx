import { Ionicons } from "@expo/vector-icons";
import type { PDPGoal } from "@umbil/shared";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { ChromeHeader } from "@/components/ChromeHeader";
import { useCenteredContentStyle } from "@/components/ScreenSafe";
import { getMyProfile } from "@/lib/profile";
import {
  createMsfCycle,
  createPsqSurvey,
  createTeachingFeedbackForm,
  deleteMsfCycle,
  deletePsqSurvey,
  deleteTeachingFeedbackForm,
  listMsfCycles,
  listPsqSurveys,
  listTeachingFeedbackForms,
  type MsfCycle,
  type PsqSurvey,
  type TeachingFeedbackForm,
} from "@/lib/store/appraisals";
import {
  createQiaProject,
  listQiaProjects,
} from "@/lib/store/qia";
import { callQiaCoach, deleteQiaProjectRemote } from "@/lib/qiaApi";
import {
  QIA_CUSTOM_PRESETS,
  QIA_METRIC_LABELS,
  QIA_METRIC_TYPES,
  QIA_STATUS_LABELS,
  QIA_TEMPLATES,
  qiaRoleLabelFromProfile,
  type QiaCustomPreset,
  type QiaMetricType,
  type QiaProject,
  type QiaTemplate,
} from "@umbil/shared";
import { TEACHING_ACTIVITY_TYPES } from "@/lib/teachingQuestions";
import { getCPD } from "@/lib/store/cpd";
import { addPDP, deletePDP, getPDP } from "@/lib/store/pdp";
import { useTheme } from "@/providers/ThemeProvider";
import { radii, spacing, type ColorPalette } from "@/theme/colors";
import { fonts } from "@/theme/typography";

type Tab = "pdp" | "psq" | "msf" | "tf" | "qia";

const parseTab = (value: string | string[] | undefined): Tab | null => {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "pdp" || raw === "psq" || raw === "msf" || raw === "tf" || raw === "qia" ? raw : null;
};

const TIMELINE_OPTIONS = ["1 month", "3 months", "6 months", "12 months"] as const;

const formatHubDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB");

const PortfolioScreen = () => {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const contentStyle = useCenteredContentStyle();

  const { tab: tabParam } = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(() => parseTab(tabParam) ?? "pdp");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isPro, setIsPro] = useState(false);
  const [goals, setGoals] = useState<PDPGoal[]>([]);
  const [psq, setPsq] = useState<PsqSurvey[]>([]);
  const [msf, setMsf] = useState<MsfCycle[]>([]);
  const [teaching, setTeaching] = useState<TeachingFeedbackForm[]>([]);
  const [qiaProjects, setQiaProjects] = useState<QiaProject[]>([]);
  const [qiaCreateOpen, setQiaCreateOpen] = useState(false);
  const [qiaModalTab, setQiaModalTab] = useState<"umbil" | "presets">("umbil");
  const [qiaTemplate, setQiaTemplate] = useState<QiaTemplate>(QIA_TEMPLATES[0]);
  const [qiaPresetId, setQiaPresetId] = useState<string | null>(null);
  const [qiaProblem, setQiaProblem] = useState("");
  const [qiaAim, setQiaAim] = useState("");
  const [qiaTitle, setQiaTitle] = useState("");
  const [qiaMetricType, setQiaMetricType] = useState<QiaMetricType>("compliance");
  const [qiaPrimaryLabel, setQiaPrimaryLabel] = useState("Standard met (Yes/No)");
  const [qiaUnit, setQiaUnit] = useState("%");
  const [qiaLowerIsBetter, setQiaLowerIsBetter] = useState(false);
  const [qiaSecondaryLabel, setQiaSecondaryLabel] = useState("");
  const [qiaCategoryLabel, setQiaCategoryLabel] = useState("");
  const [qiaQuickChips, setQiaQuickChips] = useState<string[]>([]);
  const [qiaSuggestedIntervention, setQiaSuggestedIntervention] = useState("");
  const [qiaOutcomes, setQiaOutcomes] = useState("");
  const [qiaSchema, setQiaSchema] = useState("");
  const [qiaSampleSize, setQiaSampleSize] = useState(10);
  const [qiaAiBusy, setQiaAiBusy] = useState(false);
  const [qiaUsedAi, setQiaUsedAi] = useState(false);
  const [cpdTags, setCpdTags] = useState<string[]>([]);

  const [title, setTitle] = useState("");
  const [timeline, setTimeline] = useState<string>("3 months");
  const [activities, setActivities] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [createKind, setCreateKind] = useState<"psq" | "msf" | "tf">("psq");
  const [activityDate, setActivityDate] = useState(new Date().toISOString().slice(0, 10));
  const [activityType, setActivityType] = useState<(typeof TEACHING_ACTIVITY_TYPES)[number]>("Lecture");
  const [cycleTitle, setCycleTitle] = useState("");
  const [threshold, setThreshold] = useState(34);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [g, p, m, t, q, cpd] = await Promise.all([
      getPDP(),
      listPsqSurveys(),
      listMsfCycles(),
      listTeachingFeedbackForms(),
      listQiaProjects(),
      getCPD(),
    ]);
    setGoals(g);
    setPsq(p);
    setMsf(m);
    setTeaching(t);
    setQiaProjects(q);

    const tagCounts = cpd
      .flatMap((entry) => entry.tags || [])
      .reduce(
        (acc, tag) => {
          acc[tag] = (acc[tag] || 0) + 1;
          return acc;
        },
        {} as Record<string, number>
      );
    setCpdTags(
      Object.entries(tagCounts)
        .filter(([, count]) => count >= 7)
        .map(([tag]) => `Strengthen knowledge in ${tag}`)
    );
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  useEffect(() => {
    const next = parseTab(tabParam);
    if (next) setTab(next);
  }, [tabParam]);

  useEffect(() => {
    void getMyProfile().then((p) => {
      setIsPro(!!p?.is_pro || p?.subscription_status === "active");
    });
  }, []);

  const suggestedGoals = useMemo(() => cpdTags, [cpdTags]);

  const hubSubtitle =
    tab === "pdp"
      ? "Set and track personal development goals for appraisal."
      : tab === "psq"
        ? "Manage your patient (PSQ) feedback cycles for revalidation."
        : tab === "msf"
          ? "Gather anonymous feedback from colleagues (MSF) for your appraisal."
          : tab === "qia"
            ? "Plan, run, and export a two-cycle Quality Improvement Activity for appraisal."
            : "Collect anonymous teaching feedback from learners for your appraisal.";

  const openCreate = (kind: "psq" | "msf" | "tf") => {
    setCreateKind(kind);
    if (kind === "psq") {
      setCycleTitle(`PSQ Cycle ${new Date().getFullYear()}`);
      setThreshold(34);
    } else if (kind === "msf") {
      setCycleTitle(`MSF Appraisal ${new Date().getFullYear()}`);
      setThreshold(15);
    } else {
      setCycleTitle(`Teaching session ${new Date().getFullYear()}`);
      setActivityDate(new Date().toISOString().slice(0, 10));
      setActivityType("Lecture");
    }
    setCreateOpen(true);
  };

  const defaultUnitForMetric = (type: QiaMetricType) =>
    type === "duration" ? "minutes" : type === "compliance" ? "%" : type === "score" ? "score" : "count";

  const openQiaModal = () => {
    setQiaModalTab("umbil");
    setQiaTemplate(QIA_TEMPLATES[0]);
    setQiaPresetId(null);
    setQiaTitle("");
    setQiaProblem("");
    setQiaAim("");
    setQiaMetricType("compliance");
    setQiaPrimaryLabel("Standard met (Yes/No)");
    setQiaUnit("%");
    setQiaLowerIsBetter(false);
    setQiaSecondaryLabel("");
    setQiaCategoryLabel("");
    setQiaQuickChips([]);
    setQiaSuggestedIntervention("");
    setQiaOutcomes("");
    setQiaSchema("");
    setQiaSampleSize(QIA_TEMPLATES[0].targetSampleSize);
    setQiaUsedAi(false);
    setQiaCreateOpen(true);
  };

  const applyQiaPreset = (preset: QiaCustomPreset) => {
    setQiaModalTab("presets");
    setQiaTemplate(QIA_TEMPLATES[2]);
    setQiaPresetId(preset.id);
    setQiaTitle(preset.title);
    setQiaProblem(preset.problem);
    setQiaAim(preset.smartAim);
    setQiaMetricType(preset.metricConfig.type);
    setQiaPrimaryLabel(preset.metricConfig.primaryLabel);
    setQiaUnit(preset.metricConfig.unit);
    setQiaLowerIsBetter(preset.metricConfig.lowerIsBetter);
    setQiaSecondaryLabel(preset.metricConfig.secondaryLabel ?? "");
    setQiaCategoryLabel(preset.metricConfig.categoryLabel ?? "");
    setQiaQuickChips(preset.metricConfig.categoryQuickChips ?? []);
    setQiaSuggestedIntervention(preset.metricConfig.suggestedIntervention ?? "");
    setQiaOutcomes(preset.metricConfig.measurableOutcomes ?? "");
    setQiaSchema(preset.metricConfig.dataCollectionSchema ?? "");
    setQiaSampleSize(preset.targetSampleSize);
    setQiaUsedAi(false);
  };

  const requestCloseQiaModal = () => {
    const hasDraft =
      qiaModalTab === "presets" &&
      Boolean(qiaTitle.trim() || qiaProblem.trim() || qiaAim.trim());
    if (!hasDraft) {
      setQiaCreateOpen(false);
      return;
    }
    Alert.alert("Discard QIA draft?", "Your unsaved QIA details will be cleared.", [
      { text: "Keep editing", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: () => setQiaCreateOpen(false) },
    ]);
  };

  const draftQiaWithAi = async () => {
    if (!qiaProblem.trim()) {
      Alert.alert("Describe the problem first", "Write 1–2 plain sentences about the local clinical gap before generating a draft.");
      return;
    }
    setQiaAiBusy(true);
    try {
      const profile = await getMyProfile();
      const json = await callQiaCoach({
        mode: "draft_plan",
        problem: qiaProblem.trim(),
        roleLabel: profile?.grade ?? undefined,
      });
      if (json.smartAim) setQiaAim(String(json.smartAim));
      if (json.measurableOutcomes) setQiaOutcomes(String(json.measurableOutcomes));
      if (json.dataCollectionSchema) setQiaSchema(String(json.dataCollectionSchema));
      if (
        typeof json.metricType === "string" &&
        (QIA_METRIC_TYPES as readonly string[]).includes(json.metricType)
      ) {
        const nextType = json.metricType as QiaMetricType;
        setQiaMetricType(nextType);
        setQiaUnit(json.unit ? String(json.unit) : defaultUnitForMetric(nextType));
      }
      if (json.primaryLabel) setQiaPrimaryLabel(String(json.primaryLabel));
      if (typeof json.lowerIsBetter === "boolean") setQiaLowerIsBetter(json.lowerIsBetter);
      if (json.secondaryLabel) setQiaSecondaryLabel(String(json.secondaryLabel));
      if (json.suggestedIntervention) setQiaSuggestedIntervention(String(json.suggestedIntervention));
      setQiaUsedAi(!json.fallback);
    } catch (error) {
      Alert.alert("AI draft unavailable", error instanceof Error ? error.message : "You can still edit your aim directly.");
    } finally {
      setQiaAiBusy(false);
    }
  };

  const startQia = async () => {
    const isCustom = qiaModalTab === "presets" || qiaTemplate.key === "custom";
    if (isCustom && !qiaProblem.trim()) {
      Alert.alert("Describe the problem", "Write one or two sentences about the local problem first.");
      return;
    }
    const boundedSample = Math.max(1, Math.min(200, Math.round(qiaSampleSize || 10)));
    setCreating(true);
    const profile = await getMyProfile();
    const { data, error } = await createQiaProject(
      isCustom
        ? {
            title: qiaTitle.trim() || "Custom QIA",
            template_key: "custom",
            role_label: qiaRoleLabelFromProfile(profile?.grade, ""),
            problem: qiaProblem.trim(),
            smart_aim: qiaAim.trim(),
            metric_config: {
              type: qiaMetricType,
              primaryLabel: qiaPrimaryLabel.trim() || "Primary measure",
              unit: qiaUnit.trim() || defaultUnitForMetric(qiaMetricType),
              lowerIsBetter: qiaLowerIsBetter,
              ...(qiaSecondaryLabel.trim() ? { secondaryLabel: qiaSecondaryLabel.trim() } : {}),
              ...(qiaCategoryLabel.trim() ? { categoryLabel: qiaCategoryLabel.trim() } : {}),
              ...(qiaQuickChips.length > 0 ? { categoryQuickChips: qiaQuickChips } : {}),
              ...(qiaSuggestedIntervention.trim()
                ? { suggestedIntervention: qiaSuggestedIntervention.trim() }
                : {}),
              measurableOutcomes: qiaOutcomes.trim() || undefined,
              dataCollectionSchema: qiaSchema.trim() || undefined,
              aiAssisted: qiaUsedAi,
            },
            target_sample_size: boundedSample,
            intervention_details: {
              changeIntroduced: "",
              implementedOn: "",
              peopleAndResources: "",
              earlyBarriers: "",
            },
          }
        : {
            title: qiaTemplate.title,
            template_key: qiaTemplate.key,
            role_label: qiaRoleLabelFromProfile(profile?.grade, qiaTemplate.roleLabel),
            problem: qiaTemplate.problem,
            smart_aim: qiaTemplate.smartAim,
            metric_config: {
              ...qiaTemplate.metricConfig,
              aiAssisted: false,
            },
            target_sample_size: boundedSample,
            intervention_details: {
              changeIntroduced: "",
              implementedOn: "",
              peopleAndResources: "",
              earlyBarriers: "",
            },
          }
    );
    setCreating(false);
    if (error || !data) {
      Alert.alert("Could not start this QIA", error?.message || "Please try again.");
      return;
    }
    setQiaCreateOpen(false);
    router.push({ pathname: "/(app)/qia/[id]", params: { id: data.id } });
  };

  const saveGoal = async () => {
    if (!title.trim()) return;
    setSaving(true);
    const { error } = await addPDP({
      title: title.trim(),
      timeline,
      activities: activities
        .split("\n")
        .map((a) => a.trim())
        .filter(Boolean),
    });
    setSaving(false);
    if (error) {
      Alert.alert("Error", error.message || "Failed to save goal.");
      return;
    }
    setTitle("");
    setTimeline("3 months");
    setActivities("");
    await load();
  };

  const removeGoal = (id: string) => {
    Alert.alert("Delete this goal?", undefined, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => {
          void deletePDP(id).then(load);
        },
      },
    ]);
  };

  const confirmDeletePsq = (id: string) => {
    Alert.alert(
      "Delete PSQ cycle?",
      "This will delete the survey AND all patient responses.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            void deletePsqSurvey(id).then(load);
          },
        },
      ]
    );
  };

  const confirmDeleteMsf = (id: string) => {
    Alert.alert(
      "Delete MSF cycle?",
      "This will delete the cycle AND all colleague responses.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            void deleteMsfCycle(id).then(load);
          },
        },
      ]
    );
  };

  const createCycle = async () => {
    if (!cycleTitle.trim()) return;
    if (createKind === "tf" && !/^\d{4}-\d{2}-\d{2}$/.test(activityDate)) {
      Alert.alert("Enter the teaching date as YYYY-MM-DD.");
      return;
    }
    setCreating(true);
    const result =
      createKind === "psq"
        ? await createPsqSurvey(cycleTitle.trim(), threshold)
        : createKind === "msf"
          ? await createMsfCycle(cycleTitle.trim(), threshold)
          : await createTeachingFeedbackForm({
              title: cycleTitle.trim(),
              activityDate,
              activityType,
            });
    setCreating(false);
    if (result.error) {
      Alert.alert("Error", result.error.message || "Failed to create the form.");
      return;
    }
    setCreateOpen(false);
    await load();
  };

  const adjustThreshold = (delta: number) => {
    const min = createKind === "psq" ? 34 : 15;
    const max = 50;
    setThreshold((t) => Math.min(max, Math.max(min, t + delta)));
  };

  const openPsq = (id: string) => {
    router.push({ pathname: "/(app)/psq/[id]", params: { id } });
  };

  const openMsf = (id: string) => {
    router.push({ pathname: "/(app)/msf/[id]", params: { id } });
  };

  const openTeaching = (id: string) => {
    router.push({ pathname: "/(app)/tf/[id]", params: { id } });
  };

  const renderCycleCard = ({
    kind,
    id,
    title: cycleName,
    createdAt,
    count,
    need,
    isClosed,
    isReady,
  }: {
    kind: "psq" | "msf" | "tf";
    id: string;
    title: string;
    createdAt: string;
    count: number;
    need: number;
    isClosed: boolean;
    isReady: boolean;
  }) => {
    const onOpen = () => (kind === "psq" ? openPsq(id) : kind === "msf" ? openMsf(id) : openTeaching(id));
    const onDelete = () => {
      if (kind === "psq") confirmDeletePsq(id);
      else if (kind === "msf") confirmDeleteMsf(id);
      else {
        Alert.alert("Delete this teaching form?", "This will delete the form AND all learner responses.", [
          { text: "Cancel", style: "cancel" },
          { text: "Delete", style: "destructive", onPress: () => { void deleteTeachingFeedbackForm(id).then(load); } },
        ]);
      }
    };
    const iconName =
      kind === "psq" ? "document-text-outline" : kind === "msf" ? "chatbubble-ellipses-outline" : "school-outline";

    return (
      <View key={id} style={styles.cycleCard}>
        <Pressable style={styles.cycleMain} onPress={onOpen}>
          <View style={styles.cycleIcon}>
            <Ionicons name={iconName} size={24} color={colors.primary} />
          </View>
          <View style={styles.cycleBody}>
            <View style={styles.cardTitleRow}>
              <Text style={styles.cardTitle} numberOfLines={2}>
                {cycleName}
              </Text>
              {isClosed ? (
                <View style={styles.closedBadge}>
                  <Text style={styles.closedBadgeText}>Closed</Text>
                </View>
              ) : null}
            </View>
            <View style={styles.cycleMetaRow}>
              <Text style={styles.meta}>{formatHubDate(createdAt)}</Text>
              <View
                style={[
                  styles.responsesPill,
                  isReady && styles.responsesPillReady,
                ]}
              >
                <Text
                  style={[
                    styles.responsesPillText,
                    isReady && styles.responsesPillTextReady,
                  ]}
                >
                  {kind === "tf" ? `${count} ${count === 1 ? "Response" : "Responses"}` : `${count} / ${need} Responses`}
                </Text>
              </View>
            </View>
          </View>
        </Pressable>

        <View style={styles.cycleActions}>
          {kind !== "tf" && isReady && !isPro ? (
            <Pressable
              style={styles.upgradeBtn}
              onPress={() => router.push("/(app)/pro")}
            >
              <Ionicons name="lock-closed" size={14} color={colors.surface} />
              <Text style={styles.upgradeBtnText}>Upgrade to Pro</Text>
            </Pressable>
          ) : (kind === "tf" ? count > 0 : isReady) ? (
            <Pressable style={styles.reportBtn} onPress={onOpen}>
              <Text style={styles.reportBtnText}>{kind === "tf" ? "View Results" : "View Final Report"}</Text>
            </Pressable>
          ) : (
            <Pressable style={styles.manageLinkWrap} onPress={onOpen}>
              <Text style={styles.manageLink}>Manage & Share Link</Text>
            </Pressable>
          )}
          <Pressable
            onPress={onDelete}
            style={({ pressed }) => [
              styles.trashBtn,
              pressed && styles.trashBtnPressed,
            ]}
            hitSlop={8}
            accessibilityLabel="Delete cycle"
          >
            <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.flex}>
      <ChromeHeader />
      <View style={styles.hubHeader}>
        <Text style={styles.hubTitle}>
          {tab === "pdp" ? "Personal Development Plan" : "Appraisals Hub"}
        </Text>
        <Text style={styles.hubSubtitle}>{hubSubtitle}</Text>
        {tab !== "pdp" ? (
          <Pressable
            style={styles.hubNewBtn}
            onPress={() => (tab === "qia" ? openQiaModal() : openCreate(tab))}
          >
            <Ionicons name="add" size={20} color="#fff" />
            <Text style={styles.hubNewBtnText}>
              New {tab === "psq" ? "PSQ Cycle" : tab === "msf" ? "MSF Cycle" : tab === "qia" ? "QIA" : "Teaching Feedback"}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {tab !== "pdp" ? (
        <View style={styles.tabsRow}>
          <View style={styles.segment}>
            <Pressable
              onPress={() => setTab("tf")}
              style={[
                styles.segmentBtn,
                tab === "tf" && styles.segmentBtnActive,
              ]}
            >
              <Ionicons
                name="school-outline"
                size={15}
                color={tab === "tf" ? colors.primary : colors.textMuted}
              />
              <Text
                style={[
                  styles.segmentText,
                  tab === "tf" && styles.segmentTextActive,
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
              >
                My Teaching
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setTab("psq")}
              style={[
                styles.segmentBtn,
                tab === "psq" && styles.segmentBtnActive,
              ]}
            >
              <Ionicons
                name="people-outline"
                size={15}
                color={tab === "psq" ? colors.primary : colors.textMuted}
              />
              <Text
                style={[
                  styles.segmentText,
                  tab === "psq" && styles.segmentTextActive,
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
              >
                My PSQ
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setTab("msf")}
              style={[
                styles.segmentBtn,
                tab === "msf" && styles.segmentBtnActive,
              ]}
            >
              <Ionicons
                name="chatbubble-ellipses-outline"
                size={15}
                color={tab === "msf" ? colors.primary : colors.textMuted}
              />
              <Text
                style={[
                  styles.segmentText,
                  tab === "msf" && styles.segmentTextActive,
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
              >
                My MSF
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setTab("qia")}
              style={[
                styles.segmentBtn,
                tab === "qia" && styles.segmentBtnActive,
              ]}
            >
              <Ionicons
                name="clipboard-outline"
                size={15}
                color={tab === "qia" ? colors.primary : colors.textMuted}
              />
              <Text
                style={[
                  styles.segmentText,
                  tab === "qia" && styles.segmentTextActive,
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
              >
                My QIA
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 32 }} />
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            contentContainerStyle={[styles.content, contentStyle]}
            keyboardShouldPersistTaps="handled"
          >
          {tab === "pdp" ? (
            <>
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Add a New Goal</Text>
                <Text style={styles.label}>Goal title</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g., Strengthen COPD management"
                  placeholderTextColor={colors.textMuted}
                  value={title}
                  onChangeText={setTitle}
                  editable={!saving}
                />
                <Text style={styles.label}>Timeline</Text>
                <View style={styles.row}>
                  {TIMELINE_OPTIONS.map((opt) => (
                    <Pressable
                      key={opt}
                      onPress={() => setTimeline(opt)}
                      style={[
                        styles.chip,
                        timeline === opt && styles.chipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          timeline === opt && styles.chipTextActive,
                        ]}
                      >
                        {opt.replace(" months", "m").replace(" month", "m")}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={styles.label}>
                  Planned activities (one per line)
                </Text>
                <TextInput
                  style={[styles.input, styles.tall]}
                  placeholder={
                    "Attend COPD guideline update webinar\nShadow respiratory clinic\nAudit rescue packs"
                  }
                  placeholderTextColor={colors.textMuted}
                  multiline
                  value={activities}
                  onChangeText={setActivities}
                  editable={!saving}
                />
                <Pressable
                  style={[styles.primaryBtn, saving && styles.disabled]}
                  onPress={() => void saveGoal()}
                  disabled={saving}
                >
                  <Text style={styles.primaryBtnText}>
                    {saving ? "Saving…" : "Add goal"}
                  </Text>
                </Pressable>
              </View>

              {suggestedGoals.length > 0 ? (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>
                    Suggested Goals (Based on your CPD)
                  </Text>
                  <View style={styles.suggestWrap}>
                    {suggestedGoals.map((sg) => (
                      <Pressable
                        key={sg}
                        onPress={() => setTitle(sg)}
                        style={styles.suggestChip}
                      >
                        <Text style={styles.suggestText}>{sg}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}

              <Text style={styles.sectionTitle}>Current Goals</Text>
              {goals.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>
                    You haven't added any goals yet.
                  </Text>
                </View>
              ) : (
                goals.map((goal) => (
                  <View key={goal.id} style={styles.card}>
                    <Text style={styles.cardTitle}>{goal.title}</Text>
                    <Text style={styles.meta}>Target: {goal.timeline}</Text>
                    {(goal.activities?.length ?? 0) > 0 ? (
                      <>
                        <Text style={styles.activitiesHeading}>
                          Planned Activities:
                        </Text>
                        {goal.activities.map((a) => (
                          <Text key={a} style={styles.body}>
                            • {a}
                          </Text>
                        ))}
                      </>
                    ) : null}
                    <Pressable onPress={() => removeGoal(goal.id)}>
                      <Text style={styles.danger}>Remove</Text>
                    </Pressable>
                  </View>
                ))
              )}
            </>
          ) : null}

          {tab === "psq" ? (
            <>
              <View style={styles.banner}>
                <View style={styles.bannerCheck}>
                  <Ionicons name="checkmark" size={18} color={colors.primary} />
                </View>
                <View style={styles.bannerCopy}>
                  <Text style={styles.bannerTitle}>
                    Patient Satisfaction Questionnaires (PSQ)
                  </Text>
                  <Text style={styles.bannerBody}>
                    Create your cycle and collect your required responses
                    completely{" "}
                    <Text style={styles.bannerStrong}>for free</Text>. Unlock
                    your final GMC-compliant PDF report and AI summary with an
                    Umbil Pro subscription.
                  </Text>
                </View>
              </View>

              {psq.length === 0 ? (
                <View style={styles.emptyCard}>
                  <View style={styles.emptyIcon}>
                    <Ionicons
                      name="people-outline"
                      size={32}
                      color={colors.primary}
                    />
                  </View>
                  <Text style={styles.emptyTitle}>No PSQ cycles yet</Text>
                  <Text style={styles.emptyText}>
                    Start a new collection cycle to get a unique patient survey
                    link.
                  </Text>
                  <Pressable
                    style={styles.outlineBtn}
                    onPress={() => openCreate("psq")}
                  >
                    <Text style={styles.outlineBtnText}>Start First Cycle</Text>
                  </Pressable>
                </View>
              ) : (
                psq.map((survey) => {
                  const count = survey.psq_responses?.[0]?.count ?? 0;
                  const need = survey.required_responses ?? 34;
                  const isReady = count >= need;
                  return renderCycleCard({
                    kind: "psq",
                    id: survey.id,
                    title: survey.title || "PSQ Cycle",
                    createdAt: survey.created_at,
                    count,
                    need,
                    isClosed: isReady,
                    isReady,
                  });
                })
              )}
            </>
          ) : null}

          {tab === "msf" ? (
            <>
              <View style={styles.banner}>
                <View style={styles.bannerCheck}>
                  <Ionicons name="checkmark" size={18} color={colors.primary} />
                </View>
                <View style={styles.bannerCopy}>
                  <Text style={styles.bannerTitle}>
                    Colleague Multi-Source Feedback (MSF)
                  </Text>
                  <Text style={styles.bannerBody}>
                    Frictionless feedback collection. Start your cycle and
                    gather all responses{" "}
                    <Text style={styles.bannerStrong}>for free</Text>. Unlock
                    your full appraisal report and automated reflection draft
                    with an Umbil Pro subscription.
                  </Text>
                </View>
              </View>

              {msf.length === 0 ? (
                <View style={styles.emptyCard}>
                  <View style={styles.emptyIcon}>
                    <Ionicons
                      name="chatbubble-ellipses-outline"
                      size={32}
                      color={colors.primary}
                    />
                  </View>
                  <Text style={styles.emptyTitle}>No MSF cycles yet</Text>
                  <Text style={styles.emptyText}>
                    Start a new cycle to get a unique colleague survey link.
                  </Text>
                  <Pressable
                    style={styles.outlineBtn}
                    onPress={() => openCreate("msf")}
                  >
                    <Text style={styles.outlineBtnText}>Start First Cycle</Text>
                  </Pressable>
                </View>
              ) : (
                msf.map((cycle) => {
                  const count = cycle.msf_responses?.[0]?.count ?? 0;
                  const need = cycle.required_responses ?? 15;
                  const isReady = count >= need;
                  const isClosed = cycle.status === "closed" || isReady;
                  return renderCycleCard({
                    kind: "msf",
                    id: cycle.id,
                    title: cycle.title || "MSF Cycle",
                    createdAt: cycle.created_at,
                    count,
                    need,
                    isClosed,
                    isReady,
                  });
                })
              )}
            </>
          ) : null}

          {tab === "tf" ? (
            <>
              <View style={styles.banner}>
                <View style={styles.bannerCheck}>
                  <Ionicons name="checkmark" size={18} color={colors.primary} />
                </View>
                <View style={styles.bannerCopy}>
                  <Text style={styles.bannerTitle}>Teaching Feedback</Text>
                  <Text style={styles.bannerBody}>
                    Create a form, share a link or QR code, and download the appraisal report completely for free.
                  </Text>
                </View>
              </View>
              {teaching.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>No teaching feedback forms yet</Text>
                  <Text style={styles.emptyText}>Create a form to get a unique learner link and QR code.</Text>
                  <Pressable style={styles.outlineBtn} onPress={() => openCreate("tf")}>
                    <Text style={styles.outlineBtnText}>Create First Form</Text>
                  </Pressable>
                </View>
              ) : (
                teaching.map((form) => {
                  const count = form.teaching_feedback_responses?.[0]?.count ?? 0;
                  return renderCycleCard({
                    kind: "tf",
                    id: form.id,
                    title: form.title,
                    createdAt: form.activity_date || form.created_at,
                    count,
                    need: 0,
                    isClosed: form.status === "closed",
                    isReady: count > 0,
                  });
                })
              )}
            </>
          ) : null}

          {tab === "qia" ? (
            <>
              <View style={styles.banner}>
                <View style={styles.bannerCheck}>
                  <Ionicons name="checkmark" size={18} color={colors.primary} />
                </View>
                <View style={styles.bannerCopy}>
                  <Text style={styles.bannerTitle}>How a two-cycle QIA (PDSA) works</Text>
                  <Text style={styles.bannerBody}>
                    For doctors, nurses, pharmacists, AHPs &amp; students: pick a clinical preset (VTE, discharge, prescribing, safety-netting) or Umbil template, log anonymised baseline cases, try one change, re-measure, and export a PDF with a QI run chart.
                  </Text>
                </View>
              </View>
              {qiaProjects.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>No QIA projects yet</Text>
                  <Text style={styles.emptyText}>Start from a clinical preset, an Umbil workflow template, or describe your own local problem.</Text>
                  <Pressable style={styles.outlineBtn} onPress={openQiaModal}>
                    <Text style={styles.outlineBtnText}>Start New QIA</Text>
                  </Pressable>
                </View>
              ) : (
                qiaProjects.map((project) => (
                  <View key={project.id} style={styles.cycleCard}>
                    <Pressable
                      style={styles.cycleMain}
                      onPress={() => router.push({ pathname: "/(app)/qia/[id]", params: { id: project.id } })}
                    >
                      <View style={styles.cycleIcon}>
                        <Ionicons name="clipboard-outline" size={24} color={colors.primary} />
                      </View>
                      <View style={styles.cycleBody}>
                        <Text style={styles.cardTitle}>{project.title}</Text>
                        <Text style={styles.meta}>
                          {formatHubDate(project.created_at)} · {QIA_STATUS_LABELS[project.status]} · {QIA_METRIC_LABELS[project.metric_config.type]} · Step {project.current_step || 1}/7
                        </Text>
                      </View>
                    </Pressable>
                    <View style={styles.cycleActions}>
                      <Pressable
                        style={styles.reportBtn}
                        onPress={() => router.push({ pathname: "/(app)/qia/[id]", params: { id: project.id } })}
                      >
                        <Text style={styles.reportBtnText}>Continue</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          Alert.alert("Delete this QIA?", "This will delete the project, logged cases, and any anonymised impact share.", [
                            { text: "Cancel", style: "cancel" },
                            {
                              text: "Delete",
                              style: "destructive",
                              onPress: () => {
                                void deleteQiaProjectRemote(project.id)
                                  .then(load)
                                  .catch((error: unknown) => {
                                    Alert.alert(error instanceof Error ? error.message : "Could not delete this QIA.");
                                  });
                              },
                            },
                          ]);
                        }}
                        style={styles.trashBtn}
                      >
                        <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                      </Pressable>
                    </View>
                  </View>
                ))
              )}
            </>
          ) : null}
        </ScrollView>
        </KeyboardAvoidingView>
      )}

      <Modal
        visible={qiaCreateOpen}
        transparent
        animationType="fade"
        onRequestClose={requestCloseQiaModal}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <Pressable style={styles.modalDismissOverlay} onPress={requestCloseQiaModal} />
          <View style={[styles.modalCard, { maxHeight: "88%" }]}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <Text style={[styles.modalTitle, { marginBottom: 0 }]}>Start New QIA</Text>
              <Pressable onPress={requestCloseQiaModal} hitSlop={8} accessibilityLabel="Close modal">
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </Pressable>
            </View>
            <Text style={[styles.meta, { marginBottom: 10 }]}>
              Pick a ready-made clinical QI preset, an Umbil workflow template, or draft your own.
            </Text>

            <View style={[styles.segment, { marginBottom: 10 }]}>
              <Pressable
                onPress={() => {
                  setQiaModalTab("umbil");
                  setQiaTemplate(QIA_TEMPLATES[0]);
                  setQiaSampleSize(QIA_TEMPLATES[0].targetSampleSize);
                }}
                style={[styles.segmentBtn, qiaModalTab === "umbil" && styles.segmentBtnActive]}
              >
                <Text
                  style={[styles.segmentText, qiaModalTab === "umbil" && styles.segmentTextActive]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  Umbil Templates
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setQiaModalTab("presets");
                  setQiaTemplate(QIA_TEMPLATES[2]);
                }}
                style={[styles.segmentBtn, qiaModalTab === "presets" && styles.segmentBtnActive]}
              >
                <Text
                  style={[styles.segmentText, qiaModalTab === "presets" && styles.segmentTextActive]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  Presets &amp; Custom
                </Text>
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {qiaModalTab === "umbil" ? (
                <>
                  {QIA_TEMPLATES.filter((t) => t.key !== "custom").map((template) => (
                    <Pressable
                      key={template.key}
                      onPress={() => {
                        setQiaTemplate(template);
                        setQiaSampleSize(template.targetSampleSize);
                      }}
                      style={[
                        styles.chip,
                        qiaTemplate.key === template.key && styles.chipActive,
                        { marginBottom: 8 },
                      ]}
                    >
                      <Text style={[styles.chipText, qiaTemplate.key === template.key && styles.chipTextActive]}>
                        {template.featured ? "Featured · " : ""}
                        {template.title}
                      </Text>
                      <Text style={[styles.meta, { marginTop: 4 }]}>{template.summary}</Text>
                    </Pressable>
                  ))}
                  <Text style={styles.label}>Target cases per cycle</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="number-pad"
                    value={String(qiaSampleSize)}
                    onChangeText={(v) => setQiaSampleSize(Number(v) || 10)}
                  />
                  {qiaTemplate.key === "referral_writer" ? (
                    <Text style={styles.hint}>
                      QIA is free. Referral Writer is limited on the free plan. Start the 7-day Umbil Pro trial if you need enough drafts for Cycle 2.
                    </Text>
                  ) : null}
                </>
              ) : (
                <>
                  <Text style={styles.label}>Quick clinical QI presets (tap to pre-fill)</Text>
                  {QIA_CUSTOM_PRESETS.map((preset) => (
                    <Pressable
                      key={preset.id}
                      onPress={() => applyQiaPreset(preset)}
                      style={[
                        styles.chip,
                        qiaPresetId === preset.id && styles.chipActive,
                        { marginBottom: 6 },
                      ]}
                    >
                      <Text style={[styles.chipText, qiaPresetId === preset.id && styles.chipTextActive]}>
                        {preset.title}
                      </Text>
                      <Text style={[styles.meta, { fontSize: 11, marginTop: 2 }]}>
                        {preset.audience} · {QIA_METRIC_LABELS[preset.metricConfig.type]}
                      </Text>
                    </Pressable>
                  ))}

                  <Text style={[styles.label, { marginTop: 10 }]}>Project title</Text>
                  <TextInput
                    style={styles.input}
                    value={qiaTitle}
                    onChangeText={setQiaTitle}
                    placeholder="e.g. Improving VTE Assessment Compliance on AMU"
                    placeholderTextColor={colors.textMuted}
                  />

                  <Text style={styles.label}>Describe the local problem in 1–2 sentences *</Text>
                  <TextInput
                    style={[styles.input, { minHeight: 68, textAlignVertical: "top" }]}
                    multiline
                    value={qiaProblem}
                    onChangeText={setQiaProblem}
                    placeholder="e.g. Patients admitted overnight often miss VTE risk assessment within 24h."
                    placeholderTextColor={colors.textMuted}
                  />

                  <Pressable
                    style={[styles.outlineBtn, { alignSelf: "stretch", alignItems: "center", marginBottom: 10 }]}
                    onPress={() => void draftQiaWithAi()}
                    disabled={qiaAiBusy}
                  >
                    <Text style={styles.outlineBtnText}>
                      {qiaAiBusy ? "Drafting your aim & measure…" : "✨ AI-guided draft (aim + measure)"}
                    </Text>
                  </Pressable>

                  <Text style={styles.label}>Metric type</Text>
                  <View style={styles.row}>
                    {QIA_METRIC_TYPES.map((type) => (
                      <Pressable
                        key={type}
                        onPress={() => {
                          setQiaMetricType(type);
                          setQiaUnit(defaultUnitForMetric(type));
                          setQiaLowerIsBetter(type === "duration" || type === "count");
                          setQiaPrimaryLabel(
                            type === "duration"
                              ? "Time per case"
                              : type === "compliance"
                                ? "Standard met (Yes/No)"
                                : type === "score"
                                  ? "Quality score (1-5)"
                                  : "Events per case"
                          );
                        }}
                        style={[styles.chip, qiaMetricType === type && styles.chipActive]}
                      >
                        <Text style={[styles.chipText, qiaMetricType === type && styles.chipTextActive, { fontSize: 12 }]}>
                          {QIA_METRIC_LABELS[type]}
                        </Text>
                      </Pressable>
                    ))}
                  </View>

                  <Text style={styles.label}>Measure label</Text>
                  <TextInput
                    style={styles.input}
                    value={qiaPrimaryLabel}
                    onChangeText={setQiaPrimaryLabel}
                    placeholder="e.g. VTE assessment completed within 24h"
                    placeholderTextColor={colors.textMuted}
                  />

                  <Text style={styles.label}>Target cases per cycle</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="number-pad"
                    value={String(qiaSampleSize)}
                    onChangeText={(v) => setQiaSampleSize(Number(v) || 10)}
                  />

                  <Text style={styles.label}>SMART aim (editable)</Text>
                  <TextInput
                    style={[styles.input, { minHeight: 68, textAlignVertical: "top" }]}
                    multiline
                    value={qiaAim}
                    onChangeText={setQiaAim}
                    placeholder="What will you measure, by how much, and by when?"
                    placeholderTextColor={colors.textMuted}
                  />
                </>
              )}
            </ScrollView>

            <View style={styles.modalActions}>
              <Pressable style={styles.modalCancel} onPress={requestCloseQiaModal}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.primaryBtn, creating && styles.disabled, { marginBottom: 0 }]}
                onPress={() => void startQia()}
                disabled={creating}
              >
                <Text style={styles.primaryBtnText}>{creating ? "Creating…" : "Create QIA"}</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        visible={createOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCreateOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setCreateOpen(false)}
        >
          <Pressable style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {createKind === "tf" ? "Create Teaching Feedback Form" : `Start New ${createKind === "psq" ? "PSQ" : "MSF"} Cycle`}
            </Text>

            <Text style={styles.label}>{createKind === "tf" ? "Title" : "Cycle Name"}</Text>
            <TextInput
              style={styles.input}
              value={cycleTitle}
              onChangeText={setCycleTitle}
              placeholder={
                createKind === "psq"
                  ? "e.g. PSQ 2026"
                  : createKind === "tf"
                    ? "e.g. Cardiology tutorial"
                    : "e.g. MSF Appraisal 2026"
              }
              placeholderTextColor={colors.textMuted}
              autoFocus
            />

            {createKind === "tf" ? (
              <>
                <Text style={styles.label}>Date</Text>
                <TextInput
                  style={styles.input}
                  value={activityDate}
                  onChangeText={setActivityDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={colors.textMuted}
                />
                <Text style={styles.label}>Type of educational activity</Text>
                <View style={styles.row}>
                  {TEACHING_ACTIVITY_TYPES.map((type) => (
                    <Pressable key={type} onPress={() => setActivityType(type)} style={[styles.chip, activityType === type && styles.chipActive]}>
                      <Text style={[styles.chipText, activityType === type && styles.chipTextActive]}>{type}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : (
            <>
            <View style={styles.thresholdHeader}>
              <Text style={styles.label}>
                {createKind === "psq"
                  ? "Target Responses"
                  : "Anonymity Threshold"}
              </Text>
              <Text style={styles.thresholdValue}>
                {threshold} Responses
              </Text>
            </View>
            <Text style={styles.hint}>
              {createKind === "psq"
                ? "GMC usually recommends 34, but you can adjust this based on appraiser agreement."
                : "Results will remain locked until this many colleagues have submitted feedback to protect their identity."}
            </Text>
            <View style={styles.thresholdRow}>
              <Pressable
                style={styles.stepperBtn}
                onPress={() => adjustThreshold(-1)}
              >
                <Text style={styles.stepperText}>−</Text>
              </Pressable>
              <Text style={styles.thresholdBig}>{threshold}</Text>
              <Pressable
                style={styles.stepperBtn}
                onPress={() => adjustThreshold(1)}
              >
                <Text style={styles.stepperText}>+</Text>
              </Pressable>
            </View>
            <View style={styles.thresholdRange}>
              <Text style={styles.hint}>
                {createKind === "psq" ? "34" : "15"}
              </Text>
              <Text style={styles.hint}>50</Text>
            </View>
            <Text style={styles.hint}>
              Free to collect responses • Pro unlocks full appraisal pack & PDF
            </Text>
            </>
            )}

            <View style={styles.modalActions}>
              <Pressable
                style={styles.modalCancel}
                onPress={() => setCreateOpen(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.primaryBtn, creating && styles.disabled]}
                onPress={() => void createCycle()}
                disabled={creating}
              >
                <Text style={styles.primaryBtnText}>
                  {creating ? "Creating…" : createKind === "tf" ? "Create Form" : createKind === "psq" ? "Create Cycle" : "Start Cycle"}
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

const makeStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    flex: { flex: 1, backgroundColor: colors.background },
    hubHeader: {
      paddingHorizontal: spacing.md,
      paddingTop: spacing.sm,
      paddingBottom: spacing.xs,
    },
    hubTitle: {
      fontFamily: fonts.bold,
      fontSize: 26,
      color: colors.text,
      marginBottom: 8,
    },
    hubSubtitle: {
      fontFamily: fonts.regular,
      fontSize: 16,
      color: colors.textMuted,
      lineHeight: 22,
      marginBottom: spacing.md,
    },
    hubNewBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: colors.primary,
      borderRadius: radii.sm,
      paddingHorizontal: 16,
      paddingVertical: 14,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 8,
      elevation: 3,
    },
    hubNewBtnText: {
      color: "#fff",
      fontFamily: fonts.bold,
      fontSize: 14,
    },
    tabsRow: {
      paddingHorizontal: spacing.md,
      paddingTop: spacing.md,
      paddingBottom: spacing.sm,
    },
    segment: {
      flexDirection: "row",
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.lg,
      padding: 4,
    },
    segmentBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      paddingVertical: 10,
      paddingHorizontal: 4,
      borderRadius: radii.sm,
    },
    segmentBtnActive: {
      backgroundColor: colors.hoverBg,
    },
    segmentText: {
      fontFamily: fonts.bold,
      color: colors.textMuted,
      fontSize: 12,
    },
    segmentTextActive: { color: colors.primary },
    content: { padding: spacing.md },
    sectionTitle: {
      fontFamily: fonts.bold,
      fontSize: 16,
      color: colors.text,
      marginBottom: spacing.sm,
    },
    label: {
      fontFamily: fonts.semiBold,
      fontSize: 13,
      color: colors.text,
      marginBottom: 8,
    },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.sm,
      padding: 12,
      backgroundColor: colors.background,
      color: colors.text,
      marginBottom: spacing.sm,
      fontFamily: fonts.regular,
      outlineWidth: 0,
    },
    tall: { minHeight: 90, textAlignVertical: "top" },
    row: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginBottom: spacing.sm,
    },
    chip: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.sm,
      paddingHorizontal: 12,
      paddingVertical: 8,
      backgroundColor: colors.surface,
    },
    chipActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryMuted,
    },
    chipText: { fontFamily: fonts.bold, color: colors.textMuted },
    chipTextActive: { color: colors.primary },
    primaryBtn: {
      alignSelf: "flex-end",
      backgroundColor: colors.primary,
      borderRadius: radii.sm,
      paddingHorizontal: 16,
      paddingVertical: 12,
      marginBottom: spacing.md,
    },
    primaryBtnText: { color: "#fff", fontFamily: fonts.bold },
    disabled: { opacity: 0.6 },
    outlineBtn: {
      alignSelf: "center",
      borderWidth: 1,
      borderColor: colors.primary,
      borderRadius: radii.sm,
      paddingHorizontal: 16,
      paddingVertical: 10,
      marginTop: spacing.sm,
    },
    outlineBtnText: { color: colors.primary, fontFamily: fonts.bold },
    banner: {
      backgroundColor: colors.primaryMuted,
      borderWidth: 1,
      borderColor: colors.primary,
      borderRadius: radii.lg,
      padding: spacing.md,
      marginBottom: spacing.md,
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 12,
    },
    bannerCheck: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 2,
    },
    bannerCopy: { flex: 1 },
    bannerTitle: {
      fontFamily: fonts.bold,
      fontSize: 15,
      color: colors.text,
      marginBottom: 6,
    },
    bannerBody: {
      fontFamily: fonts.regular,
      fontSize: 13,
      color: colors.textMuted,
      lineHeight: 19,
    },
    bannerStrong: {
      fontFamily: fonts.bold,
      color: colors.text,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      padding: spacing.md,
      marginBottom: spacing.sm,
      gap: 6,
    },
    cycleCard: {
      backgroundColor: colors.surface,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      padding: spacing.md,
      marginBottom: spacing.sm,
      gap: 12,
    },
    cycleMain: {
      flexDirection: "row",
      alignItems: "center",
      gap: 16,
    },
    cycleIcon: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: colors.primaryMuted,
      alignItems: "center",
      justifyContent: "center",
    },
    cycleBody: {
      flex: 1,
      minWidth: 0,
      gap: 4,
    },
    cycleMetaRow: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 8,
      marginTop: 2,
    },
    cycleActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    reportBtn: {
      flex: 1,
      backgroundColor: colors.primary,
      borderRadius: radii.sm,
      paddingHorizontal: 14,
      paddingVertical: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    reportBtnText: {
      color: "#fff",
      fontFamily: fonts.bold,
      fontSize: 14,
    },
    upgradeBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      backgroundColor: colors.text,
      borderRadius: radii.sm,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    upgradeBtnText: {
      color: colors.surface,
      fontFamily: fonts.bold,
      fontSize: 14,
    },
    manageLinkWrap: {
      flex: 1,
      paddingVertical: 12,
    },
    manageLink: {
      color: colors.primary,
      fontFamily: fonts.bold,
      fontSize: 13,
    },
    trashBtn: {
      padding: 8,
      borderRadius: radii.sm,
    },
    trashBtnPressed: {
      backgroundColor: colors.dangerMuted,
    },
    emptyCard: {
      backgroundColor: colors.surface,
      borderRadius: radii.lg,
      borderWidth: 2,
      borderStyle: "dashed",
      borderColor: colors.border,
      padding: spacing.lg,
      alignItems: "center",
      marginBottom: spacing.sm,
    },
    emptyIcon: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.hoverBg,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: spacing.sm,
    },
    emptyTitle: {
      fontFamily: fonts.bold,
      fontSize: 18,
      color: colors.text,
      marginBottom: 8,
    },
    emptyText: {
      fontFamily: fonts.regular,
      color: colors.textMuted,
      textAlign: "center",
      lineHeight: 20,
    },
    cardTitleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      flexWrap: "wrap",
    },
    cardTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
    closedBadge: {
      backgroundColor: colors.primaryMuted,
      borderWidth: 1,
      borderColor: colors.primary,
      borderRadius: 4,
      paddingHorizontal: 6,
      paddingVertical: 2,
    },
    closedBadgeText: {
      fontFamily: fonts.bold,
      fontSize: 11,
      color: colors.primary,
    },
    responsesPill: {
      alignSelf: "flex-start",
      backgroundColor: colors.hoverBg,
      borderRadius: 4,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    responsesPillReady: {
      backgroundColor: colors.primaryMuted,
    },
    responsesPillText: {
      fontFamily: fonts.bold,
      fontSize: 11,
      color: colors.textMuted,
    },
    responsesPillTextReady: {
      color: colors.primary,
    },
    meta: { color: colors.textMuted, fontSize: 13, fontFamily: fonts.regular },
    activitiesHeading: {
      fontFamily: fonts.semiBold,
      fontSize: 14,
      color: colors.text,
      marginTop: 8,
    },
    body: {
      color: colors.text,
      lineHeight: 20,
      fontFamily: fonts.regular,
    },
    danger: {
      color: colors.danger,
      fontFamily: fonts.semiBold,
      marginTop: 4,
    },
    suggestWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    suggestChip: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.sm,
      paddingHorizontal: 10,
      paddingVertical: 8,
      backgroundColor: colors.background,
    },
    suggestText: {
      fontFamily: fonts.semiBold,
      fontSize: 12,
      color: colors.text,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "center",
      padding: spacing.md,
    },
    modalDismissOverlay: {
      ...StyleSheet.absoluteFillObject,
    },
    modalCard: {
      backgroundColor: colors.surface,
      borderRadius: radii.lg,
      padding: spacing.lg,
    },
    modalTitle: {
      fontFamily: fonts.bold,
      fontSize: 20,
      color: colors.text,
      marginBottom: spacing.md,
    },
    thresholdHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    thresholdValue: {
      fontFamily: fonts.bold,
      color: colors.primary,
      fontSize: 13,
    },
    hint: {
      fontFamily: fonts.regular,
      fontSize: 12,
      color: colors.textMuted,
      marginBottom: spacing.sm,
      lineHeight: 17,
    },
    thresholdRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 24,
      marginVertical: spacing.sm,
    },
    stepperBtn: {
      width: 40,
      height: 40,
      borderRadius: radii.sm,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.background,
    },
    stepperText: {
      fontFamily: fonts.bold,
      fontSize: 22,
      color: colors.text,
    },
    thresholdBig: {
      fontFamily: fonts.bold,
      fontSize: 28,
      color: colors.primary,
      minWidth: 48,
      textAlign: "center",
    },
    thresholdRange: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: spacing.md,
    },
    modalActions: {
      flexDirection: "row",
      justifyContent: "flex-end",
      alignItems: "center",
      gap: 12,
      marginTop: spacing.sm,
    },
    modalCancel: { paddingHorizontal: 12, paddingVertical: 10 },
    modalCancelText: {
      fontFamily: fonts.bold,
      color: colors.text,
    },
  });

export default PortfolioScreen;
