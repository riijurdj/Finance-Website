import { useState } from 'react';
import Card from '../components/common/Card';
import SettingsTabs from '../components/settings/SettingsTabs';
import { useAuth } from '../hooks/useAuth';
import { useUpdateProfile } from '../hooks/useSettings';

const PROVIDER_OPTIONS = [
  {
    value: 'gemini',
    label: 'Gemini',
    description: 'Google Gemini 2.5 Flash — the default provider for every AI feature in the app.',
  },
  {
    value: 'groq',
    label: 'Groq',
    description: 'Fast, free-tier hosted models. Used automatically if Gemini is unavailable, or first if you prefer it.',
  },
];

export default function SettingsAI() {
  const { user } = useAuth();
  const updateProfile = useUpdateProfile();
  const [aiProvider, setAiProvider] = useState(user?.aiProvider || 'gemini');
  const [savedMessage, setSavedMessage] = useState(null);
  const [aiAutoConfirm, setAiAutoConfirm] = useState(Boolean(user?.aiAutoConfirm));
  const [autoConfirmSaved, setAutoConfirmSaved] = useState(null);

  const handleSelect = async (value) => {
    if (value === aiProvider) return;
    setAiProvider(value);
    setSavedMessage(null);
    try {
      await updateProfile.mutateAsync({ aiProvider: value });
      setSavedMessage('AI preference updated.');
    } catch {
      setAiProvider(user?.aiProvider || 'gemini');
    }
  };

  const handleToggleAutoConfirm = async () => {
    const next = !aiAutoConfirm;
    setAiAutoConfirm(next);
    setAutoConfirmSaved(null);
    try {
      await updateProfile.mutateAsync({ aiAutoConfirm: next });
      setAutoConfirmSaved(next ? 'AI will now act immediately, without asking first.' : 'AI will ask you to confirm before acting.');
    } catch {
      setAiAutoConfirm(!next);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-semibold text-text-primary">Settings</h1>
      <div className="mt-4"><SettingsTabs /></div>

      <div className="mt-6 max-w-lg">
        <Card tier="hero">
          <h3 className="mb-1 text-sm font-semibold text-text-primary">Preferred AI provider</h3>
          <p className="mb-4 text-sm text-text-secondary">
            Choose which AI answers your questions first. If it's unavailable, FinanceAI automatically
            falls back to the other provider — you'll still get a reply.
          </p>

          {updateProfile.isError && (
            <p role="alert" className="mb-4 rounded-md bg-negative-bg px-3 py-2 text-sm text-negative">
              {updateProfile.error?.response?.data?.error?.message || 'Failed to update AI preference.'}
            </p>
          )}
          {savedMessage && (
            <p role="status" className="mb-4 rounded-md bg-positive-bg px-3 py-2 text-sm text-positive">
              {savedMessage}
            </p>
          )}

          <fieldset className="flex flex-col gap-2">
            <legend className="sr-only">Preferred AI provider</legend>
            {PROVIDER_OPTIONS.map((opt) => (
              <label
                key={opt.value}
                className={`flex cursor-pointer items-start gap-3 rounded-md border px-3 py-3 transition-colors duration-fast ${
                  aiProvider === opt.value
                    ? 'border-accent bg-accent-subtle'
                    : 'border-border-subtle hover:border-text-tertiary'
                }`}
              >
                <input
                  type="radio"
                  name="aiProvider"
                  value={opt.value}
                  checked={aiProvider === opt.value}
                  onChange={() => handleSelect(opt.value)}
                  disabled={updateProfile.isPending}
                  className="mt-0.5"
                />
                <span>
                  <span className={`block text-sm font-medium ${aiProvider === opt.value ? 'text-accent' : 'text-text-primary'}`}>
                    {opt.label}
                  </span>
                  <span className="block text-xs text-text-tertiary">{opt.description}</span>
                </span>
              </label>
            ))}
          </fieldset>
        </Card>

        <div className="mt-4">
          <Card tier="hero">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="mb-1 text-sm font-semibold text-text-primary">Confirm before AI acts</h3>
                <p className="text-sm text-text-secondary">
                  When on, the AI Advisor and chat assistant ask you to confirm before adding a transaction,
                  changing a budget, or creating a goal. Turn it off to let the AI act immediately — you can
                  still undo any single action within 60 seconds.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={aiAutoConfirm}
                aria-label="Confirm before AI acts"
                onClick={handleToggleAutoConfirm}
                disabled={updateProfile.isPending}
                className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-fast disabled:opacity-50 ${
                  aiAutoConfirm ? 'bg-accent' : 'bg-border-subtle'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-fast ${
                    aiAutoConfirm ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
            {autoConfirmSaved && <p role="status" className="mt-3 text-xs text-positive">{autoConfirmSaved}</p>}
          </Card>
        </div>
      </div>
    </div>
  );
}
