// Circular "HUD iris" visualizer for the chat widget — concentric rotating
// rings + radial ticks + a pulsing core, styled after the reference
// AI_chatbot_glowing_HUD_interface gif (dual-tone cyan/amber concentric
// rings). `level` (0..1, from useVoiceLevel) drives the core's real-time
// reaction to the user's voice while listening; `state` drives which
// animation preset plays (idle/listening/thinking/speaking) — see
// chatWidget.css for the actual keyframes.
const TICKS = Array.from({ length: 16 }, (_, i) => i * (360 / 16));

export default function HudOrb({ state = 'idle', level = 0, size = 56 }) {
  const coreScale = 1 + Math.min(level, 1) * 0.5;
  const coreOpacity = 0.75 + Math.min(level, 1) * 0.25;

  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={`chat-orb chat-orb--${state}`}
      role="img"
      aria-label={`AI assistant, ${state}`}
    >
      <circle cx="50" cy="50" r="47" fill="none" stroke="rgb(var(--chat-accent) / 0.18)" strokeWidth="1" />

      <g className="chat-orb-ring-outer">
        <circle cx="50" cy="50" r="42" fill="none" stroke="rgb(var(--chat-accent) / 0.55)" strokeWidth="1.2" strokeDasharray="4 6" />
        {TICKS.map((deg) => (
          <line
            key={deg}
            x1="50" y1="6" x2="50" y2="11"
            stroke="rgb(var(--chat-accent-2) / 0.7)"
            strokeWidth="1.4"
            transform={`rotate(${deg} 50 50)`}
          />
        ))}
      </g>

      <g className="chat-orb-ring-middle">
        <circle cx="50" cy="50" r="30" fill="none" stroke="rgb(var(--chat-accent-2) / 0.5)" strokeWidth="1" strokeDasharray="2 5" />
      </g>

      <g className="chat-orb-core" style={{ transform: `scale(${coreScale})`, opacity: coreOpacity }}>
        <circle cx="50" cy="50" r="16" fill="rgb(var(--chat-accent) / 0.18)" />
        <circle cx="50" cy="50" r="9" fill="rgb(var(--chat-accent) / 0.55)" />
        <circle cx="50" cy="50" r="4" fill="rgb(var(--chat-accent))" />
      </g>
    </svg>
  );
}
