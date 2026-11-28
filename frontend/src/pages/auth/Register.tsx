import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { clsx } from 'clsx';
import { formatIndianPhoneInput, INDIAN_PHONE_PREFIX, isValidIndianPhone } from '../../utils/phone';
import { api } from '../../services/api';

export default function Register() {
  const [step, setStep] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [otpNotice, setOtpNotice] = useState<string | null>(null);
  const { register } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown(c => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const [formData, setFormData] = useState({
    name: '',
    age: 28,
    gender: 'Male',
    phone: INDIAN_PHONE_PREFIX,
    email: '',
    username: '',
    address: '',
    emergencyContact: '',
    password: '',
    confirmPassword: ''
  });

  const handleSendOtp = async () => {
    setError(null);
    setOtpNotice(null);
    const email = formData.email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address first.');
      return;
    }
    setOtpLoading(true);
    try {
      const res = await api<{ message: string }>('/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setOtpSent(true);
      setEmailVerified(false);
      setOtp('');
      setResendCooldown(30);
      setOtpNotice(res.message);
    } catch (err: any) {
      setError(err.message || 'Failed to send OTP');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError(null);
    if (!/^\d{6}$/.test(otp.trim())) {
      setError('Please enter the 6-digit OTP sent to your email.');
      return;
    }
    setOtpLoading(true);
    try {
      await api<{ verified: boolean; message: string }>('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email: formData.email.trim(), otp: otp.trim() }),
      });
      setEmailVerified(true);
      setOtpNotice('Email verified successfully.');
    } catch (err: any) {
      setError(err.message || 'Invalid OTP');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (step === 1) {
      if (!formData.name || !formData.email || !formData.phone) {
        setError('Please fill in all basic fields');
        return;
      }
      if (!isValidIndianPhone(formData.phone)) {
        setError('Please enter a valid 10-digit Indian phone number after +91.');
        return;
      }
      if (!emailVerified) {
        setError('Please verify your email address with the OTP before continuing.');
        return;
      }
      setStep(2);
    } else {
      if (formData.password !== formData.confirmPassword) {
        setError('Passwords do not match');
        return;
      }

      try {
        await register({
          username: formData.username || formData.email.split('@')[0],
          email: formData.email,
          name: formData.name,
          password: formData.password,
          role: 'patient',
          phone: formData.phone,
          age: Number(formData.age),
          gender: formData.gender,
          address: formData.address
        });
        alert('Account registered successfully! Please sign in.');
        navigate('/login');
      } catch (err: any) {
        setError(err.message || 'Registration failed');
      }
    }
  };

  return (
    <div className="min-h-screen bg-medical-cyan flex items-center justify-center p-4 sm:p-6 lg:p-8 py-12">
      <div className="w-full max-w-xl mx-auto">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-2">
            <div className="w-10 h-10 rounded-full flex items-center justify-center bg-primary">
              <span className="text-white font-bold text-xl">M</span>
            </div>
            <span className="text-2xl font-extrabold tracking-tight text-dark">MediCare</span>
          </div>
          <p className="text-sm text-secondary-text">Create your patient account to book appointments</p>
        </div>

        <div className="card p-6 sm:p-8">
          <div className="flex items-center gap-4 mb-8">
            <div className={clsx("flex-1 h-2 rounded-full", step >= 1 ? "bg-primary" : "bg-gray-100")}></div>
            <div className={clsx("flex-1 h-2 rounded-full", step >= 2 ? "bg-primary" : "bg-gray-100")}></div>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-3 text-red-700 text-xs font-bold animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleRegister} className="space-y-6">
            {step === 1 ? (
              <div className="space-y-5 animate-in slide-in-from-right-4 duration-300">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="label">Full Name</label>
                    <input
                      type="text"
                      className="input-field min-h-[44px]"
                      placeholder="Enter your full name"
                      value={formData.name}
                      onChange={e => setFormData({ ...formData, name: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="label">Age</label>
                    <input
                      type="number"
                      className="input-field min-h-[44px]"
                      placeholder="Years"
                      value={formData.age}
                      onChange={e => setFormData({ ...formData, age: Number(e.target.value) })}
                      required
                    />
                  </div>
                  <div>
                    <label className="label">Gender</label>
                    <select
                      className="input-field min-h-[44px]"
                      value={formData.gender}
                      onChange={e => setFormData({ ...formData, gender: e.target.value })}
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label">Phone Number (+91)</label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={14}
                    className="input-field min-h-[44px]"
                    placeholder="+91 9876543210"
                    value={formData.phone}
                    onChange={e => setFormData({ ...formData, phone: formatIndianPhoneInput(e.target.value) })}
                    required
                  />
                </div>
                <div>
                  <label className="label">Email Address</label>
                  <div className="flex gap-2">
                    <input
                      type="email"
                      className="input-field min-h-[44px] flex-1"
                      placeholder="name@example.com"
                      value={formData.email}
                      onChange={e => {
                        setFormData({ ...formData, email: e.target.value });
                        setEmailVerified(false);
                        setOtpSent(false);
                        setOtp('');
                        setOtpNotice(null);
                      }}
                      required
                    />
                    <button
                      type="button"
                      onClick={handleSendOtp}
                      disabled={otpLoading || resendCooldown > 0}
                      className="btn-secondary min-h-[44px] px-4 whitespace-nowrap text-xs font-bold disabled:opacity-50"
                    >
                      {resendCooldown > 0 ? `Resend (${resendCooldown}s)` : otpSent ? 'Resend OTP' : 'Send OTP'}
                    </button>
                  </div>
                  {otpNotice && (
                    <p className={clsx('mt-2 text-xs font-semibold flex items-center gap-1.5', emailVerified ? 'text-green-600' : 'text-primary')}>
                      {emailVerified && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                      <span>{otpNotice}</span>
                    </p>
                  )}
                  {otpSent && !emailVerified && (
                    <div className="mt-3 flex gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        className="input-field min-h-[44px] flex-1 tracking-widest font-mono"
                        placeholder="Enter 6-digit OTP"
                        value={otp}
                        onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      />
                      <button
                        type="button"
                        onClick={handleVerifyOtp}
                        disabled={otpLoading || otp.length !== 6}
                        className="btn-primary min-h-[44px] px-5 whitespace-nowrap text-xs font-bold disabled:opacity-50"
                      >
                        Verify OTP
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-5 animate-in slide-in-from-right-4 duration-300">
                <div>
                  <label className="label">Username</label>
                  <input
                    type="text"
                    className="input-field min-h-[44px]"
                    placeholder="Choose a username"
                    value={formData.username}
                    onChange={e => setFormData({ ...formData, username: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="label">Address</label>
                  <textarea
                    className="input-field h-24 py-2 resize-none"
                    placeholder="Your residential address"
                    value={formData.address}
                    onChange={e => setFormData({ ...formData, address: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="label">Password</label>
                  <input
                    type="password"
                    className="input-field min-h-[44px]"
                    placeholder="••••••••"
                    value={formData.password}
                    onChange={e => setFormData({ ...formData, password: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="label">Confirm Password</label>
                  <input
                    type="password"
                    className="input-field min-h-[44px]"
                    placeholder="••••••••"
                    value={formData.confirmPassword}
                    onChange={e => setFormData({ ...formData, confirmPassword: e.target.value })}
                    required
                  />
                </div>
              </div>
            )}

            <div className="flex gap-3">
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="btn-secondary flex-1 min-h-[44px]"
                >
                  Back
                </button>
              )}
              <button type="submit" className="btn-primary flex-1 min-h-[44px]">
                {step === 1 ? 'Next Step' : 'Register Account'}
              </button>
            </div>
          </form>

          <div className="mt-8 pt-8 border-t border-border-gray text-center">
            <p className="text-sm text-secondary-text">
              Already have an account?{' '}
              <Link to="/login" className="text-primary font-bold hover:underline">
                Sign In
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
