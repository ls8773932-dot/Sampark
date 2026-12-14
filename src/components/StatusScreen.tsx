import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { loadStatuses, publishMediaStatus, publishStatus, type StatusUpdate } from "../lib/status";
import { supabase } from "../lib/supabase";
import { translate, type LanguageCode } from "../lib/i18n";

export default function StatusScreen({ userId, displayName, language = "en" }: { userId: string; displayName: string; language?: LanguageCode }) {
  const t = (key: Parameters<typeof translate>[1]) => translate(language, key);
  const [statuses, setStatuses] = useState<StatusUpdate[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const result = await loadStatuses();
      if (result.error) Alert.alert(t("recentUpdates"), result.error.message);
      else setStatuses(result.data);
    } catch (error) {
      Alert.alert(t("recentUpdates"), error instanceof Error ? error.message : "Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const channel = supabase
      .channel("sampark-status-feed")
      .on("postgres_changes", { event: "*", schema: "public", table: "status_updates" }, () => { void refresh(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [refresh]);

  async function post() {
    if (!draft.trim() || posting) return;
    setPosting(true);
    try {
      const result = await publishStatus(userId, draft);
      if (result.error) Alert.alert(t("postText"), result.error.message);
      else { setDraft(""); await refresh(); }
    } catch (error) {
      Alert.alert(t("postText"), error instanceof Error ? error.message : "Please try again.");
    } finally {
      setPosting(false);
    }
  }

  async function pickMedia() {
    if (posting) return;
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(t("photoVideo"), "Allow photo library access to share a status.");
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images", "videos"],
        allowsEditing: false,
        quality: 0.85,
        videoMaxDuration: 60
      });
      if (picked.canceled || !picked.assets[0]) return;
      const asset = picked.assets[0];
      if (asset.type === "video" && typeof asset.duration === "number" && asset.duration > 60_000) {
        Alert.alert(t("photoVideo"), t("videoTooLong"));
        return;
      }
      const mimeType = asset.mimeType || (asset.type === "video" ? "video/mp4" : "image/jpeg");
      setPosting(true);
      const result = await publishMediaStatus(userId, {
        uri: asset.uri,
        name: asset.fileName || (asset.type === "video" ? "status-video.mp4" : "status-photo.jpg"),
        mimeType,
        size: asset.fileSize || 0
      });
      if (result.error) Alert.alert(t("photoVideo"), result.error.message);
      else await refresh();
    } catch (error) {
      Alert.alert(t("photoVideo"), error instanceof Error ? error.message : "Please try again.");
    } finally {
      setPosting(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.headingRow}>
        <View><Text style={styles.heading}>{t("updates")}</Text><Text style={styles.subheading}>{t("statusExpiry")}</Text></View>
        <Pressable onPress={() => void refresh()}><Text style={styles.refresh}>{t("refresh")}</Text></Pressable>
      </View>
      <View style={styles.composer}>
        <Text style={styles.composerTitle}>{t("myStatus")} · {displayName}</Text>
        <TextInput value={draft} onChangeText={setDraft} placeholder={t("statusPlaceholder")} placeholderTextColor="#8A94A6" multiline maxLength={500} style={styles.input} />
        <View style={styles.composerFooter}>
          <Text style={styles.counter}>{draft.length}/500</Text>
          <View style={styles.actions}>
            <Pressable disabled={posting} onPress={() => void pickMedia()} style={[styles.mediaButton, posting && styles.disabled]}>
              <Text style={styles.mediaText}>{t("photoVideo")}</Text>
            </Pressable>
            <Pressable disabled={!draft.trim() || posting} onPress={() => void post()} style={[styles.postButton, (!draft.trim() || posting) && styles.disabled]}>
              {posting ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.postText}>{t("postText")}</Text>}
            </Pressable>
          </View>
        </View>
        <Text style={styles.hint}>{t("mediaLimit")}</Text>
      </View>
      <Text style={styles.section}>{t("recentUpdates")}</Text>
      {loading ? <ActivityIndicator color="#1D6B58" style={{ marginTop: 28 }} /> : (
        <ScrollView contentContainerStyle={styles.list}>
          {statuses.map((status) => (
            <View key={status.id} style={styles.statusCard}>
              <View style={styles.avatar}><Text style={styles.avatarText}>{status.display_name.charAt(0).toUpperCase()}</Text></View>
              <View style={styles.copy}>
                <Text style={styles.name}>{status.display_name}{status.author_id === userId ? " · " + t("you") : ""}</Text>
                <Text style={styles.date}>{new Date(status.created_at).toLocaleString()}</Text>
                {status.content ? <Text style={styles.content}>{status.content}</Text> : null}
                {status.media_url && status.media_mime_type?.startsWith("image/") ? (
                  <Image source={{ uri: status.media_url }} style={styles.mediaPreview} resizeMode="cover" />
                ) : null}
                {status.media_url && status.media_mime_type?.startsWith("video/") ? (
                  <Pressable style={styles.videoButton} onPress={() => void Linking.openURL(status.media_url!)}>
                    <Text style={styles.videoText}>{t("openVideo")}</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ))}
          {statuses.length === 0 ? <Text style={styles.empty}>{t("statusEmpty")}</Text> : null}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F7F8FC", paddingHorizontal: 18, paddingTop: 18 },
  headingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 18 },
  heading: { color: "#1D2A3B", fontSize: 24, fontWeight: "800" },
  subheading: { color: "#7C8798", fontSize: 12, marginTop: 4 },
  refresh: { color: "#1D6B58", fontWeight: "800", padding: 8 },
  composer: { backgroundColor: "#FFFFFF", borderRadius: 18, padding: 16, borderWidth: 1, borderColor: "#E6EAF0" },
  composerTitle: { color: "#1D2A3B", fontSize: 14, fontWeight: "800", marginBottom: 10 },
  input: { minHeight: 86, color: "#1D2A3B", fontSize: 15, textAlignVertical: "top", padding: 12, backgroundColor: "#F7F8FC", borderRadius: 12 },
  composerFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12 },
  counter: { color: "#8A94A6", fontSize: 12 },
  actions: { flexDirection: "row", alignItems: "center", gap: 8 },
  mediaButton: { backgroundColor: "#E7F2EE", paddingHorizontal: 12, paddingVertical: 11, borderRadius: 12 },
  mediaText: { color: "#1D6B58", fontWeight: "800", fontSize: 12 },
  postButton: { backgroundColor: "#1D6B58", paddingHorizontal: 14, paddingVertical: 11, borderRadius: 12, minWidth: 90, alignItems: "center" },
  postText: { color: "#FFFFFF", fontWeight: "800", fontSize: 12 },
  disabled: { opacity: 0.45 },
  hint: { color: "#8A94A6", fontSize: 10, marginTop: 9 },
  section: { color: "#1D2A3B", fontSize: 16, fontWeight: "800", marginTop: 24, marginBottom: 10 },
  list: { paddingBottom: 24 },
  statusCard: { flexDirection: "row", backgroundColor: "#FFFFFF", borderRadius: 16, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: "#E9EDF2" },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: "#DDF3E6", alignItems: "center", justifyContent: "center", marginRight: 12 },
  avatarText: { color: "#1D6B58", fontSize: 17, fontWeight: "800" },
  copy: { flex: 1 },
  name: { color: "#1D2A3B", fontWeight: "800", fontSize: 14 },
  date: { color: "#8A94A6", fontSize: 11, marginTop: 3 },
  content: { color: "#39475A", fontSize: 15, lineHeight: 22, marginTop: 10 },
  mediaPreview: { width: "100%", height: 220, borderRadius: 12, marginTop: 10, backgroundColor: "#E9EDF2" },
  videoButton: { marginTop: 10, backgroundColor: "#E7F2EE", borderRadius: 12, padding: 14 },
  videoText: { color: "#1D6B58", fontWeight: "800" },
  empty: { color: "#7C8798", textAlign: "center", marginTop: 24, lineHeight: 21 }
});
