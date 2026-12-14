import { supabase } from "./supabase";

export type CallCredentials = {
  serverUrl: string;
  token: string;
  roomName: string;
  video: boolean;
};

export type CallInvitation = {
  id: string;
  call_id: string;
  conversation_id: string;
  caller_id: string;
  recipient_id: string;
  video: boolean;
  status: "ringing" | "accepted" | "rejected" | "cancelled" | "ended" | "missed";
  created_at: string;
};

function createUuid() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (character) => {
    const random = Math.floor(Math.random() * 16);
    return (character === "x" ? random : (random & 0x3) | 0x8).toString(16);
  });
}

export async function createCallCredentials(conversationId: string, video: boolean, callId: string) {
  const { data, error } = await supabase.functions.invoke("create-call-token", {
    body: { conversationId, video, callId },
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

export async function createCallInvitations(conversationId: string, callerId: string, video: boolean) {
  const { data: members, error: membersError } = await supabase
    .from("conversation_members")
    .select("user_id")
    .eq("conversation_id", conversationId)
    .neq("user_id", callerId);
  if (membersError) return { data: null as string | null, error: membersError };
  if (!members?.length) {
    return { data: null as string | null, error: new Error("There is nobody else in this conversation to call.") };
  }

  const callId = createUuid();
  const invitations = members.map((member) => ({
    call_id: callId,
    conversation_id: conversationId,
    caller_id: callerId,
    recipient_id: member.user_id,
    video,
  }));
  const { error } = await supabase.from("call_invitations").insert(invitations);
  if (error) return { data: null as string | null, error };
  return { data: callId, error: null };
}

export async function respondToCallInvitation(invitationId: string, response: "accepted" | "rejected" | "missed") {
  return supabase.rpc("respond_to_call_invitation", {
    invitation_id: invitationId,
    response,
  });
}

export async function endCallInvitations(callId: string, status: "cancelled" | "ended") {
  return supabase.rpc("end_call_invitations", {
    target_call_id: callId,
    final_status: status,
  });
}

export async function getCallInvitation(invitationId: string) {
  return supabase.from("call_invitations")
    .select("id,call_id,conversation_id,caller_id,recipient_id,video,status,created_at")
    .eq("id", invitationId)
    .maybeSingle();
}

export async function getCallInvitationByCallId(callId: string, recipientId: string) {
  return supabase.from("call_invitations")
    .select("id,call_id,conversation_id,caller_id,recipient_id,video,status,created_at")
    .eq("call_id", callId)
    .eq("recipient_id", recipientId)
    .maybeSingle();
}

export async function hasActiveCallInvitations(callId: string) {
  const { data, error } = await supabase.from("call_invitations")
    .select("id")
    .eq("call_id", callId)
    .in("status", ["ringing", "accepted"])
    .limit(1);
  return { active: !!data?.length, error };
}


export type CallHistoryRow = {
  call_id: string;
  conversation_id: string;
  caller_id: string;
  recipient_id: string;
  video: boolean;
  status: CallInvitation["status"];
  created_at: string;
};

export async function loadCallHistory(userId: string) {
  return supabase.from("call_invitations")
    .select("call_id,conversation_id,caller_id,recipient_id,video,status,created_at")
    .or("caller_id.eq." + userId + ",recipient_id.eq." + userId)
    .order("created_at", { ascending: false })
    .limit(100);
}


export async function expireStaleCallInvitations() {
  return supabase.rpc("expire_stale_call_invitations");
}
