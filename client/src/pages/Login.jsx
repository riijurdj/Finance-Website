import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { ROUTES } from '../constants/routes';
import GoogleAuthButton from '../components/auth/GoogleAuthButton';
import ThemeToggle from '../components/common/ThemeToggle';
import LandingScene from '../components/three/LandingScene';
import { usePointerTilt } from '../hooks/usePointerTilt';
import '../styles/authTheme.css';

const inputStyle = {
  borderColor: 'rgb(var(--auth-accent) / 0.25)',
  color: 'rgb(var(--auth-text))',
  background: 'rgb(var(--auth-bg-elevated) / 0.6)',
};

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const tiltRef = usePointerTilt();

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(form.email, form.password);
      navigate(ROUTES.DASHBOARD);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Login failed. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="auth-theme relative flex min-h-screen items-center justify-center px-4"
      style={{ background: 'rgb(var(--auth-bg))' }}
    >
      <LandingScene mode="absolute" density="reduced" />
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <div ref={tiltRef} className="auth-glass auth-tilt-card auth-fade-in w-full max-w-sm rounded-[32px] p-7">
        <h1 className="mb-1 text-xl font-bold" style={{ color: 'rgb(var(--auth-text))' }}>Welcome back</h1>
        <p className="mb-6 text-sm" style={{ color: 'rgb(var(--auth-text-secondary))' }}>Log in to FinanceAI</p>

        {error && (
          <div role="alert" className="mb-4 rounded-[16px] bg-negative-bg px-3 py-2 text-sm text-negative">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label htmlFor="email" className="mb-1 block text-sm font-medium" style={{ color: 'rgb(var(--auth-text-secondary))' }}>
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              value={form.email}
              onChange={handleChange}
              style={inputStyle}
              className="w-full rounded-[16px] border px-3 py-2 text-sm focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1 block text-sm font-medium" style={{ color: 'rgb(var(--auth-text-secondary))' }}>
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              value={form.password}
              onChange={handleChange}
              style={inputStyle}
              className="w-full rounded-[16px] border px-3 py-2 text-sm focus:outline-none"
            />
          </div>

          <span className="cursor-not-allowed text-sm" style={{ color: 'rgb(var(--auth-text-secondary) / 0.6)' }} title="Coming soon">
            Forgot password?
          </span>

          <button
            type="submit"
            disabled={submitting}
            className="auth-glow-btn w-full rounded-[16px] px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
            style={{ background: 'rgb(var(--auth-accent))' }}
          >
            {submitting ? 'Logging in…' : 'Log in'}
          </button>
        </form>

        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1" style={{ background: 'rgb(var(--auth-accent) / 0.2)' }} />
          <span className="text-xs" style={{ color: 'rgb(var(--auth-text-secondary))' }}>or</span>
          <div className="h-px flex-1" style={{ background: 'rgb(var(--auth-accent) / 0.2)' }} />
        </div>

        <GoogleAuthButton onError={setError} />

        <p className="mt-6 text-center text-sm" style={{ color: 'rgb(var(--auth-text-secondary))' }}>
          Don't have an account?{' '}
          <Link to={ROUTES.REGISTER} className="font-medium" style={{ color: 'rgb(var(--auth-accent))' }}>
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
