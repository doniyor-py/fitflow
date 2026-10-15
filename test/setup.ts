// Fake config so src/config/env.ts validates without real secrets.
// Nothing in the test suite talks to Telegram, Supabase, Claude or any provider.
Object.assign(process.env, {
  BASE_URL: "https://fitflow.test",
  TELEGRAM_BOT_TOKEN: "test-token",
  TELEGRAM_BOT_USERNAME: "fitflow_test_bot",
  TELEGRAM_WEBHOOK_SECRET: "test-webhook-secret",
  ANTHROPIC_API_KEY: "test-anthropic-key",
  SUPABASE_URL: "https://supabase.test",
  SUPABASE_SERVICE_ROLE_KEY: "test-service-role",
  ENCRYPTION_KEY: "x".repeat(32),
  STRAVA_CLIENT_ID: "strava-id",
  STRAVA_CLIENT_SECRET: "strava-secret",
  OURA_CLIENT_ID: "oura-id",
  OURA_CLIENT_SECRET: "oura-secret",
  TRAININGPEAKS_CLIENT_ID: "tp-id",
  TRAININGPEAKS_CLIENT_SECRET: "tp-secret"
});
