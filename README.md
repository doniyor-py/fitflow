# Telegram Claude Fitness Assistant

Telegram bot that connects to Claude and fitness providers (Strava, Oura, TrainingPeaks, Garmin), stores normalized data in Supabase, and answers training questions.

## Commands

- `/start` initialize user
- `/connect strava|oura|trainingpeaks` begin OAuth flow
- `/connect garmin <email> <password>` log in to Garmin Connect (no public OAuth; see notes below)
- `/status` list connected providers
- `/today` sync latest data and confirm
- Any plain text message is routed to Claude with recent workout context

## Local setup

1. Copy `.env.example` to `.env` and fill credentials.
2. Apply SQL from `supabase/migrations/001_init.sql` in your Supabase project.
3. Install dependencies and run:
   - `npm install`
   - `npm run dev`

## Deploy

Use Render/Railway/Fly with Docker build from `Dockerfile`.

After deployment:

1. Set `BASE_URL` to deployed URL.
2. Restart service so startup registers Telegram webhook.
3. In Telegram, run `/start` then `/connect strava`.

## Notes on provider APIs

- Strava integration includes real activity fetch and normalization.
- Oura and TrainingPeaks adapters are scaffolded with OAuth/token persistence and normalization pipeline. Some accounts require partner app approval before production API reads.
- Garmin uses the unofficial [`garmin-connect`](https://www.npmjs.com/package/garmin-connect) library because Garmin offers no public OAuth flow for individuals (the official Health/Activity API is partner-only). After `/connect garmin <email> <password>`, the credentials are encrypted with `ENCRYPTION_KEY` and stored alongside the cached OAuth1/OAuth2 tokens that Garmin Connect mints, so subsequent `/today` syncs skip the full SSO handshake. Accounts protected by MFA are not supported by the unofficial library yet.
- An alternative that requires zero credentials in the bot: enable Garmin Connect → Settings → Connected Apps → Strava, and Garmin activities will flow through the existing Strava sync.
