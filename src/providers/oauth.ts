import crypto from "node:crypto";
import { env } from "../config/env.js";
import { OAuthProviderName, providerConfigs } from "./config.js";
import { ProviderName } from "../types/providers.js";

export function buildState(userId: string, provider: ProviderName): string {
  const payload = JSON.stringify({ userId, provider, nonce: crypto.randomBytes(8).toString("hex") });
  return Buffer.from(payload).toString("base64url");
}

export function parseState(state: string): { userId: string; provider: ProviderName } {
  const parsed = JSON.parse(Buffer.from(state, "base64url").toString("utf8")) as {
    userId: string;
    provider: ProviderName;
  };
  return { userId: parsed.userId, provider: parsed.provider };
}

export function buildAuthUrl(userId: string, provider: OAuthProviderName): string {
  const config = providerConfigs[provider];
  const callback = `${env.BASE_URL}/oauth/${provider}/callback`;
  const state = buildState(userId, provider);
  const params = new URLSearchParams({
    client_id: config.clientId,
    response_type: "code",
    redirect_uri: callback,
    scope: provider === "strava" ? config.scopes.join(",") : config.scopes.join(" "),
    state
  });
  return `${config.authUrl}?${params.toString()}`;
}
