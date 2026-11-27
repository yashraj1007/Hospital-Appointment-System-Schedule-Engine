import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { clsx } from 'clsx';
import { formatIndianPhoneInput, INDIAN_PHONE_PREFIX, isValidIndianPhone } from '../../utils/phone';

export default function Register() {
  const [step, setStep] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const { register } = useAuth();
  const navigate = useNavigate();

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
                  <input
                    type="email"
                    className="input-field min-h-[44px]"
                    placeholder="name@example.com"
                    value={formData.email}
                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                    required
                  />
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
