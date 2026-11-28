import React, { useEffect, useState, useRef } from 'react';
import PanelLayout from '../../components/layout/PanelLayout';
import { User, Mail, Shield, Camera, Save, Key, Bell, Globe, LogOut, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';

interface ActiveSession {
  id: string;
  expiresAt: number;
  isCurrent: boolean;
}

export default function AdminProfile() {
  const { user, updateUserProfile, logout } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [twoFactorLoading, setTwoFactorLoading] = useState(false);
  const [showSessions, setShowSessions] = useState(false);
  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [securityMessage, setSecurityMessage] = useState<string | null>(null);
  const [profile, setProfile] = useState({
    name: user?.name || 'Hospital Administrator',
    role: 'System Administrator',
    email: user?.email || 'admin@medicare.com',
    department: 'IT & Infrastructure',
    accessLevel: 'Super Admin',
    lastLogin: 'Today, ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    image: user?.image || ''
  });

  useEffect(() => {
    if (!user) return;
    setProfile(prev => ({
      ...prev,
      name: user.name || prev.name,
      email: user.email || prev.email,
      image: user.image || ''
    }));
  }, [user]);

  const loadSessions = async () => {
    setSessionsLoading(true);
    try {
      const res = await api<{ sessions: ActiveSession[] }>('/auth/sessions');
      setSessions(res.sessions || []);
    } catch (err: any) {
      setSecurityMessage(err.message || 'Unable to load active sessions');
    } finally {
      setSessionsLoading(false);
    }
  };

  const handleToggleTwoFactor = async () => {
    if (!user) return;
    setTwoFactorLoading(true);
    setSecurityMessage(null);
    const nextEnabled = !user.twoFactorEnabled;
    try {
      await updateUserProfile(user.id, { twoFactorEnabled: nextEnabled });
      setSecurityMessage(
        nextEnabled
          ? 'Two-Factor Authentication enabled (email OTP required on next login).'
          : 'Two-Factor Authentication disabled.'
      );
    } catch (err: any) {
      setSecurityMessage(err.message || 'Failed to update Two-Factor Authentication');
    } finally {
      setTwoFactorLoading(false);
    }
  };

  const handleToggleSessions = async () => {
    const next = !showSessions;
    setShowSessions(next);
    if (next) await loadSessions();
  };

  const handleRevokeSession = async (session: ActiveSession) => {
    try {
      await api(`/auth/sessions/${session.id}`, { method: 'DELETE' });
      if (session.isCurrent) {
        await logout();
        return;
      }
      await loadSessions();
    } catch (err: any) {
      setSecurityMessage(err.message || 'Failed to revoke session');
    }
  };

  const handleRevokeOtherSessions = async () => {
    try {
      const res = await api<{ message: string }>('/auth/sessions', { method: 'DELETE' });
      setSecurityMessage(res.message);
      await loadSessions();
    } catch (err: any) {
      setSecurityMessage(err.message || 'Failed to sign out other sessions');
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (user) {
      updateUserProfile(user.id, { name: profile.name, email: profile.email, image: profile.image });
    }
    setIsEditing(false);
    alert('Settings updated successfully!');
  };

  const handleUpdatePhoto = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      setProfile(prev => ({ ...prev, image: dataUrl }));
    };
    reader.readAsDataURL(file);
    // Reset so same file can be re-selected
    e.target.value = '';
  };

  return (
    <PanelLayout role="admin">
      <div className="max-w-4xl mx-auto py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-dark">System Administrator Profile</h1>
            <p className="text-sm text-secondary-text">Manage your administrative credentials and security settings.</p>
          </div>
          <button 
            onClick={() => setIsEditing(!isEditing)}
            className={isEditing ? "btn-secondary" : "btn-primary flex items-center gap-2"}
          >
            {isEditing ? 'Cancel' : <><Save className="w-4 h-4" /> Edit Admin Profile</>}
          </button>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {/* Side Info */}
          <div className="space-y-6">
            <div className="card p-8 text-center flex flex-col items-center">
              <div className="relative mb-6">
                {profile.image ? (
                  <img 
                    src={profile.image} 
                    alt="Admin" 
                    className="w-32 h-32 rounded-3xl object-cover border-4 border-medical-cyan shadow-xl"
                  />
                ) : (
                  <div className="w-32 h-32 rounded-3xl bg-primary flex items-center justify-center text-white text-5xl font-black shadow-xl">
                    {profile.name[0]}
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileChange}
                />
                <button 
                  type="button"
                  onClick={handleUpdatePhoto}
                  className="absolute -bottom-2 -right-2 bg-dark p-2.5 rounded-2xl text-white shadow-lg hover:scale-110 transition-transform"
                  title="Upload profile photo from your computer"
                >
                  <Camera className="w-4 h-4" />
                </button>
              </div>
              <h2 className="text-xl font-bold text-dark">{profile.name}</h2>
              <p className="text-primary font-bold text-xs uppercase tracking-wider mb-4">{profile.role}</p>
              <div className="inline-flex items-center gap-1.5 bg-dark text-white px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">
                <Shield className="w-3 h-3" /> {profile.accessLevel}
              </div>
            </div>

            <div className="card p-6 divide-y divide-border-gray">
              <div className="py-3 flex justify-between text-xs font-bold">
                <span className="text-secondary-text uppercase tracking-wider">Last Login</span>
                <span className="text-dark">{profile.lastLogin}</span>
              </div>
              <div className="py-3 flex justify-between text-xs font-bold">
                <span className="text-secondary-text uppercase tracking-wider">Permissions</span>
                <span className="text-green-600 uppercase">Full Access</span>
              </div>
            </div>
          </div>

          {/* Form */}
          <div className="md:col-span-2 space-y-6">
            <div className="card p-8">
              <h3 className="font-bold text-dark mb-6 flex items-center gap-2">
                <User className="w-4 h-4 text-primary" /> Personal Information
              </h3>
              <form onSubmit={handleSave} className="space-y-6">
                <div className="grid sm:grid-cols-2 gap-6">
                  <div>
                    <label className="label">Admin Display Name</label>
                    <input 
                      type="text" 
                      disabled={!isEditing}
                      className="input-field disabled:bg-medical-cyan/30" 
                      value={profile.name}
                      onChange={e => setProfile({...profile, name: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="label">Email Address</label>
                    <input 
                      type="email" 
                      disabled={!isEditing}
                      className="input-field disabled:bg-medical-cyan/30" 
                      value={profile.email}
                      onChange={e => setProfile({...profile, email: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="label">Department</label>
                    <input 
                      type="text" 
                      disabled={!isEditing}
                      className="input-field disabled:bg-medical-cyan/30" 
                      value={profile.department}
                      onChange={e => setProfile({...profile, department: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="label">Security Role</label>
                    <input 
                      type="text" 
                      disabled
                      className="input-field bg-medical-cyan/30" 
                      value={profile.accessLevel}
                    />
                  </div>
                </div>

                {isEditing && (
                  <div className="pt-4 flex justify-end gap-4">
                    <button type="button" onClick={() => setIsEditing(false)} className="btn-secondary">Discard</button>
                    <button type="submit" className="btn-primary">Update Details</button>
                  </div>
                )}
              </form>
            </div>

            {/* Security Section */}
            <div className="card p-8">
              <h3 className="font-bold text-dark mb-6 flex items-center gap-2">
                <Key className="w-4 h-4 text-primary" /> Security & Access
              </h3>
              {securityMessage && (
                <div className="mb-4 p-3 rounded-xl bg-medical-cyan/50 border border-primary/20 text-xs font-semibold text-dark">
                  {securityMessage}
                </div>
              )}
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-medical-cyan/30 rounded-xl border border-border-gray">
                  <div className="flex items-center gap-4">
                    <div className="bg-white p-2 rounded-lg">
                      <Bell className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-dark">Two-Factor Authentication</p>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${user?.twoFactorEnabled ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-secondary-text'}`}>
                          {user?.twoFactorEnabled ? 'Enabled' : 'Disabled'}
                        </span>
                      </div>
                      <p className="text-xs text-secondary-text">Require a 6-digit email OTP when signing in to your account.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={twoFactorLoading}
                    onClick={handleToggleTwoFactor}
                    className="text-xs font-black text-primary uppercase tracking-widest hover:underline disabled:opacity-50"
                  >
                    {twoFactorLoading ? 'Saving...' : user?.twoFactorEnabled ? 'Disable' : 'Enable'}
                  </button>
                </div>

                <div className="p-4 bg-medical-cyan/30 rounded-xl border border-border-gray space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="bg-white p-2 rounded-lg">
                        <Globe className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-dark">Session Management</p>
                        <p className="text-xs text-secondary-text">Monitor and manage your active login sessions.</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleSessions}
                      className="text-xs font-black text-primary uppercase tracking-widest hover:underline"
                    >
                      {showSessions ? 'Hide' : 'Manage'}
                    </button>
                  </div>

                  {showSessions && (
                    <div className="pt-3 border-t border-border-gray space-y-3">
                      {sessionsLoading ? (
                        <p className="text-xs text-secondary-text">Loading active sessions...</p>
                      ) : sessions.length === 0 ? (
                        <p className="text-xs text-secondary-text">No active sessions found.</p>
                      ) : (
                        <>
                          <div className="space-y-2">
                            {sessions.map((s) => (
                              <div key={s.id} className="flex items-center justify-between bg-white px-3 py-2.5 rounded-lg border border-border-gray">
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-mono font-bold text-dark">Session #{s.id}</span>
                                    {s.isCurrent && (
                                      <span className="px-2 py-0.5 rounded-full bg-green-100 text-green-700 text-[10px] font-bold uppercase">
                                        Current
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-secondary-text">
                                    Expires {new Date(s.expiresAt).toLocaleString()}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleRevokeSession(s)}
                                  className="text-xs font-bold text-error-red hover:underline flex items-center gap-1"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  {s.isCurrent ? 'Sign Out' : 'Revoke'}
                                </button>
                              </div>
                            ))}
                          </div>
                          {sessions.some(s => !s.isCurrent) && (
                            <button
                              type="button"
                              onClick={handleRevokeOtherSessions}
                              className="btn-secondary w-full text-xs flex items-center justify-center gap-2"
                            >
                              <LogOut className="w-3.5 h-3.5" /> Sign Out All Other Sessions
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </PanelLayout>
  );
}
