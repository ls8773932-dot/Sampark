import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, Alert, AppState, Image, KeyboardAvoidingView, Linking, Modal, PermissionsAndroid, Platform, Pressable,
  SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, View
} from "react-native";
import type { Session } from "@supabase/supabase-js";
import { signIn, signOut, signUp } from "./src/lib/auth";
import { isSupabaseConfigured, supabase } from "./src/lib/supabase";
import { createGroupChat, findPeople, loadChats, loadMessages, sendMessage, startDirectChat } from "./src/lib/chat";
import { loadChatAttachments, uploadChatAttachment } from "./src/lib/chat";
import type { ChatAttachment, ChatSummary, Person } from "./src/lib/chat";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LANGUAGES, translate, type LanguageCode } from "./src/lib/i18n";
import RNCallKeep from "react-native-callkeep";
import VoipPushNotification from "react-native-voip-push-notification";
import { registerGlobals } from "@livekit/react-native";
import CallRoomScreen from "./src/components/CallRoomScreen";
import StatusScreen from "./src/components/StatusScreen";
import CommunitiesScreen from "./src/components/CommunitiesScreen";
import { createCallCredentials, createCallInvitations, endCallInvitations, getCallInvitation, getCallInvitationByCallId, hasActiveCallInvitations, loadCallHistory, expireStaleCallInvitations, respondToCallInvitation, type CallCredentials, type CallHistoryRow, type CallInvitation } from "./src/lib/calls";

registerGlobals();

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true
  })
});

