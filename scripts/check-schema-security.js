const fs = require("node:fs");

const schema = fs.readFileSync("supabase/schema.sql", "utf8");

const requiredTables = [
  "profiles",
  "conversations",
  "conversation_members",
  "messages",
  "message_attachments",
  "device_push_tokens",
  "call_push_tokens",
  "call_invitations",
  "status_updates",
  "communities",
  "community_members",
  "community_posts",
];

const failures = [];

for (const table of requiredTables) {
  const createPattern = new RegExp(
    String.raw`create\\s+table\\s+if\\s+not\\s+exists\\s+public\\.${table}\\b`,
    "i",
  );
  const rlsPattern = new RegExp(
    String.raw`alter\\s+table\\s+public\\.${table}\\s+enable\\s+row\\s+level\\s+security\\b`,
    "i",
  );
  const policyPattern = new RegExp(
    String.raw`create\\s+policy\\s+[^;]+?\\s+on\\s+public\\.${table}\\b`,
    "i",
  );

  if (!createPattern.test(schema)) failures.push(`Missing required table: public.${table}`);
  if (!rlsPattern.test(schema)) failures.push(`RLS is not enabled for public.${table}`);
  if (!policyPattern.test(schema)) failures.push(`No policy found for public.${table}`);
}

for (const bucket of ["sampark-chat-media", "sampark-status-media"]) {
  const escaped = bucket.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const bucketPattern = new RegExp(
    String.raw`'${escaped}'\\s*,\\s*'${escaped}'\\s*,\\s*false\\b`,
    "i",
  );
  if (!bucketPattern.test(schema)) {
    failures.push(`Storage bucket ${bucket} must be explicitly private.`);
  }
}

for (const functionName of [
  "create_direct_conversation",
  "create_group_conversation",
  "respond_to_call_invitation",
  "end_call_invitations",
  "create_call_token",
  "create_community",
]) {
  if (!new RegExp(String.raw`create\\s+or\\s+replace\\s+function\\s+public\\.${functionName}\\b`, "i").test(schema)) {
    // create_call_token is an Edge Function, not a SQL function.
    if (functionName !== "create_call_token") failures.push(`Missing SQL function: public.${functionName}`);
  }
}

if (failures.length) {
  console.error("Sampark schema security checks failed:");
  for (const failure of failures) console.error(` - ${failure}`);
  process.exit(1);
}

console.log(`Sampark schema security checks passed (${requiredTables.length} tables, RLS, policies, and private storage buckets).`);
