import { beforeEach, describe, expect, it, vi } from "vitest";

// Replace every external dependency so no network calls happen.
const sendTelegramMessage = vi.fn();
const answerUserMessage = vi.fn();
const getAuthenticatedClient = vi.fn();
const storeGarminCredentials = vi.fn();
const syncAllProviders = vi.fn();
const statusRows = vi.fn();

vi.mock("../src/telegram/api.js", () => ({ sendTelegramMessage }));
vi.mock("../src/utils/logger.js", () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
vi.mock("../src/claude/client.js", () => ({ answerUserMessage }));
vi.mock("../src/providers/garmin.js", () => ({ getAuthenticatedClient }));
vi.mock("../src/services/providerSyncService.js", () => ({
  ProviderSyncService: class {
    storeGarminCredentials = storeGarminCredentials;
    syncAllProviders = syncAllProviders;
  }
}));
vi.mock("../src/db/supabase.js", () => ({
  ensureTelegramUser: vi.fn(async () => "user-1"),
  supabase: {
    from: () => ({ select: () => ({ eq: async () => ({ data: statusRows() }) }) })
  }
}));

const { handleTelegramUpdate } = await import("../src/services/telegramService.js");

function message(text: string) {
  return { message: { text, chat: { id: 99 }, from: { id: 7, username: "runner" } } };
}

function lastReply(): string {
  return sendTelegramMessage.mock.calls.at(-1)![1] as string;
}

beforeEach(() => {
  vi.clearAllMocks();
  statusRows.mockReturnValue([]);
});

describe("handleTelegramUpdate", () => {
  it("ignores updates without text", async () => {
    await handleTelegramUpdate({});
    await handleTelegramUpdate({ message: { chat: { id: 1 }, from: { id: 1 } } });
    expect(sendTelegramMessage).not.toHaveBeenCalled();
  });

  it("/start explains how to connect providers", async () => {
    await handleTelegramUpdate(message("/start"));
    expect(sendTelegramMessage).toHaveBeenCalledWith(99, expect.stringContaining("/connect strava"));
  });

  it("/connect strava replies with a Strava OAuth link", async () => {
    await handleTelegramUpdate(message("/connect strava"));
    expect(lastReply()).toContain("https://www.strava.com/oauth/authorize?");
  });

  it("/connect without a known provider shows usage", async () => {
    await handleTelegramUpdate(message("/connect fitbit"));
    expect(lastReply()).toMatch(/^Usage: \/connect/);
  });

  it("/connect garmin without credentials explains the format and does not log in", async () => {
    await handleTelegramUpdate(message("/connect garmin"));
    expect(lastReply()).toContain("/connect garmin <email> <password>");
    expect(getAuthenticatedClient).not.toHaveBeenCalled();
  });

  it("/connect garmin with credentials logs in and stores them", async () => {
    getAuthenticatedClient.mockResolvedValue({ oauth1: { t: 1 }, oauth2: { t: 2 } });
    await handleTelegramUpdate(message("/connect garmin me@example.com my pass phrase"));
    expect(getAuthenticatedClient).toHaveBeenCalledWith({ email: "me@example.com", password: "my pass phrase" });
    expect(storeGarminCredentials).toHaveBeenCalledWith("user-1", expect.objectContaining({ email: "me@example.com" }));
    expect(lastReply()).toContain("Garmin connected");
  });

  it("a failed Garmin login reports the error without echoing the password", async () => {
    getAuthenticatedClient.mockRejectedValue(
      Object.assign(new Error("Login failed"), { response: { status: 403 } })
    );
    await handleTelegramUpdate(message("/connect garmin me@example.com hunter2"));
    expect(storeGarminCredentials).not.toHaveBeenCalled();
    expect(lastReply()).toContain("HTTP 403");
    expect(lastReply()).not.toContain("hunter2");
  });

  it("/status lists connected providers", async () => {
    statusRows.mockReturnValue([{ provider: "strava" }, { provider: "garmin" }]);
    await handleTelegramUpdate(message("/status"));
    expect(lastReply()).toBe("Connected providers: strava, garmin");
  });

  it("/status says none when nothing is connected", async () => {
    await handleTelegramUpdate(message("/status"));
    expect(lastReply()).toBe("Connected providers: none");
  });

  it("/today syncs and reports counts per provider", async () => {
    syncAllProviders.mockResolvedValue({ strava: 5, oura: 0, trainingpeaks: 0, garmin: 2 });
    await handleTelegramUpdate(message("/today"));
    expect(syncAllProviders).toHaveBeenCalledWith("user-1");
    expect(lastReply()).toBe("Synced. strava:5 oura:0 tp:0 garmin:2");
  });

  it("free text goes to Claude and the answer is sent back", async () => {
    answerUserMessage.mockResolvedValue("Take an easy day tomorrow.");
    await handleTelegramUpdate(message("  How was my week?  "));
    expect(answerUserMessage).toHaveBeenCalledWith("user-1", "How was my week?");
    expect(lastReply()).toBe("Take an easy day tomorrow.");
  });
});
