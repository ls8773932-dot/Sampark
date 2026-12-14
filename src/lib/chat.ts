import { supabase } from "./supabase";

export type Person = { id: string; display_name: string; avatar_url: string | null };
export type ChatSummary = {
  id: string;
  title: string;
  lastMessage: string;
  updatedAt: string;
};

export async function findPeople(search: string, myUserId: string) {
  const term = search.trim();
  if (!term) return { data: [] as Person[], error: null };
  return supabase
    .from("profiles")
    .select("id,display_name,avatar_url")
    .neq("id", myUserId)
    .ilike("display_name", `%${term}%`)
    .order("display_name")
    .limit(20);
}

export async function startDirectChat(targetUserId: string) {
  return supabase.rpc("create_direct_conversation", { target_user_id: targetUserId });
}

export async function loadChats(myUserId: string) {
  const memberships = await supabase
    .from("conversation_members")
    .select("conversation_id")
    .eq("user_id", myUserId);
  if (memberships.error) return { data: [] as ChatSummary[], error: memberships.error };
  const ids = (memberships.data ?? []).map((item) => item.conversation_id);
  if (!ids.length) return { data: [] as ChatSummary[], error: null };

  const conversations = await supabase
    .from("conversations")
    .select("id,title,is_group,created_at")
    .in("id", ids)
    .order("created_at", { ascending: false });
  if (conversations.error) return { data: [] as ChatSummary[], error: conversations.error };

  const summaries = await Promise.all((conversations.data ?? []).map(async (conversation) => {
    const members = await supabase
      .from("conversation_members")
      .select("user_id")
      .eq("conversation_id", conversation.id);
    const peerIds = (members.data ?? []).map((member) => member.user_id).filter((id) => id !== myUserId);
    const profiles = peerIds.length
      ? await supabase.from("profiles").select("id,display_name").in("id", peerIds)
      : { data: [], error: null };
    const latest = await supabase
      .from("messages")
      .select("body,created_at")
      .eq("conversation_id", conversation.id)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const names = (profiles.data ?? []).map((person) => person.display_name || "Sampark user");
    return {
      id: conversation.id,
      title: conversation.title || names.join(", ") || "Conversation",
      lastMessage: latest.data?.body || "No messages yet",
      updatedAt: latest.data?.created_at || conversation.created_at
    };
  }));
  summaries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return { data: summaries, error: null };
}

export async function loadMessages(conversationId: string) {
  return supabase
    .from("messages")
    .select("id,conversation_id,sender_id,body,created_at")
    .eq("conversation_id", conversationId)
    .is("deleted_at", null)
    .order("created_at", { ascending: true })
    .limit(100);
}

export async function sendMessage(conversationId: string, senderId: string, body: string) {
  return supabase.from("messages").insert({
    conversation_id: conversationId,
    sender_id: senderId,
    body: body.trim()
  });
}


export async function createGroupChat(groupTitle: string, memberIds: string[]) {
  return supabase.rpc("create_group_conversation", {
    group_title: groupTitle.trim(),
    member_ids: memberIds
  });
}
