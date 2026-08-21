const { GROQ_MODEL, GROQ_MAX_TOKENS } = require('../config/constants');

// groq.adapter.js talks to the network via the global `fetch`, same as
// gmail.adapter.js — that file's own test only covers its pure parsing
// helpers and leaves the fetch-calling functions untested (relying on live
// verification instead). Here, substituting `global.fetch` for the request-
// shape and error-handling assertions is worth the departure since the
// truncated-reasoning-model edge case (below) is genuinely load-bearing
// logic, not just a network wrapper. This is direct dependency substitution,
// not `jest.mock()` at module level — consistent with this codebase's
// testing rule.
describe('groq.adapter', () => {
  let originalFetch;
  let groq;

  beforeEach(() => {
    originalFetch = global.fetch;
    jest.resetModules();
    process.env.GROQ_API_KEY = 'test-groq-key';
    // eslint-disable-next-line global-require -- fresh module per test so the module-level require of constants is re-evaluated cleanly
    groq = require('../adapters/groq.adapter');
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  function mockFetchOnce(responseBody, { ok = true, status = 200 } = {}) {
    global.fetch = jest.fn().mockResolvedValue({
      ok,
      status,
      json: async () => responseBody,
      text: async () => JSON.stringify(responseBody),
    });
  }

  describe('generateJSON', () => {
    it('sends the model, max_tokens, and JSON response_format, and parses the reply', async () => {
      mockFetchOnce({ choices: [{ message: { content: '{"greeting":"hello"}', reasoning: '...' } }] });

      const result = await groq.generateJSON('Say hello as JSON', 'You are a test assistant.');

      expect(result).toEqual({ greeting: 'hello' });
      const [url, options] = global.fetch.mock.calls[0];
      expect(url).toContain('api.groq.com');
      const body = JSON.parse(options.body);
      expect(body.model).toBe(GROQ_MODEL);
      expect(body.max_tokens).toBe(GROQ_MAX_TOKENS);
      expect(body.response_format).toEqual({ type: 'json_object' });
      expect(body.messages).toEqual([
        { role: 'system', content: 'You are a test assistant.' },
        { role: 'user', content: 'Say hello as JSON' },
      ]);
      expect(options.headers.Authorization).toBe('Bearer test-groq-key');
    });

    it('throws a clear error when the response is empty (truncated by max_tokens)', async () => {
      // The hosted models are reasoning models — a too-small max_tokens
      // budget can exhaust the token count before any visible `content` is
      // produced, leaving `content` empty/undefined (confirmed live during
      // Sprint 5 setup). This must surface as a clear error, not a cryptic
      // JSON.parse failure on undefined.
      mockFetchOnce({ choices: [{ message: { content: '', reasoning: 'still thinking...' } }] });

      await expect(groq.generateJSON('prompt')).rejects.toThrow(/truncated/);
    });

    it('throws with the HTTP status when Groq returns a non-OK response', async () => {
      mockFetchOnce({ error: { message: 'Invalid API key' } }, { ok: false, status: 401 });

      await expect(groq.generateJSON('prompt')).rejects.toThrow(/401/);
    });
  });

  describe('generateText', () => {
    it('does not set response_format (no JSON constraint)', async () => {
      mockFetchOnce({ choices: [{ message: { content: 'PONG' } }] });

      const result = await groq.generateText('ping');

      expect(result).toBe('PONG');
      const [, options] = global.fetch.mock.calls[0];
      const body = JSON.parse(options.body);
      expect(body.response_format).toBeUndefined();
    });
  });

  describe('sendChatMessage / sendChatMessageJSON', () => {
    it('converts Gemini-shaped history (role "model") into OpenAI-shaped messages (role "assistant")', async () => {
      mockFetchOnce({ choices: [{ message: { content: 'Nice to meet you, Alex.' } }] });

      const history = [
        { role: 'user', text: 'My name is Alex' },
        { role: 'model', text: 'Hi Alex!' },
      ];
      const result = await groq.sendChatMessage(history, 'What is my name?', 'Be helpful.');

      expect(result).toBe('Nice to meet you, Alex.');
      const [, options] = global.fetch.mock.calls[0];
      const body = JSON.parse(options.body);
      expect(body.messages).toEqual([
        { role: 'system', content: 'Be helpful.' },
        { role: 'user', content: 'My name is Alex' },
        { role: 'assistant', content: 'Hi Alex!' },
        { role: 'user', content: 'What is my name?' },
      ]);
    });

    it('sendChatMessageJSON requests JSON mode and parses the result', async () => {
      mockFetchOnce({ choices: [{ message: { content: '{"reply":"Alex"}' } }] });

      const result = await groq.sendChatMessageJSON([], 'What is my name?', 'Respond as JSON.');

      expect(result).toEqual({ reply: 'Alex' });
      const [, options] = global.fetch.mock.calls[0];
      expect(JSON.parse(options.body).response_format).toEqual({ type: 'json_object' });
    });
  });
});
