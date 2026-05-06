import { createRequire } from "node:module";
import type { IOauth1Token, IOauth2Token } from "garmin-connect/dist/garmin/types.js";
import type { IActivity } from "garmin-connect/dist/garmin/types/activity.js";
import { NormalizedWorkout } from "../types/providers.js";

// garmin-connect ships as CommonJS with Object.defineProperty-style named exports,
// which Node's ESM loader can't statically detect. Use createRequire so the import
// works at runtime under "type": "module" while keeping the TypeScript types.
const require = createRequire(import.meta.url);
const { GarminConnect } = require("garmin-connect") as typeof import("garmin-connect");
type GarminConnect = InstanceType<typeof GarminConnect>;

export interface GarminCredentialBlob {
  email: string;
  password: string;
  oauth1?: IOauth1Token;
  oauth2?: IOauth2Token;
}

// Garmin uses an unofficial username/password login (no public OAuth for individuals).
// We persist the credentials encrypted plus the OAuth1/2 tokens that the library mints
// after a successful login so subsequent syncs can skip the full SSO handshake.
export async function getAuthenticatedClient(
  creds: GarminCredentialBlob
): Promise<{ client: GarminConnect; oauth1: IOauth1Token; oauth2: IOauth2Token; reused: boolean }> {
  const client = new GarminConnect({ username: creds.email, password: creds.password });
  let reused = false;

  if (creds.oauth1 && creds.oauth2) {
    try {
      client.loadToken(creds.oauth1, creds.oauth2);
      // Cheap call to validate the cached tokens before relying on them.
      await client.getUserSettings();
      reused = true;
    } catch {
      reused = false;
    }
  }

  if (!reused) {
    await client.login();
  }

  const tokens = client.exportToken();
  return { client, oauth1: tokens.oauth1, oauth2: tokens.oauth2, reused };
}

export async function fetchGarminWorkouts(
  client: GarminConnect,
  userId: string,
  limit = 50
): Promise<NormalizedWorkout[]> {
  const activities: IActivity[] = await client.getActivities(0, limit);

  return activities.map((a) => {
    const startedAt = a.startTimeGMT
      ? new Date(`${a.startTimeGMT}Z`).toISOString()
      : new Date(a.beginTimestamp ?? Date.now()).toISOString();
    const avgHr = typeof a.averageHR === "number" && a.averageHR > 0 ? a.averageHR : undefined;
    const distance = typeof a.distance === "number" && a.distance > 0 ? a.distance : undefined;

    return {
      provider: "garmin",
      userId,
      externalId: String(a.activityId),
      startedAt,
      durationSeconds: Math.round(a.duration ?? a.elapsedDuration ?? 0),
      distanceMeters: distance,
      avgHeartRate: avgHr,
      payload: a as unknown
    };
  });
}
