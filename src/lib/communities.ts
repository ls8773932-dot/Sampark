import { supabase } from "./supabase";

export type Community = {
  id: string;
  name: string;
  description: string;
  owner_id: string;
  is_public: boolean;
  created_at: string;
  member_count?: number;
};

export type CommunityPost = {
  id: string;
  community_id: string;
  author_id: string;
  body: string;
  created_at: string;
};

export async function listCommunities() {
  const result = await supabase
    .from("communities")
    .select("id,name,description,owner_id,is_public,created_at")
    .eq("is_public", true)
    .order("created_at", { ascending: false })
    .limit(100);
  if (result.error) return { data: [] as Community[], error: result.error };
  const rows = result.data ?? [];
  const counts = await Promise.all(rows.map(async (community) => {
    const count = await supabase.rpc("get_public_community_member_count", {
      target_community_id: community.id,
    });
    return { id: community.id, count: count.data ?? 0 };
  }));
  return {
    data: rows.map((community) => ({
      ...community,
      member_count: counts.find((item) => item.id === community.id)?.count ?? 0,
    })) as Community[],
    error: null,
  };
}

export async function createCommunity(name: string, description: string) {
  return supabase.rpc("create_community", {
    community_name: name.trim(),
    community_description: description.trim(),
  });
}

export async function isCommunityMember(communityId: string, userId: string) {
  return supabase.from("community_members")
    .select("user_id")
    .eq("community_id", communityId)
    .eq("user_id", userId)
    .maybeSingle();
}

export async function joinCommunity(communityId: string, userId: string) {
  return supabase.from("community_members").insert({
    community_id: communityId,
    user_id: userId,
  });
}

export async function leaveCommunity(communityId: string) {
  return supabase.from("community_members").delete().eq("community_id", communityId);
}

export async function listCommunityPosts(communityId: string) {
  return supabase
    .from("community_posts")
    .select("id,community_id,author_id,body,created_at")
    .eq("community_id", communityId)
    .order("created_at", { ascending: false })
    .limit(100);
}

export async function publishCommunityPost(communityId: string, authorId: string, body: string) {
  return supabase.from("community_posts").insert({
    community_id: communityId,
    author_id: authorId,
    body: body.trim(),
  });
}
