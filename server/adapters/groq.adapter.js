const { GROQ_MODEL, GROQ_MAX_TOKENS } = require('../config/constants');

const GROQ_API_BASE = 'https://api.groq.com/openai/v1/chat/completions';

// Same 4-function contract as gemini.adapter.js — ai.service.js calls
// whichever adapter the user's preferred provider resolves to without
// knowing which one it is. Groq speaks the OpenAI chat-completions format
// (roles: system/user/assistant, response_format for JSON mode), so this
// adapter does the translation from Gemini's { role: 'user'|'model', text }
// history shape rather than exposing that difference to callers.
function toGroqMessages(history, message, systemInstruction) {
  const messages = [];
  if (systemInstruction) messages.push({ role: 'system', content: systemInstruction });
  for (const h of history) {
    messages.push({ role: h.role === 'model' ? 'assistant' : h.role, content: h.text });
  }
  if (message !== undefined) messages.push({ role: 'user', content: message });
  return messages;
}

async function callGroq(messages, { jsonMode = false } = {}) {
  const res = await fetch(GROQ_API_BASE, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages,
      max_tokens: GROQ_MAX_TOKENS,
      ...(jsonMode && { response_format: { type: 'json_object' } }),
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Groq API request failed: ${res.status} ${body}`);
  }

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content;
  // The hosted models on this account are all reasoning models — they spend
  // tokens on an internal `reasoning` field before `content`. A max_tokens
  // budget that's too small truncates the response before any content is
  // produced at all (confirmed live during Sprint 5 setup), which otherwise
  // surfaces as a confusing "Unexpected end of JSON input" from JSON.parse.
  if (!content) throw new Error('Groq returned no content (response likely truncated by max_tokens)');
  return content;
}

async function generateJSON(prompt, systemInstruction) {
  const messages = toGroqMessages([], prompt, systemInstruction);
  const content = await callGroq(messages, { jsonMode: true });
  return JSON.parse(content);
}

async function generateText(prompt, systemInstruction) {
  const messages = toGroqMessages([], prompt, systemInstruction);
  return callGroq(messages);
}

async function sendChatMessage(history, message, systemInstruction) {
  const messages = toGroqMessages(history, message, systemInstruction);
  return callGroq(messages);
}

async function sendChatMessageJSON(history, message, systemInstruction) {
  const messages = toGroqMessages(history, message, systemInstruction);
  const content = await callGroq(messages, { jsonMode: true });
  return JSON.parse(content);
}

module.exports = { generateJSON, generateText, sendChatMessage, sendChatMessageJSON };
