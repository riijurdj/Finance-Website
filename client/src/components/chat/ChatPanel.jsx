import { useEffect, useRef } from 'react';
import { Mic, MicOff, Send, Volume2, VolumeX, X, Sparkles } from 'lucide-react';
import HudOrb from './HudOrb';
import ActionConfirmCard from '../ai/ActionConfirmCard';

const SUGGESTED_PROMPTS = ['Add ₹200 expense for lunch', "What's my savings rate?", 'Set my Food budget to ₹8000'];

function TypingIndicator() {
  return (
    <div className="chat-widget-surface flex w-fit gap-1 rounded-lg px-3 py-2.5">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-1.5 w-1.5 animate-bounce rounded-full"
          style={{ backgroundColor: 'rgb(var(--chat-accent))', animationDelay: `${i * 150}ms` }}
        />
      ))}
    </div>
  );
}

export default function ChatPanel({
  orbState,
  level,
  messages,
  isPending,
  input,
  onInputChange,
  onSubmit,
  onMicClick,
  isListening,
  micSupported,
  ttsEnabled,
  onToggleTts,
  ttsSupported,
  onClose,
}) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isPending]);

  return (
    <div
      className="chat-widget-surface fixed bottom-24 right-4 z-40 flex h-[min(32rem,70vh)] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl md:bottom-6 md:right-6"
      role="dialog"
      aria-label="AI Assistant chat"
    >
      <div className="flex items-center justify-between border-b px-3 py-2.5" style={{ borderColor: 'rgb(var(--chat-accent) / 0.2)' }}>
        <div className="flex items-center gap-2">
          <HudOrb state={orbState} level={level} size={32} />
          <div>
            <p className="text-sm font-semibold" style={{ color: 'rgb(var(--chat-text))' }}>AI Assistant</p>
            <p className="text-[11px]" style={{ color: 'rgb(var(--chat-text-secondary))' }}>
              {orbState === 'listening' ? 'Listening…' : orbState === 'thinking' ? 'Thinking…' : orbState === 'speaking' ? 'Speaking…' : 'Ask or tell me anything'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {ttsSupported && (
            <button
              type="button"
              onClick={onToggleTts}
              aria-pressed={ttsEnabled}
              aria-label={ttsEnabled ? 'Mute spoken replies' : 'Unmute spoken replies'}
              className="rounded-md p-1.5 transition-colors duration-fast hover:bg-white/10"
              style={{ color: 'rgb(var(--chat-text-secondary))' }}
            >
              {ttsEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chat"
            className="rounded-md p-1.5 transition-colors duration-fast hover:bg-white/10"
            style={{ color: 'rgb(var(--chat-text-secondary))' }}
          >
            <X size={16} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <HudOrb state="idle" level={0} size={72} />
            <p className="text-xs" style={{ color: 'rgb(var(--chat-text-secondary))' }}>
              Try typing, or tap the mic and just talk.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {SUGGESTED_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => onSubmit(p)}
                  className="rounded-full border px-2.5 py-1 text-[11px] transition-colors duration-fast hover:bg-white/10"
                  style={{ borderColor: 'rgb(var(--chat-accent) / 0.3)', color: 'rgb(var(--chat-text-secondary))' }}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {messages.map((m, i) => (
              <div key={i} className={`flex flex-col gap-1.5 ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className="max-w-[85%] rounded-lg px-3 py-2 text-sm"
                  style={
                    m.role === 'user'
                      ? { background: 'rgb(var(--chat-accent) / 0.16)', color: 'rgb(var(--chat-text))' }
                      : m.isError
                        ? { background: 'rgb(220 38 38 / 0.14)', color: 'rgb(248 113 113)' }
                        : { background: 'rgb(var(--chat-bg-elevated) / 0.7)', color: 'rgb(var(--chat-text))' }
                  }
                >
                  {m.role === 'model' && !m.isError && (
                    <span className="mb-1 flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide" style={{ color: 'rgb(var(--chat-accent))' }}>
                      <Sparkles size={10} aria-hidden="true" /> AI
                    </span>
                  )}
                  {m.text}
                </div>
                {m.action && (
                  <div className="max-w-[85%]">
                    <ActionConfirmCard action={m.action} />
                  </div>
                )}
              </div>
            ))}
            {isPending && <TypingIndicator />}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(input);
        }}
        className="flex items-center gap-1.5 border-t p-2.5"
        style={{ borderColor: 'rgb(var(--chat-accent) / 0.2)' }}
      >
        {micSupported && (
          <button
            type="button"
            onClick={onMicClick}
            aria-pressed={isListening}
            aria-label={isListening ? 'Stop listening' : 'Speak your message'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors duration-fast"
            style={
              isListening
                ? { background: 'rgb(var(--chat-accent))', color: '#fff' }
                : { background: 'rgb(var(--chat-accent) / 0.12)', color: 'rgb(var(--chat-accent))' }
            }
          >
            {isListening ? <MicOff size={15} /> : <Mic size={15} />}
          </button>
        )}
        <input
          type="text"
          value={input}
          onChange={(e) => onInputChange(e.target.value)}
          placeholder={isListening ? 'Listening…' : 'Ask your AI assistant…'}
          maxLength={500}
          disabled={isListening}
          className="flex-1 rounded-md border bg-transparent px-3 py-2 text-sm focus:outline-none"
          style={{ borderColor: 'rgb(var(--chat-accent) / 0.25)', color: 'rgb(var(--chat-text))' }}
        />
        <button
          type="submit"
          disabled={!input.trim() || isPending}
          aria-label="Send"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
          style={{ background: 'rgb(var(--chat-accent))' }}
        >
          <Send size={14} />
        </button>
      </form>
    </div>
  );
}
