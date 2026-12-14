import React, { useEffect } from "react";
import { ActivityIndicator, FlatList, Pressable, SafeAreaView, StyleSheet, Text, View } from "react-native";
import {
  AudioSession,
  LiveKitRoom,
  VideoTrack,
  isTrackReference,
  useTracks,
  type TrackReferenceOrPlaceholder,
} from "@livekit/react-native";
import { Track } from "livekit-client";
import type { CallCredentials } from "../lib/calls";

type Props = {
  credentials: CallCredentials;
  onEnd: () => void;
};

export default function CallRoomScreen({ credentials, onEnd }: Props) {
  useEffect(() => {
    let mounted = true;
    AudioSession.startAudioSession().catch((error) => console.warn("Could not start call audio:", error));
    return () => {
      mounted = false;
      AudioSession.stopAudioSession().catch((error) => console.warn("Could not stop call audio:", error));
    };
  }, []);

  return (
    <SafeAreaView style={styles.safe}>
      <LiveKitRoom
        serverUrl={credentials.serverUrl}
        token={credentials.token}
        connect={true}
        audio={true}
        video={credentials.video}
        options={{ adaptiveStream: { pixelDensity: "screen" } }}
        onDisconnected={onEnd}
      >
        <View style={styles.header}>
          <Text style={styles.heading}>{credentials.video ? "Video call" : "Voice call"}</Text>
          <Text style={styles.subheading}>Sampark · Connected to call room</Text>
        </View>
        {credentials.video ? <CallVideoGrid /> : (
          <View style={styles.voicePanel}>
            <View style={styles.avatar}><Text style={styles.avatarText}>S</Text></View>
            <Text style={styles.voiceTitle}>Sampark voice call</Text>
            <Text style={styles.voiceHint}>Your microphone is on when the call connects.</Text>
          </View>
        )}
        <View style={styles.footer}>
          <Pressable onPress={onEnd} style={styles.endButton}>
            <Text style={styles.endButtonText}>End call</Text>
          </Pressable>
        </View>
      </LiveKitRoom>
    </SafeAreaView>
  );
}

function CallVideoGrid() {
  const tracks = useTracks([Track.Source.Camera]);
  const renderTrack = ({ item }: { item: TrackReferenceOrPlaceholder }) => (
    <View style={styles.videoTile}>
      {isTrackReference(item)
        ? <VideoTrack trackRef={item} style={styles.video} />
        : <View style={styles.videoPlaceholder}><ActivityIndicator color="#FFFFFF" /><Text style={styles.placeholderText}>Waiting for camera…</Text></View>}
    </View>
  );
  return (
    <FlatList
      style={styles.grid}
      data={tracks}
      renderItem={renderTrack}
      keyExtractor={(item, index) => isTrackReference(item) ? item.participant.identity + "-" + item.source : "camera-" + index}
      ListEmptyComponent={<View style={styles.videoPlaceholder}><Text style={styles.placeholderText}>Waiting for the other participant…</Text></View>}
    />
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#10251F" },
  header: { padding: 22, alignItems: "center" },
  heading: { color: "#FFFFFF", fontSize: 22, fontWeight: "800" },
  subheading: { color: "#B7CEC5", marginTop: 6, fontSize: 13 },
  voicePanel: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  avatar: { width: 108, height: 108, borderRadius: 36, backgroundColor: "#DDF3E6", alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#1D6B58", fontSize: 52, fontWeight: "800" },
  voiceTitle: { color: "#FFFFFF", fontSize: 19, fontWeight: "700", marginTop: 22 },
  voiceHint: { color: "#B7CEC5", textAlign: "center", marginTop: 8 },
  grid: { flex: 1, paddingHorizontal: 12 },
  videoTile: { height: 260, marginVertical: 6, overflow: "hidden", borderRadius: 16, backgroundColor: "#263D35" },
  video: { flex: 1 },
  videoPlaceholder: { flex: 1, minHeight: 220, alignItems: "center", justifyContent: "center", backgroundColor: "#263D35", borderRadius: 16 },
  placeholderText: { color: "#FFFFFF", marginTop: 10 },
  footer: { padding: 22, alignItems: "center" },
  endButton: { minWidth: 150, paddingVertical: 15, paddingHorizontal: 30, borderRadius: 28, backgroundColor: "#D84343", alignItems: "center" },
  endButtonText: { color: "#FFFFFF", fontWeight: "800", fontSize: 16 },
});
