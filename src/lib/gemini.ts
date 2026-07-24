import { GoogleGenAI } from "@google/genai";

// The in-app AI feature, metered against each org's plan. LLM isolated here.
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

export async function generateReply(message: string): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  const res = await ai.models.generateContent({
    model: MODEL,
    contents: message,
    config: {
      systemInstruction:
        "You are a helpful assistant inside a team SaaS workspace. Be concise and useful.",
    },
  });
  return res.text ?? "";
}
