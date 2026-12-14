import { createClient } from "https://esm.sh/@supabase/supabase-js@2";


let cachedApnsProviderToken: { value: string; expiresAt: number } | null = null;

async function createApnsProviderToken(teamId: string, keyId: string, privateKeyPem: string) {
  if (cachedApnsProviderToken && cachedApnsProviderToken.expiresAt > Date.now() + 60_000) {
    return cachedApnsProviderToken.value;
  }
  const pem = privateKeyPem.replace(/-----BEGIN PRIVATE KEY-----/g, "").replace(/-----END PRIVATE KEY-----/g, "").replace(/\s/g, "");
  const der = Uint8Array.from(atob(pem), (character) => character.charCodeAt(0));
  const key = await crypto.subtle.importKey(
    "pkcs8", der, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"],
  );
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: "ES256", kid: keyId }));
  const claims = base64Url(JSON.stringify({ iss: teamId, iat: now }));
  const unsigned = header + "." + claims;
  const signature = new Uint8Array(await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(unsigned),
  ));
  const token = unsigned + "." + base64Url(signature);
  cachedApnsProviderToken = { value: token, expiresAt: Date.now() + 50 * 60 * 1000 };
  return token;
}

async function sendIosVoipPush(
  token: string,
  data: Record<string, string>,
  credentials: { teamId: string; keyId: string; privateKey: string; bundleId: string; sandbox: boolean },
) {
  const providerToken = await createApnsProviderToken(
    credentials.teamId, credentials.keyId, credentials.privateKey,
  );
  const host = credentials.sandbox ? "https://api.sandbox.push.apple.com" : "https://api.push.apple.com";
  return fetch(host + "/3/device/" + encodeURIComponent(token), {
    method: "POST",
    headers: {
      authorization: "bearer " + providerToken,
      "apns-topic": credentials.bundleId + ".voip",
      "apns-push-type": "voip",
      "apns-priority": "10",
      "apns-expiration": "0",
      "content-type": "application/json",
    },
    body: JSON.stringify({ aps: { "content-available": 1 }, ...data }),
  });
}

let cachedGoogleAccessToken: { value: string; expiresAt: number } | null = null;

function base64Url(value: string | Uint8Array) {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

async function createGoogleAccessToken(serviceAccount: {
  client_email: string;
  private_key: string;
}) {
  if (cachedGoogleAccessToken && cachedGoogleAccessToken.expiresAt > Date.now() + 60_000) {
    return cachedGoogleAccessToken.value;
  }

  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64Url(JSON.stringify({
    iss: serviceAccount.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  }));
  const unsigned = header + "." + claims;
  const pem = serviceAccount.private_key
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s/g, "");
  const der = Uint8Array.from(atob(pem), (character) => character.charCodeAt(0));
  const key = await crypto.subtle.importKey(
    "pkcs8",
    der,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = new Uint8Array(await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    new TextEncoder().encode(unsigned),
  ));
  const assertion = unsigned + "." + base64Url(signature);
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  const result = await response.json();
  if (!response.ok || typeof result.access_token !== "string") {
    console.error("Google OAuth token exchange failed:", result.error || response.status);
    throw new Error("Could not authenticate with Firebase Cloud Messaging");
  }
  cachedGoogleAccessToken = {
    value: result.access_token,
    expiresAt: Date.now() + Number(result.expires_in || 3600) * 1000,
  };
  return result.access_token as string;
}