type MessageRow = { id: string; conversation_id: string; sender_id: string; body: string; created_at: string };

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [registerMode, setRegisterMode] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authLanguage, setAuthLanguage] = useState<LanguageCode>("en");
  const [authLanguageModalVisible, setAuthLanguageModalVisible] = useState(false);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem("sampark-language").then((saved) => {
      if (mounted && saved && LANGUAGES.some((item) => item.code === saved)) setAuthLanguage(saved as LanguageCode);
    }).catch((error) => console.warn("Could not load language preference:", error));
    return () => { mounted = false; };
  }, []);

  function changeAuthLanguage(next: LanguageCode) {
    setAuthLanguage(next);
    setAuthLanguageModalVisible(false);
    void AsyncStorage.setItem("sampark-language", next).catch((error) => console.warn("Could not save language preference:", error));
  }

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (mounted) setSession(data.session);
    }).catch((error) => {
      console.warn("Could not restore the saved session:", error);
    }).finally(() => {
      if (mounted) setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function handleAuth() {
    if (!isSupabaseConfigured) {
      Alert.alert(translate(authLanguage, "setupRequired"), "Add your Supabase URL and publishable/anon key to a local .env file, then restart Expo.");
      return;
    }
    const normalizedEmail = email.trim();
    if (!normalizedEmail || !password) {
      Alert.alert("Details needed", "Enter your email and password.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      Alert.alert("Invalid email", "Enter a valid email address.");
      return;
    }
    if (registerMode && !name.trim()) {
      Alert.alert("Name needed", "Enter the name you want people to see.");
      return;
    }
    if (registerMode && password.length < 6) {
      Alert.alert("Password too short", "Use at least 6 characters for your password.");
      return;
    }
    setBusy(true);
    try {
      const result = registerMode
        ? await signUp(name, normalizedEmail, password)
        : await signIn(normalizedEmail, password);
      if (result.error) {
        Alert.alert(registerMode ? "Registration failed" : "Login failed", result.error.message);
      } else if (registerMode && !result.data.session) {
        Alert.alert("Check your email", "Confirm your email address, then come back and log in.");
        setRegisterMode(false);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Please check your connection and try again.";
      Alert.alert("Could not connect", message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <SafeAreaView style={styles.center}><ActivityIndicator size="large" color="#1D6B58" /></SafeAreaView>;

  if (!session) {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle="dark-content" backgroundColor="#F7F8FC" />
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView contentContainerStyle={styles.authContent} keyboardShouldPersistTaps="handled">
            <Pressable onPress={() => setAuthLanguageModalVisible(true)} style={{ alignSelf: "flex-end", paddingVertical: 10, paddingHorizontal: 14, borderRadius: 18, backgroundColor: "#EAF2EF", marginBottom: 14 }}>
              <Text style={{ color: "#1D6B58", fontWeight: "700" }}>{translate(authLanguage, "language")}: {LANGUAGES.find((item) => item.code === authLanguage)?.nativeName ?? "English"} ▾</Text>
            </Pressable>
            <View style={styles.logo}><Text style={styles.logoText}>S</Text></View>
            <Text style={styles.brand}>Sampark</Text>
            <Text style={styles.tagline}>Apno se jude rahiye</Text>
            <Text style={styles.welcome}>{registerMode ? translate(authLanguage, "createAccountTitle") : translate(authLanguage, "welcomeBack")}</Text>
            <Text style={styles.helper}>{registerMode ? translate(authLanguage, "registerHelper") : translate(authLanguage, "loginHelper")}</Text>
            {registerMode ? <TextInput value={name} onChangeText={setName} placeholder={translate(authLanguage, "yourName")} placeholderTextColor="#8993A4" style={styles.input} autoCapitalize="words" /> : null}
            <TextInput value={email} onChangeText={setEmail} placeholder={translate(authLanguage, "emailAddress")} placeholderTextColor="#8993A4" style={styles.input} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
            <TextInput value={password} onChangeText={setPassword} placeholder={translate(authLanguage, "passwordHint")} placeholderTextColor="#8993A4" style={styles.input} secureTextEntry />
            <Pressable disabled={busy} onPress={handleAuth} style={({ pressed }) => [styles.primary, pressed && styles.pressed, busy && styles.disabled]}>
              {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryText}>{registerMode ? translate(authLanguage, "createAccountButton") : translate(authLanguage, "signInButton")}</Text>}
            </Pressable>
            <Pressable onPress={() => setRegisterMode(!registerMode)} style={styles.switchMode}>
              <Text style={styles.switchText}>{registerMode ? translate(authLanguage, "existingAccount") : translate(authLanguage, "newToSampark")}</Text>
            </Pressable>
            {!isSupabaseConfigured ? <Text style={styles.setupHint}>{translate(authLanguage, "setupHint")}</Text> : null}
            <Text style={styles.footnote}>{translate(authLanguage, "accountFootnote")}</Text>
          </ScrollView>
        </KeyboardAvoidingView>
        <Modal visible={authLanguageModalVisible} transparent animationType="slide" onRequestClose={() => setAuthLanguageModalVisible(false)}>
          <Pressable onPress={() => setAuthLanguageModalVisible(false)} style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(10,20,30,0.35)" }}>
            <Pressable onPress={() => undefined} style={{ maxHeight: "72%", backgroundColor: "#FFFFFF", borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 }}>
              <Text style={{ color: "#1D2A3B", fontSize: 18, fontWeight: "800", marginBottom: 12 }}>{translate(authLanguage, "chooseLanguage")}</Text>
              <ScrollView>
                {LANGUAGES.map((item) => (
                  <Pressable key={item.code} onPress={() => changeAuthLanguage(item.code)} style={{ paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#E5E9EF", flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={{ color: "#1D2A3B", fontSize: 15 }}>{item.nativeName}</Text>
                    <Text style={{ color: "#7C8798", fontSize: 13 }}>{item.name}{authLanguage === item.code ? " ✓" : ""}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              <Pressable onPress={() => setAuthLanguageModalVisible(false)} style={{ paddingVertical: 12, alignItems: "center" }}>
                <Text style={{ color: "#1D6B58", fontWeight: "700" }}>{translate(authLanguage, "cancel")}</Text>
              </Pressable>
            </Pressable>
          </Pressable>
        </Modal>
      </SafeAreaView>
    );
  }

  return <ChatHome userId={session.user.id} displayName={session.user.user_metadata?.display_name || session.user.email || "Sampark user"} onSignOut={async () => {
    const { error } = await signOut();
    if (error) Alert.alert("Sign out failed", error.message);
  }} />;
}

function ChatHome({ userId, displayName, onSignOut }: { userId: string; displayName: string; onSignOut: () => void }) {
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [search, setSearch] = useState("");
  const [activeChat, setActiveChat] = useState<ChatSummary | null>(null);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [draft, setDraft] = useState("");
  const [loadingChats, setLoadingChats] = useState(true);
  const [sending, setSending] = useState(false);
  const [groupMode, setGroupMode] = useState(false);
  const [groupTitle, setGroupTitle] = useState("");
  const [selectedPeople, setSelectedPeople] = useState<string[]>([]);
  const [callCredentials, setCallCredentials] = useState<CallCredentials | null>(null);
  const [activeCallId, setActiveCallId] = useState<string | null>(null);
  const [activeCallOutgoing, setActiveCallOutgoing] = useState(false);
  const [systemCallMuted, setSystemCallMuted] = useState(false);
  const [nativeCallUiReady, setNativeCallUiReady] = useState(false);
  const nativeCallUiReadyRef = useRef(false);
  const activeCallIdRef = useRef<string | null>(null);
  const [incomingCall, setIncomingCall] = useState<CallInvitation | null>(null);
  const handledCallIds = useRef<Set<string>>(new Set());
  const pendingCallIds = useRef<Set<string>>(new Set());
  const callTimeouts = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const [callLoading, setCallLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"chats" | "status" | "communities" | "calls">("chats");
  const [callHistory, setCallHistory] = useState<Array<{ callId: string; title: string; video: boolean; status: string; createdAt: string; outgoing: boolean }>>([]);
  const [loadingCallHistory, setLoadingCallHistory] = useState(false);
  const handledNotificationIds = useRef<Set<string>>(new Set());
  const [language, setLanguage] = useState<LanguageCode>("en");
  const [languageModalVisible, setLanguageModalVisible] = useState(false);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem("sampark-language").then((saved) => {
      if (mounted && saved && LANGUAGES.some((item) => item.code === saved)) setLanguage(saved as LanguageCode);
    }).catch((error) => console.warn("Could not load language preference:", error));
    return () => { mounted = false; };
  }, []);

  function changeLanguage(next: LanguageCode) {
    setLanguage(next);
    setLanguageModalVisible(false);
    void AsyncStorage.setItem("sampark-language", next).catch((error) => console.warn("Could not save language preference:", error));
  }

  useEffect(() => {
    let mounted = true;

    async function openChatFromNotification(response: Notifications.NotificationResponse | null) {
      if (!response || !mounted) return;
      const request = response.notification.request;
      const notificationId = request.identifier;
      if (handledNotificationIds.current.has(notificationId)) return;
      handledNotificationIds.current.add(notificationId);

      const conversationId = request.content.data?.conversationId;
      if (typeof conversationId !== "string" || !conversationId) return;

      const result = await loadChats(userId);
      if (!mounted) return;
      if (result.error) {
        Alert.alert("Could not open chat", result.error.message);
        return;
      }
      const latestChats = result.data ?? [];
      setChats(latestChats);
      const targetChat = latestChats.find((chat) => chat.id === conversationId);
      if (targetChat) {
        setActiveChat(targetChat);
      } else {
        Alert.alert("Chat unavailable", "This conversation may have been removed or you may no longer be a member.");
      }
    }

    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      void openChatFromNotification(response);
    });

    Notifications.getLastNotificationResponseAsync()
      .then((response) => openChatFromNotification(response))
      .catch((error) => console.warn("Could not read the launch notification:", error));

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, [userId]);

  async function refreshChats() {
    const result = await loadChats(userId);
    if (result.error) Alert.alert("Could not load chats", result.error.message);
    else setChats(result.data);
    setLoadingChats(false);
  }

  async function refreshMessages(conversationId: string) {
    const result = await loadMessages(conversationId);
    if (result.error) Alert.alert("Could not load messages", result.error.message);
    else setMessages((result.data ?? []) as MessageRow[]);
    const files = await loadChatAttachments(conversationId);
    if (!files.error) setAttachments(files.data);
  }

  useEffect(() => { refreshChats(); }, [userId]);

  async function refreshCallHistory() {
    setLoadingCallHistory(true);
    const result = await loadCallHistory(userId);
    if (result.error) {
      Alert.alert("Could not load call history", result.error.message);
      setLoadingCallHistory(false);
      return;
    }
    const rows = (result.data ?? []) as CallHistoryRow[];
    const peerIds = Array.from(new Set(rows.map((row) => row.caller_id === userId ? row.recipient_id : row.caller_id)));
    const conversationIds = Array.from(new Set(rows.map((row) => row.conversation_id)));
    const [profilesResult, conversationsResult] = await Promise.all([
      peerIds.length ? supabase.from("profiles").select("id,display_name").in("id", peerIds) : Promise.resolve({ data: [], error: null }),
      conversationIds.length ? supabase.from("conversations").select("id,title,is_group").in("id", conversationIds) : Promise.resolve({ data: [], error: null })
    ]);
    if (profilesResult.error) console.warn("Call history profile lookup failed:", profilesResult.error.message);
    if (conversationsResult.error) console.warn("Call history conversation lookup failed:", conversationsResult.error.message);
    const names = new Map((profilesResult.data ?? []).map((profile: { id: string; display_name: string | null }) => [profile.id, profile.display_name || "Sampark user"]));
    const conversations = new Map((conversationsResult.data ?? []).map((conversation: { id: string; title: string | null; is_group: boolean }) => [conversation.id, conversation]));
    const grouped = new Map<string, { callId: string; title: string; video: boolean; status: string; createdAt: string; outgoing: boolean }>();
    const statusRank: Record<string, number> = { accepted: 6, ended: 5, rejected: 4, missed: 3, cancelled: 2, ringing: 1 };
    for (const row of rows) {
      const conversation = conversations.get(row.conversation_id);
      const peerId = row.caller_id === userId ? row.recipient_id : row.caller_id;
      const title = conversation?.is_group ? (conversation.title || "Group call") : (names.get(peerId) || "Sampark user");
      const existing = grouped.get(row.call_id);
      if (!existing) {
        grouped.set(row.call_id, { callId: row.call_id, title, video: row.video, status: row.status, createdAt: row.created_at, outgoing: row.caller_id === userId });
      } else if ((statusRank[row.status] || 0) > (statusRank[existing.status] || 0)) {
        existing.status = row.status;
      }
    }
    setCallHistory(Array.from(grouped.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setLoadingCallHistory(false);
  }

  useEffect(() => {
    if (activeTab === "calls") void refreshCallHistory();
  }, [activeTab, userId]);

  async function ensureCallMicrophonePermission() {
    if (Platform.OS !== "android") return true;
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
    return result === PermissionsAndroid.RESULTS.GRANTED;
  }

  async function acceptIncomingCall(invitation: CallInvitation) {
    setIncomingCall(null);
    const permissionGranted = await ensureCallMicrophonePermission();
    if (!permissionGranted) {
      await respondToCallInvitation(invitation.id, "rejected");
      if (Platform.OS !== "web") RNCallKeep.endCall(invitation.call_id);
      Alert.alert("Microphone permission needed", "Allow microphone access to answer Sampark calls.");
      return;
    }
    const timeout = callTimeouts.current.get(invitation.id);
    if (timeout) clearTimeout(timeout);
    callTimeouts.current.delete(invitation.id);
    const response = await respondToCallInvitation(invitation.id, "accepted");
    if (response.error) {
      Alert.alert("Could not accept call", response.error.message);
      return;
    }
    if (response.data !== true) {
      Alert.alert("Call expired", "This call is no longer ringing. You can check it in Calls history.");
      return;
    }
    const chatsResult = await loadChats(userId);
    if (!chatsResult.error) {
      setChats(chatsResult.data);
      const chat = chatsResult.data.find((item) => item.id === invitation.conversation_id);
      if (chat) setActiveChat(chat);
    }
    const credentials = await createCallCredentials(invitation.conversation_id, invitation.video, invitation.call_id);
    if (credentials.error || !credentials.data) {
      Alert.alert("Call unavailable", credentials.error?.message || "Could not join this call.");
      return;
    }
    setActiveCallId(invitation.call_id);
    activeCallIdRef.current = invitation.call_id;
    setActiveCallOutgoing(false);
    setSystemCallMuted(false);
    setCallCredentials(credentials.data);
  }

  async function showIncomingCall(invitation: CallInvitation, nativeCallKitReported = false) {
    if (handledCallIds.current.has(invitation.id) || pendingCallIds.current.has(invitation.id)) return;
    pendingCallIds.current.add(invitation.id);
    try {
      if (Date.now() - new Date(invitation.created_at).getTime() >= 45000) {
        void expireStaleCallInvitations();
        return;
      }
      const latest = await getCallInvitation(invitation.id);
      if (latest.error || !latest.data || latest.data.status !== "ringing") return;
      handledCallIds.current.add(invitation.id);
      if (handledCallIds.current.size > 200) {
        const oldest = handledCallIds.current.values().next().value;
        if (oldest) handledCallIds.current.delete(oldest);
      }
      if (nativeCallKitReported) {
        setIncomingCall(latest.data as CallInvitation);
      } else if (nativeCallUiReadyRef.current && Platform.OS !== "web") {
        try {
          const { data: caller } = await supabase.from("profiles").select("display_name").eq("id", invitation.caller_id).maybeSingle();
          await RNCallKeep.displayIncomingCall(
            invitation.call_id,
            invitation.caller_id,
            caller?.display_name || "Sampark user",
            "generic",
            invitation.video
          );
        } catch (error) {
          console.warn("Could not show native incoming call UI:", error);
          setIncomingCall(latest.data as CallInvitation);
        }
      } else {
        setIncomingCall(latest.data as CallInvitation);
      }
      const timeout = setTimeout(() => {
        callTimeouts.current.delete(invitation.id);
        setIncomingCall((current) => current?.id === invitation.id ? null : current);
        void expireStaleCallInvitations();
      }, Math.max(0, 45000 - (Date.now() - new Date(invitation.created_at).getTime())));
      callTimeouts.current.set(invitation.id, timeout);
    } finally {
      pendingCallIds.current.delete(invitation.id);
    }
  }

  useEffect(() => {
    if (Platform.OS === "web") return;
    let alive = true;

    const answerSubscription = RNCallKeep.addEventListener("answerCall", async ({ callUUID }) => {
      const result = await getCallInvitationByCallId(callUUID, userId);
      if (!result.error && result.data?.status === "ringing") {
        await acceptIncomingCall(result.data as CallInvitation);
      }
    });

    const muteSubscription = RNCallKeep.addEventListener("didPerformSetMutedCallAction", ({ muted, callUUID }) => {
      if (activeCallIdRef.current === callUUID) setSystemCallMuted(muted);
    });

    const endSubscription = RNCallKeep.addEventListener("endCall", async ({ callUUID }) => {
      setIncomingCall((current) => current?.call_id === callUUID ? null : current);
      const result = await getCallInvitationByCallId(callUUID, userId);
      if (!result.error && result.data) {
        const timeout = callTimeouts.current.get(result.data.id);
        if (timeout) clearTimeout(timeout);
        callTimeouts.current.delete(result.data.id);
        if (result.data.status === "ringing") {
          await respondToCallInvitation(result.data.id, "rejected");
        } else if (result.data.status === "accepted") {
          await endCallInvitations(callUUID, "ended");
        }
      } else if (activeCallIdRef.current === callUUID) {
        await endCallInvitations(callUUID, "ended");
      }
      if (activeCallIdRef.current === callUUID) {
        activeCallIdRef.current = null;
        setActiveCallId(null);
        setCallCredentials(null);
      }
    });

    RNCallKeep.setup({
      ios: { appName: "Sampark" },
      android: {
        alertTitle: "Phone account permission",
        alertDescription: "Sampark needs permission to manage voice and video calls.",
        cancelButton: "Cancel",
        okButton: "Continue",
        additionalPermissions: [],
        foregroundService: {
          channelId: "sampark-calls",
          channelName: "Sampark calls",
          notificationTitle: "Sampark call in progress"
        }
      }
    }).then(() => {
      if (!alive) return;
      RNCallKeep.setReachable();
      nativeCallUiReadyRef.current = true;
      setNativeCallUiReady(true);
    }).catch((error) => {
      console.warn("Native call UI setup failed:", error);
    });

    RNCallKeep.getInitialEvents().then((events) => {
      for (const event of events || []) {
        const data = event.data as { callUUID?: string } | undefined;
        if (event.name === "RNCallKeepPerformAnswerCallAction" && data?.callUUID) {
          void getCallInvitationByCallId(data.callUUID, userId).then((result) => {
            if (!result.error && result.data?.status === "ringing") void acceptIncomingCall(result.data as CallInvitation);
          });
        }
      }
      RNCallKeep.clearInitialEvents();
    }).catch((error) => console.warn("Could not read native call actions:", error));

    return () => {
      alive = false;
      answerSubscription.remove();
      endSubscription.remove();
      muteSubscription.remove();
    };
  }, [userId]);

  useEffect(() => {
    async function recoverPendingCalls() {
      const cutoff = new Date(Date.now() - 45000).toISOString();
      const { data, error } = await supabase.from("call_invitations")
        .select("id,call_id,conversation_id,caller_id,recipient_id,video,status,created_at")
        .eq("recipient_id", userId)
        .eq("status", "ringing")
        .gte("created_at", cutoff)
        .order("created_at", { ascending: true });
      if (error) {
        console.warn("Could not recover pending incoming calls:", error.message);
        return;
      }
      for (const invitation of data ?? []) {
        void showIncomingCall(invitation as CallInvitation);
      }
    }

    void expireStaleCallInvitations();
    void recoverPendingCalls();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void expireStaleCallInvitations();
        void recoverPendingCalls();
      }
    });
    return () => {
      subscription.remove();
      for (const timeout of callTimeouts.current.values()) clearTimeout(timeout);
      callTimeouts.current.clear();
    };
  }, [userId]);

  useEffect(() => {
    const channel = supabase.channel("sampark-incoming-calls-" + userId)
      .on("postgres_changes", {
        event: "INSERT", schema: "public", table: "call_invitations",
        filter: "recipient_id=eq." + userId
      }, (payload) => {
        void showIncomingCall(payload.new as CallInvitation);
      })
      .on("postgres_changes", {
        event: "UPDATE", schema: "public", table: "call_invitations",
        filter: "recipient_id=eq." + userId
      }, (payload) => {
        const updated = payload.new as CallInvitation;
        if (updated.status === "ringing" || updated.status === "accepted") return;
        const timeout = callTimeouts.current.get(updated.id);
        if (timeout) clearTimeout(timeout);
        callTimeouts.current.delete(updated.id);
        setIncomingCall((current) => current?.id === updated.id ? null : current);
        if (Platform.OS !== "web" && nativeCallUiReadyRef.current) {
          RNCallKeep.reportEndCallWithUUID(updated.call_id, updated.status === "missed" ? 3 : 2);
        }
        if (activeCallIdRef.current === updated.call_id) {
          activeCallIdRef.current = null;
          setActiveCallId(null);
          setCallCredentials(null);
        }
      })
      .on("postgres_changes", {
        event: "UPDATE", schema: "public", table: "call_invitations",
        filter: "caller_id=eq." + userId
      }, async (payload) => {
        const updated = payload.new as CallInvitation;
        if (updated.status === "ringing" || updated.status === "accepted") return;
        const active = await hasActiveCallInvitations(updated.call_id);
        if (active.error || active.active) return;
        if (Platform.OS !== "web" && nativeCallUiReadyRef.current) {
          RNCallKeep.reportEndCallWithUUID(updated.call_id, updated.status === "missed" ? 3 : 2);
        }
        if (activeCallIdRef.current === updated.call_id) {
          activeCallIdRef.current = null;
          setActiveCallId(null);
          setCallCredentials(null);
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId]);

  useEffect(() => {
    async function handleCallNotification(response: Notifications.NotificationResponse | null) {
      if (!response) return;
      const invitationId = response.notification.request.content.data?.callInvitationId;
      if (typeof invitationId !== "string") return;
      const result = await getCallInvitation(invitationId);
      if (!result.error && result.data && result.data.status === "ringing") {
        showIncomingCall(result.data as CallInvitation);
      }
    }
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      void handleCallNotification(response);
    });
    Notifications.getLastNotificationResponseAsync()
      .then(handleCallNotification)
      .catch((error) => console.warn("Could not read launch call notification:", error));
    return () => subscription.remove();
  }, [userId]);

  useEffect(() => {
    let active = true;

    async function saveNativeAndroidCallToken(tokenValue: string) {
      if (!active || Platform.OS !== "android" || !tokenValue) return;
      const registered = await supabase.functions.invoke("register-call-push-token", {
        body: { platform: "android_fcm", token: tokenValue }
      });
      if (registered.error) {
        console.warn("Native Android call token registration failed:", registered.error.message);
      } else if (registered.data?.error) {
        console.warn("Native Android call token registration failed:", registered.data.error);
      }
    }

    const voipTokenListener = (tokenValue: string) => {
      if (!active || Platform.OS !== "ios" || !tokenValue) return;
      void supabase.functions.invoke("register-call-push-token", {
        body: { platform: "ios_voip", token: tokenValue }
      }).then(({ error, data }) => {
        if (error || data?.error) console.warn("iOS VoIP token registration failed:", error?.message || data?.error);
      }).catch((error) => console.warn("Could not register iOS VoIP token:", error));
    };

    const voipNotificationListener = (payload: object) => {
      if (!active || Platform.OS !== "ios") return;
      const data = payload as Record<string, unknown>;
      const invitationId = typeof data.callInvitationId === "string" ? data.callInvitationId : "";
      if (!invitationId) return;
      void getCallInvitation(invitationId).then((result) => {
        if (!result.error && result.data?.status === "ringing") {
          void showIncomingCall(result.data as CallInvitation, true);
        }
      }).catch((error) => console.warn("Could not handle incoming iOS VoIP push:", error));
    };

    if (Platform.OS === "ios") {
      VoipPushNotification.addEventListener("register", voipTokenListener);
      VoipPushNotification.addEventListener("notification", voipNotificationListener);
      VoipPushNotification.addEventListener("didLoadWithEvents", (events: Array<{ name: string; data: any }>) => {
        for (const event of events || []) {
          if (event.name === "RNVoipPushRemoteNotificationsRegisteredEvent") voipTokenListener(event.data);
          if (event.name === "RNVoipPushRemoteNotificationReceivedEvent") voipNotificationListener(event.data);
        }
      });
    }

    const nativeTokenSubscription = Notifications.addPushTokenListener((token) => {
      if (Platform.OS === "android" && token.type === "android") {
        void saveNativeAndroidCallToken(token.data).catch((error) =>
          console.warn("Could not refresh native Android call token:", error)
        );
      }
    });

    async function registerPushToken() {
      try {
        if (Platform.OS === "web") return;
        const permission = await Notifications.getPermissionsAsync();
        let status = permission.status;
        if (status !== "granted") {
          const requested = await Notifications.requestPermissionsAsync();
          status = requested.status;
        }
        if (status !== "granted" || !active) return;
        if (Platform.OS === "android") {
          await Notifications.setNotificationChannelAsync("messages", {
            name: "Messages",
            importance: Notifications.AndroidImportance.HIGH,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: "#1D6B58"
          });
        }
        if (Platform.OS === "android") {
          await Notifications.setNotificationChannelAsync("calls", {
            name: "Incoming calls",
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 500, 300, 500, 300, 500],
            lightColor: "#1D6B58",
            sound: "default"
          });
        }
        const projectId = Constants.easConfig?.projectId ||
          Constants.expoConfig?.extra?.eas?.projectId ||
          process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
        if (projectId && projectId !== "REPLACE_WITH_EAS_PROJECT_ID") {
          try {
            const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
            if (active && token) {
              const saved = await supabase.from("device_push_tokens").upsert({
                user_id: userId,
                expo_push_token: token,
                platform: Platform.OS
              }, { onConflict: "expo_push_token" });
              if (saved.error) console.warn("Expo push token registration failed:", saved.error.message);
            }
          } catch (error) {
            console.warn("Expo push token registration failed:", error);
          }
        } else {
          console.warn("Set the EAS project ID in app.json to enable Expo push notifications.");
        }

        // Android's native device token is an FCM token. Keep it separate from
        // the Expo token because native call delivery uses FCM directly.
        // iOS APNs alert tokens are deliberately NOT stored as PushKit VoIP tokens.
        if (Platform.OS === "android" && active) {
          try {
            const nativeToken = await Notifications.getDevicePushTokenAsync();
            if (!active || nativeToken.type !== "android" || !nativeToken.data) return;
            await saveNativeAndroidCallToken(nativeToken.data);
          } catch (error) {
            console.warn("Native Android FCM token unavailable; check Firebase native configuration:", error);
          }
        }
      } catch (error) {
        console.warn("Push notification setup failed:", error);
      }
    }
    registerPushToken();
    const received = Notifications.addNotificationReceivedListener(() => refreshChats());
    return () => { active = false; nativeTokenSubscription.remove(); received.remove(); if (Platform.OS === "ios") { VoipPushNotification.removeEventListener("register"); VoipPushNotification.removeEventListener("notification"); VoipPushNotification.removeEventListener("didLoadWithEvents"); } };
  }, [userId]);

  useEffect(() => {
    let alive = true;
    const term = search.trim();
    if (!term) { setPeople([]); return; }
    const timer = setTimeout(async () => {
      const result = await findPeople(term, userId);
      if (alive) {
        if (result.error) Alert.alert("Search failed", result.error.message);
        else setPeople((result.data ?? []) as Person[]);
      }
    }, 300);
    return () => { alive = false; clearTimeout(timer); };
  }, [search, userId]);

  useEffect(() => {
    if (!activeChat) { setMessages([]); return; }
    refreshMessages(activeChat.id);
    const channel = supabase.channel("sampark-chat-" + activeChat.id)
      .on("postgres_changes", {
        event: "INSERT", schema: "public", table: "messages",
        filter: "conversation_id=eq." + activeChat.id
      }, (payload) => {
        const incoming = payload.new as MessageRow;
        setMessages((current) => current.some((m) => m.id === incoming.id) ? current : [...current, incoming]);
        refreshChats();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [activeChat?.id]);

  async function openPerson(person: Person) {
    const result = await startDirectChat(person.id);
    if (result.error || !result.data) {
      Alert.alert("Could not start chat", result.error?.message || "Please try again.");
      return;
    }
    const chat: ChatSummary = {
      id: result.data as string,
      title: person.display_name || "Sampark user",
      lastMessage: "No messages yet",
      updatedAt: new Date().toISOString()
    };
    setActiveChat(chat);
    setSearch("");
    setPeople([]);
    await refreshChats();
  }

  function togglePerson(personId: string) {
    setSelectedPeople((current) => current.includes(personId)
      ? current.filter((id) => id !== personId)
      : [...current, personId]);
  }

  async function handleCreateGroup() {
    if (!groupTitle.trim() || selectedPeople.length < 1) {
      Alert.alert("Group details needed", "Enter a group name and select at least one other person.");
      return;
    }
    const result = await createGroupChat(groupTitle, selectedPeople);
    if (result.error || !result.data) {
      Alert.alert("Could not create group", result.error?.message || "Please try again.");
      return;
    }
    const newChat: ChatSummary = {
      id: result.data as string,
      title: groupTitle.trim(),
      lastMessage: "Group created",
      updatedAt: new Date().toISOString()
    };
    setActiveChat(newChat);
    setGroupMode(false);
    setGroupTitle("");
    setSelectedPeople([]);
    setSearch("");
    setPeople([]);
    await refreshChats();
  }

  async function startCall(video: boolean) {
    if (!activeChat || callLoading) return;
    const permissionGranted = await ensureCallMicrophonePermission();
    if (!permissionGranted) {
      Alert.alert("Microphone permission needed", "Allow microphone access before starting a Sampark call.");
      return;
    }
    setCallLoading(true);
    const invitationResult = await createCallInvitations(activeChat.id, userId, video);
    if (invitationResult.error || !invitationResult.data) {
      setCallLoading(false);
      Alert.alert("Call unavailable", invitationResult.error?.message || "Could not invite conversation members.");
      return;
    }
    const result = await createCallCredentials(activeChat.id, video, invitationResult.data);
    setCallLoading(false);
    if (result.error || !result.data) {
      await endCallInvitations(invitationResult.data, "cancelled");
      Alert.alert("Call unavailable", result.error?.message || "Could not start this call. Check the call server setup.");
      return;
    }
    if (Platform.OS !== "web" && nativeCallUiReady) {
      try {
        if (Platform.OS === "ios") {
          await RNCallKeep.startCall(invitationResult.data, activeChat.title, activeChat.title, "generic", video);
        } else {
          await RNCallKeep.startCall(invitationResult.data, activeChat.title, activeChat.title);
        }
      } catch (error) {
        console.warn("Could not start native outgoing call UI:", error);
      }
    }
    setActiveCallId(invitationResult.data);
    activeCallIdRef.current = invitationResult.data;
    setActiveCallOutgoing(true);
    setSystemCallMuted(false);
    setCallCredentials(result.data);
  }

  async function sendPickedFile(asset: { uri: string; name: string; mimeType: string; size: number }) {
    if (!activeChat || sending) return;
    setSending(true);
    const result = await uploadChatAttachment(activeChat.id, userId, asset);
    setSending(false);
    if (result.error) Alert.alert("Upload failed", result.error.message);
    else { await refreshMessages(activeChat.id); await refreshChats(); }
  }

  async function pickMedia() {
    if (!activeChat) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) { Alert.alert("Permission needed", "Allow photo library access to share photos and videos."); return; }
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images", "videos"], allowsEditing: false, quality: 0.85 });
    if (picked.canceled || !picked.assets[0]) return;
    const asset = picked.assets[0];
    await sendPickedFile({ uri: asset.uri, name: asset.fileName || (asset.type === "video" ? "video.mp4" : "photo.jpg"), mimeType: asset.mimeType || (asset.type === "video" ? "video/mp4" : "image/jpeg"), size: asset.fileSize || 0 });
  }

  async function pickDocument() {
    if (!activeChat) return;
    const picked = await DocumentPicker.getDocumentAsync({ type: ["application/pdf", "text/plain"], copyToCacheDirectory: true, multiple: false });
    if (picked.canceled || !picked.assets[0]) return;
    const asset = picked.assets[0];
    await sendPickedFile({ uri: asset.uri, name: asset.name, mimeType: asset.mimeType || "application/pdf", size: asset.size || 0 });
  }

  async function handleSend() {
    const body = draft.trim();
    if (!activeChat || !body || sending) return;
    setSending(true);
    const result = await sendMessage(activeChat.id, userId, body);
    setSending(false);
    if (result.error) Alert.alert("Message not sent", result.error.message);
    else {
      setDraft("");
      await refreshMessages(activeChat.id);
      await refreshChats();
    }
  }

  if (callCredentials) {
    return <CallRoomScreen
      credentials={callCredentials}
      language={language}
      systemMuted={systemCallMuted}
      onConnected={() => {
        if (!activeCallId) return;
        if (Platform.OS === "ios" && activeCallOutgoing) RNCallKeep.reportConnectedOutgoingCallWithUUID(activeCallId);
        if (Platform.OS === "android") RNCallKeep.setCurrentCallActive(activeCallId);
      }}
      onEnd={() => {
        if (activeCallId) {
          void endCallInvitations(activeCallId, "ended");
          if (Platform.OS !== "web" && nativeCallUiReady) RNCallKeep.endCall(activeCallId);
        }
        activeCallIdRef.current = null;
        setCallCredentials(null);
        setActiveCallId(null);
      }}
    />;
  }

  if (activeChat) {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle="dark-content" backgroundColor="#F7F8FC" />
        <View style={styles.chatHeader}>
          <Pressable onPress={() => { setActiveChat(null); refreshChats(); }}><Text style={styles.backText}>{translate(language, "backChats")}</Text></Pressable>
          <View style={styles.chatHeaderCopy}><Text style={styles.chatHeaderName}>{activeChat.title}</Text><Text style={styles.tagline}>{translate(language, "conversationLabel")}</Text></View>
          <View style={styles.callActions}>
            <Pressable disabled={callLoading} onPress={() => startCall(false)} style={styles.callAction}><Text style={styles.callActionText}>☎</Text></Pressable>
            <Pressable disabled={callLoading} onPress={() => startCall(true)} style={styles.callAction}><Text style={styles.callActionText}>▣</Text></Pressable>
          </View>
        </View>
        {callLoading ? <View style={styles.callLoading}><ActivityIndicator color="#1D6B58" /><Text style={styles.callLoadingText}>{translate(language, "callConnecting")}</Text></View> : null}
        <ScrollView style={styles.messageList} contentContainerStyle={styles.messageContent}>
          {messages.length === 0 ? <Text style={styles.emptyText}>{translate(language, "startConversation")}</Text> : messages.map((message) => {
            const mine = message.sender_id === userId;
            return <View key={message.id} style={[styles.bubble, mine ? styles.myBubble : styles.theirBubble]}>
              <Text style={[styles.bubbleText, mine && styles.myBubbleText]}>{message.body}</Text>
              {attachments.filter((file) => file.message_id === message.id).map((file) => (
                <Pressable key={file.id} onPress={() => file.signedUrl && Linking.openURL(file.signedUrl)} style={styles.attachment}>
                  {file.mime_type.startsWith("image/") && file.signedUrl
                    ? <Image source={{ uri: file.signedUrl }} style={styles.attachmentImage} resizeMode="cover" />
                    : <Text style={[styles.attachmentLabel, mine && styles.myBubbleText]}>📎 {file.file_name} · {translate(language, "fileOpen")}</Text>}
                </Pressable>
              ))}
              <Text style={[styles.messageTime, mine && styles.myMessageTime]}>{new Date(message.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</Text>
            </View>;
          })}
        </ScrollView>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={styles.composer}>
            <Pressable accessibilityLabel={translate(language, "attachPhoto")} onPress={pickMedia} disabled={sending} style={styles.attachButton}><Text style={styles.attachButtonText}>＋</Text></Pressable>
            <Pressable accessibilityLabel={translate(language, "attachFile")} onPress={pickDocument} disabled={sending} style={styles.attachButton}><Text style={styles.attachButtonText}>▤</Text></Pressable>
            <TextInput value={draft} onChangeText={setDraft} placeholder={translate(language, "writeMessage")} placeholderTextColor="#8993A4" style={styles.composerInput} multiline />
            <Pressable accessibilityLabel={translate(language, "sendMessage")} onPress={handleSend} disabled={sending || !draft.trim()} style={[styles.sendButton, (!draft.trim() || sending) && styles.disabled]}>
              {sending ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.sendText}>➤</Text>}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
        <Modal visible={languageModalVisible} transparent animationType="slide" onRequestClose={() => setLanguageModalVisible(false)}>
          <View style={styles.languageBackdrop}>
            <View style={styles.languageSheet}>
              <View style={styles.languageHeader}>
                <Text style={styles.languageTitle}>{translate(language, "chooseLanguage")}</Text>
                <Pressable onPress={() => setLanguageModalVisible(false)}><Text style={styles.groupButton}>{translate(language, "cancel")}</Text></Pressable>
              </View>
              <ScrollView>
                {LANGUAGES.map((item) => (
                  <Pressable key={item.code} onPress={() => changeLanguage(item.code)} style={styles.languageOption}>
                    <Text style={styles.languageOptionText}>{item.nativeName}</Text>
                    <Text style={styles.languageOptionEnglish}>{item.name}</Text>
                    {language === item.code ? <Text style={styles.languageSelected}>✓</Text> : null}
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>
        <Modal visible={!!incomingCall} transparent animationType="fade" statusBarTranslucent onRequestClose={() => {}}>
          <View style={styles.incomingCallBackdrop}>
            <View style={styles.incomingCallCard}>
              <View style={styles.incomingCallAvatarLarge}><Text style={styles.incomingCallIcon}>{incomingCall?.video ? "▣" : "☎"}</Text></View>
              <Text style={styles.incomingCallEyebrow}>SAMPARK · INCOMING</Text>
              <Text style={styles.incomingCallTitle}>{incomingCall?.video ? "Video call" : "Voice call"}</Text>
              <Text style={styles.incomingCallSubtitle}>Someone is calling you</Text>
              <View style={styles.incomingCallActions}>
                <Pressable style={styles.declineCallButton} onPress={() => {
                  if (!incomingCall) return;
                  const invitation = incomingCall;
                  const timeout = callTimeouts.current.get(invitation.id);
                  if (timeout) clearTimeout(timeout);
                  callTimeouts.current.delete(invitation.id);
                  setIncomingCall(null);
                  void respondToCallInvitation(invitation.id, "rejected");
                }}><Text style={styles.incomingCallButtonText}>Decline</Text></Pressable>
                <Pressable style={styles.acceptCallButton} onPress={() => { if (incomingCall) void acceptIncomingCall(incomingCall); }}><Text style={styles.incomingCallButtonText}>Accept</Text></Pressable>
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor="#F7F8FC" />
      <View style={styles.header}>
        <View><Text style={styles.brand}>Sampark</Text><Text style={styles.tagline}>{translate(language, "namaste")}, {displayName}</Text></View>
        <View style={styles.headerActions}>
          <Pressable onPress={() => setLanguageModalVisible(true)}><Text style={styles.groupButton}>{translate(language, "language")}</Text></Pressable>
          <Pressable onPress={() => { setGroupMode(!groupMode); setSelectedPeople([]); setGroupTitle(""); setSearch(""); }}><Text style={styles.groupButton}>{groupMode ? translate(language, "cancel") : "+ " + translate(language, "group")}</Text></Pressable>
          <Pressable onPress={onSignOut}><Text style={styles.signOut}>{translate(language, "signOut")}</Text></Pressable>
        </View>
      </View>
      <View style={{ flex: 1 }}>
        {activeTab === "status" ? (
          <StatusScreen userId={userId} displayName={displayName} language={language} />
        ) : activeTab === "communities" ? (
          <CommunitiesScreen userId={userId} language={language} />
        ) : activeTab === "chats" ? (
          <View style={{ flex: 1 }}>
            <View style={styles.search}>
              <TextInput value={search} onChangeText={setSearch} placeholder={translate(language, "searchPeople")} placeholderTextColor="#8A94A6" style={styles.searchInput} autoCapitalize="none" />
            </View>
            {groupMode ? (
              <View style={styles.groupPanel}>
                <TextInput value={groupTitle} onChangeText={setGroupTitle} placeholder={translate(language, "groupName")} placeholderTextColor="#8A94A6" style={styles.groupTitleInput} />
                <Text style={styles.groupHint}>{translate(language, "selectPeople")} ({selectedPeople.length} selected)</Text>
                <Pressable onPress={handleCreateGroup} style={styles.createGroupButton}><Text style={styles.createGroupText}>{translate(language, "createGroup")}</Text></Pressable>
              </View>
            ) : null}
            {search.trim() ? (
              <View>
                <Text style={styles.sectionTitle}>{translate(language, "people")}</Text>
                {people.map((person) => (
                  <Pressable key={person.id} onPress={() => groupMode ? togglePerson(person.id) : openPerson(person)} style={styles.personRow}>
                    <View style={styles.avatar}><Text style={styles.avatarText}>{(person.display_name || "S").charAt(0).toUpperCase()}</Text></View>
                    <View style={styles.personCopy}>
                      <Text style={styles.personName}>{person.display_name || "Sampark user"}</Text>
                      <Text style={styles.personHint}>{groupMode ? "Tap to select for group" : "Tap to start a private chat"}</Text>
                    </View>
                    {groupMode ? <Text style={styles.openArrow}>{selectedPeople.includes(person.id) ? "✓" : "+"}</Text> : <Text style={styles.openArrow}>›</Text>}
                  </Pressable>
                ))}
                {people.length === 0 ? <Text style={styles.emptyText}>No matching people found yet.</Text> : null}
              </View>
            ) : (
              <View style={{ flex: 1 }}>
                <View style={styles.sectionRow}><Text style={styles.sectionTitle}>Messages</Text><Text style={styles.muted}>{chats.length} chats</Text></View>
                {loadingChats ? (
                  <ActivityIndicator color="#1D6B58" style={styles.loader} />
                ) : (
                  <ScrollView contentContainerStyle={styles.chatList}>
                    {chats.map((chat) => (
                      <Pressable key={chat.id} onPress={() => setActiveChat(chat)} style={styles.personRow}>
                        <View style={styles.avatar}><Text style={styles.avatarText}>{chat.title.charAt(0).toUpperCase()}</Text></View>
                        <View style={styles.personCopy}>
                          <Text style={styles.personName}>{chat.title}</Text>
                          <Text numberOfLines={1} style={styles.personHint}>{chat.lastMessage}</Text>
                        </View>
                      </Pressable>
                    ))}
                    {chats.length === 0 ? (
                      <View style={styles.empty}>
                        <View style={styles.emptyIcon}><Text style={styles.emptyIconText}>✉</Text></View>
                        <Text style={styles.emptyTitle}>{translate(language, "noChats")}</Text>
                        <Text style={styles.emptyText}>{translate(language, "noChatsHint")}</Text>
                      </View>
                    ) : null}
                  </ScrollView>
                )}
              </View>
            )}
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            <View style={styles.sectionRow}>
              <Text style={styles.sectionTitle}>{translate(language, "recentCalls")}</Text>
              <Pressable onPress={refreshCallHistory}><Text style={styles.groupButton}>Refresh</Text></Pressable>
            </View>
            {loadingCallHistory ? (
              <ActivityIndicator color="#1D6B58" style={styles.loader} />
            ) : (
              <ScrollView contentContainerStyle={styles.chatList}>
                {callHistory.map((call) => (
                  <View key={call.callId} style={styles.personRow}>
                    <View style={[styles.avatar, call.outgoing ? styles.outgoingCallAvatar : styles.incomingCallAvatar]}>
                      <Text style={styles.avatarText}>{call.video ? "▣" : "☎"}</Text>
                    </View>
                    <View style={styles.personCopy}>
                      <Text style={styles.personName}>{call.title}</Text>
                      <Text style={styles.personHint}>{call.outgoing ? "Outgoing" : "Incoming"} · {call.video ? "Video" : "Voice"} · {call.status.charAt(0).toUpperCase() + call.status.slice(1)}</Text>
                      <Text style={styles.callDate}>{new Date(call.createdAt).toLocaleString()}</Text>
                    </View>
                  </View>
                ))}
                {callHistory.length === 0 ? (
                  <View style={styles.empty}>
                    <View style={styles.emptyIcon}><Text style={styles.emptyIconText}>☎</Text></View>
                    <Text style={styles.emptyTitle}>{translate(language, "noCalls")}</Text>
                    <Text style={styles.emptyText}>{translate(language, "noCallsHint")}</Text>
                  </View>
                ) : null}
              </ScrollView>
            )}
          </View>
        )}
      </View>
      <View style={styles.bottomNav}>
        <Pressable onPress={() => { setActiveTab("chats"); setSearch(""); }}><Text style={activeTab === "chats" ? styles.activeTab : styles.tab}>●  {translate(language, "chats")}</Text></Pressable>
        <Pressable onPress={() => { setActiveTab("status"); setSearch(""); setGroupMode(false); }}><Text style={activeTab === "status" ? styles.activeTab : styles.tab}>◉  {translate(language, "updates")}</Text></Pressable>
        <Pressable onPress={() => { setActiveTab("communities"); setSearch(""); setGroupMode(false); }}><Text style={activeTab === "communities" ? styles.activeTab : styles.tab}>▦  {translate(language, "communities")}</Text></Pressable>
        <Pressable onPress={() => { setActiveTab("calls"); setSearch(""); setGroupMode(false); }}><Text style={activeTab === "calls" ? styles.activeTab : styles.tab}>◎  {translate(language, "calls")}</Text></Pressable>
      </View>
        <Modal visible={!!incomingCall} transparent animationType="fade" statusBarTranslucent onRequestClose={() => {}}>
          <View style={styles.incomingCallBackdrop}>
            <View style={styles.incomingCallCard}>
              <View style={styles.incomingCallAvatarLarge}><Text style={styles.incomingCallIcon}>{incomingCall?.video ? "▣" : "☎"}</Text></View>
              <Text style={styles.incomingCallEyebrow}>SAMPARK · INCOMING</Text>
              <Text style={styles.incomingCallTitle}>{incomingCall?.video ? "Video call" : "Voice call"}</Text>
              <Text style={styles.incomingCallSubtitle}>Someone is calling you</Text>
              <View style={styles.incomingCallActions}>
                <Pressable style={styles.declineCallButton} onPress={() => {
                  if (!incomingCall) return;
                  const invitation = incomingCall;
                  const timeout = callTimeouts.current.get(invitation.id);
                  if (timeout) clearTimeout(timeout);
                  callTimeouts.current.delete(invitation.id);
                  setIncomingCall(null);
                  void respondToCallInvitation(invitation.id, "rejected");
                }}><Text style={styles.incomingCallButtonText}>Decline</Text></Pressable>
                <Pressable style={styles.acceptCallButton} onPress={() => { if (incomingCall) void acceptIncomingCall(incomingCall); }}><Text style={styles.incomingCallButtonText}>Accept</Text></Pressable>
              </View>
            </View>
          </View>
        </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 }, safe: { flex: 1, backgroundColor: "#F7F8FC" },
  languageBackdrop: { flex: 1, backgroundColor: "rgba(8, 18, 32, 0.55)", justifyContent: "flex-end" },
  languageSheet: { maxHeight: "82%", backgroundColor: "#FFFFFF", borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 28 },
  languageHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingBottom: 12 },
  languageTitle: { color: "#1D2A3B", fontSize: 19, fontWeight: "800" },
  languageOption: { minHeight: 54, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#E6EAF0", flexDirection: "row", alignItems: "center", gap: 12 },
  languageOptionText: { flex: 1, color: "#1D2A3B", fontSize: 16 },
  languageOptionEnglish: { color: "#8993A4", fontSize: 12 },
  languageSelected: { color: "#1D6B58", fontSize: 18, fontWeight: "800" },
  incomingCallBackdrop: { flex: 1, backgroundColor: "rgba(8, 18, 32, 0.94)", justifyContent: "center", alignItems: "center", padding: 26 },
  incomingCallCard: { width: "100%", maxWidth: 420, alignItems: "center", padding: 28, borderRadius: 28, backgroundColor: "#FFFFFF" },
  incomingCallAvatarLarge: { width: 104, height: 104, borderRadius: 36, backgroundColor: "#DDF3E6", alignItems: "center", justifyContent: "center", marginBottom: 24 },
  incomingCallIcon: { color: "#1D6B58", fontSize: 42, fontWeight: "800" },
  incomingCallEyebrow: { color: "#1D6B58", fontSize: 11, fontWeight: "800", letterSpacing: 2 },
  incomingCallTitle: { color: "#1D2A3B", fontSize: 28, fontWeight: "800", marginTop: 10 },
  incomingCallSubtitle: { color: "#7C8798", fontSize: 14, marginTop: 8 },
  incomingCallActions: { flexDirection: "row", width: "100%", gap: 14, marginTop: 34 },
  declineCallButton: { flex: 1, height: 52, borderRadius: 16, backgroundColor: "#D94B4B", alignItems: "center", justifyContent: "center" },
  acceptCallButton: { flex: 1, height: 52, borderRadius: 16, backgroundColor: "#1D6B58", alignItems: "center", justifyContent: "center" },
  incomingCallButtonText: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },

  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#F7F8FC" },
  authContent: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 26, paddingVertical: 36 },
  logo: { width: 66, height: 66, borderRadius: 23, backgroundColor: "#173B70", alignItems: "center", justifyContent: "center", alignSelf: "center", marginBottom: 14 },
  logoText: { color: "#FFFFFF", fontSize: 38, fontWeight: "800" },
  brand: { fontSize: 30, fontWeight: "800", color: "#173B70", letterSpacing: -0.7 },
  tagline: { marginTop: 4, color: "#778399", fontSize: 13 },
  welcome: { marginTop: 42, color: "#1D2A3B", fontSize: 24, fontWeight: "800" },
  helper: { marginTop: 8, marginBottom: 24, color: "#778399", fontSize: 14, lineHeight: 21 },
  input: { height: 54, borderRadius: 14, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E4E8EF", paddingHorizontal: 16, marginBottom: 13, color: "#1D2A3B", fontSize: 15 },
  primary: { height: 54, borderRadius: 14, backgroundColor: "#1D6B58", alignItems: "center", justifyContent: "center", marginTop: 8 },
  primaryText: { color: "#FFFFFF", fontWeight: "700", fontSize: 16 },
  pressed: { opacity: 0.82 }, disabled: { opacity: 0.6 },
  switchMode: { alignItems: "center", paddingVertical: 20 },
  switchText: { color: "#315E91", fontWeight: "600", fontSize: 14 },
  setupHint: { color: "#A45B17", textAlign: "center", lineHeight: 19, fontSize: 12, marginTop: 4 },
  footnote: { color: "#9AA3B1", textAlign: "center", fontSize: 11, marginTop: 14 },
  header: { paddingHorizontal: 22, paddingTop: 18, paddingBottom: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  signOut: { color: "#315E91", fontWeight: "700" },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 14 },
  groupButton: { color: "#1D6B58", fontWeight: "800" },
  groupPanel: { marginHorizontal: 20, marginBottom: 14, padding: 12, borderRadius: 14, backgroundColor: "#EAF2EF" },
  groupTitleInput: { minHeight: 44, borderRadius: 10, paddingHorizontal: 12, backgroundColor: "#FFFFFF", color: "#1D2A3B" },
  groupHint: { color: "#55776C", fontSize: 12, marginTop: 8 },
  createGroupButton: { marginTop: 10, minHeight: 42, borderRadius: 10, backgroundColor: "#1D6B58", alignItems: "center", justifyContent: "center" },
  createGroupText: { color: "#FFFFFF", fontWeight: "700" },
  search: { marginHorizontal: 20, paddingHorizontal: 14, borderRadius: 14, backgroundColor: "#EDEFF5", marginBottom: 18 },
  searchInput: { minHeight: 48, color: "#1D2A3B", fontSize: 14 },
  sectionRow: { marginHorizontal: 22, marginTop: 8, marginBottom: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: { fontSize: 19, fontWeight: "700", color: "#1D2A3B", marginHorizontal: 22, marginBottom: 12 },
  muted: { color: "#5576A8", fontWeight: "600" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 42, paddingBottom: 70 },
  emptyIcon: { width: 76, height: 76, borderRadius: 26, backgroundColor: "#DDF3E6", alignItems: "center", justifyContent: "center", marginBottom: 18 },
  emptyIconText: { color: "#1D6B58", fontSize: 34 },
  emptyTitle: { color: "#1D2A3B", fontSize: 19, fontWeight: "800" },
  emptyText: { color: "#7C8798", fontSize: 14, textAlign: "center", lineHeight: 21, marginTop: 8, paddingHorizontal: 24 },
  personRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingVertical: 13 },
  avatar: { width: 50, height: 50, borderRadius: 17, backgroundColor: "#DDEBFF", alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 20, fontWeight: "700", color: "#25466F" },
  outgoingCallAvatar: { backgroundColor: "#DDF3E6" },
  incomingCallAvatar: { backgroundColor: "#FCE9E9" },
  callDate: { color: "#9AA3B1", fontSize: 11, marginTop: 4 },
  personCopy: { flex: 1, marginLeft: 13, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#E2E6EE" },
  personName: { color: "#1E2B3D", fontWeight: "700", fontSize: 15 },
  personHint: { color: "#7C8798", fontSize: 12, marginTop: 5 },
  openArrow: { color: "#8090A4", fontSize: 25, paddingHorizontal: 8 },
  chatList: { paddingBottom: 16 },
  loader: { marginTop: 30 },
  chatHeader: { paddingHorizontal: 18, paddingVertical: 14, flexDirection: "row", alignItems: "center", backgroundColor: "#FFFFFF", borderBottomWidth: 1, borderBottomColor: "#E9ECF2" },
  backText: { color: "#315E91", fontSize: 16, fontWeight: "700" },
  chatHeaderCopy: { marginLeft: 18, flex: 1 },
  callActions: { flexDirection: "row", gap: 8 },
  callAction: { width: 38, height: 38, borderRadius: 13, backgroundColor: "#DDF3E6", alignItems: "center", justifyContent: "center" },
  callActionText: { color: "#1D6B58", fontSize: 19, fontWeight: "800" },
  callLoading: { padding: 10, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  callLoadingText: { color: "#1D6B58", fontSize: 12, fontWeight: "600" },
  chatHeaderName: { color: "#1D2A3B", fontWeight: "800", fontSize: 17 },
  messageList: { flex: 1 },
  messageContent: { padding: 16, flexGrow: 1, justifyContent: "flex-end" },
  bubble: { maxWidth: "82%", borderRadius: 16, paddingHorizontal: 13, paddingVertical: 9, marginVertical: 5 },
  myBubble: { alignSelf: "flex-end", backgroundColor: "#1D6B58", borderBottomRightRadius: 5 },
  theirBubble: { alignSelf: "flex-start", backgroundColor: "#FFFFFF", borderBottomLeftRadius: 5 },
  bubbleText: { color: "#263448", fontSize: 15, lineHeight: 21 },
  myBubbleText: { color: "#FFFFFF" },
  messageTime: { color: "#929BAA", fontSize: 10, alignSelf: "flex-end", marginTop: 4 },
  myMessageTime: { color: "#D5E8E2" },
  composer: { flexDirection: "row", alignItems: "flex-end", padding: 10, backgroundColor: "#FFFFFF", borderTopWidth: 1, borderTopColor: "#E9ECF2" },
  attachButton: { width: 36, height: 44, alignItems: "center", justifyContent: "center" },
  attachButtonText: { color: "#1D6B58", fontSize: 24, fontWeight: "700" },
  attachment: { marginTop: 8 },
  attachmentImage: { width: 210, height: 160, borderRadius: 10 },
  attachmentLabel: { color: "#315E91", fontWeight: "700", paddingVertical: 5 },
  composerInput: { flex: 1, maxHeight: 110, minHeight: 44, backgroundColor: "#F0F2F7", borderRadius: 18, paddingHorizontal: 15, paddingVertical: 11, color: "#1D2A3B" },
  sendButton: { width: 44, height: 44, borderRadius: 15, backgroundColor: "#1D6B58", alignItems: "center", justifyContent: "center", marginLeft: 9 },
  sendText: { color: "#FFFFFF", fontSize: 20 },
  bottomNav: { flexDirection: "row", justifyContent: "space-around", paddingVertical: 16, backgroundColor: "#FFFFFF", borderTopWidth: 1, borderTopColor: "#E9ECF2" },
  activeTab: { color: "#1D6B58", fontSize: 11, fontWeight: "700" },
  tab: { color: "#929BAA", fontSize: 11 }
});
