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


export type ChatAttachment = { id: string; message_id: string; conversation_id: string; sender_id: string; storage_path: string; file_name: string; mime_type: string; size_bytes: number; signedUrl?: string };

export async function uploadChatAttachment(conversationId: string, senderId: string, file: { uri: string; name: string; mimeType: string; size: number }) {
  const { File } = await import('expo-file-system');
  const localFile = new File(file.uri);
  const actualSize = file.size || localFile.size;
  if (!actualSize || actualSize > 50 * 1024 * 1024) return { data: null, error: new Error('File must be smaller than 50 MB.') };
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100) || 'attachment';
  const path = conversationId + '/' + senderId + '/' + Date.now() + '-' + safeName;
  const body = file.mimeType.startsWith('image/') ? '📷 Photo' : file.mimeType.startsWith('video/') ? '🎬 Video' : '📎 ' + safeName;
  const message = await supabase.from('messages').insert({ conversation_id: conversationId, sender_id: senderId, body }).select('id').single();
  if (message.error || !message.data) return { data: null, error: message.error || new Error('Could not create message.') };
  const uploaded = await supabase.storage.from('sampark-chat-media').upload(path, localFile, { contentType: file.mimeType || 'application/octet-stream', upsert: false });
  if (uploaded.error) { await supabase.from('messages').delete().eq('id', message.data.id); return { data: null, error: uploaded.error }; }
  const saved = await supabase.from('message_attachments').insert({ message_id: message.data.id, conversation_id: conversationId, sender_id: senderId, storage_path: path, file_name: safeName, mime_type: file.mimeType || 'application/octet-stream', size_bytes: actualSize }).select('*').single();
  if (saved.error || !saved.data) { await supabase.storage.from('sampark-chat-media').remove([path]); await supabase.from('messages').delete().eq('id', message.data.id); return { data: null, error: saved.error || new Error('Could not save attachment details.') }; }
  const signed = await supabase.storage.from('sampark-chat-media').createSignedUrl(path, 3600);
  return { data: { ...saved.data, signedUrl: signed.data?.signedUrl }, error: signed.error };
}

export async function loadChatAttachments(conversationId: string) {
  const result = await supabase.from('message_attachments').select('id,message_id,conversation_id,sender_id,storage_path,file_name,mime_type,size_bytes').eq('conversation_id', conversationId).order('created_at', { ascending: true });
  if (result.error) return { data: [] as ChatAttachment[], error: result.error };
  const data = await Promise.all((result.data || []).map(async (item) => { const signed = await supabase.storage.from('sampark-chat-media').createSignedUrl(item.storage_path, 3600); return { ...item, signedUrl: signed.data?.signedUrl }; }));
  return { data, error: null };
}