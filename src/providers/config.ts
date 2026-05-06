import { env } from "../config/env.js";
import { OAuthProviderConfig, ProviderName } from "../types/providers.js";

// Garmin intentionally omitted: there is no consumer-facing OAuth flow.
// Garmin connections go through src/providers/garmin.ts using the unofficial
// Garmin Connect login (email + password).
export type OAuthProviderName = Exclude<ProviderName, "garmin">;

export const providerConfigs: Record<OAuthProviderName, OAuthProviderConfig> = {
  strava: {
    name: "strava",
    authUrl: "https://www.strava.com/oauth/authorize",
    tokenUrl: "https://www.strava.com/oauth/token",
    scopes: ["read", "activity:read_all"],
    clientId: env.STRAVA_CLIENT_ID,
    clientSecret: env.STRAVA_CLIENT_SECRET
  },
  oura: {
    name: "oura",
    authUrl: "https://cloud.ouraring.com/oauth/authorize",
    tokenUrl: "https://api.ouraring.com/oauth/token",
    scopes: ["email", "personal", "daily"],
    clientId: env.OURA_CLIENT_ID,
    clientSecret: env.OURA_CLIENT_SECRET
  },
  trainingpeaks: {
    name: "trainingpeaks",
    authUrl: "https://oauth.trainingpeaks.com/OAuth/Authorize",
    tokenUrl: "https://oauth.trainingpeaks.com/OAuth/Token",
    scopes: ["read"],
    clientId: env.TRAININGPEAKS_CLIENT_ID,
    clientSecret: env.TRAININGPEAKS_CLIENT_SECRET
  }
};
