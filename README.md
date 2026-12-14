# Sampark

Sampark is a cross-platform messaging app starter for Android and iOS, built with React Native, Expo, TypeScript, and Supabase.

## Implemented foundation

Continuous integration runs `npm run check` on pushes and pull requests to `main`.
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
8. Open it in a custom development build. Expo Go is not supported because Sampark imports native LiveKit and CallKeep modules.

## Important security notes
- Never put a Supabase service-role key in the mobile app or commit it to GitHub.
- The mobile app may contain only the project's publishable/anon key; access is controlled by Row Level Security.
- The included schema is an initial development baseline, not a production security certification.
- End-to-end encryption, comprehensive media validation, abuse reporting, and production-grade simultaneous-call/lifecycle handling are not implemented yet. Native VoIP push delivery has code groundwork but still needs cloud credentials, signed native builds, and physical-device verification.
- Do not use this starter for sensitive real-world conversations until the security model has been independently reviewed.

## Language support foundation
- Added an in-app language picker with persistent selection for the 22 languages listed in the Eighth Schedule of the Constitution, plus English fallback.
- The current translated surface includes main navigation, language controls, group toggle, sign-out, Status, and Communities in Hindi and English. Other listed languages currently use English fallback for those screens; full verified translations of authentication, chat content, calls, system alerts, and accessibility labels remain in progress. Do not treat localization as complete yet.

## Implemented messaging foundation
- Search registered users by public display name.
- Start or reopen a one-to-one conversation.
- Load and send text messages.
- Receive new messages through Supabase Realtime.
- Publish text status updates (up to 500 characters) and photo/video status updates, view active updates, and receive live refreshes through Supabase Realtime.
- Photo/video status media is stored in a private Supabase Storage bucket; media is limited to 50 MB and videos to 60 seconds. Status rows expire after 24 hours and signed media URLs are short-lived.
- Status updates expire after 24 hours; row-level security restricts publishing/deleting to the owner and hides expired updates. The current baseline makes active statuses visible to signed-in Sampark users (not yet limited to saved contacts).

## Implemented group and media foundation
- Create named groups and select registered members (2–100 people).
- Store attachment metadata in a dedicated table.
- Create a private Supabase Storage bucket with member-scoped upload/read policies.
- Pick and upload photos/videos from the device library and PDF/text documents from the file picker (50 MB maximum).
- Display uploaded images inline and open other attachments through short-lived signed links.
- Register Expo push tokens per signed-in device and handle foreground notifications.
- Open the matching conversation when a user taps a push notification, including when the app is launched from a notification.

## Push notification deployment
1. Install EAS CLI with `npm install -g eas-cli`, sign in using `eas login`, and link this app once with `eas init`. Build profiles are defined in `eas.json`; EAS writes the real project ID into app config when linked.
2. Run the updated `supabase/schema.sql` in the Supabase SQL Editor to create the `device_push_tokens` table.
3. Deploy the Edge Function: `supabase functions deploy send-chat-notification --no-verify-jwt`.
4. Set Edge Function secrets: `supabase secrets set SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... SAMPARK_WEBHOOK_SECRET=...`.
5. In Supabase Dashboard, create a Database Webhook for `public.messages`, event `INSERT`, pointing to `/functions/v1/send-chat-notification` and send header `x-sampark-webhook-secret` with the same secret value.
6. Create a development build; remote push notifications do not work in Expo Go on Android.

## Native call push implementation and device validation

