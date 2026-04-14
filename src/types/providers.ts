export type ProviderName = "strava" | "oura" | "trainingpeaks" | "garmin";

export interface OAuthProviderConfig {
  name: ProviderName;
  authUrl: string;
  tokenUrl: string;
  scopes: string[];
  clientId: string;
  clientSecret: string;
}

export interface NormalizedWorkout {
  provider: ProviderName;
  externalId: string;
  userId: string;
  startedAt: string;
  durationSeconds: number;
  distanceMeters?: number;
  avgHeartRate?: number;
  payload: unknown;
}
