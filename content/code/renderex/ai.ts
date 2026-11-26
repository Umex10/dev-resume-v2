"use server";

import { GoogleGenAI } from "@google/genai";

// The key stays on the server. GEMINI_MODEL lets the model be swapped without a code change;
// "gemini-flash-latest" always points at Google's current Flash model.
const MODEL = process.env.GEMINI_MODEL || "gemini-flash-latest";

let client: GoogleGenAI | null = null;
const getClient = () => {
  if (!process.env.GEMINI_API_KEY) return null;
  client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
};

/** Returns the model's text, or null so the editor can show its error state. */
export async function aiDo(userInput: string): Promise<string | null> {
  const ai = getClient();
  if (!ai) {
    console.error("GEMINI_API_KEY is not set");
    return null;
  }

  try {
    const res = await ai.models.generateContent({
      model: MODEL,
      contents: userInput,
    });
    return res.text ?? null;
  } catch (error) {
    console.error("Gemini request failed:", error);
    return null;
  }
}
