import { supabase } from "./supabase";

export type StatusUpdate = {
  id: string;
  author_id: string;
  content: string | null;
  media_path: string | null;
  media_mime_type: string | null;
  created_at: string;
  expires_at: string;
  display_name: string;
  media_url?: string;
};

export async function loadStatuses() {
  const result = await supabase
    .from("status_updates")
    .select("id,author_id,content,media_path,media_mime_type,created_at,expires_at")
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(100);
  if (result.error) return { data: [] as StatusUpdate[], error: result.error };
  const ids = Array.from(new Set((result.data ?? []).map((row) => row.author_id)));
  const profiles = ids.length
    ? await supabase.from("profiles").select("id,display_name").in("id", ids)
    : { data: [], error: null };
  if (profiles.error) return { data: [] as StatusUpdate[], error: profiles.error };
  const names = new Map((profiles.data ?? []).map((profile) => [profile.id, profile.display_name || "Sampark user"]));
  const data = await Promise.all((result.data ?? []).map(async (row) => {
    const signed = row.media_path
      ? await supabase.storage.from("sampark-status-media").createSignedUrl(row.media_path, 3600)
      : null;
    return {
      ...row,
      display_name: names.get(row.author_id) || "Sampark user",
      media_url: signed?.data?.signedUrl
    };
  }));
  return { data, error: null };
}

export async function publishStatus(authorId: string, content: string) {
  const trimmed = content.trim();
  if (!trimmed) return { error: new Error("Write something before posting.") };
  if (trimmed.length > 500) return { error: new Error("Status must be 500 characters or fewer.") };
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const result = await supabase.from("status_updates").insert({
    author_id: authorId,
    content: trimmed,
    expires_at: expiresAt
  });
  return { error: result.error };
}

export async function publishMediaStatus(authorId: string, file: { uri: string; name: string; mimeType: string; size: number }) {
  const { File } = await import("expo-file-system");
  const localFile = new File(file.uri);
  const actualSize = file.size || localFile.size;
  if (!actualSize || actualSize > 50 * 1024 * 1024) return { error: new Error("Status media must be smaller than 50 MB.") };
  if (!file.mimeType.startsWith("image/") && !file.mimeType.startsWith("video/")) {
    return { error: new Error("Choose an image or video.") };
  }
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-90) || "status-media";
  const path = authorId + "/" + Date.now() + "-" + safeName;
  const uploaded = await supabase.storage.from("sampark-status-media").upload(path, localFile, {
    contentType: file.mimeType,
    upsert: false
  });
  if (uploaded.error) return { error: uploaded.error };
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const saved = await supabase.from("status_updates").insert({
    author_id: authorId,
    content: null,
    media_path: path,
    media_mime_type: file.mimeType,
    expires_at: expiresAt
  });
  if (saved.error) {
    await supabase.storage.from("sampark-status-media").remove([path]);
    return { error: saved.error };
  }
  return { error: null };
}
