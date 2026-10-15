# FitFlow

[![tests](https://github.com/doniyor-py/fitness-telegrambot/actions/workflows/tests.yml/badge.svg)](https://github.com/doniyor-py/fitness-telegrambot/actions/workflows/tests.yml)

An AI fitness-coaching bot on Telegram. It syncs your workouts from Strava and Garmin into Supabase, then answers training questions with Claude using your recent sessions as context, so the advice is based on what you've actually done.

**Stack:** TypeScript · Node 22 · Express · Claude API · Supabase (Postgres) · OAuth2 · Docker · Render

## How it works

```
Telegram ──webhook──▶ Express server ──▶ command router
                                          ├─ /connect  → OAuth link (Strava) or Garmin login
                                          ├─ /today    → sync providers → Supabase `workouts`
                                          └─ free text → Claude + last 12 workouts → reply
```

- The Telegram webhook is protected by a shared secret header.
- Provider tokens and Garmin credentials are encrypted at rest with AES-256-GCM before they reach the database.
- Workouts from every provider are normalised into one shape (start time, duration, distance, average heart rate) and upserted, so re-syncing never creates duplicates.

## Commands

| Command | What it does |
|---|---|
| `/start` | Registers you and explains the next steps |
| `/connect strava` | Sends an OAuth link to connect Strava |
| `/connect garmin <email> <password>` | Logs in to Garmin Connect (Garmin has no public OAuth; MFA accounts aren't supported) |
| `/status` | Lists connected providers |
| `/today` | Syncs the latest workouts |
| any other message | Answered by Claude using your recent workouts |

Oura and TrainingPeaks are wired up for OAuth, but their APIs need partner approval, so for now they return a sample workout.

## Run locally

1. Copy `.env.example` to `.env` and fill in the credentials.
2. Apply `supabase/migrations/001_init.sql` to your Supabase project.
3. Install and start:

```bash
npm install
npm run dev
```

## Tests

```bash
npm test
```

23 Vitest tests cover token encryption (round-trip, wrong key, tamper detection), OAuth state and authorise URLs, and the Telegram command router, including that a failed Garmin login never echoes the password back. Every external service is mocked, so tests need no credentials. GitHub Actions runs the type-check and tests on every push.

## Deploy

The repo includes a `Dockerfile` and `render.yaml` for Render (Railway or Fly work too).

1. Set `BASE_URL` to the deployed URL.
2. Restart the service so it registers the Telegram webhook on startup.
3. In Telegram, run `/start`, then `/connect strava`.
