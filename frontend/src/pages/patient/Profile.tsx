import React, { useEffect, useState, useRef } from 'react';
import PanelLayout from '../../components/layout/PanelLayout';
import { User, Shield, Edit3, Heart, Camera } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { formatIndianPhoneInput, INDIAN_PHONE_PREFIX } from '../../utils/phone';
import type { UserAccount } from '../../types';

function buildProfileState(user: UserAccount | null) {
  return {
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone ? formatIndianPhoneInput(user.phone) : INDIAN_PHONE_PREFIX,
    age: user?.age !== undefined ? String(user.age) : '',
    gender: user?.gender || '',
    address: user?.location || '',
    emergencyContact: '',
    emergencyRelation: '',
    emergencyPhone: ''
  };
}

export default function PatientProfile() {
  const { user, updateUserProfile } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [profileImage, setProfileImage] = useState<string>(user?.image || '');
  const [isEditing, setIsEditing] = useState(false);
  const [profile, setProfile] = useState(() => buildProfileState(user));

  useEffect(() => {
    setProfile(buildProfileState(user));
    setProfileImage(user?.image || '');
  }, [user]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      setProfileImage(dataUrl);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user) {
      await updateUserProfile(user.id, {
        name: profile.name,
        phone: profile.phone,
        location: profile.address,
        age: profile.age ? Number(profile.age) : undefined,
        gender: profile.gender || undefined,
        image: profileImage
      });
    }
    setIsEditing(false);
    alert('Profile updated successfully!');
  };

  return (
    <PanelLayout role="patient">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex justify-between items-end">
          <div>
            <h1 className="text-2xl font-bold text-dark">My Profile</h1>
            <p className="text-sm text-secondary-text">Manage your personal information and security.</p>
          </div>
          <button 
            onClick={() => setIsEditing(!isEditing)}
            className={isEditing ? "btn-secondary" : "btn-primary flex items-center gap-2"}
          >
            {isEditing ? 'Cancel' : <><Edit3 className="w-4 h-4" /> Edit Profile</>}
          </button>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          <div className="md:col-span-1 space-y-6">
            <div className="card p-8 text-center flex flex-col items-center">
              <div className="relative mb-6">
                <div className="w-32 h-32 bg-medical-cyan rounded-3xl mx-auto flex items-center justify-center border-4 border-white shadow-sm overflow-hidden">
                  {profileImage
                    ? <img src={profileImage} alt="Profile" className="w-full h-full object-cover" />
                    : <User className="w-16 h-16 text-primary" />
                  }
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileChange}
                />
                {isEditing && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute -bottom-2 -right-2 bg-primary p-2 rounded-xl text-white shadow-lg hover:scale-110 transition-transform"
                    title="Upload photo from your computer"
                  >
                    <Camera className="w-4 h-4" />
                  </button>
                )}
              </div>
              <h2 className="text-xl font-bold text-dark mb-1">{profile.name || user?.username || 'Patient'}</h2>
              <p className="text-sm text-secondary-text mb-6">Patient ID: {user?.id || '—'}</p>
              <div className="flex justify-center gap-2">
                <span className="px-3 py-1 bg-green-100 text-green-700 text-[10px] font-black uppercase rounded-full">Verified</span>
              </div>
            </div>

            <div className="card p-6 space-y-4">
              <h3 className="font-bold text-dark text-sm border-b border-border-gray pb-3">Emergency Contact</h3>
              <div className="space-y-4">
                <div>
                  <label className="text-[10px] uppercase font-black text-secondary-text opacity-70 mb-1 block">Full Name</label>
                  {isEditing ? (
                    <input 
                      className="input-field h-10 text-sm" 
                      value={profile.emergencyContact} 
                      onChange={e => setProfile({...profile, emergencyContact: e.target.value})}
                    />
                  ) : (
                    <p className="text-sm font-bold text-dark">{profile.emergencyContact || 'Not provided'}</p>
                  )}
                </div>
                <div>
                  <label className="text-[10px] uppercase font-black text-secondary-text opacity-70 mb-1 block">Relationship</label>
                  {isEditing ? (
                    <input 
                      className="input-field h-10 text-sm" 
                      value={profile.emergencyRelation} 
                      onChange={e => setProfile({...profile, emergencyRelation: e.target.value})}
                    />
                  ) : (
                    <p className="text-sm font-bold text-dark">{profile.emergencyRelation || 'Not provided'}</p>
                  )}
                </div>
                <div>
                  <label className="text-[10px] uppercase font-black text-secondary-text opacity-70 mb-1 block">Contact Number</label>
                  {isEditing ? (
                    <input 
                      type="tel"
                      inputMode="numeric"
                      maxLength={14}
                      className="input-field h-10 text-sm" 
                      placeholder="+91 9876543210"
                      value={profile.emergencyPhone} 
                      onChange={e => setProfile({...profile, emergencyPhone: formatIndianPhoneInput(e.target.value)})}
                    />
                  ) : (
                    <p className="text-sm font-bold text-dark">{profile.emergencyPhone || 'Not provided'}</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="md:col-span-2 space-y-8">
            <div className="card p-8">
              <h3 className="text-lg font-bold text-dark mb-8 flex items-center gap-3">
                <Shield className="text-primary w-5 h-5" /> Personal Information
              </h3>
              <form onSubmit={handleSave} className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <label className="label">Full Name</label>
                    <input 
                      disabled={!isEditing}
                      className="input-field disabled:bg-medical-cyan/30" 
                      value={profile.name}
                      onChange={e => setProfile({...profile, name: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="label">Email Address</label>
                    <input 
                      disabled
                      className="input-field disabled:bg-medical-cyan/30" 
                      value={profile.email}
                    />
                  </div>
                  <div>
                    <label className="label">Phone Number (+91)</label>
                    <input 
                      type="tel"
                      inputMode="numeric"
                      maxLength={14}
                      disabled={!isEditing}
                      className="input-field disabled:bg-medical-cyan/30" 
                      placeholder="+91 9876543210"
                      value={profile.phone}
                      onChange={e => setProfile({...profile, phone: formatIndianPhoneInput(e.target.value)})}
                    />
                  </div>
                  <div>
                    <label className="label">Age</label>
                    <input 
                      type="number"
                      disabled={!isEditing}
                      className="input-field disabled:bg-medical-cyan/30" 
                      value={profile.age}
                      onChange={e => setProfile({...profile, age: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="label">Gender</label>
                    <select
                      disabled={!isEditing}
                      className="input-field disabled:bg-medical-cyan/30"
                      value={profile.gender}
                      onChange={e => setProfile({...profile, gender: e.target.value})}
                    >
                      <option value="">Select Gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label">Residential Address</label>
                  <textarea 
                    disabled={!isEditing}
                    className="input-field h-24 py-3 resize-none disabled:bg-medical-cyan/30" 
                    value={profile.address}
                    onChange={e => setProfile({...profile, address: e.target.value})}
                  />
                </div>
                {isEditing && (
                  <div className="pt-4 flex justify-end gap-4">
                    <button
                      type="button"
                      onClick={() => {
                        setProfile(buildProfileState(user));
                        setProfileImage(user?.image || '');
                        setIsEditing(false);
                      }}
                      className="btn-secondary"
                    >
                      Discard
                    </button>
                    <button type="submit" className="btn-primary">Save Changes</button>
                  </div>
                )}
              </form>
            </div>

            <div className="card p-8 border-dashed border-primary/30">
              <div className="flex items-start gap-4">
                <div className="bg-primary/10 p-3 rounded-2xl">
                  <Heart className="text-primary w-8 h-8" />
                </div>
                <div className="space-y-2">
                  <h3 className="font-bold text-dark text-lg">Health Card ID</h3>
                  <p className="text-sm text-secondary-text leading-relaxed">
                    Your unique Health Card ID allows you to access medical records across all MediCare branches.
                  </p>
                  <p className="text-2xl font-black text-primary tracking-widest mt-4">
                    {user?.id ? `MC-${user.id.toUpperCase()}` : '—'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </PanelLayout>
  );
}

