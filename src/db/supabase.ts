import { createClient } from "@supabase/supabase-js";
import { env } from "../config/env.js";

export const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false }
});

export type ProviderName = "strava" | "oura" | "trainingpeaks" | "garmin";

export async function ensureTelegramUser(telegramId: string, username?: string): Promise<string> {
  const { data, error } = await supabase
    .from("users")
    .upsert({ telegram_id: telegramId, telegram_username: username ?? null }, { onConflict: "telegram_id" })
    .select("id")
    .single();

  if (error || !data) throw new Error(`Failed to ensure user: ${error?.message ?? "unknown"}`);
  return data.id as string;
}