async function sendAndroidCallPush(
  serviceAccount: { client_email: string; private_key: string; project_id: string },
  token: string,
  data: Record<string, string>,
) {
  const accessToken = await createGoogleAccessToken(serviceAccount);
  return fetch(
    `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(serviceAccount.project_id)}/messages:send`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: {
          token,
          data,
          android: {
            priority: "HIGH",
            ttl: "45s",
            direct_boot_ok: true,
          },
        },
      }),
    },
  );
}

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

    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const [{ data: devices, error: devicesError }, { data: nativeDevices, error: nativeError }, { data: iosDevices, error: iosError }, { data: caller }] =
      await Promise.all([
        admin.from("device_push_tokens").select("id,expo_push_token").eq("user_id", invitation.recipient_id),
        admin.from("call_push_tokens").select("id,push_token").eq("user_id", invitation.recipient_id)
          .eq("platform", "android_fcm"),
        admin.from("call_push_tokens").select("id,push_token").eq("user_id", invitation.recipient_id)
          .eq("platform", "ios_voip"),
        admin.from("profiles").select("display_name").eq("id", invitation.caller_id).maybeSingle(),
      ]);
    if (devicesError) throw devicesError;
    if (nativeError) throw nativeError;
    if (iosError) throw iosError;

    const title = invitation.video ? "Incoming video call" : "Incoming voice call";
    const callerName = caller?.display_name?.trim() || "Someone";
    const body = callerName + " is calling you on Sampark";
    const callData = {
      type: "incoming_call",
      callInvitationId: String(invitation.id),
      conversationId: String(invitation.conversation_id),
      callId: String(invitation.call_id),
      callerId: String(invitation.caller_id),
      callerName,
      video: String(Boolean(invitation.video)),
    };

    // Native FCM data messages are high priority and contain no private message content.
    // Keep Expo notifications as a compatibility path until native call handling is installed.
    const serviceAccountJson = Deno.env.get("FIREBASE_SERVICE_ACCOUNT_JSON");
    let fcmSent = 0;
    const invalidNativeTokenIds: string[] = [];
    if (serviceAccountJson && nativeDevices?.length) {
      const serviceAccount = JSON.parse(serviceAccountJson);
      if (!serviceAccount.client_email || !serviceAccount.private_key || !serviceAccount.project_id) {
        throw new Error("Firebase service account JSON is missing required fields");
      }
      const outcomes = await Promise.all(nativeDevices.map(async (device) => {
        const response = await sendAndroidCallPush(serviceAccount, device.push_token, callData);
        if (response.ok) return { sent: true, id: device.id };
        const result = await response.json().catch(() => ({}));
        const errorCode = result?.error?.details?.find?.((item: { errorCode?: string }) => item.errorCode)
          ?.errorCode;
        if (response.status === 404 || errorCode === "UNREGISTERED") {
          invalidNativeTokenIds.push(device.id);
        } else {
          console.error("FCM call push failed:", response.status, result?.error?.status || "unknown");
        }
        return { sent: false, id: device.id };
      }));
      fcmSent = outcomes.filter((item) => item.sent).length;
      if (invalidNativeTokenIds.length) {
        const { error } = await admin.from("call_push_tokens").delete().in("id", invalidNativeTokenIds);
        if (error) console.error("Could not remove invalid FCM tokens:", error.message);
      }
    }


    const apnsTeamId = Deno.env.get("APNS_TEAM_ID");
    const apnsKeyId = Deno.env.get("APNS_KEY_ID");
    const apnsPrivateKey = Deno.env.get("APNS_AUTH_KEY_P8");
    const apnsBundleId = Deno.env.get("APNS_BUNDLE_ID");
    const apnsConfigured = Boolean(apnsTeamId && apnsKeyId && apnsPrivateKey && apnsBundleId);
    let apnsSent = 0;
    const invalidApnsTokenIds: string[] = [];
    if (apnsConfigured && iosDevices?.length) {
      const credentials = {
        teamId: apnsTeamId!,
        keyId: apnsKeyId!,
        privateKey: apnsPrivateKey!,
        bundleId: apnsBundleId!,
        sandbox: Deno.env.get("APNS_USE_SANDBOX") === "true",
      };
      const outcomes = await Promise.all(iosDevices.map(async (device) => {
        const response = await sendIosVoipPush(device.push_token, callData, credentials);
        if (response.ok) return { sent: true };
        const result = await response.json().catch(() => ({}));
        const reason = result?.reason || "unknown";
        if (response.status === 410 || reason === "Unregistered") invalidApnsTokenIds.push(device.id);
        console.error("APNs VoIP call push failed:", response.status, reason);
        return { sent: false };
      }));
      apnsSent = outcomes.filter((item) => item.sent).length;
      if (invalidApnsTokenIds.length) {
        const { error } = await admin.from("call_push_tokens").delete().in("id", invalidApnsTokenIds);
        if (error) console.error("Could not remove invalid APNs VoIP tokens:", error.message);
      }
    }

    const messages = (devices ?? []).map((device) => ({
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
        type: "incoming_call",
      },
    }));

    let expoSent = 0;
    if (messages.length) {
      const response = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: { "Accept": "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(messages),
      });
      const result = await response.json();
      if (!response.ok) return Response.json({ error: "Expo Push request failed" }, { status: 502 });
      expoSent = messages.length;
      const tickets = Array.isArray(result.data) ? result.data : [result.data];
      const invalidIds = tickets.flatMap((ticket: { details?: { error?: string } }, index: number) =>
        ticket?.details?.error === "DeviceNotRegistered" ? [devices[index].id] : []
      );
      if (invalidIds.length) {
        const { error } = await admin.from("device_push_tokens").delete().in("id", invalidIds);
        if (error) console.error("Could not remove invalid Expo tokens:", error.message);
      }
    }

    return Response.json({
      expoSent,
      fcmSent,
      apnsSent,
      nativeApnsConfigured: apnsConfigured,
      invalidApnsTokensRemoved: invalidApnsTokenIds.length,
      nativeFcmConfigured: Boolean(serviceAccountJson),
      invalidFcmTokensRemoved: invalidNativeTokenIds.length,
    });
  } catch (error) {
    console.error("send-call-notification failed:", error);
    return Response.json({ error: "Call notification delivery failed" }, { status: 500 });
  }
});
