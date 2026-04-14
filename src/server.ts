import express from "express";
import { env } from "./config/env.js";
import { logger } from "./utils/logger.js";
import { handleTelegramUpdate } from "./services/telegramService.js";
import { ProviderSyncService } from "./services/providerSyncService.js";
import { parseState } from "./providers/oauth.js";
import { ProviderName } from "./types/providers.js";
import { setWebhook } from "./telegram/api.js";

const app = express();
const syncService = new ProviderSyncService();

app.use(express.json());
app.use((req, _res, next) => { logger.info({ method: req.method, url: req.url }, "request"); next(); });

app.get("/health", (_req, res) => res.status(200).json({ ok: true }));

app.post("/telegram/webhook", async (req, res) => {
  const headerSecret = req.header("x-telegram-bot-api-secret-token");
  if (headerSecret !== env.TELEGRAM_WEBHOOK_SECRET) {
    return res.status(401).json({ error: "unauthorized" });
  }
  await handleTelegramUpdate(req.body);
  return res.status(200).json({ ok: true });
});

app.get("/oauth/:provider/callback", async (req, res) => {
  try {
    const provider = req.params.provider as ProviderName;
    const code = String(req.query.code ?? "");
    const state = String(req.query.state ?? "");
    const { userId } = parseState(state);
    const redirectUri = `${env.BASE_URL}/oauth/${provider}/callback`;

    const tokens = await syncService.exchangeCode(provider, code, redirectUri);
    await syncService.storeTokens(userId, provider, tokens.accessToken, tokens.refreshToken);

    res.status(200).send(`Connected ${provider}. Return to Telegram and run /today.`);
  } catch (err) {
    logger.error({ err }, "OAuth callback failed");
    res.status(400).send("OAuth failed.");
  }
});

const server = app.listen(env.PORT, async () => {
  logger.info({ port: env.PORT }, "Server started");
  try {
    await setWebhook();
    logger.info("Telegram webhook configured");
  } catch (err) {
    logger.warn({ err }, "Failed to set webhook on startup");
  }
});

process.on("SIGTERM", () => server.close());