- Added `public.call_push_tokens` for separate iOS PushKit VoIP and Android FCM registration tokens. The table intentionally has no client write policies.
- Added `register-call-push-token`, a JWT-verified Edge Function that associates a native token with the currently signed-in user. Deploy it with `supabase functions deploy register-call-push-token`.
- Android now requests the native device token through `expo-notifications` and submits it as `android_fcm` to `register-call-push-token` after notification permission is granted. This requires Firebase/FCM credentials in the native Android build; failures are logged without blocking chat login. Do not manually insert fake tokens.
- iOS now includes a native PushKit manager through `withSamparkVoipPush`: it registers a PKPushRegistry at native startup, forwards the VoIP token to the React Native module, and reports valid incoming-call payloads to CallKit from the native PushKit callback before forwarding the event to JavaScript. JavaScript registers the distinct `ios_voip` token with `register-call-push-token` and resolves the invitation without displaying a duplicate CallKit screen. This is repository implementation groundwork and still requires an iOS native build, Apple signing/capability setup, APNs VoIP provider delivery, and physical-device validation.
- iOS requires a real PushKit token, the Apple Push Notifications capability and VoIP background mode, plus an APNs provider request with `apns-push-type: voip` and a short expiration. Apple requires every received VoIP push to be reported to CallKit promptly; the native manager now does this for valid payloads. See [Apple PushKit guidance](https://developer.apple.com/documentation/pushkit/responding-to-voip-notifications-from-pushkit).
- Android now registers native FCM tokens and `send-call-notification` can send high-priority FCM data messages using the `FIREBASE_SERVICE_ACCOUNT_JSON` secret. iOS `ios_voip` tokens are now sent through APNs using token-based provider authentication and the `.voip` topic; configure the APNs secrets in the Initial voice/video calling setup section below and match sandbox/production to the installed build. The `withSamparkFcmCallService` config plugin adds a native FirebaseMessagingService that displays a high-priority, full-screen incoming-call notification and launches Sampark. On app launch/resume, the app re-queries recent ringing invitations and hands a valid call to CallKeep. Android 14+ may require the user to allow full-screen notifications for Sampark in system special app access; if unavailable, Android shows a normal high-priority notification. This native path requires a fresh native build and physical-device testing. Expo notifications remain a compatibility path.
- Do not send VoIP pushes as generic alerts or for chat messages. Configure APNs VoIP credentials and Firebase service-account credentials only as Supabase Edge Function secrets; never commit them.

## Initial voice/video calling setup
The app now includes LiveKit room UI, chat-level voice/video call actions, call invitation records, native CallKit/Android ConnectionService call UI through React Native CallKeep, incoming-call push payloads, and a Supabase Edge Function that issues short-lived room tokens only after validating the signed-in user, conversation membership, and active call invitation.

1. Install native dependencies with `npm install`. Run `npm run check` to validate TypeScript, native config-plugin syntax, and Expo prebuild configuration. CallKeep is pinned to `4.3.16` with Expo SDK 56 config plugin `14.0.0`.
2. Run the latest `supabase/schema.sql` in Supabase SQL Editor. This adds the `call_invitations` table, restricted response RPCs, and Realtime publication.
3. Add these Supabase Edge Function secrets (never put them in the app or GitHub): `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, and `SAMPARK_WEBHOOK_SECRET`. For iOS VoIP delivery also set `APNS_TEAM_ID`, `APNS_KEY_ID`, `APNS_AUTH_KEY_P8` (complete `.p8` private-key contents), `APNS_BUNDLE_ID` (`com.sampark.chat`), and `APNS_USE_SANDBOX` (`true` for development PushKit tokens; `false` for production). Keep the Apple key only in Supabase secrets.
4. Deploy the call functions: `supabase functions deploy create-call-token`, `supabase functions deploy register-call-push-token`, and `supabase functions deploy send-call-notification --no-verify-jwt`.
5. In Supabase Dashboard, create a Database Webhook for `public.call_invitations`, event `INSERT`, pointing to `/functions/v1/send-call-notification`, with header `x-sampark-webhook-secret` matching `SAMPARK_WEBHOOK_SECRET`.
6. Configure a LiveKit Cloud project or self-hosted LiveKit server and use its `wss://` server URL for `LIVEKIT_URL`.
7. Link EAS once with `eas init`, then build and install a native development build with `eas build --profile development --platform all`. LiveKit WebRTC does not run in Expo Go.
8. For a local native build, generate projects with `npx expo prebuild --clean` followed by `npx expo run:android` / `npx expo run:ios`. For cloud builds, use `eas build --profile development --platform all`. Expo Go is not supported. On Android, complete the phone-account enable prompt. On iOS, use a signed physical iPhone with Push Notifications capability and matching APNs sandbox/production configuration. Native PushKit now reports valid incoming calls to CallKit before JavaScript starts; verify token registration, APNs delivery, answer/end events, and LiveKit joining on-device. The Android FCM service currently shows a full-screen incoming-call notification and resumes the app; full native Telecom handling from a terminated state still needs device validation.

The LiveKit API secret is used only by the Edge Function. Never expose it in Expo environment variables prefixed with `EXPO_PUBLIC_`.

## Call controls and history
- Active calls include microphone mute/unmute, camera on/off for video calls, speaker/earpiece audio routing, and hang up.
- The Calls tab lists recent voice/video calls, direction, status, and date.
- Group calls are consolidated into one history row per call ID.
- Call history reads the caller/recipient invitation records visible to the signed-in account.
- Unanswered invitations expire after 45 seconds. The app rejects late acceptance, and a Supabase Cron job marks expired ringing records as missed every minute even when all phones are offline. Enable the `pg_cron` extension under Dashboard → Integrations → Cron before running `supabase/schema.sql` if it is not already enabled. The job is named `sampark-expire-stale-calls`; monitor its runs in the Cron dashboard.

## Communities foundation

- Discover public communities, create a community, join or leave, and publish/read member-only text discussions.
- Community membership and post access are protected by Row Level Security. Only the community owner can remain as owner; members cannot leave an owner-owned community through the member-delete policy.
- Run the updated `supabase/schema.sql` in the Supabase SQL Editor before using Communities. Private/invite-only communities, moderators, channels, media posts, reporting, and moderation tools are not implemented yet.

## Next milestones
1. Validate APNs VoIP and Android FCM delivery on signed physical devices; add Android terminated-state Telecom integration, simultaneous-call handling, and robust call lifecycle cleanup. The server delivery and native registration code are present but are not verified until credentials are configured and real-device tests pass.
2. Restrict status visibility to the user’s contacts and add status-view receipts. Photo/video upload and preview foundations are now implemented; video playback currently opens the signed media URL externally.
3. Attachment thumbnails for video and in-app document preview.
4. Audited end-to-end encryption and Hindi/other Indian-language localization.
