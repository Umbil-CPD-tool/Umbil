import { getStreakCelebration, type LearningMilestone } from "@umbil/shared";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import * as FileSystem from "expo-file-system/legacy";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import WebView from "react-native-webview";

import { DomainBarChart } from "@/components/appraisals/AppraisalCharts";
import { useCenteredContentStyle } from "@/components/ScreenSafe";
import { StreakPopup } from "@/components/StreakPopup";
import { useCpdStreaks } from "@/hooks/useCpdStreaks";
import { getPublicEnv } from "@/lib/env";
import { getSupabase } from "@/lib/supabase";
import { calculateTeachingAnalytics } from "@/lib/teachingAnalytics";
import { TEACHING_OPTIONAL, normalizeOptionalQuestionIds } from "@/lib/teachingQuestions";
import { resolveTeachingShareOrigin } from "@/lib/teachingShareOrigin";
import {
  closeTeachingFeedbackForm,
  getTeachingFeedbackForm,
  updateTeachingCustomQuestions,
  updateTeachingOptionalQuestions,
  updateTeachingReflection,
  type TeachingFeedbackFormWithResponses,
} from "@/lib/store/appraisals";
import { addCPD } from "@/lib/store/cpd";
import { useTheme } from "@/providers/ThemeProvider";
import { radii, spacing, type ColorPalette } from "@/theme/colors";
import { fonts } from "@/theme/typography";

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const TeachingDetailScreen = () => {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const contentStyle = useCenteredContentStyle();
  const { width } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [form, setForm] = useState<TeachingFeedbackFormWithResponses | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [optionalIds, setOptionalIds] = useState<string[]>([]);
  const [customQuestions, setCustomQuestions] = useState<string[]>([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [kioskOpen, setKioskOpen] = useState(false);
  const [kioskLoading, setKioskLoading] = useState(true);
  const [inviting, setInviting] = useState(false);
  const [reflection, setReflection] = useState("");
  const [shareUrl, setShareUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingQr, setSavingQr] = useState(false);
  const [exporting, setExporting] = useState(false);
  const { hasLoggedThisWeek, currentStreak, totalLogs, loading: streaksLoading, refetch: refetchStreaks } = useCpdStreaks();
  const [streakOpen, setStreakOpen] = useState(false);
  const [streakCount, setStreakCount] = useState(0);
  const [milestone, setMilestone] = useState<LearningMilestone | null>(null);

  const qrImageUrl = shareUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(shareUrl)}`
    : "";

  const load = useCallback(async () => {
    if (!id) return;
    const { data, error } = await getTeachingFeedbackForm(id);
    if (error || !data) {
      setForm(null);
    } else {
      setForm(data);
      setOptionalIds(normalizeOptionalQuestionIds(data.optional_questions));
      setCustomQuestions(Array.isArray(data.custom_questions) ? data.custom_questions : []);
      setReflection(data.clinician_reflection || "");
      const origin = await resolveTeachingShareOrigin(getPublicEnv().apiUrl, id);
      setShareUrl(`${origin}/t/${id}`);
    }
    setLoading(false);
    setRefreshing(false);
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const analytics = calculateTeachingAnalytics(form?.teaching_feedback_responses || [], customQuestions);
  const included = TEACHING_OPTIONAL.filter((question) => optionalIds.includes(question.id));
  const available = TEACHING_OPTIONAL.filter((question) => !optionalIds.includes(question.id));
  const chartWidth = Math.min(width - spacing.lg * 2 - spacing.md * 2, 360);

  const saveOptional = async (next: string[]) => {
    const cleaned = normalizeOptionalQuestionIds(next);
    setOptionalIds(cleaned);
    if (!id) return;
    const { error } = await updateTeachingOptionalQuestions(id, cleaned);
    if (error) Alert.alert("Could not update the optional questions.");
  };

  const saveCustom = async (next: string[]) => {
    const limited = next.slice(0, 2);
    setCustomQuestions(limited);
    if (!id) return;
    const stored = limited.map((question) => question.trim()).filter(Boolean).slice(0, 2);
    const { error } = await updateTeachingCustomQuestions(id, stored);
    if (error) Alert.alert("Could not update the custom questions.");
  };

  const sendInvite = async () => {
    if (!inviteEmail.trim() || !shareUrl) return;
    setInviting(true);
    try {
      const { data } = await getSupabase().auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("Please sign in again to send invites.");
      const inviteOrigin = shareUrl.replace(/\/t\/.*$/, "");
      const response = await fetch(`${inviteOrigin}/api/teaching/invite`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email: inviteEmail.trim(),
          link: shareUrl,
          title: form?.title || "Teaching Feedback",
        }),
      });
      if (!response.ok) throw new Error("Invite failed");
      setInviteEmail("");
      Alert.alert("Invite sent", "The learner can open the form from their email.");
    } catch (error) {
      Alert.alert("Invite error", error instanceof Error ? error.message : "Could not send the invitation.");
    } finally {
      setInviting(false);
    }
  };

  const copyLink = async () => {
    if (!shareUrl) return;
    await Clipboard.setStringAsync(shareUrl);
    setCopied(true);
    Alert.alert("Copied", "Share link copied to clipboard.");
    setTimeout(() => setCopied(false), 2000);
  };

  const shareQrCode = async () => {
    if (!shareUrl || !id) return;
    setSavingQr(true);
    try {
      const downloadUrl = `https://api.qrserver.com/v1/create-qr-code/?size=600x600&data=${encodeURIComponent(shareUrl)}`;
      const fileUri = `${FileSystem.cacheDirectory}teaching-qr-${id}.png`;
      const { uri } = await FileSystem.downloadAsync(downloadUrl, fileUri);
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert("Sharing unavailable", "Sharing is not supported on this device.");
        return;
      }
      await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: "Share teaching QR code" });
    } catch (error) {
      Alert.alert("Error", error instanceof Error ? error.message : "Could not share the QR code.");
    } finally {
      setSavingQr(false);
    }
  };

  const closeForm = () => {
    Alert.alert("Close this form?", "Learners will no longer be able to submit feedback.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Close form",
        style: "destructive",
        onPress: () => {
          if (!id) return;
          void closeTeachingFeedbackForm(id).then(load);
        },
      },
    ]);
  };

  const saveReflection = async () => {
    if (!id || !reflection.trim()) return;
    setSaving(true);
    const { error } = await updateTeachingReflection(id, reflection.trim());
    setSaving(false);
    if (error) Alert.alert("Could not save your reflection.");
    else Alert.alert("Reflection saved");
  };

  const saveToPortfolio = async () => {
    if (!form || !reflection.trim()) return;
    setSaving(true);
    const celebration = streaksLoading
      ? { show: false, streakCount: currentStreak, milestone: null as LearningMilestone | null }
      : getStreakCelebration({ hasLoggedThisWeek, currentStreak, totalLogs });
    const { error } = await addCPD(
      {
        timestamp: new Date().toISOString(),
        question: `Teaching Feedback Review - ${form.title}`,
        answer: `Reviewed teaching feedback from ${analytics.totalResponses} learners. Overall score: ${analytics.averageScore}/5.0.`,
        reflection: reflection.trim(),
        tags: ["Teaching Feedback", "Education", "Appraisal", "Domain 1", "Domain 3"],
        duration: 10,
      },
      { exemptFromFreeLimit: true }
    );
    setSaving(false);
    if (error) {
      Alert.alert("Save failed", error.message || "Could not save to Capture learning.");
      return;
    }
    if (celebration.show) {
      setStreakCount(celebration.streakCount);
      setMilestone(celebration.milestone);
      setStreakOpen(true);
    } else {
      Alert.alert("Saved", "Saved to Capture learning successfully!");
    }
    void refetchStreaks();
  };

  const downloadPdf = async () => {
    if (!form) return;
    setExporting(true);
    try {
      const scores = analytics.questionScores
        .map((row) => `<tr><td>${escapeHtml(row.name)}</td><td style="text-align:right;font-weight:700;color:#1fb8cd;">${escapeHtml(row.score)}</td></tr>`)
        .join("");
      const domains = analytics.domainScores
        .map((row) => `<tr><td>${escapeHtml(row.name)}</td><td style="text-align:right;font-weight:700;color:#1fb8cd;">${escapeHtml(String(row.score))}</td></tr>`)
        .join("");
      const comments = analytics.comments
        .map(
          (group) =>
            `<h3>${escapeHtml(group.title)}</h3>${group.items
              .map((item) => `<p>"${escapeHtml(item)}"</p>`)
              .join("")}`
        )
        .join("");
      const custom = analytics.customFeedback
        .map(
          (entry) =>
            `<h3>${escapeHtml(entry.question)}</h3>${entry.answers
              .map((item) => `<p>"${escapeHtml(item)}"</p>`)
              .join("")}`
        )
        .join("");
      const html = `<html><head><meta charset="utf-8" /><style>
        body { font-family: Helvetica, Arial, sans-serif; color: #1e293b; padding: 28px; }
        h1 { font-size: 22px; margin-bottom: 4px; }
        h2, h3 { break-after: avoid; page-break-after: avoid; }
        tr, p { break-inside: avoid; page-break-inside: avoid; }
        .stat { display: inline-block; margin-right: 24px; }
        .stat b { color: #1fb8cd; font-size: 20px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
        td { border-bottom: 1px solid #e2e8f0; padding: 8px 4px; vertical-align: top; }
        .reflection { background: #fff7ed; border: 1px solid #fed7aa; padding: 16px; border-radius: 8px; }
      </style></head><body>
        <h1>${escapeHtml(form.title)}</h1>
        <p>${escapeHtml(form.activity_type)} · ${escapeHtml(form.activity_date)} · Teaching Feedback Report · Generated by Umbil</p>
        <p class="stat"><b>${analytics.totalResponses}</b><br/>Responses</p>
        <p class="stat"><b>${analytics.averageScore}</b><br/>Average score</p>
        <h2>Question scores</h2>
        <table>${scores}</table>
        <h2>GMC domains</h2>
        <table>${domains}</table>
        ${reflection.trim() ? `<h2>Reflection</h2><div class="reflection">${escapeHtml(reflection.trim())}</div>` : ""}
        ${comments ? `<h2>Learner comments</h2>${comments}` : ""}
        ${custom ? `<h2>Custom questions</h2>${custom}` : ""}
      </body></html>`;
      const file = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, { mimeType: "application/pdf", dialogTitle: "Share teaching feedback report" });
      } else {
        Alert.alert("Export ready", "PDF generated but sharing is unavailable on this device.");
      }
    } catch {
      Alert.alert("Could not create the PDF.");
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!form) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>Form not found</Text>
      </View>
    );
  }

  return (
    <>
      <StreakPopup
        isOpen={streakOpen}
        streakCount={streakCount}
        milestone={milestone}
        onClose={() => setStreakOpen(false)}
      />
      <Stack.Screen
        options={{
          title: "Teaching feedback",
          headerTintColor: colors.primary,
          headerStyle: { backgroundColor: colors.background },
          headerShadowVisible: false,
          headerTitleStyle: { fontFamily: fonts.semiBold, color: colors.text },
        }}
      />
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[styles.content, contentStyle]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={colors.primary} />}
      >
        <Text style={styles.title}>{form.title}</Text>
        <Text style={styles.muted}>{form.activity_type} · {form.activity_date}</Text>
        {form.status !== "closed" ? (
          <Pressable style={styles.outline} onPress={closeForm}>
            <Text style={styles.outlineText}>Close form</Text>
          </Pressable>
        ) : (
          <Text style={styles.badge}>Closed</Text>
        )}

        <Text style={styles.heading}>Share form</Text>
        <View style={styles.card}>
          <Text style={styles.section}>Share via link</Text>
          <Text style={styles.body} selectable>{shareUrl || "Preparing link…"}</Text>
          <Pressable onPress={() => void copyLink()}>
            <Text style={styles.link}>{copied ? "Copied" : "Copy"}</Text>
          </Pressable>
          {shareUrl ? (
            <Pressable onPress={() => void Linking.openURL(shareUrl)}>
              <Text style={styles.link}>View live form</Text>
            </Pressable>
          ) : null}
          {form.status !== "closed" ? (
            <>
              <Text style={[styles.section, { marginTop: 16 }]}>Email invite</Text>
              <Text style={styles.muted}>Send the form to a learner who was not in the room.</Text>
              <TextInput
                style={styles.emailInput}
                value={inviteEmail}
                onChangeText={setInviteEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder="learner@example.com"
                placeholderTextColor={colors.textMuted}
              />
              <Pressable style={styles.primary} onPress={() => void sendInvite()} disabled={inviting || !inviteEmail.trim()}>
                <Text style={styles.primaryText}>{inviting ? "Sending…" : "Send invite"}</Text>
              </Pressable>
            </>
          ) : null}
        </View>

        {form.status !== "closed" ? (
          <View style={styles.card}>
            <Text style={styles.section}>Kiosk mode</Text>
            <Text style={styles.muted}>Use one device at the end of the session. It resets for the next learner.</Text>
            <Pressable
              style={styles.outline}
              onPress={() => {
                setKioskLoading(true);
                setKioskOpen(true);
              }}
              disabled={!shareUrl}
            >
              <Text style={styles.outlineText}>Launch kiosk</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.section}>Scan to start</Text>
          {qrImageUrl ? (
            <View style={styles.qrPad}>
              <Image source={{ uri: qrImageUrl }} style={styles.qr} />
            </View>
          ) : null}
          <Text style={styles.muted}>Display this at the end of the teaching session.</Text>
          <Pressable style={styles.outline} onPress={() => void shareQrCode()} disabled={savingQr || !shareUrl}>
            <Text style={styles.outlineText}>{savingQr ? "Preparing QR…" : "Share QR code"}</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.section}>Progress</Text>
          <Text style={styles.score}>{analytics.totalResponses} {analytics.totalResponses === 1 ? "response" : "responses"}</Text>
          <Text style={styles.muted}>Results appear after the first learner submits. Close the form when the session is finished.</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.section}>Optional written questions</Text>
          <Text style={styles.muted}>Add a question to include it, or remove it to leave it off the learner form.</Text>
          {included.map((question) => (
            <View key={question.id} style={styles.row}>
              <Text style={styles.body}>{question.text}</Text>
              <Pressable onPress={() => void saveOptional(optionalIds.filter((item) => item !== question.id))}>
                <Ionicons name="trash-outline" size={18} color={colors.danger} />
              </Pressable>
            </View>
          ))}
          {available.map((question) => (
            <Pressable key={question.id} style={styles.addBtn} onPress={() => void saveOptional([...optionalIds, question.id])}>
              <Ionicons name="add" size={16} color={colors.primary} />
              <Text style={styles.addText}>{question.text}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.section}>Custom questions</Text>
          <Text style={styles.muted}>Add up to 2 optional questions for this session.</Text>
          {customQuestions.map((question, index) => (
            <View key={index} style={styles.row}>
              <TextInput
                style={[styles.emailInput, { flex: 1 }]}
                value={question}
                editable={form.status !== "closed"}
                onChangeText={(value) => {
                  const next = [...customQuestions];
                  next[index] = value;
                  setCustomQuestions(next);
                }}
                onBlur={() => void saveCustom(customQuestions)}
                placeholder="e.g. Which case should we cover next time?"
                placeholderTextColor={colors.textMuted}
              />
              {form.status !== "closed" ? (
                <Pressable onPress={() => void saveCustom(customQuestions.filter((_, itemIndex) => itemIndex !== index))}>
                  <Ionicons name="trash-outline" size={18} color={colors.danger} />
                </Pressable>
              ) : null}
            </View>
          ))}
          {customQuestions.length < 2 && form.status !== "closed" ? (
            <Pressable style={styles.addBtn} onPress={() => setCustomQuestions([...customQuestions, ""])}>
              <Ionicons name="add" size={16} color={colors.primary} />
              <Text style={styles.addText}>Add question</Text>
            </Pressable>
          ) : null}
        </View>

        <Text style={styles.heading}>Results and reflection</Text>
        {analytics.totalResponses === 0 ? (
          <View style={styles.card}>
            <Text style={styles.muted}>Waiting for learner feedback. Aggregated results appear after the first response.</Text>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.score}>{analytics.averageScore}/5 · {analytics.totalResponses} learners</Text>
              <Text style={styles.muted}>Highest rated: {analytics.topArea}</Text>
              <DomainBarChart data={analytics.domainScores} width={chartWidth} />
            </View>
            <View style={styles.card}>
              <Text style={styles.section}>Question scores</Text>
              {analytics.questionScores.map((row) => (
                <View key={row.id} style={styles.scoreRow}>
                  <Text style={styles.body}>{row.name}</Text>
                  <Text style={styles.scoreValue}>{row.score}</Text>
                </View>
              ))}
            </View>
            {analytics.comments.map((group) => (
              <View key={group.id} style={styles.card}>
                <Text style={styles.section}>{group.title}</Text>
                {group.items.map((item, index) => (
                  <Text key={index} style={styles.comment}>"{item}"</Text>
                ))}
              </View>
            ))}
            {analytics.customFeedback.map((entry) => (
              <View key={entry.question} style={styles.card}>
                <Text style={styles.section}>{entry.question}</Text>
                {entry.answers.map((item, index) => (
                  <Text key={index} style={styles.comment}>"{item}"</Text>
                ))}
              </View>
            ))}
          </>
        )}

        <View style={styles.card}>
          <Text style={styles.section}>Personal reflection</Text>
          <Text style={styles.muted}>Reflect on this feedback, identify areas for improvement, and note any planned changes to your teaching.</Text>
          <TextInput
            style={styles.input}
            multiline
            value={reflection}
            onChangeText={setReflection}
            placeholder="What will you change in your teaching?"
            placeholderTextColor={colors.textMuted}
          />
          <Pressable style={styles.primary} onPress={() => void saveReflection()} disabled={saving}>
            <Text style={styles.primaryText}>{saving ? "Saving…" : "Save reflection"}</Text>
          </Pressable>
          <Pressable style={styles.outline} onPress={() => void downloadPdf()} disabled={exporting || analytics.totalResponses === 0}>
            <Text style={styles.outlineText}>{exporting ? "Preparing PDF…" : "Download PDF"}</Text>
          </Pressable>
          <Pressable style={styles.primary} onPress={() => void saveToPortfolio()} disabled={saving || !reflection.trim()}>
            <Text style={styles.primaryText}>Save to Capture learning</Text>
          </Pressable>
        </View>
      </ScrollView>
      <Modal visible={kioskOpen} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setKioskOpen(false)}>
        <View style={styles.kioskContainer}>
          <WebView
            source={{ uri: `${shareUrl}?kiosk=true` }}
            style={styles.kioskWebview}
            onLoadEnd={() => setKioskLoading(false)}
            javaScriptEnabled
            domStorageEnabled
          />
          {kioskLoading ? (
            <View style={[styles.kioskLoadingOverlay, { backgroundColor: colors.background }]}>
              <ActivityIndicator color={colors.primary} size="large" />
            </View>
          ) : null}
          <Pressable style={styles.kioskExitBtn} onPress={() => setKioskOpen(false)}>
            <Text style={styles.primaryText}>Exit kiosk</Text>
          </Pressable>
        </View>
      </Modal>
    </>
  );
};

const makeStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.md, paddingBottom: 40 },
    center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
    title: { fontFamily: fonts.bold, fontSize: 24, color: colors.text, marginBottom: 4 },
    heading: { fontFamily: fonts.bold, fontSize: 18, color: colors.text, marginTop: spacing.md, marginBottom: 4 },
    section: { fontFamily: fonts.bold, fontSize: 16, color: colors.text, marginBottom: 8 },
    body: { flex: 1, fontFamily: fonts.regular, color: colors.text, fontSize: 14, lineHeight: 20 },
    muted: { fontFamily: fonts.regular, color: colors.textMuted, marginBottom: 8 },
    link: { color: colors.primary, fontFamily: fonts.bold, marginTop: 8 },
    badge: { color: colors.primary, fontFamily: fonts.bold, marginVertical: 8 },
    card: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: radii.lg,
      padding: spacing.md,
      marginTop: spacing.sm,
    },
    primary: {
      backgroundColor: colors.primary,
      borderRadius: radii.sm,
      paddingVertical: 12,
      alignItems: "center",
      marginTop: 10,
    },
    primaryText: { color: "#fff", fontFamily: fonts.bold },
    outline: {
      borderWidth: 1,
      borderColor: colors.primary,
      borderRadius: radii.sm,
      paddingVertical: 12,
      alignItems: "center",
      marginTop: 10,
    },
    outlineText: { color: colors.primary, fontFamily: fonts.bold },
    qrPad: { backgroundColor: "#fff", padding: 8, borderRadius: 8, alignSelf: "center", marginVertical: 12 },
    qr: { width: 160, height: 160 },
    row: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginBottom: 10 },
    addBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: colors.border,
      borderRadius: radii.sm,
      padding: 10,
      marginBottom: 8,
    },
    addText: { flex: 1, color: colors.primary, fontFamily: fonts.semiBold, fontSize: 13 },
    score: { fontFamily: fonts.bold, color: colors.primary, marginBottom: 8 },
    scoreRow: { flexDirection: "row", gap: 12, marginBottom: 8 },
    scoreValue: { color: colors.primary, fontFamily: fonts.bold },
    comment: { color: colors.text, backgroundColor: colors.background, padding: 8, borderRadius: 8, marginBottom: 6 },
    input: {
      minHeight: 120,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.sm,
      padding: 12,
      color: colors.text,
      backgroundColor: colors.background,
      textAlignVertical: "top",
      fontFamily: fonts.regular,
    },
    emailInput: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.sm,
      padding: 12,
      color: colors.text,
      backgroundColor: colors.background,
      fontFamily: fonts.regular,
    },
    kioskContainer: { flex: 1, backgroundColor: colors.background },
    kioskWebview: { flex: 1 },
    kioskLoadingOverlay: {
      ...StyleSheet.absoluteFillObject,
      alignItems: "center",
      justifyContent: "center",
    },
    kioskExitBtn: {
      position: "absolute",
      right: 16,
      bottom: 24,
      backgroundColor: colors.primary,
      borderRadius: radii.sm,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
  });

export default TeachingDetailScreen;
