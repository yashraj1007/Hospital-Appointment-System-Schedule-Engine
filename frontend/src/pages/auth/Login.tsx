import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { AlertCircle } from 'lucide-react';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [requiresTwoFactor, setRequiresTwoFactor] = useState(false);
  const [twoFactorMessage, setTwoFactorMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await login(username.trim(), password, undefined, requiresTwoFactor ? otp.trim() : undefined);
      if (res.requiresTwoFactor) {
        setRequiresTwoFactor(true);
        setTwoFactorMessage(res.message);
        return;
      }
      navigate(`/${res.user.role}/dashboard`);
    } catch (err: any) {
      setError(err.message || 'Invalid username/email or password');
    }
  };

  return (
    <div className="min-h-screen bg-medical-cyan flex items-center justify-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-md mx-auto">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-2">
            <div className="w-10 h-10 rounded-full flex items-center justify-center bg-primary shrink-0">
              <span className="text-white font-bold text-xl">M</span>
            </div>
            <span className="text-2xl font-extrabold tracking-tight text-dark">MediCare</span>
          </div>
          <p className="text-sm text-secondary-text">Sign in to manage your appointments</p>
        </div>

        <div className="card p-6 sm:p-8 shadow-md">
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-3 text-red-700 text-xs font-bold animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="label">Username or Email</label>
              <input
                type="text"
                id="login-username"
                className="input-field min-h-[44px]"
                placeholder="Enter username or email"
                value={username}
                onChange={(e) => { setUsername(e.target.value); setError(null); }}
                required
                autoComplete="username"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="label mb-0">Password</label>
                <Link to="/forgot-account" className="text-xs font-semibold text-primary hover:underline">
                  Forgot username or password?
                </Link>
              </div>
              <input
                type="password"
                id="login-password"
                className="input-field min-h-[44px]"
                placeholder="Enter password"
                value={password}
                onChange={(e) => { setPassword(e.target.value); setError(null); }}
                required
                autoComplete="current-password"
              />
            </div>

            {requiresTwoFactor && (
              <div>
                <label className="label">Two-Factor Email OTP</label>
                {twoFactorMessage && (
                  <p className="text-xs font-semibold text-primary mb-2">{twoFactorMessage}</p>
                )}
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  className="input-field min-h-[44px] tracking-widest font-mono"
                  placeholder="Enter 6-digit OTP"
                  value={otp}
                  onChange={(e) => { setOtp(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(null); }}
                  required
                />
              </div>
            )}

            <button type="submit" className="btn-primary w-full min-h-[44px]">
              {requiresTwoFactor ? 'Verify OTP & Sign In' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-secondary-text">
              Don't have an account?{' '}
              <Link to="/register" className="text-primary font-semibold hover:underline">
                Register here
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
