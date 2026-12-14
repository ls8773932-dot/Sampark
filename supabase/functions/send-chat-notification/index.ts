import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const webhookSecret = Deno.env.get("SAMPARK_WEBHOOK_SECRET")!;

Deno.serve(async (request) => {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!webhookSecret || request.headers.get("x-sampark-webhook-secret") !== webhookSecret) {
    return new Response("Unauthorized", { status: 401 });
  }

  try {
    const payload = await request.json();
    if (payload.type !== "INSERT" || payload.table !== "messages" || !payload.record) {
      return Response.json({ ignored: true });
    }
    const message = payload.record;
    if (!message.conversation_id || !message.sender_id || !message.body || message.deleted_at) {
      return Response.json({ ignored: true });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    const [{ data: members, error: membersError }, { data: sender }] = await Promise.all([
      supabase.from("conversation_members").select("user_id")
        .eq("conversation_id", message.conversation_id)
        .neq("user_id", message.sender_id),
      supabase.from("profiles").select("display_name").eq("id", message.sender_id).maybeSingle()
    ]);
    if (membersError) throw membersError;

    const recipientIds = (members ?? []).map((item) => item.user_id);
    if (!recipientIds.length) return Response.json({ sent: 0 });

    const { data: devices, error: devicesError } = await supabase
      .from("device_push_tokens").select("id,expo_push_token").in("user_id", recipientIds);
    if (devicesError) throw devicesError;
    if (!devices?.length) return Response.json({ sent: 0 });

    const senderName = sender?.display_name?.trim() || "Someone";
    const preview = String(message.body).slice(0, 120);
    const payloads = devices.map((device) => ({
      to: device.expo_push_token,
      sound: "default",
      channelId: "messages",
      title: senderName,
      body: preview,
      data: { conversationId: message.conversation_id, messageId: message.id },
      priority: "high"
    }));

    const expoResponse = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Accept": "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(payloads)
    });
    const expoResult = await expoResponse.json();
    if (!expoResponse.ok) {
      return Response.json({ error: "Expo Push Service request failed", details: expoResult }, { status: 502 });
    }

    const tickets = Array.isArray(expoResult.data) ? expoResult.data : [expoResult.data];
    const invalidIds = tickets.flatMap((ticket: { status?: string; details?: { error?: string } }, index: number) =>
      ticket?.details?.error === "DeviceNotRegistered" ? [devices[index].id] : []
    );
    if (invalidIds.length) {
      await supabase.from("device_push_tokens").delete().in("id", invalidIds);
    }
    return Response.json({ sent: payloads.length, invalidTokensRemoved: invalidIds.length });
  } catch (error) {
    console.error("send-chat-notification error:", error);
    return Response.json({ error: "Notification processing failed" }, { status: 500 });
  }
});
