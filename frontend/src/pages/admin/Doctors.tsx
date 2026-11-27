import React, { useEffect, useState } from 'react';
import PanelLayout from '../../components/layout/PanelLayout';
import { Search, Plus, Mail, Phone, Trash2, Edit2, X, Download, Camera, ExternalLink, Clock, AlertCircle } from 'lucide-react';
import { useAuth, UserAccount } from '../../context/AuthContext';
import { api } from '../../services/api';
import { formatIndianPhoneInput, INDIAN_PHONE_PREFIX } from '../../utils/phone';

const DEFAULT_AVATAR = 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=400&h=400&fit=crop';
const FALLBACK_SPECIALTIES = [
  'General Medicine',
  'Cardiology',
  'Orthopedics',
  'Dermatology',
  'Neurology',
  'Pediatrics',
  'Gynecology',
  'Ophthalmology'
];

export default function AdminDoctors() {
  const { doctorsList, addDoctorByAdmin, updateDoctorByAdmin, deleteDoctorByAdmin } = useAuth();
  const [departments, setDepartments] = useState<string[]>(FALLBACK_SPECIALTIES);
  const [search, setSearch] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<UserAccount | null>(null);
  const [selectedDoctor, setSelectedDoctor] = useState<UserAccount | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [newDoctor, setNewDoctor] = useState({
    name: '',
    specialty: 'Cardiology',
    email: '',
    phone: INDIAN_PHONE_PREFIX,
    username: '',
    password: 'password123',
    availability: 'Daily (09:00 AM - 05:00 PM)',
    image: DEFAULT_AVATAR
  });

  const [editForm, setEditForm] = useState({
    name: '',
    specialty: 'Cardiology',
    email: '',
    phone: INDIAN_PHONE_PREFIX,
    username: '',
    password: '',
    availability: 'Daily (09:00 AM - 05:00 PM)',
    image: DEFAULT_AVATAR
  });

  useEffect(() => {
    api<{ departments: string[] }>('/departments')
      .then(r => {
        if (r.departments?.length) setDepartments(r.departments);
      })
      .catch(console.error);
  }, []);

  const filteredDoctors = doctorsList.filter(doc =>
    doc.name.toLowerCase().includes(search.toLowerCase()) ||
    (doc.specialty || '').toLowerCase().includes(search.toLowerCase())
  );

  const handleDelete = async (id: string) => {
    if (confirm('Are you sure you want to remove this doctor from the system?')) {
      try {
        await deleteDoctorByAdmin(id);
      } catch (err: any) {
        alert(err.message || 'Failed to delete doctor');
      }
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setIsSaving(true);
    try {
      await addDoctorByAdmin({
        ...newDoctor,
        username: newDoctor.username.trim() || newDoctor.email.split('@')[0]
      });
      setIsAdding(false);
      setNewDoctor({
        name: '',
        specialty: departments[0] || 'Cardiology',
        email: '',
        phone: '',
        username: '',
        password: 'password123',
        availability: 'Daily (09:00 AM - 05:00 PM)',
        image: DEFAULT_AVATAR
      });
    } catch (err: any) {
      setFormError(err.message || 'Failed to add doctor');
    } finally {
      setIsSaving(false);
    }
  };

  const openEditModal = (doc: UserAccount) => {
    setFormError(null);
    setEditingDoctor(doc);
    setEditForm({
      name: doc.name || '',
      specialty: doc.specialty || departments[0] || 'Cardiology',
      email: doc.email || '',
      phone: doc.phone ? formatIndianPhoneInput(doc.phone) : INDIAN_PHONE_PREFIX,
      username: doc.username || doc.email?.split('@')[0] || '',
      password: '',
      availability: doc.availability || 'Daily (09:00 AM - 05:00 PM)',
      image: doc.image || DEFAULT_AVATAR
    });
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDoctor) return;
    setFormError(null);
    setIsSaving(true);
    try {
      const updates: any = {
        name: editForm.name,
        specialty: editForm.specialty,
        email: editForm.email,
        phone: editForm.phone,
        availability: editForm.availability,
        image: editForm.image
      };
      if (editForm.username.trim()) updates.username = editForm.username.trim();
      if (editForm.password.trim()) updates.password = editForm.password.trim();
      await updateDoctorByAdmin(editingDoctor.id, updates);
      setEditingDoctor(null);
    } catch (err: any) {
      setFormError(err.message || 'Failed to update doctor');
    } finally {
      setIsSaving(false);
    }
  };

  const handleExport = () => {
    const csvContent = "data:text/csv;charset=utf-8,"
      + ["ID,Name,Specialty,Email,Phone,Availability"].join(",") + "\n"
      + doctorsList.map(d => `${d.id},"${d.name}","${d.specialty || ''}","${d.email}","${d.phone || ''}","${d.availability || ''}"`).join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "medicare_doctors.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <PanelLayout role="admin">
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-dark mb-1">Doctor Management</h1>
            <p className="text-sm text-secondary-text">Manage clinical staff, specialties and availability.</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleExport}
              className="btn-secondary flex items-center gap-2 h-[42px] px-4 text-sm"
            >
              <Download className="w-4 h-4" /> Export CSV
            </button>
            <button
              onClick={() => { setFormError(null); setIsAdding(true); }}
              className="btn-primary flex items-center gap-2 self-start"
            >
              <Plus className="w-4 h-4" /> Add New Doctor
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="card p-4 flex items-center gap-4">
          <div className="relative flex-grow">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-secondary-text w-5 h-5" />
            <input
              type="text"
              placeholder="Search by name or specialty..."
              className="input-field pl-12"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Add Modal */}
        {isAdding && (
          <div className="fixed inset-0 bg-dark/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl w-full max-w-xl p-8 shadow-2xl animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-black text-dark">Add New Doctor</h2>
                <button onClick={() => setIsAdding(false)} className="p-2 hover:bg-medical-cyan rounded-lg transition-colors">
                  <X className="w-5 h-5 text-secondary-text" />
                </button>
              </div>
              {formError && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-red-700 text-xs font-bold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}
              <form onSubmit={handleAdd} className="space-y-6">
                <div className="flex justify-center mb-6">
                  <div className="relative">
                    <img
                      src={newDoctor.image}
                      alt="Preview"
                      className="w-32 h-32 rounded-3xl object-cover border-4 border-medical-cyan"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const url = prompt('Enter Image URL:', newDoctor.image);
                        if (url) setNewDoctor({ ...newDoctor, image: url });
                      }}
                      className="absolute -bottom-2 -right-2 bg-primary p-2.5 rounded-2xl text-white shadow-lg hover:scale-110 transition-transform"
                    >
                      <Camera className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="col-span-2">
                    <label className="label">Full Name</label>
                    <input
                      type="text"
                      required
                      className="input-field"
                      placeholder="e.g. Dr. Jane Smith"
                      value={newDoctor.name}
                      onChange={e => setNewDoctor({ ...newDoctor, name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label">Specialty</label>
                    <select
                      className="input-field"
                      value={newDoctor.specialty}
                      onChange={e => setNewDoctor({ ...newDoctor, specialty: e.target.value })}
                    >
                      {departments.map(dept => (
                        <option key={dept} value={dept}>{dept}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label">Phone Number (+91)</label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={14}
                      required
                      className="input-field"
                      placeholder="+91 9876543210"
                      value={newDoctor.phone}
                      onChange={e => setNewDoctor({ ...newDoctor, phone: formatIndianPhoneInput(e.target.value) })}
                    />
                  </div>
                  <div>
                    <label className="label">Email Address</label>
                    <input
                      type="email"
                      required
                      className="input-field"
                      placeholder="jane.s@medicare.com"
                      value={newDoctor.email}
                      onChange={e => setNewDoctor({ ...newDoctor, email: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label">Username</label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="Auto from email if blank"
                      value={newDoctor.username}
                      onChange={e => setNewDoctor({ ...newDoctor, username: e.target.value })}
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="label">Login Password (min 8 chars)</label>
                    <input
                      type="text"
                      required
                      minLength={8}
                      className="input-field"
                      placeholder="At least 8 characters"
                      value={newDoctor.password}
                      onChange={e => setNewDoctor({ ...newDoctor, password: e.target.value })}
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="label">Availability</label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="Daily (09:00 AM - 05:00 PM)"
                      value={newDoctor.availability}
                      onChange={e => setNewDoctor({ ...newDoctor, availability: e.target.value })}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 pt-4">
                  <button type="button" onClick={() => setIsAdding(false)} className="btn-secondary">Cancel</button>
                  <button type="submit" disabled={isSaving} className="btn-primary">
                    {isSaving ? 'Adding...' : 'Add Doctor'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Edit Modal */}
        {editingDoctor && (
          <div className="fixed inset-0 bg-dark/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl w-full max-w-xl p-8 shadow-2xl animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-black text-dark">Edit Doctor</h2>
                <button onClick={() => setEditingDoctor(null)} className="p-2 hover:bg-medical-cyan rounded-lg transition-colors">
                  <X className="w-5 h-5 text-secondary-text" />
                </button>
              </div>
              {formError && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-red-700 text-xs font-bold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}
              <form onSubmit={handleEditSubmit} className="space-y-6">
                <div className="flex justify-center mb-6">
                  <div className="relative">
                    <img
                      src={editForm.image || DEFAULT_AVATAR}
                      alt="Preview"
                      className="w-32 h-32 rounded-3xl object-cover border-4 border-medical-cyan"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const url = prompt('Enter Image URL:', editForm.image);
                        if (url) setEditForm({ ...editForm, image: url });
                      }}
                      className="absolute -bottom-2 -right-2 bg-primary p-2.5 rounded-2xl text-white shadow-lg hover:scale-110 transition-transform"
                    >
                      <Camera className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="col-span-2">
                    <label className="label">Full Name</label>
                    <input
                      type="text"
                      required
                      className="input-field"
                      value={editForm.name}
                      onChange={e => setEditForm({ ...editForm, name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label">Specialty</label>
                    <select
                      className="input-field"
                      value={editForm.specialty}
                      onChange={e => setEditForm({ ...editForm, specialty: e.target.value })}
                    >
                      {departments.map(dept => (
                        <option key={dept} value={dept}>{dept}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label">Phone Number (+91)</label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={14}
                      required
                      className="input-field"
                      placeholder="+91 9876543210"
                      value={editForm.phone}
                      onChange={e => setEditForm({ ...editForm, phone: formatIndianPhoneInput(e.target.value) })}
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="label">Email Address</label>
                    <input
                      type="email"
                      required
                      className="input-field"
                      value={editForm.email}
                      onChange={e => setEditForm({ ...editForm, email: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label">Login Username</label>
                    <input
                      type="text"
                      className="input-field"
                      value={editForm.username}
                      onChange={e => setEditForm({ ...editForm, username: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label">New Password (Optional)</label>
                    <input
                      type="password"
                      minLength={8}
                      className="input-field"
                      placeholder="Leave blank to keep current"
                      value={editForm.password}
                      onChange={e => setEditForm({ ...editForm, password: e.target.value })}
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="label">Availability</label>
                    <input
                      type="text"
                      className="input-field"
                      value={editForm.availability}
                      onChange={e => setEditForm({ ...editForm, availability: e.target.value })}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 pt-4">
                  <button type="button" onClick={() => setEditingDoctor(null)} className="btn-secondary">Cancel</button>
                  <button type="submit" disabled={isSaving} className="btn-primary">
                    {isSaving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* View Details Modal */}
        {selectedDoctor && (
          <div className="fixed inset-0 bg-dark/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl w-full max-w-2xl p-8 shadow-2xl animate-in zoom-in-95 duration-200">
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-xl font-black text-dark">Doctor Profile Details</h2>
                <button onClick={() => setSelectedDoctor(null)} className="p-2 hover:bg-medical-cyan rounded-lg transition-colors">
                  <X className="w-5 h-5 text-secondary-text" />
                </button>
              </div>
              <div className="flex flex-col sm:flex-row gap-8 mb-8">
                <img src={selectedDoctor.image || DEFAULT_AVATAR} className="w-40 h-40 rounded-3xl object-cover shadow-lg border-4 border-medical-cyan" alt={selectedDoctor.name} />
                <div className="space-y-4 py-2">
                  <div>
                    <h3 className="text-2xl font-black text-dark">{selectedDoctor.name}</h3>
                    <p className="text-primary font-bold uppercase tracking-widest text-sm">{selectedDoctor.specialty}</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-12 gap-y-4">
                    <div>
                      <p className="text-[10px] font-black text-secondary-text uppercase mb-1">Email</p>
                      <p className="text-sm font-bold text-dark">{selectedDoctor.email}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-black text-secondary-text uppercase mb-1">Phone</p>
                      <p className="text-sm font-bold text-dark">{selectedDoctor.phone}</p>
                    </div>
                    <div className="sm:col-span-2">
                      <p className="text-[10px] font-black text-secondary-text uppercase mb-1">Availability</p>
                      <p className="text-sm font-bold text-dark">{selectedDoctor.availability || 'Daily (09:00 AM - 05:00 PM)'}</p>
                    </div>
                  </div>
                </div>
              </div>
              <div className="p-6 bg-medical-cyan/20 rounded-2xl border border-medical-cyan border-dashed">
                <h4 className="text-xs font-black text-primary uppercase tracking-widest mb-3">Professional Bio</h4>
                <p className="text-sm text-dark leading-relaxed">
                  {selectedDoctor.bio || 'Dedicated healthcare professional with extensive experience in clinical excellence, providing comprehensive patient care and evidence-based treatment plans.'}
                </p>
              </div>
              <div className="mt-8 flex justify-end gap-3">
                <button
                  onClick={() => {
                    const doc = selectedDoctor;
                    setSelectedDoctor(null);
                    openEditModal(doc);
                  }}
                  className="btn-secondary px-6"
                >
                  Edit Doctor
                </button>
                <button onClick={() => setSelectedDoctor(null)} className="btn-primary px-8">Close Profile</button>
              </div>
            </div>
          </div>
        )}

        {/* Doctors Grid */}
        <div className="grid md:grid-cols-2 gap-6">
          {filteredDoctors.map((doc) => (
            <div key={doc.id} className="card p-6 flex gap-6 hover:border-primary transition-all group">
              <div className="relative shrink-0">
                <img
                  src={doc.image || DEFAULT_AVATAR}
                  alt={doc.name}
                  className="w-24 h-24 rounded-2xl object-cover bg-medical-cyan"
                />
                <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full border-2 border-white bg-success-green"></div>
              </div>
              <div className="flex-grow space-y-3 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-bold text-dark text-lg truncate">{doc.name}</h3>
                    <p className="text-primary font-bold text-xs uppercase tracking-wider">{doc.specialty}</p>
                  </div>
                  <div className="flex gap-1.5 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(doc)}
                      title="Edit doctor"
                      className="p-2 hover:bg-medical-cyan rounded-lg text-secondary-text hover:text-primary"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(doc.id)}
                      title="Remove doctor"
                      className="p-2 hover:bg-red-50 rounded-lg text-secondary-text hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-sm text-secondary-text">
                    <Mail className="w-4 h-4 shrink-0" />
                    <span className="truncate">{doc.email}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-secondary-text">
                    <Phone className="w-4 h-4 shrink-0" />
                    <span>{doc.phone}</span>
                  </div>
                  {doc.availability && (
                    <div className="flex items-center gap-2 text-xs text-secondary-text">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{doc.availability}</span>
                    </div>
                  )}
                </div>
                <div className="pt-2 flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full bg-green-100 text-green-700">
                    Active
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedDoctor(doc)}
                    className="text-xs font-bold text-primary hover:underline flex items-center gap-1"
                  >
                    View Profile <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </PanelLayout>
  );
}
