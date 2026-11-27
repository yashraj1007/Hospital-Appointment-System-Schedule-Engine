import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { AlertCircle, Info } from 'lucide-react';

const ROLE_HINTS: Record<string, { label: string; examples: string[] }> = {
  patient: {
    label: 'Patient',
    examples: ['Username: patient  |  Password: password123']
  },
  doctor: {
    label: 'Doctor',
    examples: [
      'dr.rahul  |  password123  (Cardiology)',
      'dr.priya  |  password123  (Pediatrics)',
      'dr.amit   |  password123  (Orthopedics)',
      'dr.sneha  |  password123  (Dermatology)',
    ]
  },
  admin: {
    label: 'Administrator',
    examples: ['Username: admin  |  Password: password123']
  }
};

export default function Login() {
  const [role, setRole] = useState('patient');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showHints, setShowHints] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleRoleChange = (newRole: string) => {
    setRole(newRole);
    setUsername('');
    setPassword('');
    setError(null);
    setShowHints(false);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await login(username.trim(), password, role);
      navigate(`/${role}/dashboard`);
    } catch (err: any) {
      setError(err.message || 'Invalid credentials for selected role');
    }
  };

  const hints = ROLE_HINTS[role];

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
              <label className="label">Login as</label>
              <select
                value={role}
                onChange={(e) => handleRoleChange(e.target.value)}
                className="input-field min-h-[44px]"
              >
                <option value="patient">Patient</option>
                <option value="doctor">Doctor</option>
                <option value="admin">Administrator</option>
              </select>
            </div>

            {/* Credential hint box */}
            <div className="rounded-xl border border-border-gray bg-medical-cyan/40 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowHints(h => !h)}
                className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-bold text-secondary-text hover:text-primary transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Info className="w-3.5 h-3.5" />
                  Show {hints.label} credentials
                </span>
                <span>{showHints ? '▲' : '▼'}</span>
              </button>
              {showHints && (
                <div className="px-4 pb-3 space-y-1">
                  {hints.examples.map((ex, i) => (
                    <p key={i} className="text-[11px] font-mono text-dark/70 bg-white/60 rounded px-2 py-1">{ex}</p>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="label">Username or Email</label>
              <input
                type="text"
                id="login-username"
                className="input-field min-h-[44px]"
                placeholder={
                  role === 'patient' ? 'patient' :
                  role === 'doctor' ? 'e.g. dr.rahul' :
                  'admin'
                }
                value={username}
                onChange={(e) => { setUsername(e.target.value); setError(null); }}
                required
                autoComplete="username"
              />
            </div>

            <div>
              <label className="label">Password</label>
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

            <button type="submit" className="btn-primary w-full min-h-[44px]">
              Sign In as {role === 'patient' ? 'Patient' : role === 'doctor' ? 'Doctor' : 'Administrator'}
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
