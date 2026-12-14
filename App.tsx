import React from "react";
import {
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  Pressable,
  ScrollView
} from "react-native";

const conversations = [
  { name: "Family Group", message: "Good morning everyone ☀️", time: "9:42 AM", unread: 3, color: "#DDEBFF" },
  { name: "Aarav", message: "The photos look great!", time: "Yesterday", unread: 1, color: "#FCE7D8" },
  { name: "Priya", message: "Let's talk later.", time: "Yesterday", unread: 0, color: "#E8E1FF" },
  { name: "Sampark Updates", message: "Welcome to Sampark!", time: "Monday", unread: 0, color: "#DDF3E6" }
];

export default function App() {
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor="#F7F8FC" />
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>Sampark</Text>
          <Text style={styles.subtitle}>Apno se jude rahiye</Text>
        </View>
        <Pressable accessibilityRole="button" style={styles.headerButton}>
          <Text style={styles.headerButtonText}>＋</Text>
        </Pressable>
      </View>

      <View style={styles.search}>
        <Text style={styles.searchText}>⌕   Search conversations</Text>
      </View>

      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>Messages</Text>
        <Text style={styles.muted}>See all</Text>
      </View>

      <ScrollView contentContainerStyle={styles.list}>
        {conversations.map((chat) => (
          <Pressable key={chat.name} style={styles.chatRow}>
            <View style={[styles.avatar, { backgroundColor: chat.color }]}>
              <Text style={styles.avatarText}>{chat.name.charAt(0)}</Text>
            </View>
            <View style={styles.chatCopy}>
              <View style={styles.chatTop}>
                <Text style={styles.chatName}>{chat.name}</Text>
                <Text style={styles.time}>{chat.time}</Text>
              </View>
              <View style={styles.chatBottom}>
                <Text numberOfLines={1} style={styles.message}>{chat.message}</Text>
                {chat.unread > 0 ? <View style={styles.unread}><Text style={styles.unreadText}>{chat.unread}</Text></View> : null}
              </View>
            </View>
          </Pressable>
        ))}
      </ScrollView>

      <View style={styles.bottomNav}>
        <Text style={styles.activeTab}>●  Chats</Text>
        <Text style={styles.tab}>◉  Updates</Text>
        <Text style={styles.tab}>▦  Communities</Text>
        <Text style={styles.tab}>◎  Calls</Text>
      </View>
      <View style={styles.note}>
        <Text style={styles.noteText}>Preview screen · Chat features are coming next</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F7F8FC" },
  header: { paddingHorizontal: 22, paddingTop: 18, paddingBottom: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  brand: { fontSize: 30, fontWeight: "800", color: "#173B70", letterSpacing: -0.7 },
  subtitle: { marginTop: 3, color: "#778399", fontSize: 13 },
  headerButton: { width: 44, height: 44, borderRadius: 15, backgroundColor: "#173B70", alignItems: "center", justifyContent: "center" },
  headerButtonText: { color: "#FFFFFF", fontSize: 28, lineHeight: 31 },
  search: { marginHorizontal: 20, padding: 15, borderRadius: 14, backgroundColor: "#EDEFF5" },
  searchText: { color: "#8A94A6", fontSize: 15 },
  sectionRow: { marginHorizontal: 22, marginTop: 27, marginBottom: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: { fontSize: 19, fontWeight: "700", color: "#1D2A3B" },
  muted: { color: "#5576A8", fontWeight: "600" },
  list: { paddingHorizontal: 20, paddingBottom: 20 },
  chatRow: { flexDirection: "row", alignItems: "center", paddingVertical: 14 },
  avatar: { width: 52, height: 52, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 21, fontWeight: "700", color: "#25466F" },
  chatCopy: { flex: 1, marginLeft: 14, paddingBottom: 13, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#E2E6EE" },
  chatTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  chatName: { color: "#1E2B3D", fontWeight: "700", fontSize: 16 },
  time: { color: "#929BAA", fontSize: 11 },
  chatBottom: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 6 },
  message: { color: "#7C8798", fontSize: 13, flex: 1, marginRight: 8 },
  unread: { minWidth: 20, height: 20, borderRadius: 10, backgroundColor: "#247B63", alignItems: "center", justifyContent: "center", paddingHorizontal: 5 },
  unreadText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700" },
  bottomNav: { flexDirection: "row", justifyContent: "space-around", paddingVertical: 15, backgroundColor: "#FFFFFF", borderTopWidth: 1, borderTopColor: "#E9ECF2" },
  activeTab: { color: "#1D6B58", fontSize: 11, fontWeight: "700" },
  tab: { color: "#929BAA", fontSize: 11 },
  note: { alignItems: "center", paddingBottom: 9, backgroundColor: "#FFFFFF" },
  noteText: { color: "#A0A8B5", fontSize: 10 }
});
