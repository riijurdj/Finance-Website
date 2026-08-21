import { Link } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import ThemeToggle from '../components/common/ThemeToggle';
import LandingScene from '../components/three/LandingScene';
import { usePointerTilt } from '../hooks/usePointerTilt';
import '../styles/authTheme.css';

// Standalone, outside AppLayout/ProtectedRoute (matches `path="*"` in
// App.jsx) — same reasoning as Login/Register: not themed via the
// route-based `.theme-blue-glass` in AppLayout, so it gets the auth-theme
// treatment directly, same pattern as those pages.
export default function NotFound() {
  const tiltRef = usePointerTilt();

  return (
    <div
      className="auth-theme relative flex min-h-screen items-center justify-center px-4"
      style={{ background: 'rgb(var(--auth-bg))' }}
    >
      <LandingScene mode="absolute" density="reduced" />
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <div
        ref={tiltRef}
        className="auth-glass auth-tilt-card auth-fade-in flex w-full max-w-sm flex-col items-center gap-3 rounded-[32px] p-7 text-center"
      >
        <h1 className="text-xl font-bold" style={{ color: 'rgb(var(--auth-text))' }}>Page not found</h1>
        <p className="text-sm" style={{ color: 'rgb(var(--auth-text-secondary))' }}>
          The page you're looking for doesn't exist or has moved.
        </p>
        <Link
          to={ROUTES.DASHBOARD}
          className="auth-glow-btn mt-2 rounded-[16px] px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97]"
          style={{ background: 'rgb(var(--auth-accent))' }}
        >
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
}
