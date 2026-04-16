import React, { useState, useEffect, useCallback } from 'react';
import { webAuthService } from '../../services/authService';
import type { AuthUser } from '../../services/authService';

declare global {
  interface Window {
    google?: any;
  }
}

interface Props {
  onLogin: (user: AuthUser) => void;
  onNavigateRegister: () => void;
}

export const LoginScreen: React.FC<Props> = ({ onLogin, onNavigateRegister }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  // 🔐 Google callback
  const handleGoogleSignIn = useCallback(async (response: any) => {
    setGoogleLoading(true);
    setError('');

    try {
      if (!response?.credential) {
        throw new Error('No credential received from Google');
      }

      const user = await webAuthService.loginWithGoogle(response.credential);
      onLogin(user);
    } catch (err: any) {
      setError(err.message || 'Google sign-in failed.');
    } finally {
      setGoogleLoading(false);
    }
  }, [onLogin]);

  // 📦 Load Google SDK
  useEffect(() => {
    // prevent duplicate script (React Strict Mode safe)
    if (document.querySelector('script[src="https://accounts.google.com/gsi/client"]')) {
      initializeGoogle();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;

    script.onload = initializeGoogle;

    document.body.appendChild(script);

    function initializeGoogle() {
      const google = window.google;

      if (!google?.accounts?.id) {
        console.error('Google SDK not loaded properly');
        return;
      }

      google.accounts.id.initialize({
        client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID,
        callback: handleGoogleSignIn,
      });

      const el = document.getElementById('google-signin-button');

      if (el) {
        google.accounts.id.renderButton(el, {
          theme: 'outline',
          size: 'large',
          text: 'signin_with',
          shape: 'pill',
        });
      }

      // Optional: One Tap
      // google.accounts.id.prompt();
    }
  }, [handleGoogleSignIn]);

  // 📧 Email/password login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email.trim() || !password.trim()) {
      setError('Please fill in all fields.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const user = await webAuthService.login(email.trim(), password);
      onLogin(user);
    } catch (err: any) {
      setError(err.message || 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-cover bg-center bg-no-repeat" style={{ backgroundImage: "url('/bg.png')", filter: 'blur(3px)' }} />
      <div className="absolute inset-0 bg-black/20" />
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-8 relative z-10">

        {/* Header */}
        <div className="text-center mb-8">
          <img src="/logo.png" alt="Triber AI" className="w-14 h-14 mx-auto mb-3 rounded-xl" />
          <h1 className="text-2xl font-bold text-gray-900">Welcome back</h1>
          <p className="text-sm text-gray-500 mt-1">Sign in to Triber AI</p>
        </div>

        {/* Email Login */}
        <form onSubmit={handleLogin} className="space-y-4" noValidate>

          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            className="w-full border rounded-xl px-4 py-3"
          />

          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            className="w-full border rounded-xl px-4 py-3"
          />

          {error && (
            <div className="text-red-500 text-sm">{error}</div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white py-3 rounded-xl"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        {/* Divider */}
        <div className="my-6 text-center text-sm text-gray-400">or</div>

        {/* Google Button */}
        <div id="google-signin-button" className="flex justify-center"></div>

        {/* Register */}
        <p className="text-center text-sm mt-6">
          Don’t have an account?{' '}
          <button onClick={onNavigateRegister} className="text-blue-600">
            Sign Up
          </button>
        </p>
      </div>
    </div>
  );
};