import { env } from "../config/env.js";
import { providerConfigs } from "../providers/config.js";
import {
  GarminCredentialBlob,
  fetchGarminWorkouts,
  getAuthenticatedClient
} from "../providers/garmin.js";
import { NormalizedWorkout, ProviderName } from "../types/providers.js";
import { decrypt, encrypt } from "../utils/crypto.js";
import { logger } from "../utils/logger.js";
import { supabase } from "../db/supabase.js";

export class ProviderSyncService {
  async exchangeCode(
    provider: ProviderName,
    code: string,
    redirectUri: string
  ): Promise<{ accessToken: string; refreshToken?: string }> {
    if (provider === "garmin") {
      throw new Error("Garmin does not use OAuth. Use /connect garmin <email> <password> in Telegram.");
    }
    const config = providerConfigs[provider];
    const body = new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      client_id: config.clientId,
      client_secret: config.clientSecret
    });
    const response = await fetch(config.tokenUrl, {
      method: "POST",
      body,
      headers: { "Content-Type": "application/x-www-form-urlencoded" }
    });
    if (!response.ok) throw new Error(`Token exchange failed for ${provider}: ${response.status}`);
    const tokenJson = (await response.json()) as {
      access_token?: string;
      refresh_token?: string;
    };
    if (!tokenJson.access_token) throw new Error(`Token response missing access_token for ${provider}`);
    return { accessToken: tokenJson.access_token, refreshToken: tokenJson.refresh_token };
  }

  async storeTokens(userId: string, provider: ProviderName, accessToken: string, refreshToken?: string): Promise<void> {
    const encryptedAccess = encrypt(env.ENCRYPTION_KEY, accessToken);
    const encryptedRefresh = refreshToken ? encrypt(env.ENCRYPTION_KEY, refreshToken) : null;
    const { error } = await supabase.from("oauth_tokens").upsert(
      {
        user_id: userId,
        provider,
        access_token_encrypted: encryptedAccess,
        refresh_token_encrypted: encryptedRefresh
      },
      { onConflict: "user_id,provider" }
    );
    if (error) throw new Error(`Failed to store token for ${provider}: ${error.message}`);
  }

  // Garmin has no consumer-facing OAuth, so we keep the encrypted credential blob
  // (email + password + cached oauth1/oauth2 tokens) in the same oauth_tokens row.
  async storeGarminCredentials(userId: string, blob: GarminCredentialBlob): Promise<void> {
    const encrypted = encrypt(env.ENCRYPTION_KEY, JSON.stringify(blob));
    const { error } = await supabase.from("oauth_tokens").upsert(
      {
        user_id: userId,
        provider: "garmin",
        access_token_encrypted: encrypted,
        refresh_token_encrypted: null
      },
      { onConflict: "user_id,provider" }
    );
    if (error) throw new Error(`Failed to store Garmin credentials: ${error.message}`);
  }

  async syncUserProvider(userId: string, provider: ProviderName): Promise<number> {
    const { data: token, error } = await supabase
      .from("oauth_tokens")
      .select("*")
      .eq("user_id", userId)
      .eq("provider", provider)
      .single();
    if (error || !token) throw new Error(`No oauth token for ${provider}`);

    const decrypted = decrypt(env.ENCRYPTION_KEY, token.access_token_encrypted);
    const workouts = await this.fetchWorkouts(provider, decrypted, userId);
    if (workouts.length === 0) return 0;

    const rows = workouts.map((w) => ({
      user_id: userId,
      provider,
      external_id: w.externalId,
      started_at: w.startedAt,
      duration_seconds: w.durationSeconds,
      distance_meters: w.distanceMeters ?? null,
      avg_heart_rate: w.avgHeartRate ?? null,
      payload: w.payload
    }));
    const { error: upsertError } = await supabase.from("workouts").upsert(rows, { onConflict: "provider,external_id" });
    if (upsertError) throw new Error(`Failed saving workouts: ${upsertError.message}`);
    return rows.length;
  }

  async syncAllProviders(userId: string): Promise<Record<ProviderName, number>> {
    const providers: ProviderName[] = ["strava", "oura", "trainingpeaks", "garmin"];
    const output: Record<ProviderName, number> = { strava: 0, oura: 0, trainingpeaks: 0, garmin: 0 };
    for (const provider of providers) {
      try {
        output[provider] = await this.syncUserProvider(userId, provider);
      } catch (err) {
        logger.warn({ provider, err }, "Provider sync failed");
      }
    }
    return output;
  }

  private async fetchWorkouts(
    provider: ProviderName,
    secret: string,
    userId: string
  ): Promise<NormalizedWorkout[]> {
    const now = new Date();

    if (provider === "strava") {
      const since = 0;
      const response = await fetch(`https://www.strava.com/api/v3/athlete/activities?after=${since}&per_page=200`, {
        headers: { Authorization: `Bearer ${secret}` }
      });
      if (!response.ok) throw new Error(`Strava fetch failed: ${response.status}`);
      const activities = (await response.json()) as Array<Record<string, unknown>>;
      return activities.map((a) => ({
        provider,
        userId,
        externalId: String(a.id),
        startedAt: String(a.start_date),
        durationSeconds: Number(a.elapsed_time ?? 0),
        distanceMeters: Number(a.distance ?? 0),
        avgHeartRate: Number(a.average_heartrate ?? 0),
        payload: a
      }));
    }

    if (provider === "garmin") {
      const blob = JSON.parse(secret) as GarminCredentialBlob;
      const { client, oauth1, oauth2, reused } = await getAuthenticatedClient(blob);
      const workouts = await fetchGarminWorkouts(client, userId);
      // Persist refreshed tokens so we avoid re-doing the full login next time.
      if (!reused || blob.oauth2?.access_token !== oauth2.access_token) {
        await this.storeGarminCredentials(userId, {
          email: blob.email,
          password: blob.password,
          oauth1,
          oauth2
        });
      }
      return workouts;
    }

    // Placeholder normalization for providers requiring partner-approved API access.
    return [
      {
        provider,
        userId,
        externalId: `${provider}-${now.toISOString().slice(0, 10)}`,
        startedAt: now.toISOString(),
        durationSeconds: 1800,
        distanceMeters: 5000,
        avgHeartRate: 140,
        payload: { note: `${provider} sample until API credentials are approved` }
      }
    ];
  }
}
