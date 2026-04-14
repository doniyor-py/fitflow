import { answerUserMessage } from "../claude/client.js";
import { ensureTelegramUser, supabase } from "../db/supabase.js";
import { buildAuthUrl } from "../providers/oauth.js";
import { ProviderName } from "../types/providers.js";
import { sendTelegramMessage } from "../telegram/api.js";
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

export async function handleTelegramUpdate(update: TelegramUpdate): Promise<void> {
  const msg = update.message;
  if (!msg?.text || !msg.from) return;
  const chatId = msg.chat.id;
  const telegramId = String(msg.from.id);
  const userId = await ensureTelegramUser(telegramId, msg.from.username);
  const text = msg.text.trim();

  if (text.startsWith("/start")) {
    await sendTelegramMessage(chatId, "Connected. Use /connect strava|oura|trainingpeaks|garmin then /today.");
    return;
  }

  if (text.startsWith("/connect")) {
    const provider = providerFromText(text);
    if (!provider) {
      await sendTelegramMessage(chatId, "Usage: /connect strava|oura|trainingpeaks|garmin");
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
