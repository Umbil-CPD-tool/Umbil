import { Ionicons } from "@expo/vector-icons";
import {
  ANSWER_STYLES,
  WORKFLOW_TOOLS,
  type StarterPrompt,
  activeSuggestedAction,
  applySuggestedAction,
  suggestClinicalActions,
  type AnswerStyle,
  type SuggestedActionId,
} from "@umbil/shared";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { getWebsiteOrigin } from "@/lib/api";
import { useDictation } from "@/lib/dictation";
import { getSupabase } from "@/lib/supabase";
import { useTheme } from "@/providers/ThemeProvider";
import { radii, spacing, type ColorPalette } from "@/theme/colors";
import { fonts } from "@/theme/typography";

type AskBarProps = {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  showPromptChips?: boolean;
  onPrompt?: (question: string) => void;
  loading?: boolean;
  answerStyle: AnswerStyle;
  onAnswerStyleChange: (style: AnswerStyle) => void;
  onToolSelect: (toolId: string) => void;
};

export const AskBar = ({
  value,
  onChangeText,
  onSend,
  showPromptChips = false,
  onPrompt,
  loading,
  answerStyle,
  onAnswerStyleChange,
  onToolSelect,
}: AskBarProps) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [toolsOpen, setToolsOpen] = useState(false);
  const [styleOpen, setStyleOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const { isListening, isTranscribing, dictationError, handleMicPress } = useDictation(
    value,
    onChangeText
  );
  const styles = makeStyles(colors);
  const pulseAnim = useRef(new Animated.Value(0)).current;

  const dictationBusy = isListening || isTranscribing;
  const [dailyPrompts, setDailyPrompts] = useState<StarterPrompt[]>([]);

  useEffect(() => {
    if (!showPromptChips) return;
    let cancelled = false;
    void (async () => {
      const { data } = await getSupabase().auth.getSession();
      const token = data.session?.access_token;
      if (!token) return;
      const response = await fetch(`${getWebsiteOrigin()}/api/starters`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) return;
      const body = (await response.json()) as { prompts?: StarterPrompt[] };
      if (!cancelled) setDailyPrompts(Array.isArray(body.prompts) ? body.prompts : []);
    })();
    return () => {
      cancelled = true;
    };
  }, [showPromptChips]);
  const suggestions = useMemo(
    () => (dictationBusy ? [] : suggestClinicalActions(value)),
    [dictationBusy, value]
  );
  const activeAction = useMemo(() => activeSuggestedAction(value), [value]);

  const chooseSuggestion = (id: SuggestedActionId) => {
    onChangeText(applySuggestedAction(value, id));
  };

  useEffect(() => {
    if (!isListening) {
      pulseAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(pulseAnim, {
        toValue: 1,
        duration: 1000,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => {
      loop.stop();
      pulseAnim.setValue(0);
    };
  }, [isListening, pulseAnim]);

  const pulseScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.9],
  });
  const pulseOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.55, 0],
  });

  return (
    <View>
      {suggestions.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="always"
          style={styles.suggestionsScroll}
          contentContainerStyle={styles.suggestions}
        >
          {suggestions.map((action) => {
            const selected = activeAction === action.id;
            return (
              <Pressable
                key={action.id}
                style={[styles.suggestion, selected && styles.suggestionActive]}
                onPress={() => chooseSuggestion(action.id)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={action.label}
              >
                <Text style={[styles.suggestionLabel, selected && styles.suggestionLabelActive]}>
                  {action.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    <View
      style={[
        styles.bar,
        focused && styles.barFocused,
        isListening && styles.barListening,
        isTranscribing && styles.barTranscribing,
      ]}
    >
      <TextInput
        style={styles.textarea}
        placeholder={
          isListening
            ? "Listening…"
            : isTranscribing
              ? "Transcribing…"
              : "Ask Umbil anything..."
        }
        placeholderTextColor={colors.textMuted}
        value={value}
        onChangeText={onChangeText}
        multiline
        editable={!loading && !isTranscribing && !isListening}
        underlineColorAndroid="transparent"
        blurOnSubmit={false}
        showSoftInputOnFocus={true}
        onFocus={() => {
          if (Platform.OS === "android") return;
          setFocused(true);
        }}
        onBlur={() => {
          if (Platform.OS === "android") return;
          setFocused(false);
        }}
      />

      {dictationError && (
        <Text style={styles.dictationError}>{dictationError}</Text>
      )}

      <View style={styles.actions}>
        <Pressable
          style={styles.toolsBtn}
          onPress={() => setToolsOpen(true)}
          accessibilityLabel="Medical Tools"
        >
          <Text style={styles.toolsEmoji}>✨</Text>
          <Text style={styles.toolsLabel}>Tools</Text>
        </Pressable>

        <View style={styles.rightActions}>
          {isListening && <Text style={styles.dictationStatusListening}>Listening</Text>}
          {isTranscribing && <Text style={styles.dictationStatusTranscribing}>Transcribing</Text>}
          <Pressable
            style={styles.styleBtn}
            onPress={() => setStyleOpen(true)}
            accessibilityLabel="Change answer style"
          >
            <Text style={styles.styleLabel}>
              {ANSWER_STYLES.find((style) => style.id === answerStyle)?.label ?? answerStyle}
            </Text>
            <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
          </Pressable>

          <Pressable
            style={[
              styles.iconBtn,
              isListening && styles.iconBtnListening,
              isTranscribing && styles.iconBtnTranscribing,
            ]}
            onPress={handleMicPress}
            disabled={loading || isTranscribing}
            accessibilityLabel={
              isListening ? "Stop dictation" : isTranscribing ? "Transcribing" : "Start dictation"
            }
          >
            {isListening && (
              <Animated.View
                style={[
                  styles.micPing,
                  {
                    opacity: pulseOpacity,
                    transform: [{ scale: pulseScale }],
                  },
                ]}
              />
            )}
            {isTranscribing ? (
              <ActivityIndicator color={colors.primary} size="small" />
            ) : (
              <Ionicons
                name={isListening ? "stop" : "mic-outline"}
                size={20}
                color={isListening ? colors.danger : colors.textMuted}
              />
            )}
          </Pressable>

          <Pressable
            style={[
              styles.sendBtn,
              (!value.trim() || loading || dictationBusy) && styles.sendDisabled,
            ]}
            onPress={onSend}
            disabled={!value.trim() || loading || dictationBusy}
            accessibilityLabel="Send"
          >
            {loading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Ionicons name="send" size={18} color="#fff" />
            )}
          </Pressable>
        </View>
      </View>

      {showPromptChips && !value.trim() && suggestions.length === 0 && dailyPrompts.length > 0 && (
        <View style={styles.starterList}>
          {dailyPrompts.map((prompt) => (
            <Pressable
              key={prompt.question}
              onPress={() => onPrompt?.(prompt.question)}
              accessibilityRole="button"
              accessibilityLabel={prompt.question}
            >
              <Text style={styles.starterText}>{prompt.question}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <Modal visible={toolsOpen} transparent animationType="fade">
        <Pressable
          style={[
            styles.overlay,
            { paddingBottom: Math.max(insets.bottom, spacing.lg) },
          ]}
          onPress={() => setToolsOpen(false)}
        >
          <View style={styles.menu}>
            <Text style={styles.menuTitle}>Medical Tools</Text>
            {WORKFLOW_TOOLS.map((tool) => (
              <Pressable
                key={tool.id}
                style={styles.menuItem}
                onPress={() => {
                  setToolsOpen(false);
                  onToolSelect(tool.id);
                }}
              >
                <Text style={styles.menuItemText}>{tool.label}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>

      <Modal visible={styleOpen} transparent animationType="fade">
        <Pressable
          style={[
            styles.overlay,
            { paddingBottom: Math.max(insets.bottom, spacing.lg) },
          ]}
          onPress={() => setStyleOpen(false)}
        >
          <View style={styles.menu}>
            <Text style={styles.menuTitle}>Answer style</Text>
            {ANSWER_STYLES.map((style) => (
              <Pressable
                key={style.id}
                style={[
                  styles.menuItem,
                  answerStyle === style.id && styles.menuItemActive,
                ]}
                onPress={() => {
                  onAnswerStyleChange(style.id);
                  setStyleOpen(false);
                }}
              >
                <Text
                  style={[
                    styles.menuItemStrong,
                    answerStyle === style.id && styles.menuItemStrongActive,
                  ]}
                >
                  {style.label}
                </Text>
                <Text style={styles.menuItemDesc}>
                  {style.description}
                </Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </View>
    </View>
  );
};

const makeStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    bar: {
      backgroundColor: colors.surface,
      borderRadius: radii.sm,
      borderWidth: 1,
      borderColor: "rgba(31, 184, 205, 0.3)",
      paddingHorizontal: spacing.md,
      paddingVertical: 12,
    },
    barFocused: {
      borderColor: colors.primary,
    },
    barListening: {
      borderColor: "rgba(220, 38, 38, 0.45)",
    },
    barTranscribing: {
      borderColor: colors.primary,
    },
    suggestionsScroll: {
      marginBottom: spacing.sm,
      flexGrow: 0,
    },
    suggestions: {
      gap: 6,
    },
    starterList: {
      marginTop: spacing.sm,
      gap: 4,
      alignItems: "flex-start",
    },
    starterText: {
      color: colors.textMuted,
      opacity: 0.75,
      fontFamily: fonts.regular,
      fontSize: 14,
      textAlign: "left",
      paddingVertical: 4,
    },
    suggestion: {
      borderWidth: 1,
      borderColor: "rgba(31, 184, 205, 0.45)",
      backgroundColor: colors.primaryMuted,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 6,
      minHeight: 32,
      justifyContent: "center",
    },
    suggestionActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    suggestionLabel: {
      fontFamily: fonts.semiBold,
      fontSize: 12,
      color: colors.text,
    },
    suggestionLabelActive: {
      color: colors.surface,
    },
    textarea: {
      minHeight: 28,
      maxHeight: 160,
      fontFamily: fonts.regular,
      fontSize: 16,
      lineHeight: 22,
      color: colors.text,
      textAlignVertical: "top",
      padding: 0,
      marginBottom: spacing.sm,
      // Suppress RN Web's default black focus outline; `barFocused` above
      // already provides a colored focus affordance. No-op on native.
      outlineWidth: 0,
    },
    actions: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    toolsBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: colors.hoverBg,
      borderRadius: radii.sm,
      paddingHorizontal: 10,
      paddingVertical: 8,
      minHeight: 44,
    },
    toolsEmoji: { fontSize: 16 },
    toolsLabel: {
      fontFamily: fonts.semiBold,
      fontSize: 14,
      color: colors.text,
    },
    rightActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    styleBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: radii.sm,
      minHeight: 44,
    },
    styleLabel: {
      fontFamily: fonts.semiBold,
      fontSize: 14,
      color: colors.textMuted,
    },
    iconBtn: {
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radii.sm,
      position: "relative",
    },
    iconBtnListening: {
      backgroundColor: colors.dangerMuted,
    },
    iconBtnTranscribing: {
      backgroundColor: colors.primaryMuted,
    },
    micPing: {
      position: "absolute",
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.danger,
    },
    dictationStatusListening: {
      fontFamily: fonts.semiBold,
      fontSize: 12,
      color: colors.danger,
    },
    dictationStatusTranscribing: {
      fontFamily: fonts.semiBold,
      fontSize: 12,
      color: colors.primary,
    },
    dictationError: {
      fontFamily: fonts.medium,
      fontSize: 12,
      color: colors.danger,
      marginBottom: spacing.sm,
    },
    sendBtn: {
      width: 44,
      height: 44,
      borderRadius: radii.sm,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    sendDisabled: { opacity: 0.4 },
    overlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.35)",
      justifyContent: "flex-end",
      padding: spacing.lg,
    },
    menu: {
      backgroundColor: colors.surface,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.sm,
    },
    menuTitle: {
      fontFamily: fonts.bold,
      fontSize: 12,
      color: colors.textMuted,
      textTransform: "uppercase",
      letterSpacing: 0.4,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    menuItem: {
      minHeight: 44,
      justifyContent: "center",
      paddingVertical: 12,
      paddingHorizontal: 12,
      borderRadius: 4,
    },
    menuItemActive: {
      backgroundColor: colors.hoverBg,
    },
    menuItemText: {
      fontFamily: fonts.medium,
      fontSize: 15,
      color: colors.text,
    },
    menuItemStrong: {
      fontFamily: fonts.semiBold,
      fontSize: 15,
      color: colors.text,
    },
    menuItemStrongActive: {
      color: colors.primary,
    },
    menuItemDesc: {
      marginTop: 2,
      fontFamily: fonts.regular,
      fontSize: 12,
      color: colors.textMuted,
    },
  });
