import { useState, useRef, useEffect } from 'react';
import { Sparkles, Send, GitCompare } from 'lucide-react';
import { useChat, useChatCompare } from '../hooks/useAI';
import { usePointerTilt } from '../hooks/usePointerTilt';
import ActionConfirmCard from '../components/ai/ActionConfirmCard';

const PROVIDER_LABELS = { gemini: 'Gemini', groq: 'Groq' };

// Reflects what the upgraded context (Sprint 6 — Financial Health Score,
// its sub-scores, and real spending deltas from the analytics engine) can
// actually answer with real numbers behind it, not just an LLM guess.
const SUGGESTED_PROMPTS = [
  'Why did my savings rate change?',
  'What\'s bringing down my Financial Health Score?',
  'How is my portfolio diversified?',
  'What should I focus on financially this month?',
];

function TypingIndicator() {
  return (
    <div className="glass-ultrathin flex w-fit gap-1 rounded-lg px-3 py-2.5">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-1.5 w-1.5 animate-bounce rounded-full bg-text-tertiary"
          style={{ animationDelay: `${i * 150}ms` }}
        />
      ))}
    </div>
  );
}

export default function AIAdvisor() {
  const [messages, setMessages] = useState([]); // [{ role: 'user'|'model'|'compare', text?, results? }]
  const [input, setInput] = useState('');
  const [compareMode, setCompareMode] = useState(false);
  const chatMutation = useChat();
  const compareMutation = useChatCompare();
  const isPending = chatMutation.isPending || compareMutation.isPending;
  const bottomRef = useRef(null);
  const tiltRef = usePointerTilt();

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isPending]);

  // Only 'user'/'model' turns are valid conversation history server-side —
  // a 'compare' entry has no single canonical reply, so it's excluded here
  // rather than sent as one provider's answer or rejected by the validator.
  const buildHistory = () =>
    messages
      .filter((m) => (m.role === 'user' || m.role === 'model') && m.text)
      .map(({ role, text }) => ({ role, text }));

  const sendMessage = async (text) => {
    if (!text.trim() || isPending) return;
    const history = buildHistory();
    const userMessage = { role: 'user', text };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');

    if (compareMode) {
      try {
        const results = await compareMutation.mutateAsync({ message: text, history });
        setMessages((prev) => [...prev, { role: 'compare', results }]);
      } catch (err) {
        const errorText = err.response?.data?.error?.message || 'Something went wrong. Try again.';
        setMessages((prev) => [...prev, { role: 'model', text: errorText, isError: true }]);
      }
      return;
    }

    try {
      const { reply, action } = await chatMutation.mutateAsync({ message: text, history });
      setMessages((prev) => [...prev, { role: 'model', text: reply, action }]);
    } catch (err) {
      const errorText = err.response?.data?.error?.message || 'Something went wrong. Try again.';
      setMessages((prev) => [...prev, { role: 'model', text: errorText, isError: true }]);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col md:h-[calc(100vh-4rem)]">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-text-primary">AI Advisor</h1>
        <button
          type="button"
          onClick={() => setCompareMode((v) => !v)}
          aria-pressed={compareMode}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors duration-fast ${
            compareMode
              ? 'border-accent bg-accent-subtle text-accent'
              : 'border-border-subtle text-text-secondary hover:text-text-primary'
          }`}
        >
          <GitCompare size={13} aria-hidden="true" />
          Compare Gemini & Groq
        </button>
      </div>

      <div ref={tiltRef} className="glass-thin glass-glow glass-tilt-card mt-4 flex flex-1 flex-col overflow-hidden rounded-lg">
        <div className="flex-1 overflow-y-auto p-4">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
              <Sparkles size={28} className="text-accent" aria-hidden="true" />
              <p className="text-sm text-text-secondary">Ask about your portfolio, spending, or savings.</p>
              <div className="flex flex-wrap justify-center gap-2">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className="rounded-full border border-border-subtle px-3 py-1.5 text-xs text-text-secondary transition-colors duration-fast hover:bg-border-subtle"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {messages.map((m, i) =>
                m.role === 'compare' ? (
                  <div key={i} className="grid w-full gap-2 sm:grid-cols-2">
                    {m.results.map((r) => (
                      <div
                        key={r.provider}
                        className={`rounded-lg px-3 py-2.5 text-sm ${
                          r.error ? 'bg-negative-bg text-negative' : 'glass-ultrathin text-text-primary'
                        }`}
                      >
                        <span className="mb-1 flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-accent">
                          <Sparkles size={10} aria-hidden="true" /> {PROVIDER_LABELS[r.provider] || r.provider}
                        </span>
                        {r.error ? `Unavailable: ${r.error}` : r.reply}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div key={i} className={`flex flex-col gap-1.5 ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-[80%] rounded-lg px-3 py-2.5 text-sm ${
                        m.role === 'user'
                          ? 'bg-accent-subtle text-text-primary'
                          : m.isError
                            ? 'bg-negative-bg text-negative'
                            : 'glass-ultrathin text-text-primary'
                      }`}
                    >
                      {m.role === 'model' && !m.isError && (
                        <span className="mb-1 flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-accent">
                          <Sparkles size={10} aria-hidden="true" /> AI
                        </span>
                      )}
                      {m.text}
                    </div>
                    {m.action && (
                      <div className="max-w-[80%]">
                        <ActionConfirmCard action={m.action} />
                      </div>
                    )}
                  </div>
                )
              )}
              {isPending && <TypingIndicator />}
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2 border-t border-border-subtle bg-bg-elevated p-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask your AI advisor…"
            maxLength={500}
            className="flex-1 rounded-md border border-border-subtle bg-bg-elevated px-3 py-2.5 text-sm text-text-primary focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim() || isPending}
            aria-label="Send"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-accent text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
          >
            <Send size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}
