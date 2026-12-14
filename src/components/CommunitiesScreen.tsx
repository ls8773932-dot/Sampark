import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import {
  Community, CommunityPost, createCommunity, joinCommunity, leaveCommunity,
  listCommunities, listCommunityPosts, publishCommunityPost,
} from "../lib/communities";

export default function CommunitiesScreen({ userId }: { userId: string }) {
  const [communities, setCommunities] = useState<Community[]>([]);
  const [joined, setJoined] = useState<string[]>([]);
  const [selected, setSelected] = useState<Community | null>(null);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [draft, setDraft] = useState("");
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const result = await listCommunities();
      if (result.error) throw result.error;
      setCommunities(result.data);
      const membershipResults = await Promise.all(result.data.map(async (community) => {
        const membership = await import("../lib/supabase").then(({ supabase }) =>
          supabase.from("community_members").select("user_id").eq("community_id", community.id).eq("user_id", userId).maybeSingle()
        );
        return membership.data ? community.id : null;
      }));
      setJoined(membershipResults.filter((id): id is string => !!id));
    } catch (error) {
      Alert.alert("Communities unavailable", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const refreshPosts = useCallback(async (communityId: string) => {
    const result = await listCommunityPosts(communityId);
    if (result.error) Alert.alert("Could not load posts", result.error.message);
    else setPosts((result.data ?? []) as CommunityPost[]);
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function openCommunity(community: Community) {
    setSelected(community);
    setPosts([]);
    if (joined.includes(community.id)) await refreshPosts(community.id);
  }

  async function handleCreate() {
    if (!name.trim()) {
      Alert.alert("Name required", "Enter a name for your community.");
      return;
    }
    setCreating(true);
    try {
      const result = await createCommunity(name, description);
      if (result.error) throw result.error;
      setName("");
      setDescription("");
      await refresh();
      Alert.alert("Community created", "Your public community is ready.");
    } catch (error) {
      Alert.alert("Could not create community", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setCreating(false);
    }
  }

  async function handleJoin() {
    if (!selected) return;
    setWorking(true);
    try {
      const result = await joinCommunity(selected.id, userId);
      if (result.error) throw result.error;
      setJoined((current) => [...current, selected.id]);
      await refreshPosts(selected.id);
      Alert.alert("Joined", "You are now a member of this community.");
    } catch (error) {
      Alert.alert("Could not join", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setWorking(false);
    }
  }

  async function handleLeave() {
    if (!selected) return;
    setWorking(true);
    try {
      const result = await leaveCommunity(selected.id);
      if (result.error) throw result.error;
      setJoined((current) => current.filter((id) => id !== selected.id));
      setPosts([]);
      Alert.alert("Left community", "You are no longer a member.");
    } catch (error) {
      Alert.alert("Could not leave", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setWorking(false);
    }
  }

  async function handlePublish() {
    if (!selected || !draft.trim()) return;
    setWorking(true);
    try {
      const result = await publishCommunityPost(selected.id, draft);
      if (result.error) throw result.error;
      setDraft("");
      await refreshPosts(selected.id);
    } catch (error) {
      Alert.alert("Could not publish", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setWorking(false);
    }
  }

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#1D6B58" /></View>;

  if (selected) {
    const isMember = joined.includes(selected.id);
    return (
      <View style={styles.screen}>
        <View style={styles.detailHeader}>
          <Pressable onPress={() => setSelected(null)}><Text style={styles.back}>‹ Communities</Text></Pressable>
          <Text style={styles.title}>{selected.name}</Text>
          <Text style={styles.description}>{selected.description || "A Sampark public community."}</Text>
          <Text style={styles.meta}>{selected.member_count ?? 0} members</Text>
          <Pressable disabled={working || selected.owner_id === userId} onPress={isMember ? handleLeave : handleJoin} style={[styles.action, (working || selected.owner_id === userId) && styles.disabled]}>
            <Text style={styles.actionText}>{working ? "Please wait…" : selected.owner_id === userId ? "Community owner" : isMember ? "Leave community" : "Join community"}</Text>
          </Pressable>
        </View>
        {isMember ? (
          <>
            <View style={styles.composer}>
              <TextInput value={draft} onChangeText={setDraft} placeholder="Share an update with members…" placeholderTextColor="#8993A4" style={styles.input} multiline maxLength={1000} />
              <Pressable disabled={working || !draft.trim()} onPress={handlePublish} style={styles.send}><Text style={styles.sendText}>Post</Text></Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.list}>
              {posts.map((post) => <View key={post.id} style={styles.post}>
                <Text style={styles.postBody}>{post.body}</Text>
                <Text style={styles.postMeta}>{post.author_id === userId ? "You" : "Community member"} · {new Date(post.created_at).toLocaleString()}</Text>
              </View>)}
              {posts.length === 0 ? <Text style={styles.empty}>No posts yet. Start the conversation.</Text> : null}
            </ScrollView>
          </>
        ) : <Text style={styles.empty}>Join this community to read and publish posts.</Text>}
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.list}>
      <Text style={styles.title}>Communities</Text>
      <Text style={styles.description}>Find people around shared interests and take part in group discussions.</Text>
      <View style={styles.createPanel}>
        <Text style={styles.panelTitle}>Create a public community</Text>
        <TextInput value={name} onChangeText={setName} placeholder="Community name" placeholderTextColor="#8993A4" style={styles.input} maxLength={60} />
        <TextInput value={description} onChangeText={setDescription} placeholder="Description (optional)" placeholderTextColor="#8993A4" style={[styles.input, styles.multiline]} multiline maxLength={240} />
        <Pressable disabled={creating} onPress={handleCreate} style={[styles.action, creating && styles.disabled]}>
          <Text style={styles.actionText}>{creating ? "Creating…" : "Create community"}</Text>
        </Pressable>
      </View>
      <Text style={styles.panelTitle}>Discover communities</Text>
      {communities.map((community) => <Pressable key={community.id} onPress={() => void openCommunity(community)} style={styles.community}>
        <View style={styles.communityIcon}><Text style={styles.communityInitial}>{community.name.charAt(0).toUpperCase()}</Text></View>
        <View style={styles.communityCopy}>
          <Text style={styles.communityName}>{community.name}</Text>
          <Text style={styles.communityDescription} numberOfLines={2}>{community.description || "Public community"}</Text>
          <Text style={styles.postMeta}>{community.member_count ?? 0} members · {joined.includes(community.id) ? "Joined" : "Public"}</Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>)}
      {communities.length === 0 ? <Text style={styles.empty}>No public communities yet. Create the first one.</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F7F8FC" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  list: { padding: 20, paddingBottom: 34 },
  detailHeader: { padding: 20, backgroundColor: "#FFFFFF", borderBottomWidth: 1, borderBottomColor: "#E9ECF2" },
  back: { color: "#1D6B58", fontWeight: "700", marginBottom: 18 },
  title: { color: "#1D2A3B", fontSize: 23, fontWeight: "800", marginBottom: 7 },
  description: { color: "#778399", fontSize: 13, lineHeight: 19, marginBottom: 12 },
  meta: { color: "#55776C", fontSize: 12, marginBottom: 12 },
  createPanel: { backgroundColor: "#EAF2EF", borderRadius: 16, padding: 14, marginBottom: 22 },
  panelTitle: { color: "#1D2A3B", fontSize: 16, fontWeight: "800", marginBottom: 12 },
  input: { minHeight: 46, borderRadius: 11, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E4E8EF", paddingHorizontal: 13, paddingVertical: 10, color: "#1D2A3B", marginBottom: 10 },
  multiline: { minHeight: 70, textAlignVertical: "top" },
  action: { minHeight: 44, borderRadius: 12, backgroundColor: "#1D6B58", alignItems: "center", justifyContent: "center", paddingHorizontal: 14 },
  actionText: { color: "#FFFFFF", fontWeight: "800" },
  disabled: { opacity: 0.55 },
  community: { flexDirection: "row", alignItems: "center", backgroundColor: "#FFFFFF", borderRadius: 14, padding: 12, marginBottom: 10 },
  communityIcon: { width: 46, height: 46, borderRadius: 15, backgroundColor: "#DDF3E6", alignItems: "center", justifyContent: "center" },
  communityInitial: { color: "#1D6B58", fontSize: 19, fontWeight: "800" },
  communityCopy: { flex: 1, marginLeft: 12 },
  communityName: { color: "#1D2A3B", fontWeight: "800", fontSize: 15 },
  communityDescription: { color: "#778399", fontSize: 12, marginTop: 4 },
  postMeta: { color: "#929BAA", fontSize: 10, marginTop: 5 },
  chevron: { color: "#8090A4", fontSize: 25, paddingHorizontal: 7 },
  post: { backgroundColor: "#FFFFFF", borderRadius: 14, padding: 14, marginBottom: 10 },
  postBody: { color: "#263448", fontSize: 14, lineHeight: 21 },
  composer: { padding: 12, backgroundColor: "#FFFFFF", borderBottomWidth: 1, borderBottomColor: "#E9ECF2" },
  send: { alignSelf: "flex-end", backgroundColor: "#1D6B58", borderRadius: 10, paddingHorizontal: 20, paddingVertical: 10 },
  sendText: { color: "#FFFFFF", fontWeight: "800" },
  empty: { color: "#7C8798", textAlign: "center", padding: 24, lineHeight: 20 },
});
