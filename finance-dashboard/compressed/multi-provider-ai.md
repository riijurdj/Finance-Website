# compressed/multi-provider-ai.md
Route: POST /api/v1/ai/chat/compare (auth-scoped, mounted alongside ai.routes.js's other chat routes)
Models: User.aiProvider (enum gemini/groq, default gemini) — set via PUT /settings/profile
Pattern reference: aiProvider.service.js mirrors strategies/categorization's factory pattern; ai.service.js DI unchanged (auth.service.js)
Adapter: groq.adapter.js mirrors gemini.adapter.js's 4-fn interface (generateJSON/generateText/sendChatMessage/sendChatMessageJSON) against Groq's OpenAI-compatible /chat/completions. Model=GROQ_MODEL const ('openai/gpt-oss-20b'), GROQ_MAX_TOKENS=1024 (reasoning model — small budgets truncate content to empty, confirmed live)
Fallback: ai.service.js's private #callAI(preferredProvider, fn, friendlyMessage) tries preferred provider first, falls back to the other on any failure, only throws ServiceUnavailableError if both fail — replaces old single-provider #callGemini. Used by analyzePortfolio/getExpenseSuggestions/chatWithAdvisor/getFinancialBrief.
Compare mode: chatCompare(userId, message, history) — Promise.allSettled across aiProviderService.getAllProviders(), returns [{provider, reply, error}]. Quota charged once regardless of provider count. Never proposes an AI Action (no confirm UI for 2 possibly-different proposals).
Frontend: pages/SettingsAI.jsx (provider radio, useUpdateProfile); pages/AIAdvisor.jsx "Compare Gemini & Groq" toggle → useChatCompare, renders results as side-by-side cards; history sent to backend built explicitly as {role,text} pairs excluding compare-turns (role must be user/model per chatRules validator)
Gotcha: ChatGPT/OpenAI key user provided failed live verification (401) — Groq substituted as the free second provider; OPENAI_API_KEY left blank in .env
