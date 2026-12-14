import { supabase } from "./supabase";

export type CallCredentials = {
  serverUrl: string;
  token: string;
  roomName: string;
  video: boolean;
};

export async function createCallCredentials(conversationId: string, video: boolean) {
  const { data, error } = await supabase.functions.invoke("create-call-token", {
    body: { conversationId, video },
  });
  if (error) return { data: null as CallCredentials | null, error };
  if (!data?.serverUrl || !data?.token || !data?.roomName) {
    return {
      data: null as CallCredentials | null,
      error: new Error(data?.error || "Call service returned an invalid response."),
    };
  }
  return { data: data as CallCredentials, error: null };
}
