import { Link } from 'react-router-dom';
import { Sparkles as SparklesIcon } from 'lucide-react';
import { ROUTES } from '../constants/routes';
import ThemeToggle from '../components/common/ThemeToggle';
import LandingScene from '../components/three/LandingScene';
import { usePointerTilt } from '../hooks/usePointerTilt';
import '../styles/authTheme.css';

export default function Landing() {
  const tiltRef = usePointerTilt();

  return (
    <div
      className="auth-theme relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 text-center"
      style={{ background: 'rgb(var(--auth-bg))' }}
    >
      {/* Genuine WebGL 3D background — real camera, depth layers, ambient
          geometry, particles, pointer parallax. See LandingScene.jsx. */}
      <LandingScene />

      <div className="absolute right-4 top-4 z-10"><ThemeToggle /></div>

      {/* Foreground glass panel — the "3D Glass Card Behavior" layer: tilts
          ±4° toward the pointer via usePointerTilt, sitting above the WebGL
          scene behind it. */}
      <div
        ref={tiltRef}
        className="auth-glass-hero auth-tilt-card auth-fade-in relative z-10 flex flex-col items-center gap-5 rounded-[32px] px-8 py-10 md:px-14 md:py-14"
      >
        <div className="flex items-center gap-2" style={{ color: 'rgb(var(--auth-accent))' }}>
          <SparklesIcon size={20} aria-hidden="true" />
          <span className="text-xs font-semibold uppercase tracking-wide">FinanceAI</span>
        </div>
        <h1
          className="max-w-xl text-4xl font-bold tracking-tight md:text-5xl"
          style={{ color: 'rgb(var(--auth-text))' }}
        >
          Know exactly where your money stands.
        </h1>
        <p className="max-w-md text-base md:text-lg" style={{ color: 'rgb(var(--auth-text-secondary))' }}>
          Real net worth, a savings and investing picture that updates itself, and an AI that tells you what changed
          and what to do next — not another dashboard you have to fill in by hand.
        </p>
        <div className="auth-fade-in-delayed mt-2 flex flex-wrap justify-center gap-3">
          <Link
            to={ROUTES.REGISTER}
            className="auth-glow-btn rounded-[16px] px-6 py-2.5 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97]"
            style={{ background: 'rgb(var(--auth-accent))' }}
          >
            Get Started
          </Link>
          <Link
            to={ROUTES.DEMO}
            className="rounded-[16px] border px-6 py-2.5 text-sm font-medium transition-colors duration-fast"
            style={{ borderColor: 'rgb(var(--auth-accent))', color: 'rgb(var(--auth-accent))' }}
          >
            Try Demo
          </Link>
          <Link
            to={ROUTES.LOGIN}
            className="rounded-[16px] border px-6 py-2.5 text-sm font-medium transition-colors duration-fast"
            style={{ borderColor: 'rgb(var(--auth-accent) / 0.3)', color: 'rgb(var(--auth-text))' }}
          >
            Login
          </Link>
        </div>
      </div>
    </div>
  );
}
