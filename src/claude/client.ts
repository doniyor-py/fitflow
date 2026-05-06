import Anthropic from "@anthropic-ai/sdk";
import { env } from "../config/env.js";
import { supabase } from "../db/supabase.js";

const anthropic = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });

export async function answerUserMessage(userId: string, message: string): Promise<string> {
  const { data: workouts } = await supabase
    .from("workouts")
    .select("provider,started_at,duration_seconds,distance_meters,avg_heart_rate")
    .eq("user_id", userId)
    .order("started_at", { ascending: false })
    .limit(12);

  const context = JSON.stringify(workouts ?? []);
  const completion = await anthropic.messages.create({
    model: env.CLAUDE_MODEL,
    max_tokens: 600,
    system:
      "You are a training analytics assistant. Give concise coaching insights, trends, and actionable recommendations without medical claims.",
    messages: [
      { role: "user", content: `User question: ${message}\n\nRecent workouts JSON:\n${context}` }
    ]
  });
  

  const textBlock = completion.content.find(
    (c): c is Extract<typeof c, { type: "text" }> => c.type === "text"
  );
  return textBlock?.text ?? "I could not generate a response right now.";
}
