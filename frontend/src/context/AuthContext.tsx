import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { api, clearToken, getToken, setToken } from '../services/api';
import type { UserAccount } from '../types';

// Re-export for backward compatibility with any file that imports UserAccount from here
export type { UserAccount };

export type LoginResult =
  | { requiresTwoFactor: true; email: string; message: string }
  | { requiresTwoFactor: false; user: UserAccount };

interface AuthContextType {
  user: UserAccount | null;
  doctorsList: UserAccount[];
  refreshDoctors: () => Promise<void>;
  login: (usernameOrEmail: string, password: string, selectedRole?: string, otp?: string) => Promise<LoginResult>;
  register: (userData: { username: string; email: string; name: string; password: string; role?: 'patient'; phone?: string; age?: number; gender?: string; address?: string }) => Promise<UserAccount>;
  addDoctorByAdmin: (doctorData: any) => Promise<UserAccount>;
  updateDoctorByAdmin: (doctorId: string, updates: Partial<UserAccount>) => Promise<void>;
  deleteDoctorByAdmin: (doctorId: string) => Promise<void>;
  updateUserProfile: (userId: string, updates: Partial<UserAccount>) => Promise<void>;
  changePassword: (userId: string, oldPassword: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [doctorsList, setDoctorsList] = useState<UserAccount[]>([]);

  const loadDoctors = async () => {
    try {
      const result = await api<{ doctors: any[] }>('/doctors');
      setDoctorsList(result.doctors.map(d => ({ ...d, role: 'doctor' as const })));
    } catch (e) { console.error('Unable to load doctors', e); }
  };

  useEffect(() => {
    if (getToken()) {
      api<{ user: UserAccount }>('/auth/me')
        .then(r => setUser(r.user))
        .catch(() => { clearToken(); setUser(null); });
    }
    loadDoctors();
  }, []);

  const login = async (usernameOrEmail: string, password: string, selectedRole?: string, otp?: string): Promise<LoginResult> => {
    const payload: Record<string, string> = { usernameOrEmail, password };
    if (selectedRole) payload.role = selectedRole;
    if (otp) payload.otp = otp;
    const result = await api<{ requiresTwoFactor?: boolean; email?: string; message?: string; token?: string; user?: UserAccount }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    if (result.requiresTwoFactor) {
      return {
        requiresTwoFactor: true,
        email: result.email || '',
        message: result.message || 'Two-factor OTP sent to your email',
      };
    }
    setToken(result.token!);
    setUser(result.user!);
    await loadDoctors();
    return { requiresTwoFactor: false, user: result.user! };
  };

  const register = async (data: any) => {
    const result = await api<{ user: UserAccount }>('/auth/register', { method: 'POST', body: JSON.stringify(data) });
    return result.user;
  };

  const addDoctorByAdmin = async (data: any) => {
    const result = await api<{ doctor: UserAccount }>('/admin/doctors', { method: 'POST', body: JSON.stringify(data) });
    await loadDoctors(); return { ...result.doctor, role: 'doctor' as const };
  };

  const updateDoctorByAdmin = async (doctorId: string, updates: Partial<UserAccount>) => {
    await api(`/admin/doctors/${doctorId}`, { method: 'PATCH', body: JSON.stringify(updates) }); await loadDoctors();
  };

  const deleteDoctorByAdmin = async (doctorId: string) => {
    await api(`/admin/doctors/${doctorId}`, { method: 'DELETE' }); await loadDoctors();
  };

  const updateUserProfile = async (userId: string, updates: Partial<UserAccount>) => {
    if (!user || user.id !== userId) throw new Error('You can only update your own profile');
    const result = await api<{ user: UserAccount }>('/profile', { method: 'PATCH', body: JSON.stringify(updates) });
    setUser(result.user);
  };

  const changePassword = async (_userId: string, oldPassword: string, newPassword: string) => {
    await api('/auth/password', { method: 'PATCH', body: JSON.stringify({ oldPassword, newPassword }) });
  };

  const logout = async () => {
    try { await api('/auth/logout', { method: 'POST' }); } catch {}
    clearToken(); setUser(null);
  };

  return <AuthContext.Provider value={{ user, doctorsList, refreshDoctors: loadDoctors, login, register, addDoctorByAdmin, updateDoctorByAdmin, deleteDoctorByAdmin, updateUserProfile, changePassword, logout }}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
