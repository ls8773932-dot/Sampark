import React, { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, SafeAreaView, StyleSheet, Text, View } from "react-native";
import {
  AudioSession,
  LiveKitRoom,
  VideoTrack,
  isTrackReference,
  useTracks,
  type TrackReferenceOrPlaceholder,
} from "@livekit/react-native";
import { Room, Track } from "livekit-client";
import type { CallCredentials } from "../lib/calls";
import { translate, type LanguageCode } from "../lib/i18n";

type Props = {
  credentials: CallCredentials;
  language: LanguageCode;
  onEnd: () => void;
  onConnected?: () => void;
  systemMuted?: boolean;
};

export default function CallRoomScreen({ credentials, language, onEnd, onConnected, systemMuted }: Props) {
  const [room] = useState(() => new Room({ adaptiveStream: { pixelDensity: "screen" } }));
  const [microphoneEnabled, setMicrophoneEnabled] = useState(true);
  const [cameraEnabled, setCameraEnabled] = useState(credentials.video);
  const [speakerEnabled, setSpeakerEnabled] = useState(true);
  const [controlBusy, setControlBusy] = useState(false);

  useEffect(() => {
    if (systemMuted === undefined || systemMuted === microphoneEnabled) return;
    room.localParticipant.setMicrophoneEnabled(!systemMuted)
      .then(() => setMicrophoneEnabled(!systemMuted))
      .catch((error) => console.warn("Could not apply system mute action:", error));
  }, [room, systemMuted, microphoneEnabled]);

  useEffect(() => {
    AudioSession.startAudioSession().catch((error) => console.warn("Could not start call audio:", error));
    return () => {
      AudioSession.stopAudioSession().catch((error) => console.warn("Could not stop call audio:", error));
    };
  }, []);

  return (
    <SafeAreaView style={styles.safe}>
      <LiveKitRoom
        serverUrl={credentials.serverUrl}
        token={credentials.token}
        connect={true}
        onConnected={onConnected}
        audio={true}
        video={credentials.video}
        room={room}
        onDisconnected={onEnd}
      >
        <View style={styles.header}>
          <Text style={styles.heading}>{translate(language, credentials.video ? "videoCall" : "voiceCall")}</Text>
          <Text style={styles.subheading}>{translate(language, "connectedRoom")}</Text>
        </View>
        {credentials.video ? <CallVideoGrid language={language} /> : (
          <View style={styles.voicePanel}>
            <View style={styles.avatar}><Text style={styles.avatarText}>S</Text></View>
            <Text style={styles.voiceTitle}>{translate(language, "samparkVoiceCall")}</Text>
            <Text style={styles.voiceHint}>{translate(language, "micOnHint")}</Text>
          </View>
        )}
        <View style={styles.footer}>
          <View style={styles.controlRow}>
            <Pressable
              disabled={controlBusy}
              onPress={async () => {
                setControlBusy(true);
                try {
                  await room.localParticipant.setMicrophoneEnabled(!microphoneEnabled);
                  setMicrophoneEnabled(!microphoneEnabled);
                } catch (error) {
                  console.warn("Could not change microphone state:", error);
                } finally {
                  setControlBusy(false);
                }
              }}
              style={[styles.controlButton, !microphoneEnabled && styles.controlButtonActive]}
            >
              <Text style={styles.controlIcon}>{microphoneEnabled ? "🎙" : "🔇"}</Text>
              <Text style={styles.controlLabel}>{translate(language, microphoneEnabled ? "mute" : "unmute")}</Text>
            </Pressable>
            {credentials.video ? <Pressable
              disabled={controlBusy}
              onPress={async () => {
                setControlBusy(true);
                try {
                  await room.localParticipant.setCameraEnabled(!cameraEnabled);
                  setCameraEnabled(!cameraEnabled);
                } catch (error) {
                  console.warn("Could not change camera state:", error);
                } finally {
                  setControlBusy(false);
                }
              }}
              style={[styles.controlButton, !cameraEnabled && styles.controlButtonActive]}
            >
              <Text style={styles.controlIcon}>{cameraEnabled ? "▣" : "▢"}</Text>
              <Text style={styles.controlLabel}>{translate(language, cameraEnabled ? "cameraOn" : "cameraOff")}</Text>
            </Pressable> : null}
            <Pressable
              disabled={controlBusy}
              onPress={async () => {
                setControlBusy(true);
                try {
                  const outputs = await AudioSession.getAudioOutputs();
                  const target = speakerEnabled
                    ? (outputs.includes("earpiece") ? "earpiece" : "default")
                    : (outputs.includes("speaker") ? "speaker" : "force_speaker");
                  if (outputs.includes(target)) {
                    await AudioSession.selectAudioOutput(target);
                    setSpeakerEnabled(!speakerEnabled);
                  } else {
                    await AudioSession.showAudioRoutePicker();
                  }
                } catch (error) {
                  console.warn("Could not change audio output:", error);
                } finally {
                  setControlBusy(false);
                }
              }}
              style={[styles.controlButton, !speakerEnabled && styles.controlButtonActive]}
            >
              <Text style={styles.controlIcon}>{speakerEnabled ? "🔊" : "📞"}</Text>
              <Text style={styles.controlLabel}>{translate(language, speakerEnabled ? "speaker" : "earpiece")}</Text>
            </Pressable>
          </View>
          <Pressable onPress={onEnd} style={styles.endButton}>
            <Text style={styles.endButtonText}>{translate(language, "endCall")}</Text>
          </Pressable>
        </View>
      </LiveKitRoom>
    </SafeAreaView>
  );
}

function CallVideoGrid({ language }: { language: LanguageCode }) {
  const tracks = useTracks([Track.Source.Camera]);
  const renderTrack = ({ item }: { item: TrackReferenceOrPlaceholder }) => (
    <View style={styles.videoTile}>
      {isTrackReference(item)
        ? <VideoTrack trackRef={item} style={styles.video} />
        : <View style={styles.videoPlaceholder}><ActivityIndicator color="#FFFFFF" /><Text style={styles.placeholderText}>{translate(language, "waitingCamera")}</Text></View>}
    </View>
  );
  return (
    <FlatList
      style={styles.grid}
      data={tracks}
      renderItem={renderTrack}
      keyExtractor={(item, index) => isTrackReference(item) ? item.participant.identity + "-" + item.source : "camera-" + index}
      ListEmptyComponent={<View style={styles.videoPlaceholder}><Text style={styles.placeholderText}>{translate(language, "waitingParticipant")}</Text></View>}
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
  footer: { padding: 18, alignItems: "center", gap: 18 },
  controlRow: { width: "100%", flexDirection: "row", justifyContent: "center", gap: 12 },
  controlButton: { minWidth: 82, paddingVertical: 12, paddingHorizontal: 10, borderRadius: 16, backgroundColor: "#29463B", alignItems: "center" },
  controlButtonActive: { backgroundColor: "#5A3434" },
  controlIcon: { color: "#FFFFFF", fontSize: 20 },
  controlLabel: { color: "#FFFFFF", fontSize: 11, fontWeight: "700", marginTop: 5 },
  endButton: { minWidth: 150, paddingVertical: 15, paddingHorizontal: 30, borderRadius: 28, backgroundColor: "#D84343", alignItems: "center" },
  endButtonText: { color: "#FFFFFF", fontWeight: "800", fontSize: 16 },
});
