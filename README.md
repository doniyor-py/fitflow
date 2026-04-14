# Telegram Claude Fitness Assistant

Telegram bot that connects to Claude and fitness providers (Strava, Oura, TrainingPeaks, Garmin), stores normalized data in Supabase, and answers training questions.

## Commands

- `/start` initialize user
- `/connect strava|oura|trainingpeaks|garmin` begin OAuth flow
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
- Oura, TrainingPeaks, and Garmin adapters are scaffolded with OAuth/token persistence and normalization pipeline.
- Some accounts require partner app approval before production API reads.
