import { supabase } from "./supabase";

export type StatusUpdate = {
  id: string;
  author_id: string;
  content: string;
  created_at: string;
  expires_at: string;
  display_name: string;
};

export async function loadStatuses() {
  const result = await supabase
    .from("status_updates")
    .select("id,author_id,content,created_at,expires_at")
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
  return {
    data: (result.data ?? []).map((row) => ({ ...row, display_name: names.get(row.author_id) || "Sampark user" })),
    error: null
  };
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
