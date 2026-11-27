import React, { useState } from 'react';
import PanelLayout from '../../components/layout/PanelLayout';
import { Users, Stethoscope, Calendar, Clock, AlertCircle, CheckCircle2, ChevronRight, Filter, Flame, X } from 'lucide-react';
import { TIME_SLOTS } from '../../utils/timeSlots';
import { useAuth } from '../../context/AuthContext';
import { useAppointments, Appointment, AppointmentPriority } from '../../context/AppointmentContext';
import { clsx } from 'clsx';
import { format } from 'date-fns';

export default function AppointmentRequests() {
  const { getPendingRequests, updateAppointment, getDoctorBookedSlots } = useAppointments();
  const { doctorsList } = useAuth();
  
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [selectedApp, setSelectedApp] = useState<Appointment | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [priority, setPriority] = useState<AppointmentPriority>('Normal');
  const [adminNotes, setAdminNotes] = useState('');
  const [allocatedSlot, setAllocatedSlot] = useState('');

  const pendingRequests = getPendingRequests();
  const departments = Array.from(new Set(doctorsList.map(d => d.specialty))).sort();

  const filteredRequests = pendingRequests.filter(app => {
    return departmentFilter === 'All' || app.department === departmentFilter;
  });

  const openRequest = (app: Appointment) => {
    setSelectedApp(app);
    setPriority(app.priority || 'Normal');
    setAdminNotes(app.adminNotes || '');
    setAllocatedSlot(app.time || '09:30 AM');
    setIsModalOpen(true);
  };

  const handleConfirm = () => {
    if (!selectedApp) return;

    updateAppointment(selectedApp.id, {
      status: 'Confirmed',
      priority,
      adminNotes,
      time: allocatedSlot
    });

    setIsModalOpen(false);
    setSelectedApp(null);
  };

  const handleReject = () => {
    if (!selectedApp) return;
    if (window.confirm(`Are you sure you want to reject request ${selectedApp.id}?`)) {
      updateAppointment(selectedApp.id, {
        status: 'Cancelled',
        adminNotes: adminNotes || 'Rejected by hospital administrator.'
      });
      setIsModalOpen(false);
      setSelectedApp(null);
    }
  };

  const selectedDoctor = selectedApp ? doctorsList.find(d => d.id === selectedApp.doctorId || d.name === selectedApp.doctor) : null;
  const bookedSlots = (selectedApp && selectedDoctor) ? getDoctorBookedSlots(selectedDoctor.id, selectedApp.date) : [];

  return (
    <PanelLayout role="admin">
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-black text-dark mb-1">Appointment Requests Triage</h1>
            <p className="text-secondary-text text-sm">
              Review and allocate specialist consultation slots for incoming patient requests.
            </p>
          </div>
          <div className="flex items-center gap-3 bg-white p-2 rounded-2xl border border-border-gray shadow-xs">
            <Filter className="w-4 h-4 text-secondary-text ml-2" />
            <select
              value={departmentFilter}
              onChange={e => setDepartmentFilter(e.target.value)}
              className="bg-transparent text-xs font-bold text-dark focus:outline-none pr-4"
            >
              <option value="All">All Departments</option>
              {departments.map(dept => <option key={dept} value={dept}>{dept}</option>)}
            </select>
          </div>
        </div>

        <div className="grid gap-4">
          {filteredRequests.length === 0 ? (
            <div className="card p-16 text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-success-green mx-auto" />
              <h3 className="text-lg font-bold text-dark">All Caught Up!</h3>
              <p className="text-secondary-text text-xs">There are no pending consultation requests in the triage queue.</p>
            </div>
          ) : (
            filteredRequests.map((app) => {
              const isEmergency = app.priority === 'Emergency' || app.isEmergency;

              return (
                <div
                  key={app.id}
                  className={clsx(
                    "card p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 transition-all group",
                    isEmergency ? "border-2 border-red-500 bg-red-50/30 ring-2 ring-red-200" : "hover:border-primary"
                  )}
                >
                  <div className="flex items-start md:items-center gap-4">
                    <div className={clsx(
                      "p-3.5 rounded-2xl shrink-0",
                      isEmergency ? "bg-red-500 text-white" : "bg-medical-cyan text-primary"
                    )}>
                      {isEmergency ? <Flame className="w-6 h-6 fill-current" /> : <Users className="w-6 h-6" />}
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-dark text-lg">{app.patientName}</h3>
                        <span className="text-[10px] bg-medical-cyan border border-primary/20 text-primary px-2 py-0.5 rounded uppercase font-black">
                          {app.id}
                        </span>
                        <span className={clsx(
                          "px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase",
                          isEmergency ? "bg-red-600 text-white" :
                          app.priority === 'High' ? "bg-warning-orange text-white" : "bg-primary text-white"
                        )}>
                          {app.priority} Priority
                        </span>
                      </div>
                      <p className="text-sm text-secondary-text">{app.department} • Assigned to <strong className="text-dark">{app.doctor}</strong></p>
                      <div className="flex flex-wrap items-center gap-4 mt-1 text-xs text-secondary-text">
                        <span className="flex items-center gap-1 font-medium text-dark">
                          <Calendar className="w-3.5 h-3.5 text-primary" /> {app.date}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-primary" /> Preferred Slot: {app.time}
                        </span>
                      </div>
                      {app.reason && (
                        <p className="text-xs text-secondary-text italic line-clamp-1 pt-1">
                          "{app.reason}"
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 w-full md:w-auto self-end md:self-center">
                    <div className="flex flex-col items-end hidden lg:flex mr-2">
                      <span className="text-xs font-bold text-warning-orange bg-warning-orange/10 px-3 py-1 rounded-full uppercase tracking-wider">
                        Pending Review
                      </span>
                    </div>
                    <button
                      onClick={() => openRequest(app)}
                      className="btn-primary h-[38px] px-6 text-xs flex-1 md:flex-none"
                    >
                      Review & Allocate Slot
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Request Details & Slot Allocation Modal */}
      {isModalOpen && selectedApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-dark/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-border-gray flex items-center justify-between bg-medical-cyan-light">
              <div>
                <h2 className="text-xl font-black text-dark">Triage Review — {selectedApp.id}</h2>
                <p className="text-xs text-secondary-text mt-0.5">Allocate doctor slot & assign priority</p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-white rounded-full">
                <X className="w-6 h-6 text-dark" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 sm:p-8">
              <div className="grid lg:grid-cols-2 gap-8">
                <div className="space-y-6">
                  <div>
                    <h4 className="text-xs font-black text-primary uppercase tracking-widest mb-3">Patient Information</h4>
                    <div className="card p-5 bg-medical-cyan-light/50 border-none space-y-3">
                      <div className="flex justify-between text-xs">
                        <span className="text-secondary-text">Full Name:</span>
                        <span className="font-bold text-dark">{selectedApp.patientName}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-secondary-text">Age / Gender:</span>
                        <span className="font-bold text-dark">{selectedApp.age || 28} Years • {selectedApp.gender || 'Male'}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-secondary-text">Contact Phone:</span>
                        <span className="font-bold text-dark">{selectedApp.phone}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-secondary-text">Requested Specialist:</span>
                        <span className="font-bold text-primary">{selectedApp.doctor} ({selectedApp.department})</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-black text-primary uppercase tracking-widest mb-2">Patient's Stated Reason</h4>
                    <div className="bg-white border border-border-gray rounded-2xl p-4 italic text-secondary-text text-xs leading-relaxed">
                      "{selectedApp.reason || 'General Consultation'}"
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-black text-primary uppercase tracking-widest mb-3">Triage Priority Tier</h4>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { val: 'Emergency' as AppointmentPriority, label: '🚨 Emergency', color: 'bg-red-500' },
                        { val: 'High' as AppointmentPriority, label: '⚡ High', color: 'bg-warning-orange' },
                        { val: 'Normal' as AppointmentPriority, label: 'Standard', color: 'bg-primary' },
                        { val: 'Routine' as AppointmentPriority, label: 'Routine', color: 'bg-teal-600' }
                      ].map((p) => (
                        <button
                          key={p.val}
                          type="button"
                          onClick={() => setPriority(p.val)}
                          className={clsx(
                            "py-2.5 px-3 rounded-xl text-xs font-black uppercase transition-all text-center",
                            priority === p.val
                              ? `${p.color} text-white shadow-md`
                              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                          )}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <div>
                    <h4 className="text-xs font-black text-primary uppercase tracking-widest mb-3">
                      Slot Allocation ({selectedApp.date})
                    </h4>
                    <div className="card p-5 space-y-4">
                      <div>
                        <p className="text-xs font-bold text-dark mb-2">Specialist: {selectedApp.doctor}</p>
                        <div className="grid grid-cols-3 gap-2">
                          {TIME_SLOTS.map(slot => {
                            const isAllocated = allocatedSlot === slot;
                            const isTaken = bookedSlots.includes(slot) && slot !== selectedApp.time;

                            return (
                              <button
                                key={slot}
                                type="button"
                                onClick={() => setAllocatedSlot(slot)}
                                className={clsx(
                                  "py-2 px-1 rounded-xl text-[10px] font-bold border transition-all text-center",
                                  isAllocated
                                    ? "bg-primary border-primary text-white shadow-xs"
                                    : isTaken
                                      ? "bg-red-50 border-red-200 text-red-400 opacity-60"
                                      : "bg-white border-border-gray text-dark hover:border-primary/50"
                                )}
                              >
                                {slot}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label className="label">Administrator Internal Notes</label>
                        <textarea
                          className="input-field h-24 py-2 text-xs resize-none"
                          placeholder="Add triage notes for the doctor or nurse..."
                          value={adminNotes}
                          onChange={e => setAdminNotes(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 flex gap-3">
                    <button
                      type="button"
                      onClick={handleReject}
                      className="btn-secondary flex-1 text-error-red hover:bg-red-50"
                    >
                      Reject Request
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirm}
                      className="btn-primary flex-1 shadow-md shadow-primary/20"
                    >
                      Allocate & Confirm
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </PanelLayout>
  );
}
