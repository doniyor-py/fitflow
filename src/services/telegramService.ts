import { answerUserMessage } from "../claude/client.js";
import { ensureTelegramUser, supabase } from "../db/supabase.js";
import { getAuthenticatedClient } from "../providers/garmin.js";
import { buildAuthUrl } from "../providers/oauth.js";
import { ProviderName } from "../types/providers.js";
import { sendTelegramMessage } from "../telegram/api.js";
import { logger } from "../utils/logger.js";
import { ProviderSyncService } from "./providerSyncService.js";

type TelegramUpdate = {
  message?: {
    text?: string;
    chat: { id: number };
    from?: { id: number; username?: string };
  };
};

const syncService = new ProviderSyncService();

function providerFromText(text: string): ProviderName | null {
  const lower = text.toLowerCase();
  if (lower.includes("strava")) return "strava";
  if (lower.includes("oura")) return "oura";
  if (lower.includes("trainingpeaks")) return "trainingpeaks";
  if (lower.includes("garmin")) return "garmin";
  return null;
}

async function handleGarminConnect(chatId: number, userId: string, text: string): Promise<void> {
  // Expected format: "/connect garmin <email> <password>"
  const parts = text.trim().split(/\s+/);
  if (parts.length < 4) {
    await sendTelegramMessage(
      chatId,
      "To connect Garmin send: /connect garmin <email> <password>\n" +
        "Use your Garmin Connect login. Tip: delete the message after the bot confirms.\n" +
        "Note: Garmin has no public OAuth; credentials are stored encrypted at rest. " +
        "Accounts protected by MFA are not yet supported."
    );
    return;
  }
  const email = parts[2];
  const password = parts.slice(3).join(" ");

  try {
    const { oauth1, oauth2 } = await getAuthenticatedClient({ email, password });
    await syncService.storeGarminCredentials(userId, { email, password, oauth1, oauth2 });
    await sendTelegramMessage(
      chatId,
      "Garmin connected. Please delete your previous message containing the password. Run /today to sync."
    );
  } catch (err) {
    logger.warn({ err }, "Garmin connect failed");
    const detail = formatGarminError(err);
    await sendTelegramMessage(
      chatId,
      `Garmin login failed: ${detail}\n\n` +
        "Most common cause: MFA/2FA is enabled on your Garmin account, which the unofficial library cannot pass. " +
        "Garmin Connect → Settings → Account Information → Sign-In & Security → disable 2-step verification, then retry. " +
        "Or use the Strava bridge: Garmin Connect → Settings → Connected Apps → Strava."
    );
  }
}

function formatGarminError(err: unknown): string {
  if (!err) return "unknown error";
  // Surface the most useful piece (HTTP status + message) without leaking the password.
  const anyErr = err as {
    message?: string;
    code?: string;
    response?: { status?: number; statusText?: string; data?: unknown };
  };
  const parts: string[] = [];
  if (anyErr.response?.status) parts.push(`HTTP ${anyErr.response.status}`);
  if (anyErr.code) parts.push(anyErr.code);
  if (anyErr.message) parts.push(anyErr.message);
  const joined = parts.filter(Boolean).join(" — ").slice(0, 300);
  return joined || String(err).slice(0, 300);
}

export async function handleTelegramUpdate(update: TelegramUpdate): Promise<void> {
  const msg = update.message;
  if (!msg?.text || !msg.from) return;
  const chatId = msg.chat.id;
  const telegramId = String(msg.from.id);
  const userId = await ensureTelegramUser(telegramId, msg.from.username);
  const text = msg.text.trim();

  if (text.startsWith("/start")) {
    await sendTelegramMessage(
      chatId,
      "Connected. Use /connect strava|oura|trainingpeaks then /today.\n" +
        "Garmin uses credentials: /connect garmin <email> <password>."
    );
    return;
  }

  if (text.startsWith("/connect")) {
    const provider = providerFromText(text);
    if (!provider) {
      await sendTelegramMessage(chatId, "Usage: /connect strava|oura|trainingpeaks|garmin");
      return;
    }
    if (provider === "garmin") {
      await handleGarminConnect(chatId, userId, text);
      return;
    }
    const link = buildAuthUrl(userId, provider);
    await sendTelegramMessage(chatId, `Connect ${provider}: ${link}`);
    return;
  }

  if (text.startsWith("/status")) {
    const { data: rows } = await supabase.from("oauth_tokens").select("provider").eq("user_id", userId);
    const connected = (rows ?? []).map((r) => r.provider).join(", ") || "none";
    await sendTelegramMessage(chatId, `Connected providers: ${connected}`);
    return;
  }

  if (text.startsWith("/today")) {
    const result = await syncService.syncAllProviders(userId);
    await sendTelegramMessage(chatId, `Synced. strava:${result.strava} oura:${result.oura} tp:${result.trainingpeaks} garmin:${result.garmin}`);
    return;
  }

  const reply = await answerUserMessage(userId, text);
  await sendTelegramMessage(chatId, reply);
}
