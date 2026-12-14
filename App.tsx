import React, { useEffect, useState } from "react";
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable,
  SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, View
} from "react-native";
import { Session } from "@supabase/supabase-js";
import { signIn, signOut, signUp } from "./src/lib/auth";
import { isSupabaseConfigured, supabase } from "./src/lib/supabase";

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [registerMode, setRegisterMode] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (mounted) {
        setSession(data.session);
        setLoading(false);
      }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function handleAuth() {
    if (!isSupabaseConfigured) {
      Alert.alert("Setup required", "Add your Supabase URL and publishable/anon key to a local .env file, then restart Expo.");
      return;
    }
    if (!email.trim() || !password) {
      Alert.alert("Details needed", "Enter your email and password.");
      return;
    }
    if (registerMode && !name.trim()) {
      Alert.alert("Name needed", "Enter the name you want people to see.");
      return;
    }
    setBusy(true);
    const result = registerMode
      ? await signUp(name, email, password)
      : await signIn(email, password);
    setBusy(false);
    if (result.error) {
      Alert.alert(registerMode ? "Registration failed" : "Login failed", result.error.message);
    } else if (registerMode && !result.data.session) {
      Alert.alert("Check your email", "Confirm your email address, then come back and log in.");
      setRegisterMode(false);
    }
  }

  if (loading) {
    return <SafeAreaView style={styles.center}><ActivityIndicator size="large" color="#1D6B58" /></SafeAreaView>;
  }

  if (!session) {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle="dark-content" backgroundColor="#F7F8FC" />
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView contentContainerStyle={styles.authContent} keyboardShouldPersistTaps="handled">
            <View style={styles.logo}><Text style={styles.logoText}>S</Text></View>
            <Text style={styles.brand}>Sampark</Text>
            <Text style={styles.tagline}>Apno se jude rahiye</Text>
            <Text style={styles.welcome}>{registerMode ? "Create your account" : "Welcome back"}</Text>
            <Text style={styles.helper}>{registerMode ? "Start connecting with people who matter." : "Sign in to continue to your conversations."}</Text>
            {registerMode ? <TextInput value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor="#8993A4" style={styles.input} autoCapitalize="words" /> : null}
            <TextInput value={email} onChangeText={setEmail} placeholder="Email address" placeholderTextColor="#8993A4" style={styles.input} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
            <TextInput value={password} onChangeText={setPassword} placeholder="Password (at least 6 characters)" placeholderTextColor="#8993A4" style={styles.input} secureTextEntry />
            <Pressable disabled={busy} onPress={handleAuth} style={({ pressed }) => [styles.primary, pressed && styles.pressed, busy && styles.disabled]}>
              {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryText}>{registerMode ? "Create account" : "Sign in"}</Text>}
            </Pressable>
            <Pressable onPress={() => setRegisterMode(!registerMode)} style={styles.switchMode}>
              <Text style={styles.switchText}>{registerMode ? "Already have an account? Sign in" : "New to Sampark? Create account"}</Text>
            </Pressable>
            {!isSupabaseConfigured ? <Text style={styles.setupHint}>Developer setup required: configure Supabase before authentication can work.</Text> : null}
            <Text style={styles.footnote}>Your account details are sent to your configured Supabase project.</Text>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  const displayName = session.user.user_metadata?.display_name || session.user.email || "Sampark user";
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor="#F7F8FC" />
      <View style={styles.header}>
        <View><Text style={styles.brand}>Sampark</Text><Text style={styles.tagline}>Namaste, {displayName}</Text></View>
        <Pressable onPress={async () => { const { error } = await signOut(); if (error) Alert.alert("Sign out failed", error.message); }}><Text style={styles.signOut}>Sign out</Text></Pressable>
      </View>
      <View style={styles.search}><Text style={styles.searchText}>⌕   Search conversations</Text></View>
      <View style={styles.sectionRow}><Text style={styles.sectionTitle}>Messages</Text><Text style={styles.muted}>Your chats</Text></View>
      <View style={styles.empty}>
        <View style={styles.emptyIcon}><Text style={styles.emptyIconText}>✉</Text></View>
        <Text style={styles.emptyTitle}>Your chats start here</Text>
        <Text style={styles.emptyText}>Your account is ready. The next step is connecting contacts and creating real conversations.</Text>
      </View>
      <View style={styles.bottomNav}><Text style={styles.activeTab}>●  Chats</Text><Text style={styles.tab}>◉  Updates</Text><Text style={styles.tab}>▦  Communities</Text><Text style={styles.tab}>◎  Calls</Text></View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: "#F7F8FC" },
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
  pressed: { opacity: 0.82 },
  disabled: { opacity: 0.6 },
  switchMode: { alignItems: "center", paddingVertical: 20 },
  switchText: { color: "#315E91", fontWeight: "600", fontSize: 14 },
  setupHint: { color: "#A45B17", textAlign: "center", lineHeight: 19, fontSize: 12, marginTop: 4 },
  footnote: { color: "#9AA3B1", textAlign: "center", fontSize: 11, marginTop: 14 },
  header: { paddingHorizontal: 22, paddingTop: 18, paddingBottom: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  signOut: { color: "#315E91", fontWeight: "700" },
  search: { marginHorizontal: 20, padding: 15, borderRadius: 14, backgroundColor: "#EDEFF5" },
  searchText: { color: "#8A94A6", fontSize: 15 },
  sectionRow: { marginHorizontal: 22, marginTop: 27, marginBottom: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: { fontSize: 19, fontWeight: "700", color: "#1D2A3B" },
  muted: { color: "#5576A8", fontWeight: "600" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 42, paddingBottom: 70 },
  emptyIcon: { width: 76, height: 76, borderRadius: 26, backgroundColor: "#DDF3E6", alignItems: "center", justifyContent: "center", marginBottom: 18 },
  emptyIconText: { color: "#1D6B58", fontSize: 34 },
  emptyTitle: { color: "#1D2A3B", fontSize: 19, fontWeight: "800" },
  emptyText: { color: "#7C8798", fontSize: 14, textAlign: "center", lineHeight: 21, marginTop: 8 },
  bottomNav: { flexDirection: "row", justifyContent: "space-around", paddingVertical: 16, backgroundColor: "#FFFFFF", borderTopWidth: 1, borderTopColor: "#E9ECF2" },
  activeTab: { color: "#1D6B58", fontSize: 11, fontWeight: "700" },
  tab: { color: "#929BAA", fontSize: 11 }
});
