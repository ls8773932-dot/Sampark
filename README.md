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
- End-to-end encryption, media upload validation, abuse reporting, blocking, rate limits, push notifications, and secure voice/video calling are not implemented yet.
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

## Next milestones
1. Add native photo, video, and document picker/upload screens.
2. Push notifications.
4. Audited end-to-end encryption and voice/video calling.
5. Hindi and other Indian-language localization.
