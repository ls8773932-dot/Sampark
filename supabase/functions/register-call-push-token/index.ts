import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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

    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anonKey || !serviceKey) {
      return Response.json({ error: "Push registration is not configured." }, { status: 503, headers: corsHeaders });
    }

    const authClient = createClient(url, anonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const jwt = authorization.slice("Bearer ".length);
    const { data: authData, error: authError } = await authClient.auth.getUser(jwt);
    if (authError || !authData.user) {
      return Response.json({ error: "Invalid or expired session" }, { status: 401, headers: corsHeaders });
    }

    const body = await req.json().catch(() => ({}));
    const platform = body?.platform;
    const pushToken = typeof body?.pushToken === "string" ? body.pushToken.trim() : "";
    const deviceId = typeof body?.deviceId === "string" ? body.deviceId.slice(0, 160) : null;
    if (!["ios_voip", "android_fcm"].includes(platform) || pushToken.length < 20 || pushToken.length > 4096) {
      return Response.json({ error: "A valid platform and native push token are required." }, { status: 400, headers: corsHeaders });
    }

    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await admin.from("call_push_tokens").upsert({
      user_id: authData.user.id,
      platform,
      push_token: pushToken,
      device_id: deviceId,
      updated_at: new Date().toISOString(),
    }, { onConflict: "push_token" });
    if (error) throw error;

    return Response.json({ registered: true }, { status: 200, headers: corsHeaders });
  } catch (error) {
    console.error("register-call-push-token failed:", error);
    return Response.json({ error: "Could not register native call push token." }, { status: 500, headers: corsHeaders });
  }
});
