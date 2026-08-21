const { GoogleGenAI } = require('@google/genai');
const { GEMINI_MODEL } = require('../config/constants');

const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

/**
 * Sends a prompt and returns parsed JSON. The caller's prompt must ask for a
 * specific JSON shape — this only enforces that the response IS valid JSON,
 * it doesn't validate the shape (callers do that after parsing).
 */
async function generateJSON(prompt, systemInstruction) {
  const response = await client.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      ...(systemInstruction && { systemInstruction }),
    },
  });
  return JSON.parse(response.text);
}

/** Plain-text response, no JSON constraint — used for open-ended chat replies. */
async function generateText(prompt, systemInstruction) {
  const response = await client.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
    config: systemInstruction ? { systemInstruction } : undefined,
  });
  return response.text;
}

/**
 * One-shot multi-turn chat call — stateless per request by design (the API is
 * stateless too), so the caller passes the full prior history each time.
 * `history` is [{ role: 'user'|'model', text }].
 */
async function sendChatMessage(history, message, systemInstruction) {
  const chat = client.chats.create({
    model: GEMINI_MODEL,
    history: history.map((h) => ({ role: h.role, parts: [{ text: h.text }] })),
    config: systemInstruction ? { systemInstruction } : undefined,
  });
  const response = await chat.sendMessage({ message });
  return response.text;
}

/**
 * Same multi-turn contract as sendChatMessage, but constrains the response to
 * JSON — Sprint 7 needs this so chatWithAdvisor can get a structured
 * {reply, action} envelope back instead of having to parse an action
 * proposal out of free text.
 */
async function sendChatMessageJSON(history, message, systemInstruction) {
  const chat = client.chats.create({
    model: GEMINI_MODEL,
    history: history.map((h) => ({ role: h.role, parts: [{ text: h.text }] })),
    config: {
      responseMimeType: 'application/json',
      ...(systemInstruction && { systemInstruction }),
    },
  });
  const response = await chat.sendMessage({ message });
  return JSON.parse(response.text);
}

module.exports = { generateJSON, generateText, sendChatMessage, sendChatMessageJSON };
