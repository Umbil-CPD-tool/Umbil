import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import type { ChatSearchHit } from "@umbil/shared";

import { findChatHistory } from "@/lib/store/chat";
import { useTheme } from "@/providers/ThemeProvider";
import { radii, spacing } from "@/theme/colors";
import { fonts } from "@/theme/typography";

const formatChatDate = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

type ChatHistorySearchProps = {
  open: boolean;
  onClose: () => void;
  onOpenChat: (conversationId: string) => void;
};

export const ChatHistorySearch = ({ open, onClose, onOpenChat }: ChatHistorySearchProps) => {
  const { colors } = useTheme();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<ChatSearchHit[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setHits([]);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handle = setTimeout(() => {
      const trimmed = query.trim();
      if (trimmed.length < 2) {
        setHits([]);
        setSearching(false);
        return;
      }
      setSearching(true);
      void findChatHistory(trimmed)
        .then(setHits)
        .finally(() => setSearching(false));
    }, 250);
    return () => clearTimeout(handle);
  }, [open, query]);

  return (
    <Modal visible={open} animationType="fade" transparent onRequestClose={onClose}>
      <Pressable
        onPress={onClose}
        style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "flex-start", padding: spacing.md, paddingTop: 80 }}
      >
        <Pressable
          onPress={() => undefined}
          style={{
            backgroundColor: colors.surface,
            borderRadius: radii.sm,
            borderWidth: 1,
            borderColor: colors.cardBorder,
            padding: spacing.md,
            maxHeight: "80%",
          }}
        >
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexShrink: 0 }}>
            <Text style={{ fontFamily: fonts.bold, fontSize: 18, color: colors.text }}>Search chats</Text>
            <Pressable onPress={onClose} accessibilityLabel="Close search">
              <Text style={{ color: colors.text, fontSize: 22 }}>×</Text>
            </Pressable>
          </View>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search by word, for example editorial"
            placeholderTextColor={colors.textMuted}
            autoFocus
            style={{
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: radii.sm,
              padding: 10,
              color: colors.text,
              fontFamily: fonts.regular,
            }}
          />
          <ScrollView style={{ marginTop: 12 }} keyboardShouldPersistTaps="handled">
            {searching ? <ActivityIndicator color={colors.primary} /> : null}
            {!searching && query.trim().length >= 2 && hits.length === 0 ? (
              <Text style={{ color: colors.textMuted, fontFamily: fonts.regular }}>No chats match those words.</Text>
            ) : null}
            {!searching && query.trim().length < 2 ? (
              <Text style={{ color: colors.textMuted, fontFamily: fonts.regular }}>Type at least two letters.</Text>
            ) : null}
            {hits.map((hit) => (
              <Pressable
                key={hit.conversationId}
                onPress={() => onOpenChat(hit.conversationId)}
                style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}
              >
                <Text style={{ color: colors.text, fontFamily: fonts.semiBold }} numberOfLines={2}>{hit.title}</Text>
                <Text style={{ color: colors.textMuted, fontFamily: fonts.regular, fontSize: 12, marginTop: 2 }}>
                  {formatChatDate(hit.matchedAt)}
                </Text>
                <Text style={{ color: colors.textMuted, fontFamily: fonts.regular, marginTop: 4 }} numberOfLines={3}>
                  {hit.snippet}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
};
