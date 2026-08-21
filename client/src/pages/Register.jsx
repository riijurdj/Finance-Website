import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { ROUTES } from '../constants/routes';
import GoogleAuthButton from '../components/auth/GoogleAuthButton';
import ThemeToggle from '../components/common/ThemeToggle';
import LandingScene from '../components/three/LandingScene';
import { usePointerTilt } from '../hooks/usePointerTilt';
import '../styles/authTheme.css';

const RISK_OPTIONS = [
  { value: 'conservative', label: 'Conservative' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'aggressive', label: 'Aggressive' },
];

const PASSWORD_HINT = 'At least 8 characters, with uppercase, lowercase, a number, and a special character (@$!%*?&).';

const inputStyle = {
  borderColor: 'rgb(var(--auth-accent) / 0.25)',
  color: 'rgb(var(--auth-text))',
  background: 'rgb(var(--auth-bg-elevated) / 0.6)',
};

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    riskAppetite: 'moderate',
    acceptTerms: false,
  });
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const tiltRef = usePointerTilt();

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    if (!form.acceptTerms) {
      setError('You must accept the Terms of Service and Privacy Policy');
      return;
    }

    setSubmitting(true);
    try {
      await register({
        name: form.name,
        email: form.email,
        password: form.password,
        riskAppetite: form.riskAppetite,
      });
      navigate(ROUTES.DASHBOARD);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Registration failed. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="auth-theme relative flex min-h-screen items-center justify-center px-4 py-8"
      style={{ background: 'rgb(var(--auth-bg))' }}
    >
      <LandingScene mode="absolute" density="reduced" />
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <div ref={tiltRef} className="auth-glass auth-tilt-card auth-fade-in w-full max-w-sm rounded-[32px] p-7">
        <h1 className="mb-1 text-xl font-bold" style={{ color: 'rgb(var(--auth-text))' }}>Create your account</h1>
        <p className="mb-6 text-sm" style={{ color: 'rgb(var(--auth-text-secondary))' }}>Start tracking your finances with FinanceAI</p>

        {error && (
          <div role="alert" className="mb-4 rounded-[16px] bg-negative-bg px-3 py-2 text-sm text-negative">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label htmlFor="name" className="mb-1 block text-sm font-medium" style={{ color: 'rgb(var(--auth-text-secondary))' }}>
              Name
            </label>
            <input
              id="name"
              name="name"
              type="text"
              required
              autoComplete="name"
              value={form.name}
              onChange={handleChange}
              style={inputStyle}
              className="w-full rounded-[16px] border px-3 py-2 text-sm focus:outline-none"
            />
          </div>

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
              autoComplete="new-password"
              value={form.password}
              onChange={handleChange}
              aria-describedby="password-hint"
              style={inputStyle}
              className="w-full rounded-[16px] border px-3 py-2 text-sm focus:outline-none"
            />
            <p id="password-hint" className="mt-1 text-xs" style={{ color: 'rgb(var(--auth-text-secondary) / 0.7)' }}>{PASSWORD_HINT}</p>
          </div>

          <div>
            <label htmlFor="confirmPassword" className="mb-1 block text-sm font-medium" style={{ color: 'rgb(var(--auth-text-secondary))' }}>
              Confirm password
            </label>
            <input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              required
              autoComplete="new-password"
              value={form.confirmPassword}
              onChange={handleChange}
              style={inputStyle}
              className="w-full rounded-[16px] border px-3 py-2 text-sm focus:outline-none"
            />
          </div>

          <fieldset>
            <legend className="mb-1 block text-sm font-medium" style={{ color: 'rgb(var(--auth-text-secondary))' }}>Risk appetite</legend>
            <div className="grid grid-cols-3 gap-2">
              {RISK_OPTIONS.map((opt) => (
                <label
                  key={opt.value}
                  className="cursor-pointer rounded-[16px] border px-2 py-2 text-center text-xs font-medium transition-colors duration-fast"
                  style={
                    form.riskAppetite === opt.value
                      ? { borderColor: 'rgb(var(--auth-accent))', background: 'rgb(var(--auth-accent) / 0.12)', color: 'rgb(var(--auth-accent))' }
                      : { borderColor: 'rgb(var(--auth-accent) / 0.2)', color: 'rgb(var(--auth-text-secondary))' }
                  }
                >
                  <input
                    type="radio"
                    name="riskAppetite"
                    value={opt.value}
                    checked={form.riskAppetite === opt.value}
                    onChange={handleChange}
                    className="sr-only"
                  />
                  {opt.label}
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <span className="mb-1 block text-sm font-medium" style={{ color: 'rgb(var(--auth-text-secondary))' }}>Currency</span>
            <div style={inputStyle} className="rounded-[16px] border px-3 py-2 text-sm">
              INR (₹)
            </div>
          </div>

          <label className="flex items-start gap-2 text-sm" style={{ color: 'rgb(var(--auth-text-secondary))' }}>
            <input
              type="checkbox"
              name="acceptTerms"
              checked={form.acceptTerms}
              onChange={handleChange}
              className="mt-0.5"
            />
            I agree to the Terms of Service and Privacy Policy
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="auth-glow-btn w-full rounded-[16px] px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
            style={{ background: 'rgb(var(--auth-accent))' }}
          >
            {submitting ? 'Creating account…' : 'Sign up'}
          </button>
        </form>

        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1" style={{ background: 'rgb(var(--auth-accent) / 0.2)' }} />
          <span className="text-xs" style={{ color: 'rgb(var(--auth-text-secondary))' }}>or</span>
          <div className="h-px flex-1" style={{ background: 'rgb(var(--auth-accent) / 0.2)' }} />
        </div>

        <GoogleAuthButton onError={setError} />

        <p className="mt-6 text-center text-sm" style={{ color: 'rgb(var(--auth-text-secondary))' }}>
          Already have an account?{' '}
          <Link to={ROUTES.LOGIN} className="font-medium" style={{ color: 'rgb(var(--auth-accent))' }}>
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
