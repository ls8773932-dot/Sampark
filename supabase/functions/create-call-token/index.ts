import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { AccessToken } from "npm:livekit-server-sdk";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405, headers: corsHeaders });
  }

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return Response.json({ error: "Sign-in required" }, { status: 401, headers: corsHeaders });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const livekitUrl = Deno.env.get("LIVEKIT_URL");
    const livekitApiKey = Deno.env.get("LIVEKIT_API_KEY");
    const livekitApiSecret = Deno.env.get("LIVEKIT_API_SECRET");
    if (!supabaseUrl || !anonKey || !serviceRoleKey || !livekitUrl || !livekitApiKey || !livekitApiSecret) {
      return Response.json({ error: "Call service is not configured on the server." }, { status: 503, headers: corsHeaders });
    }

    const jwt = authorization.slice("Bearer ".length);
    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await authClient.auth.getUser(jwt);
    if (authError || !authData.user) {
      return Response.json({ error: "Invalid or expired session" }, { status: 401, headers: corsHeaders });
    }

    const body = await req.json().catch(() => ({}));
    const conversationId = body?.conversationId;
    const video = body?.video === true;
    const callId = body?.callId;
    if (typeof conversationId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(conversationId)) {
      return Response.json({ error: "A valid conversationId is required." }, { status: 400, headers: corsHeaders });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: membership, error: membershipError } = await admin
      .from("conversation_members")
      .select("conversation_id")
      .eq("conversation_id", conversationId)
      .eq("user_id", authData.user.id)
      .maybeSingle();
    if (membershipError || !membership) {
      return Response.json({ error: "You are not a member of this conversation." }, { status: 403, headers: corsHeaders });
    }

    if (typeof callId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(callId)) {
      return Response.json({ error: "A valid callId is required." }, { status: 400, headers: corsHeaders });
    }
    const { data: invitation, error: invitationError } = await admin
      .from("call_invitations")
      .select("call_id")
      .eq("call_id", callId)
      .eq("conversation_id", conversationId)
      .or("caller_id.eq." + authData.user.id + ",recipient_id.eq." + authData.user.id)
      .in("status", ["ringing", "accepted"])
      .limit(1)
      .maybeSingle();
    if (invitationError || !invitation) {
      return Response.json({ error: "You are not an active participant in this call." }, { status: 403, headers: corsHeaders });
    }

    const roomName = "sampark-call-" + callId;
    const displayName = String(authData.user.user_metadata?.display_name || authData.user.email || "Sampark user").slice(0, 80);
    const token = new AccessToken(livekitApiKey, livekitApiSecret, {
      identity: authData.user.id,
      name: displayName,
      ttl: "10m",
    });
    token.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });
    const participantToken = await token.toJwt();

    return Response.json({
      serverUrl: livekitUrl,
      token: participantToken,
      roomName,
      video,
    }, { status: 200, headers: corsHeaders });
  } catch (error) {
    console.error("create-call-token failed:", error);
    return Response.json({ error: "Unable to create a call token." }, { status: 500, headers: corsHeaders });
  }
});
