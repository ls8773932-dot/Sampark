# Sampark

Sampark is a cross-platform messaging app starter for Android and iOS, built with React Native, Expo, TypeScript, and Supabase.

## Implemented foundation
- Expo app shell for Android and iOS
- Email/password registration and sign-in UI
- Supabase Auth client with persisted sessions
- Initial PostgreSQL schema for profiles, conversations, members, and messages
- Row Level Security policies for core chat tables

## Local setup
1. Install Node.js LTS.
2. Install dependencies with `npm install`.
3. Create a Supabase project.
4. In the Supabase SQL Editor, run the contents of `supabase/schema.sql`.
5. Copy `.env.example` to `.env`.
6. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` to your Supabase project URL and publishable/anon key.
7. Start the app with `npx expo start`.
8. Open it with Expo Go or a development build.

## Important security notes
- Never put a Supabase service-role key in the mobile app or commit it to GitHub.
- The mobile app may contain only the project's publishable/anon key; access is controlled by Row Level Security.
- The included schema is an initial development baseline, not a production security certification.
- End-to-end encryption, comprehensive media validation, abuse reporting, blocking, rate limits, and secure voice/video calling are not implemented yet.
- Do not use this starter for sensitive real-world conversations until the security model has been independently reviewed.

## Implemented messaging foundation
- Search registered users by public display name.
- Start or reopen a one-to-one conversation.
- Load and send text messages.
- Receive new messages through Supabase Realtime.

## Implemented group and media foundation
- Create named groups and select registered members (2–100 people).
- Store attachment metadata in a dedicated table.
- Create a private Supabase Storage bucket with member-scoped upload/read policies.
- Pick and upload photos/videos from the device library and PDF/text documents from the file picker (50 MB maximum).
- Display uploaded images inline and open other attachments through short-lived signed links.
- Register Expo push tokens per signed-in device and handle foreground notifications.
- Open the matching conversation when a user taps a push notification, including when the app is launched from a notification.

## Push notification deployment
1. Replace `REPLACE_WITH_EAS_PROJECT_ID` in `app.json` with the project ID created by `eas init` (or set `EXPO_PUBLIC_EAS_PROJECT_ID`).
2. Run the updated `supabase/schema.sql` in the Supabase SQL Editor to create the `device_push_tokens` table.
3. Deploy the Edge Function: `supabase functions deploy send-chat-notification --no-verify-jwt`.
4. Set Edge Function secrets: `supabase secrets set SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... SAMPARK_WEBHOOK_SECRET=...`.
5. In Supabase Dashboard, create a Database Webhook for `public.messages`, event `INSERT`, pointing to `/functions/v1/send-chat-notification` and send header `x-sampark-webhook-secret` with the same secret value.
6. Create a development build; remote push notifications do not work in Expo Go on Android.

## Next milestones
1. Attachment thumbnails for video and in-app document preview.
2. Audited end-to-end encryption and secure voice/video calling.
3. Hindi and other Indian-language localization.
