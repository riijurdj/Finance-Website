import { useEffect, useRef, useState } from 'react';
import HudOrb from './HudOrb';
import ChatPanel from './ChatPanel';
import { useChat } from '../../hooks/useAI';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition';
import { useVoiceLevel } from '../../hooks/useVoiceLevel';
import { useSpeechSynthesis } from '../../hooks/useSpeechSynthesis';
import { playListenStart, playListenStop, playMessageTick } from '../../utils/chatSound';
import '../../styles/chatWidget.css';

const TTS_STORAGE_KEY = 'chatWidgetTtsEnabled';

// UI Overhaul Phase 1 §1.2 — global floating voice/text chatbot, mounted
// once in AppLayout so it persists across route navigation. Reuses the
// EXACT same POST /ai/chat request shape and ActionConfirmCard already
// built for /ai-advisor — the backend never knows a message came from voice
// vs. the keyboard, and this widget's conversation is intentionally its OWN
// independent thread rather than shared state with the AIAdvisor page (the
// simplest safe default — avoids a cross-page state-sharing refactor that
// wasn't otherwise in scope; see the plan doc's open assumption).
export default function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [ttsEnabled, setTtsEnabled] = useState(() => localStorage.getItem(TTS_STORAGE_KEY) === 'true');

  const chatMutation = useChat();
  const speech = useSpeechRecognition();
  const voiceLevel = useVoiceLevel();
  const tts = useSpeechSynthesis();
  const prevListeningRef = useRef(false);

  const isPending = chatMutation.isPending;

  const buildHistory = () =>
    messages.filter((m) => (m.role === 'user' || m.role === 'model') && m.text).map(({ role, text }) => ({ role, text }));

  const sendMessage = async (text) => {
    if (!text.trim() || isPending) return;
    const history = buildHistory();
    setMessages((prev) => [...prev, { role: 'user', text }]);
    setInput('');

    try {
      const { reply, action } = await chatMutation.mutateAsync({ message: text, history });
      setMessages((prev) => [...prev, { role: 'model', text: reply, action }]);
      playMessageTick();
      if (ttsEnabled) tts.speak(reply);
    } catch (err) {
      const errorText = err.response?.data?.error?.message || 'Something went wrong. Try again.';
      setMessages((prev) => [...prev, { role: 'model', text: errorText, isError: true }]);
    }
  };

  // Auto-submits whatever was transcribed once listening stops — whether the
  // user tapped the mic again or the browser ended it on its own after a
  // pause. Keeps the mic button a single toggle instead of separate
  // start/stop/send controls.
  useEffect(() => {
    if (prevListeningRef.current && !speech.isListening) {
      voiceLevel.stop();
      playListenStop();
      if (speech.transcript.trim()) sendMessage(speech.transcript);
    }
    prevListeningRef.current = speech.isListening;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speech.isListening]);

  const handleMicClick = () => {
    if (speech.isListening) {
      speech.stop();
    } else {
      playListenStart();
      voiceLevel.start();
      speech.start();
    }
  };

  const handleToggleTts = () => {
    const next = !ttsEnabled;
    setTtsEnabled(next);
    localStorage.setItem(TTS_STORAGE_KEY, String(next));
    if (!next) tts.cancel();
  };

  const orbState = speech.isListening ? 'listening' : isPending ? 'thinking' : tts.isSpeaking ? 'speaking' : 'idle';

  return (
    <div className="chat-widget">
      {isOpen ? (
        <ChatPanel
          orbState={orbState}
          level={voiceLevel.level}
          messages={messages}
          isPending={isPending}
          input={input}
          onInputChange={setInput}
          onSubmit={sendMessage}
          onMicClick={handleMicClick}
          isListening={speech.isListening}
          micSupported={speech.isSupported}
          ttsEnabled={ttsEnabled}
          onToggleTts={handleToggleTts}
          ttsSupported={tts.isSupported}
          onClose={() => setIsOpen(false)}
        />
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open AI Assistant"
          className="chat-widget-surface chat-bubble-trigger fixed bottom-24 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full md:bottom-6 md:right-6"
        >
          <HudOrb state="idle" level={0} size={40} />
        </button>
      )}
    </div>
  );
}
