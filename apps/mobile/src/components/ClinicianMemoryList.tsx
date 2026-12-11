import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Pressable, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { CORRECTION_PROMOTION_COUNT, MEMORY_FIELD_HINT, memoryBoxText } from "@umbil/shared";

import {
  dismissCountingSignal,
  listCountingSignals,
  listMyMemories,
  replaceMyMemories,
  type CountingSignal,
} from "@/lib/clinicianMemories";
import { useTheme } from "@/providers/ThemeProvider";
import { radii, spacing } from "@/theme/colors";
import { fonts } from "@/theme/typography";

const messageFrom = (error: unknown): string =>
  error instanceof Error ? error.message : "Something went wrong. Please try again.";

export const ClinicianMemoryList = () => {
  const { colors } = useTheme();
  const [text, setText] = useState("");
  const [signals, setSignals] = useState<CountingSignal[]>([]);
  const [savedCount, setSavedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rows, noticed] = await Promise.all([listMyMemories(), listCountingSignals()]);
      setText(memoryBoxText(rows.map((row) => row.body)));
      setSavedCount(rows.length);
      setSignals(noticed);
    } catch (loadError: unknown) {
      setError(messageFrom(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const save = async () => {
    if (!text.trim() && savedCount > 0) {
      const clear = await new Promise<boolean>((resolve) => {
        Alert.alert("Clear memory?", "Umbil will forget every saved line.", [
          { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
          { text: "Clear", style: "destructive", onPress: () => resolve(true) },
        ]);
      });
      if (!clear) return;
    }
    setSaving(true);
    setError(null);
    try {
      const rows = await replaceMyMemories(text);
      setText(memoryBoxText(rows.map((row) => row.body)));
      setSavedCount(rows.length);
      setSavedMessage("Memory saved.");
      setTimeout(() => setSavedMessage(null), 2500);
    } catch (saveError: unknown) {
      setError(messageFrom(saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: radii.sm,
        borderWidth: 1,
        borderColor: colors.cardBorder,
        padding: spacing.md,
        marginBottom: spacing.md,
      }}
    >
      <Text style={{ fontFamily: fonts.bold, fontSize: 18, color: colors.text, marginBottom: 8 }}>
        What Umbil remembers
      </Text>
      <Text
        style={{
          fontFamily: fonts.regular,
          fontSize: 13,
          color: colors.textMuted,
          lineHeight: 18,
          marginBottom: 12,
        }}
      >
        {MEMORY_FIELD_HINT}
      </Text>

      {loading ? <ActivityIndicator color={colors.primary} /> : null}

      {signals.map((signal) => (
        <View key={signal.id} style={{ paddingVertical: 8 }}>
          <Text style={{ fontFamily: fonts.regular, color: colors.text, lineHeight: 20 }}>
            {signal.body} ({signal.count} of {CORRECTION_PROMOTION_COUNT})
          </Text>
          <Pressable
            onPress={() => {
              void dismissCountingSignal(signal.id)
                .then(() => setSignals((current) => current.filter((item) => item.id !== signal.id)))
                .catch((dismissError: unknown) => setError(messageFrom(dismissError)));
            }}
          >
            <Text style={{ color: colors.textMuted, fontFamily: fonts.semiBold, marginTop: 4 }}>Dismiss</Text>
          </Pressable>
        </View>
      ))}

      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={"I prefer absolute risk figures.\nI prefer shorter referral letters."}
        placeholderTextColor={colors.textMuted}
        multiline
        editable={!loading && !saving}
        style={{
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radii.sm,
          padding: 10,
          minHeight: 140,
          color: colors.text,
          fontFamily: fonts.regular,
          textAlignVertical: "top",
        }}
      />
      <Pressable
        onPress={() => void save()}
        disabled={loading || saving}
        style={{
          backgroundColor: colors.primary,
          borderRadius: radii.sm,
          paddingVertical: 12,
          alignItems: "center",
          marginTop: 10,
          opacity: loading || saving ? 0.6 : 1,
        }}
      >
        {saving ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={{ color: "#fff", fontFamily: fonts.bold }}>Save memory</Text>
        )}
      </Pressable>
      {savedMessage ? (
        <Text style={{ color: colors.primary, fontFamily: fonts.semiBold, marginTop: 12 }}>{savedMessage}</Text>
      ) : null}
      {error ? (
        <Text style={{ color: colors.danger, fontFamily: fonts.regular, marginTop: 12 }}>{error}</Text>
      ) : null}
    </View>
  );
};
