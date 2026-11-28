import React, { useState, useMemo, useEffect } from 'react';
import PanelLayout from '../../components/layout/PanelLayout';
import {
  Calendar as CalendarIcon,
  Clock,
  Stethoscope,
  User,
  AlertCircle,
  CheckCircle2,
  Flame,
  ShieldAlert,
  ArrowRight,
  HeartPulse,
  AlertTriangle
} from 'lucide-react';
import { TIME_SLOTS } from '../../utils/timeSlots';
import { formatIndianPhoneInput, INDIAN_PHONE_PREFIX, isValidIndianPhone } from '../../utils/phone';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useAppointments, AppointmentPriority, isSlotInPast } from '../../context/AppointmentContext';
import { format, addDays, isSameDay } from 'date-fns';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function BookAppointment() {
  const { user, doctorsList } = useAuth();
  const [departments, setDepartments] = useState<string[]>([]);
  const { addAppointment, getDoctorBookedSlots, liveCurrentTime } = useAppointments();

  const [step, setStep] = useState(1);
  const [createdAppointment, setCreatedAppointment] = useState<any>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    api<{ departments: string[] }>('/departments').then(r => setDepartments(r.departments)).catch(console.error);
  }, []);

  const [formData, setFormData] = useState({
    patientName: user?.name || '',
    phone: user?.phone ? formatIndianPhoneInput(user.phone) : INDIAN_PHONE_PREFIX,
    age: user?.age || 0,
    gender: user?.gender || 'Male',
    department: '',
    doctorId: '',
    date: new Date(),
    slot: '',
    priority: 'Normal' as AppointmentPriority,
    reason: ''
  });

  useEffect(() => {
    if (!user) return;
    setFormData(prev => ({
      ...prev,
      patientName: prev.patientName || user.name || '',
      phone: prev.phone && prev.phone !== INDIAN_PHONE_PREFIX
        ? prev.phone
        : (user.phone ? formatIndianPhoneInput(user.phone) : INDIAN_PHONE_PREFIX),
      age: prev.age || user.age || 0,
      gender: prev.gender || user.gender || 'Male'
    }));
  }, [user]);

  const isEmergency = formData.priority === 'Emergency';
  const selectedDoctor = doctorsList.find(d => d.id === formData.doctorId) || doctorsList[0] || { id: '', name: 'Loading doctor...', specialty: '', email: '', phone: '', availability: '', rating: 0 };

  // Recompute available dates whenever the live clock ticks past midnight,
  // so the calendar always starts from the REAL today and never shows past dates.
  const todayStart = useMemo(() => {
    const d = new Date(liveCurrentTime);
    d.setHours(0, 0, 0, 0);
    return d;
  }, [liveCurrentTime.toDateString()]); // only re-derive when the calendar day changes

  const availableDates = useMemo(() => {
    return Array.from({ length: 14 }).map((_, i) => addDays(todayStart, i));
  }, [todayStart]);

  const selectedDateStr = format(formData.date, 'yyyy-MM-dd');

  // Real-time booked slots for this doctor on this chosen date
  const bookedSlots = useMemo(() => {
    return getDoctorBookedSlots(formData.doctorId, selectedDateStr);
  }, [formData.doctorId, selectedDateStr, getDoctorBookedSlots]);

  // Valid selectable slots for currently chosen date
  const selectableSlots = useMemo(() => {
    if (isEmergency) return TIME_SLOTS;
    return TIME_SLOTS.filter(slot => !bookedSlots.includes(slot) && !isSlotInPast(slot, formData.date));
  }, [bookedSlots, formData.date, isEmergency, liveCurrentTime]);

  // If the selected date is now in the past (e.g., app open overnight), snap it to today
  useEffect(() => {
    if (!isEmergency && formData.date < todayStart) {
      setFormData(prev => ({ ...prev, date: todayStart }));
    }
  }, [todayStart, isEmergency]);
  useEffect(() => {
    if (isEmergency) {
      setValidationError(null);
      return;
    }
    if (selectableSlots.length > 0) {
      if (!formData.slot || !selectableSlots.includes(formData.slot)) {
        setFormData(prev => ({ ...prev, slot: selectableSlots[0] }));
      }
      setValidationError(null);
    } else {
      setFormData(prev => ({ ...prev, slot: '' }));
    }
  }, [formData.date, formData.doctorId, isEmergency, selectableSlots]);

  useEffect(() => {
    if (doctorsList.length && !doctorsList.some(d => d.id === formData.doctorId)) {
      setFormData(prev => ({ ...prev, doctorId: doctorsList[0].id, department: doctorsList[0].specialty }));
    }
  }, [doctorsList, formData.doctorId]);

  const handlePrioritySelect = (prio: AppointmentPriority) => {
    setValidationError(null);
    if (prio === 'Emergency') {
      setFormData(prev => ({
        ...prev,
        priority: 'Emergency',
        date: new Date(),
        slot: 'ASAP (Emergency)'
      }));
    } else {
      // Switching back to Normal/High/Routine: restore real date & pickers
      setFormData(prev => ({
        ...prev,
        priority: prio,
        date: prev.date || new Date(),
        slot: selectableSlots[0] || ''
      }));
    }
  };

  const handleDepartmentChange = (dept: string) => {
    setFormData(prev => {
      const filteredDocs = doctorsList.filter(d => !dept || d.specialty === dept);
      const newDocId = filteredDocs.length > 0 ? filteredDocs[0].id : prev.doctorId;
      return {
        ...prev,
        department: dept,
        doctorId: newDocId
      };
    });
  };

  const handleSelectTomorrow = () => {
    const tomorrow = addDays(todayStart, 1);
    setFormData(prev => ({
      ...prev,
      date: tomorrow
    }));
  };

  const handleNextStep = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    // Step 1 Validation: Enforce valid +91 10-digit Indian phone number
    if (step === 1 && !isValidIndianPhone(formData.phone)) {
      setValidationError('Please enter a valid 10-digit Indian phone number after +91.');
      return;
    }

    // Step 2 Validation in Normal mode: Validate date and slot against real-time clock
    if (step === 2 && !isEmergency) {
      if (!formData.slot) {
        setValidationError('Please select a valid time slot before proceeding.');
        return;
      }
      if (isSlotInPast(formData.slot, formData.date)) {
        setValidationError('The selected time slot has already passed. Please select an upcoming slot or future date.');
        return;
      }
      if (bookedSlots.includes(formData.slot)) {
        setValidationError('The selected time slot is already booked. Please pick another available slot.');
        return;
      }
    }

    if (step < 3) {
      setStep(step + 1);
    } else {
      // Final submission check
      if (!isEmergency && isSlotInPast(formData.slot, formData.date)) {
        setValidationError('Selected time slot has already passed. Please go back and select an upcoming slot.');
        return;
      }

      try {
        const finalSlot = isEmergency ? 'ASAP (Emergency)' : formData.slot;
        const finalDate = isEmergency ? format(new Date(), 'yyyy-MM-dd') : selectedDateStr;

        const newApp = await addAppointment({
          patientId: user?.id || 'p1',
          patientName: formData.patientName || user?.name || user?.username || 'Patient',
          phone: formData.phone,
          age: Number(formData.age) || 28,
          gender: formData.gender,
          department: formData.department,
          doctorId: formData.doctorId,
          doctor: selectedDoctor.name,
          date: finalDate,
          time: finalSlot,
          priority: formData.priority,
          status: isEmergency ? 'Confirmed' : 'Pending Review',
          isEmergency: isEmergency,
          reason: formData.reason || (isEmergency ? 'Emergency medical evaluation requested.' : 'General Consultation'),
          adminNotes: isEmergency ? '⚡ EMERGENCY PRIORITY: Auto-scheduled directly without admin delay.' : ''
        });

        setCreatedAppointment(newApp);
        setStep(4);
      } catch (err: any) {
        setValidationError(err.message || 'Failed to schedule appointment. Please try again.');
      }
    }
  };

  return (
    <PanelLayout role="patient">
      <div className="max-w-3xl mx-auto py-4">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-primary/10 text-primary rounded-full text-xs font-bold mb-2">
            <HeartPulse className="w-4 h-4" /> Real-Time Smart Booking Engine
          </div>
          <h1 className="text-3xl font-black text-dark tracking-tight">Schedule Your Consultation</h1>
          <p className="text-sm text-secondary-text mt-1">
            Choose your specialist, pick from live available calendar slots, or activate instant emergency priority.
          </p>
        </div>

        {/* Step 4: Booking Result Screen */}
        {step === 4 && createdAppointment ? (
          <div className="card p-8 md:p-12 text-center space-y-6 animate-in fade-in zoom-in duration-300">
            {createdAppointment.isEmergency ? (
              <div className="space-y-4">
                <div className="bg-red-500 w-20 h-20 rounded-full flex items-center justify-center mx-auto text-white shadow-xl shadow-red-200 animate-bounce">
                  <Flame className="w-12 h-12 fill-current" />
                </div>
                <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-red-100 text-red-700 rounded-full text-xs font-black uppercase tracking-wider">
                  <ShieldAlert className="w-4 h-4" /> Direct Emergency Auto-Scheduled
                </div>
                <h2 className="text-3xl font-black text-dark">Emergency Appointment Confirmed!</h2>
                <p className="text-sm text-secondary-text max-w-lg mx-auto">
                  The smart engine has prioritized your case at the highest level (Score 100,000) and immediately allocated slot{' '}
                  <strong className="text-dark font-bold">{createdAppointment.time}</strong> on{' '}
                  <strong className="text-dark font-bold">{format(new Date(createdAppointment.date), 'dd MMMM yyyy')}</strong> with{' '}
                  <strong className="text-primary font-bold">{createdAppointment.doctor}</strong>.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-success-green/10 w-20 h-20 rounded-full flex items-center justify-center mx-auto text-success-green shadow-xl shadow-success-green/10">
                  <CheckCircle2 className="w-12 h-12" />
                </div>
                <h2 className="text-3xl font-black text-dark">Appointment Request Placed!</h2>
                <p className="text-sm text-secondary-text max-w-lg mx-auto">
                  Your consultation request with <strong className="text-dark">{createdAppointment.doctor}</strong> ({createdAppointment.department}) has been added to the triage queue with{' '}
                  <span className="font-bold text-primary">{createdAppointment.priority} Priority</span>.
                </p>
              </div>
            )}

            {/* Appointment Card Summary */}
            <div className="bg-medical-cyan-light/70 p-6 rounded-3xl border border-border-gray text-left max-w-lg mx-auto space-y-3">
              <div className="flex justify-between items-center pb-3 border-b border-border-gray">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-secondary-text">Appointment ID</span>
                  <p className="text-base font-black text-primary">{createdAppointment.id}</p>
                </div>
                <span className={cn(
                  "px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider",
                  createdAppointment.status === 'Confirmed' ? "bg-success-green text-white" : "bg-warning-orange text-white"
                )}>
                  {createdAppointment.status}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-secondary-text">Doctor:</span>
                  <p className="font-bold text-dark">{createdAppointment.doctor}</p>
                </div>
                <div>
                  <span className="text-secondary-text">Specialty:</span>
                  <p className="font-bold text-dark">{createdAppointment.department}</p>
                </div>
                <div>
                  <span className="text-secondary-text">Date & Time:</span>
                  <p className="font-bold text-dark">{createdAppointment.date} @ {createdAppointment.time}</p>
                </div>
                <div>
                  <span className="text-secondary-text">Triage Priority:</span>
                  <p className={cn(
                    "font-black uppercase",
                    createdAppointment.priority === 'Emergency' ? 'text-red-600' : 'text-primary'
                  )}>
                    {createdAppointment.priority}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 max-w-md mx-auto pt-2">
              <button
                type="button"
                onClick={() => window.location.href = '/patient/appointments'}
                className="btn-primary flex-1 flex items-center justify-center gap-2"
              >
                View in My Appointments <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setCreatedAppointment(null);
                  setValidationError(null);
                }}
                className="btn-secondary flex-1"
              >
                Book Another
              </button>
            </div>
          </div>
        ) : (
          <div className="card p-0 overflow-hidden shadow-lg border border-border-gray">
            {/* Step Progress Bar */}
            <div className="bg-medical-cyan h-2 w-full">
              <div
                className={cn(
                  "h-full transition-all duration-500",
                  isEmergency ? "bg-red-500" : "bg-primary"
                )}
                style={{ width: `${(step / 3) * 100}%` }}
              />
            </div>

            {/* Emergency Mode Banner Toggle */}
            <div className="bg-gradient-to-r from-red-50 via-amber-50 to-red-50 p-4 border-b border-red-200 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-500 text-white flex items-center justify-center shrink-0 shadow-sm animate-pulse">
                  <Flame className="w-5 h-5 fill-current" />
                </div>
                <div>
                  <p className="text-xs font-black uppercase tracking-wider text-red-800">Critical Emergency Triage</p>
                  <p className="text-xs text-red-600">
                    {isEmergency
                      ? 'Emergency Mode is Active: Date/time pickers bypassed; auto-scheduled ASAP.'
                      : 'Need immediate emergency care? Enable Emergency Mode for instant auto-scheduling.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handlePrioritySelect(isEmergency ? 'Normal' : 'Emergency')}
                className={cn(
                  "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap shadow-sm",
                  isEmergency
                    ? "bg-red-600 text-white shadow-red-200 ring-2 ring-red-400 ring-offset-1"
                    : "bg-white border border-red-300 text-red-700 hover:bg-red-50"
                )}
              >
                {isEmergency ? '✓ Emergency Mode Active' : '⚡ Enable Emergency Mode'}
              </button>
            </div>

            {/* Validation Error Banner */}
            {validationError && (
              <div className="m-6 p-4 bg-red-50 border border-red-200 rounded-2xl flex items-center gap-3 text-red-700 text-xs font-bold animate-in fade-in">
                <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
                <span>{validationError}</span>
              </div>
            )}

            <form onSubmit={handleNextStep} className="p-6 sm:p-8 space-y-8">
              {/* STEP 1: Basic Information & Doctor Choice */}
              {step === 1 && (
                <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-dark flex items-center gap-2">
                      <User className="text-primary w-5 h-5" /> 1. Patient & Specialist Selection
                    </h3>
                    <span className="text-xs font-bold text-secondary-text">Step 1 of 3</span>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-6">
                    <div>
                      <label className="label">Patient Full Name</label>
                      <input
                        type="text"
                        className="input-field"
                        placeholder="Enter patient full name"
                        value={formData.patientName}
                        onChange={e => setFormData({ ...formData, patientName: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <label className="label">Contact Phone Number (+91)</label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={14}
                        className="input-field"
                        placeholder="+91 9876543210"
                        value={formData.phone}
                        onChange={e => setFormData({ ...formData, phone: formatIndianPhoneInput(e.target.value) })}
                        required
                      />
                    </div>
                    <div>
                      <label className="label">Age</label>
                      <input
                        type="number"
                        min="1"
                        max="120"
                        className="input-field"
                        value={formData.age}
                        onChange={e => setFormData({ ...formData, age: Number(e.target.value) })}
                        required
                      />
                    </div>
                    <div>
                      <label className="label">Gender</label>
                      <select
                        className="input-field"
                        value={formData.gender}
                        onChange={e => setFormData({ ...formData, gender: e.target.value })}
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-4 pt-2">
                    <label className="label">Medical Department / Specialty</label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {departments.map(dept => (
                        <button
                          key={dept}
                          type="button"
                          onClick={() => handleDepartmentChange(dept)}
                          className={cn(
                            "p-3 rounded-xl border text-xs font-bold transition-all text-center",
                            formData.department === dept
                              ? "bg-primary text-white border-primary shadow-sm"
                              : "bg-white border-border-gray text-dark hover:border-primary/40 hover:bg-medical-cyan-light"
                          )}
                        >
                          {dept}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-4 pt-2">
                    <label className="label">Choose Doctor</label>
                    <div className="grid sm:grid-cols-2 gap-4">
                      {doctorsList.filter(d => !formData.department || d.specialty === formData.department).map(doc => {
                        const isSelected = formData.doctorId === doc.id;
                        return (
                          <div
                            key={doc.id}
                            onClick={() => setFormData({ ...formData, doctorId: doc.id, department: doc.specialty })}
                            className={cn(
                              "p-4 rounded-2xl border cursor-pointer transition-all flex items-center gap-4",
                              isSelected
                                ? "border-primary bg-primary/5 ring-2 ring-primary/20 shadow-sm"
                                : "border-border-gray bg-white hover:border-primary/40"
                            )}
                          >
                            <img
                              src={doc.image || 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=400&h=400&fit=crop'}
                              alt={doc.name}
                              className="w-12 h-12 rounded-xl object-cover shrink-0 bg-medical-cyan"
                            />
                            <div className="flex-1 min-w-0">
                              <h4 className="text-sm font-bold text-dark truncate">{doc.name}</h4>
                              <p className="text-xs text-primary font-semibold">{doc.specialty}</p>
                              <p className="text-[10px] text-secondary-text mt-0.5">
                                {doc.experience ? `${doc.experience} • ` : ''}Rating: ⭐ {doc.rating}
                              </p>
                            </div>
                            {isSelected && (
                              <div className="w-5 h-5 rounded-full bg-primary text-white flex items-center justify-center text-xs font-bold">
                                ✓
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 2: Priority & Slot Selection */}
              {step === 2 && (
                <div className="space-y-8 animate-in slide-in-from-right-4 duration-300">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-dark flex items-center gap-2">
                      <CalendarIcon className="text-primary w-5 h-5" /> 2. Priority & Appointment Timing
                    </h3>
                    <span className="text-xs font-bold text-secondary-text">Step 2 of 3</span>
                  </div>

                  {/* Priority Selector */}
                  <div className="space-y-3">
                    <label className="label mb-0">Select Priority Tier</label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        {
                          val: 'Emergency' as AppointmentPriority,
                          label: '🚨 Emergency',
                          desc: 'Auto-schedule ASAP (Pickers bypassed)',
                          color: 'bg-red-500 border-red-500 text-white ring-2 ring-red-300'
                        },
                        {
                          val: 'High' as AppointmentPriority,
                          label: '⚡ High Priority',
                          desc: 'Urgent medical triage',
                          color: 'bg-warning-orange border-warning-orange text-white'
                        },
                        {
                          val: 'Normal' as AppointmentPriority,
                          label: 'Standard',
                          desc: 'Regular consultation slot',
                          color: 'bg-primary border-primary text-white'
                        },
                        {
                          val: 'Routine' as AppointmentPriority,
                          label: 'Routine Checkup',
                          desc: 'Scheduled checkup / review',
                          color: 'bg-teal-600 border-teal-600 text-white'
                        }
                      ].map(p => {
                        const isSelected = formData.priority === p.val;
                        return (
                          <button
                            key={p.val}
                            type="button"
                            onClick={() => handlePrioritySelect(p.val)}
                            className={cn(
                              "p-3 rounded-2xl border text-left transition-all",
                              isSelected
                                ? `${p.color} shadow-md`
                                : "bg-white border-border-gray hover:border-primary/40 text-dark"
                            )}
                          >
                            <span className="block text-xs font-black uppercase tracking-tight">{p.label}</span>
                            <span className={cn("block text-[10px] mt-1 leading-tight", isSelected ? "opacity-90" : "text-secondary-text")}>
                              {p.desc}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* EMERGENCY MODE: Date & Slot Pickers are HIDDEN / BYPASSED */}
                  {isEmergency ? (
                    <div className="card p-6 bg-red-50 border-2 border-red-300 space-y-4 animate-in zoom-in-95">
                      <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-red-600 text-white flex items-center justify-center shrink-0 animate-pulse">
                          <Flame className="w-6 h-6 fill-current" />
                        </div>
                        <div className="space-y-1">
                          <h4 className="text-base font-black text-red-900 uppercase">Emergency Auto-Allocation Active</h4>
                          <p className="text-xs text-red-700 leading-relaxed">
                            Date and slot pickers are bypassed. Your consultation with <strong>{selectedDoctor.name}</strong> will be auto-scheduled immediately for <strong>Today ({format(new Date(), 'dd MMMM yyyy')}) - ASAP</strong> with maximum priority rank.
                          </p>
                        </div>
                      </div>
                      <div className="p-3 bg-white/80 rounded-xl border border-red-200 text-xs text-red-800 flex justify-between font-bold">
                        <span>Target Specialist: {selectedDoctor.name}</span>
                        <span>Timing: Immediate / ASAP</span>
                      </div>
                    </div>
                  ) : (
                    /* NORMAL / HIGH / ROUTINE MODE: Pickers are SHOWN and REQUIRED */
                    <div className="space-y-8">
                      {/* Date Picker: Past dates disabled */}
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <label className="label mb-0">Select Consultation Date (Upcoming only)</label>
                          <span className="text-xs font-bold text-primary font-mono">
                            Today: {format(liveCurrentTime, 'dd MMM yyyy')}
                          </span>
                        </div>
                        <div className="grid grid-cols-4 sm:grid-cols-7 gap-2.5">
                          {availableDates.map(date => {
                            const isSelected = isSameDay(date, formData.date);
                            const isCurrentDay = isSameDay(date, todayStart);
                            return (
                              <button
                                key={date.toISOString()}
                                type="button"
                                onClick={() => setFormData({ ...formData, date })}
                                className={cn(
                                  "flex flex-col items-center justify-center p-3 rounded-2xl border transition-all relative overflow-hidden",
                                  isSelected
                                    ? "bg-primary border-primary text-white shadow-md shadow-primary/20"
                                    : "bg-white border-border-gray text-dark hover:border-primary/50"
                                )}
                              >
                                {isCurrentDay && (
                                  <span className={cn(
                                    "text-[8px] font-black uppercase px-1.5 py-0.5 rounded-full mb-1",
                                    isSelected ? "bg-white/20 text-white" : "bg-primary/10 text-primary"
                                  )}>
                                    Today
                                  </span>
                                )}
                                <span className="text-[10px] uppercase font-bold opacity-75">{format(date, 'EEE')}</span>
                                <span className="text-lg font-black">{format(date, 'dd')}</span>
                                <span className="text-[9px] font-bold opacity-70">{format(date, 'MMM')}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Time Slots: Disable slots earlier than current time if today */}
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <label className="label mb-0">Available Time Slots ({selectedDoctor.name})</label>
                          <span className="text-xs text-secondary-text">Date: {format(formData.date, 'dd MMM yyyy')}</span>
                        </div>

                        {/* If NO slots available today (all passed or booked), show alert & prompt for next date */}
                        {selectableSlots.length === 0 && isSameDay(formData.date, todayStart) ? (
                          <div className="card p-6 bg-amber-50 border border-amber-300 space-y-3 text-center">
                            <AlertCircle className="w-8 h-8 text-warning-orange mx-auto" />
                            <h4 className="text-sm font-black text-amber-900">No slots available today</h4>
                            <p className="text-xs text-amber-700 max-w-md mx-auto">
                              All consultation slots for today have either passed or are fully booked. Please select tomorrow or an upcoming date.
                            </p>
                            <button
                              type="button"
                              onClick={handleSelectTomorrow}
                              className="btn-primary text-xs py-2 px-6 inline-flex items-center gap-1.5"
                            >
                              Select Tomorrow ({format(addDays(todayStart, 1), 'EEE, dd MMM')}) <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            {TIME_SLOTS.map(slot => {
                              const isSelected = formData.slot === slot;
                              const isBooked = bookedSlots.includes(slot);
                              const isPast = isSlotInPast(slot, formData.date);
                              const isSlotDisabled = isBooked || isPast;

                              return (
                                <button
                                  key={slot}
                                  type="button"
                                  disabled={isSlotDisabled}
                                  onClick={() => setFormData({ ...formData, slot })}
                                  className={cn(
                                    "py-3 px-2 rounded-xl border font-bold text-xs transition-all flex items-center justify-center gap-1.5",
                                    isSelected && !isSlotDisabled
                                      ? "bg-primary border-primary text-white shadow-md ring-2 ring-primary/30"
                                      : isPast
                                        ? "bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed opacity-60"
                                        : isBooked
                                          ? "bg-red-50 border-red-200 text-red-500 cursor-not-allowed opacity-60 line-through"
                                          : "bg-green-50 border-green-300 text-green-700 hover:bg-green-100"
                                  )}
                                >
                                  <Clock className="w-3.5 h-3.5" />
                                  {slot}
                                  {isPast && <span className="text-[9px] font-black text-gray-400 ml-0.5">(Past)</span>}
                                  {isBooked && !isPast && <span className="text-[9px] font-black ml-0.5">(Booked)</span>}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-4 text-[10px] font-black uppercase tracking-wider text-secondary-text pt-2">
                          <span className="flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-green-500"></span> Available
                          </span>
                          <span className="flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-gray-300"></span> Past Time
                          </span>
                          <span className="flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-red-400"></span> Booked
                          </span>
                          <span className="flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-primary"></span> Selected
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* STEP 3: Symptoms / Reason & Summary */}
              {step === 3 && (
                <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-dark flex items-center gap-2">
                      <AlertCircle className="text-primary w-5 h-5" /> 3. Medical Reason & Triage Summary
                    </h3>
                    <span className="text-xs font-bold text-secondary-text">Step 3 of 3</span>
                  </div>

                  <div>
                    <label className="label">Describe Symptoms / Reason for Visit</label>
                    <textarea
                      className="input-field h-32 py-3 resize-none text-sm"
                      placeholder="Please describe symptoms, severity, duration, or medical history..."
                      value={formData.reason}
                      onChange={e => setFormData({ ...formData, reason: e.target.value })}
                      required
                    />
                  </div>

                  {/* Summary Box */}
                  <div className={cn(
                    "p-6 rounded-3xl border space-y-4",
                    isEmergency
                      ? "bg-red-50/80 border-red-300"
                      : "bg-medical-cyan-light/70 border-border-gray"
                  )}>
                    <div className="flex items-center justify-between pb-3 border-b border-border-gray/50">
                      <h4 className="font-bold text-dark text-sm">Consultation Review Summary</h4>
                      <span className={cn(
                        "px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider",
                        isEmergency ? "bg-red-600 text-white" : "bg-primary text-white"
                      )}>
                        {formData.priority} Priority
                      </span>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4 text-xs">
                      <div>
                        <p className="text-secondary-text">Patient</p>
                        <p className="font-bold text-dark">{formData.patientName} ({formData.age}y, {formData.gender})</p>
                      </div>
                      <div>
                        <p className="text-secondary-text">Assigned Doctor</p>
                        <p className="font-bold text-dark">{selectedDoctor.name} ({formData.department})</p>
                      </div>
                      <div>
                        <p className="text-secondary-text">Scheduled Date</p>
                        <p className="font-bold text-dark">
                          {isEmergency ? format(new Date(), 'EEEE, dd MMMM yyyy') : format(formData.date, 'EEEE, dd MMMM yyyy')}
                        </p>
                      </div>
                      <div>
                        <p className="text-secondary-text">Selected Time Slot</p>
                        <p className="font-bold text-dark">{isEmergency ? 'ASAP (Emergency)' : formData.slot}</p>
                      </div>
                    </div>

                    {isEmergency && (
                      <div className="p-3 bg-red-100 rounded-xl text-xs text-red-800 font-medium flex items-center gap-2">
                        <Flame className="w-4 h-4 text-red-600 shrink-0" />
                        <span>Emergency Auto-Scheduling: This slot will be directly booked and alerted to {selectedDoctor.name} & Admin.</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-4 pt-4 border-t border-border-gray">
                {step > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setValidationError(null);
                      setStep(step - 1);
                    }}
                    className="btn-secondary flex-1"
                  >
                    Back
                  </button>
                )}
                <button
                  type="submit"
                  className={cn(
                    "flex-1 font-bold py-3.5 px-6 rounded-2xl transition-all shadow-md flex items-center justify-center gap-2",
                    isEmergency
                      ? "bg-red-600 hover:bg-red-700 text-white shadow-red-200"
                      : "btn-primary"
                  )}
                >
                  {step === 3
                    ? (isEmergency ? '🚨 Confirm Emergency Auto-Schedule' : 'Confirm & Request Appointment')
                    : 'Next Step'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </PanelLayout>
  );
}
