import { describe, expect, it } from "vitest";
import { buildAuthUrl, buildState, parseState } from "../src/providers/oauth.js";

describe("OAuth state", () => {
  it("round-trips the user and provider", () => {
    expect(parseState(buildState("user-42", "strava"))).toEqual({ userId: "user-42", provider: "strava" });
  });

  it("includes a random nonce so each state is unique", () => {
    expect(buildState("user-42", "strava")).not.toBe(buildState("user-42", "strava"));
  });

  it("is URL-safe", () => {
    expect(buildState("user/with+odd=chars", "oura")).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});

describe("buildAuthUrl", () => {
  it("builds a Strava authorise URL with comma-separated scopes", () => {
    const url = new URL(buildAuthUrl("user-1", "strava"));
    expect(url.origin + url.pathname).toBe("https://www.strava.com/oauth/authorize");
    expect(url.searchParams.get("client_id")).toBe("strava-id");
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("scope")).toBe("read,activity:read_all");
    expect(url.searchParams.get("redirect_uri")).toBe("https://fitflow.test/oauth/strava/callback");
    expect(parseState(url.searchParams.get("state")!)).toEqual({ userId: "user-1", provider: "strava" });
  });

  it("uses space-separated scopes for other providers", () => {
    const url = new URL(buildAuthUrl("user-1", "oura"));
    expect(url.searchParams.get("scope")).toBe("email personal daily");
    expect(url.searchParams.get("redirect_uri")).toBe("https://fitflow.test/oauth/oura/callback");
  });

  it("never puts the client secret in the URL", () => {
    expect(buildAuthUrl("user-1", "strava")).not.toContain("strava-secret");
  });
});
