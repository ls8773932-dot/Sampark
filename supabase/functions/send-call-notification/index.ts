import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const expected = Deno.env.get("SAMPARK_WEBHOOK_SECRET");
  if (!expected || req.headers.get("x-sampark-webhook-secret") !== expected) {
    return new Response("Unauthorized", { status: 401 });
  }

  try {
    const payload = await req.json();
    const invitation = payload?.record;
    if (!invitation?.id || !invitation?.recipient_id || invitation.status !== "ringing") {
      return Response.json({ ignored: true });
    }
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) throw new Error("Supabase server configuration is missing");

    const admin = createClient(url, serviceKey);
    const [{ data: devices, error: devicesError }, { data: caller }] = await Promise.all([
      admin.from("device_push_tokens").select("id,expo_push_token").eq("user_id", invitation.recipient_id),
      admin.from("profiles").select("display_name").eq("id", invitation.caller_id).maybeSingle()
    ]);
    if (devicesError) throw devicesError;
    if (!devices?.length) return Response.json({ sent: 0 });

    const title = invitation.video ? "Incoming video call" : "Incoming voice call";
    const body = (caller?.display_name?.trim() || "Someone") + " is calling you on Sampark";
    const messages = devices.map((device) => ({
      to: device.expo_push_token,
      sound: "default",
      channelId: "calls",
      title,
      body,
      priority: "high",
      ttl: 45,
      data: {
        callInvitationId: invitation.id,
        conversationId: invitation.conversation_id,
        callId: invitation.call_id,
        type: "incoming_call"
      }
    }));

    const response = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Accept": "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(messages)
    });
    const result = await response.json();
    if (!response.ok) return Response.json({ error: "Expo Push request failed" }, { status: 502 });
    return Response.json({ sent: messages.length, tickets: result.data ?? result });
  } catch (error) {
    console.error("send-call-notification failed:", error);
    return Response.json({ error: "Call notification delivery failed" }, { status: 500 });
  }
});
