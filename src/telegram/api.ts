import { env } from "../config/env.js";

const base = `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}`;

export async function sendTelegramMessage(chatId: number, text: string): Promise<void> {
  await fetch(`${base}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text })
  });
}

export async function setWebhook(): Promise<void> {
  await fetch(`${base}/setWebhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url: `${env.BASE_URL}/telegram/webhook`,
      secret_token: env.TELEGRAM_WEBHOOK_SECRET
    })
  });
}
