import { useCallback, useState } from 'react';

const isSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

// Free, browser-native text-to-speech for the chat widget's spoken-reply
// toggle (default OFF — see 20_ui_overhaul_and_voice_chatbot_plan.md's open
// assumption). Callers decide whether to invoke speak() based on their own
// mute/unmute state; this hook just wraps the browser API safely.
export function useSpeechSynthesis() {
  const [isSpeaking, setIsSpeaking] = useState(false);

  const speak = useCallback((text) => {
    if (!isSupported || !text) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-IN';
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }, []);

  const cancel = useCallback(() => {
    if (!isSupported) return;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  }, []);

  return { isSupported, isSpeaking, speak, cancel };
}
