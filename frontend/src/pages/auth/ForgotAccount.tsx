import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, KeyRound, UserSearch } from 'lucide-react';
import { clsx } from 'clsx';
import { api } from '../../services/api';

type RecoveryMode = 'password' | 'username';

export default function ForgotAccount() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<RecoveryMode>('password');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [recoveredUsername, setRecoveredUsername] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown(c => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const switchMode = (nextMode: RecoveryMode) => {
    setMode(nextMode);
    setError(null);
    setSuccessMessage(null);
    setRecoveredUsername(null);
  };

  const handleSendOtp = async () => {
    setError(null);
    setSuccessMessage(null);
    setRecoveredUsername(null);
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Please enter a valid registered email address.');
      return;
    }
    setLoading(true);
    try {
      const res = await api<{ message: string }>('/auth/forgot-send-otp', {
        method: 'POST',
        body: JSON.stringify({ email: trimmed }),
      });
      setOtpSent(true);
      setOtp('');
      setResendCooldown(30);
      setSuccessMessage(res.message);
    } catch (err: any) {
      setError(err.message || 'Unable to send recovery OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!otpSent) {
      await handleSendOtp();
      return;
    }
    if (!/^\d{6}$/.test(otp.trim())) {
      setError('Please enter the 6-digit OTP sent to your email.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'username') {
        const res = await api<{ username: string; message: string }>('/auth/forgot-username', {
          method: 'POST',
          body: JSON.stringify({ email: email.trim(), otp: otp.trim() }),
        });
        setRecoveredUsername(res.username);
        setSuccessMessage(res.message);
      } else {
        if (newPassword.length < 8) {
          setError('New password must be at least 8 characters long.');
          setLoading(false);
          return;
        }
        if (newPassword !== confirmPassword) {
          setError('Passwords do not match.');
          setLoading(false);
          return;
        }
        const res = await api<{ message: string }>('/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ email: email.trim(), otp: otp.trim(), newPassword }),
        });
        setSuccessMessage(res.message);
        setTimeout(() => navigate('/login'), 1500);
      }
    } catch (err: any) {
      setError(err.message || 'Recovery failed');
    } finally {
      setLoading(false);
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
          <p className="text-sm text-secondary-text">Recover your username or reset your password</p>
        </div>

        <div className="card p-6 sm:p-8 shadow-md">
          <div className="grid grid-cols-2 gap-2 p-1 bg-medical-cyan rounded-xl mb-6">
            <button
              type="button"
              onClick={() => switchMode('password')}
              className={clsx(
                'py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all',
                mode === 'password' ? 'bg-white text-primary shadow-sm' : 'text-secondary-text hover:text-dark'
              )}
            >
              <KeyRound className="w-3.5 h-3.5" /> Forgot Password
            </button>
            <button
              type="button"
              onClick={() => switchMode('username')}
              className={clsx(
                'py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all',
                mode === 'username' ? 'bg-white text-primary shadow-sm' : 'text-secondary-text hover:text-dark'
              )}
            >
              <UserSearch className="w-3.5 h-3.5" /> Forgot Username
            </button>
          </div>

          {error && (
            <div className="mb-5 p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-3 text-red-700 text-xs font-bold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMessage && (
            <div className="mb-5 p-4 bg-green-50 border border-green-200 rounded-xl flex items-center gap-3 text-green-700 text-xs font-bold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {recoveredUsername && (
            <div className="mb-5 p-4 bg-medical-cyan/60 border border-primary/20 rounded-xl text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-secondary-text mb-1">Your Username</p>
              <p className="text-lg font-extrabold text-dark font-mono">{recoveredUsername}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="label">Registered Email Address</label>
              <div className="flex gap-2">
                <input
                  type="email"
                  className="input-field min-h-[44px] flex-1"
                  placeholder="name@example.com"
                  value={email}
                  onChange={e => {
                    setEmail(e.target.value);
                    setOtpSent(false);
                    setOtp('');
                    setRecoveredUsername(null);
                  }}
                  required
                />
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={loading || resendCooldown > 0}
                  className="btn-secondary min-h-[44px] px-4 whitespace-nowrap text-xs font-bold disabled:opacity-50"
                >
                  {resendCooldown > 0 ? `Resend (${resendCooldown}s)` : otpSent ? 'Resend OTP' : 'Send OTP'}
                </button>
              </div>
            </div>

            {otpSent && (
              <>
                <div>
                  <label className="label">6-Digit OTP</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    className="input-field min-h-[44px] tracking-widest font-mono"
                    placeholder="Enter 6-digit OTP"
                    value={otp}
                    onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    required
                  />
                </div>

                {mode === 'password' && (
                  <>
                    <div>
                      <label className="label">New Password</label>
                      <input
                        type="password"
                        className="input-field min-h-[44px]"
                        placeholder="At least 8 characters"
                        value={newPassword}
                        onChange={e => setNewPassword(e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <label className="label">Confirm New Password</label>
                      <input
                        type="password"
                        className="input-field min-h-[44px]"
                        placeholder="Re-enter new password"
                        value={confirmPassword}
                        onChange={e => setConfirmPassword(e.target.value)}
                        required
                      />
                    </div>
                  </>
                )}

                <button type="submit" disabled={loading} className="btn-primary w-full min-h-[44px] disabled:opacity-50">
                  {mode === 'username' ? 'Recover Username' : 'Reset Password'}
                </button>
              </>
            )}
          </form>

          <div className="mt-6 text-center">
            <Link to="/login" className="text-sm text-primary font-semibold hover:underline">
              Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
