import { GoogleLogin } from '@react-oauth/google';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { ROUTES } from '../../constants/routes';

export default function GoogleAuthButton({ onError }) {
  const { loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  return (
    <GoogleLogin
      onSuccess={async (credentialResponse) => {
        try {
          await loginWithGoogle(credentialResponse.credential);
          navigate(ROUTES.DASHBOARD);
        } catch (err) {
          onError?.(err.response?.data?.error?.message || 'Google sign-in failed');
        }
      }}
      onError={() => onError?.('Google sign-in failed')}
      width="100%"
      shape="pill"
    />
  );
}
