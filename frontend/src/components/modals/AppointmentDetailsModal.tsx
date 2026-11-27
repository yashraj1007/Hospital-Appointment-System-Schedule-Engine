import React from 'react';
import { X, Calendar, Clock, User, Stethoscope, MapPin, Phone, AlertCircle, CheckCircle, XCircle, Flame } from 'lucide-react';
import { clsx } from 'clsx';
import { format } from 'date-fns';

interface AppointmentDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  appointment: any;
  role: 'patient' | 'doctor' | 'admin';
  onAction?: (action: 'confirm' | 'cancel' | 'complete', id: string) => void;
}

export default function AppointmentDetailsModal({ isOpen, onClose, appointment, role, onAction }: AppointmentDetailsModalProps) {
  if (!isOpen || !appointment) return null;

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Confirmed': return 'bg-success-green/10 text-success-green border-success-green/20';
      case 'Pending Review': return 'bg-warning-orange/10 text-warning-orange border-warning-orange/20';
      case 'Cancelled': return 'bg-gray-100 text-gray-500 border-gray-200';
      case 'Completed': return 'bg-blue-50 text-blue-600 border-blue-100';
      default: return 'bg-gray-100 text-gray-500';
    }
  };

  const isEmergency = appointment.priority === 'Emergency' || appointment.isEmergency;
  const dateObj = new Date(appointment.date);
  const formattedDay = !isNaN(dateObj.getTime()) ? format(dateObj, 'dd') : '01';
  const formattedMonth = !isNaN(dateObj.getTime()) ? format(dateObj, 'MMM') : 'Sep';
  const formattedFullDate = !isNaN(dateObj.getTime()) ? format(dateObj, 'EEEE, dd MMMM yyyy') : appointment.date;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-dark/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between p-6 border-b border-border-gray bg-medical-cyan-light">
          <div>
            <h2 className="text-xl font-black text-dark">Appointment Details</h2>
            <p className="text-xs text-secondary-text mt-0.5">Reference ID: <strong className="text-primary">{appointment.id}</strong></p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white rounded-xl transition-colors">
            <X className="w-6 h-6 text-secondary-text" />
          </button>
        </div>

        <div className="p-6 sm:p-8 space-y-6 max-h-[75vh] overflow-y-auto">
          <div className="flex flex-col sm:flex-row justify-between gap-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className={clsx(
                  "px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border",
                  getStatusColor(appointment.status)
                )}>
                  {appointment.status}
                </div>
                <div className={clsx(
                  "px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider text-white flex items-center gap-1",
                  isEmergency ? 'bg-red-600 shadow-sm' :
                  appointment.priority === 'High' ? 'bg-warning-orange' : 'bg-primary'
                )}>
                  {isEmergency && <Flame className="w-3.5 h-3.5 fill-current" />}
                  {appointment.priority} Priority
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className={clsx(
                  "w-16 h-16 rounded-2xl flex flex-col items-center justify-center font-black border",
                  isEmergency ? "bg-red-50 text-red-700 border-red-200" : "bg-medical-cyan text-primary border-primary/20"
                )}>
                  <span className="text-[10px] uppercase opacity-75">{formattedMonth}</span>
                  <span className="text-2xl">{formattedDay}</span>
                </div>
                <div>
                  <p className="text-base font-bold text-dark">{appointment.time}</p>
                  <p className="text-xs text-secondary-text">{formattedFullDate}</p>
                </div>
              </div>
            </div>

            <div className="bg-medical-cyan/30 p-4 rounded-2xl border border-border-gray flex flex-col justify-center gap-3 sm:w-64">
              <div className="flex items-center gap-2.5">
                <div className="bg-white p-1.5 rounded-lg shadow-2xs">
                  <MapPin className="w-4 h-4 text-primary" />
                </div>
                <p className="text-xs font-bold text-dark">MediCare Center, Room 302</p>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="bg-white p-1.5 rounded-lg shadow-2xs">
                  <Phone className="w-4 h-4 text-primary" />
                </div>
                <p className="text-xs font-bold text-dark">{appointment.phone || '+1 (555) 098-7654'}</p>
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <h3 className="text-xs font-black text-secondary-text uppercase tracking-widest flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-primary" /> Patient Information
              </h3>
              <div className="p-4 bg-gray-50 rounded-2xl border border-border-gray">
                <p className="font-bold text-dark text-sm">{appointment.patientName}</p>
                <p className="text-xs text-secondary-text mt-0.5">
                  Age: {appointment.age || 28} • {appointment.gender || 'Male'}
                </p>
                <p className="text-xs text-secondary-text mt-0.5">Phone: {appointment.phone || 'N/A'}</p>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-black text-secondary-text uppercase tracking-widest flex items-center gap-1.5">
                <Stethoscope className="w-3.5 h-3.5 text-primary" /> Specialist / Department
              </h3>
              <div className="p-4 bg-gray-50 rounded-2xl border border-border-gray">
                <p className="font-bold text-dark text-sm">{appointment.doctor}</p>
                <p className="text-xs text-primary font-semibold mt-0.5">{appointment.department}</p>
                <p className="text-xs text-secondary-text mt-0.5">Hospital Block A</p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-black text-secondary-text uppercase tracking-widest flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-primary" /> Reason for Consultation
            </h3>
            <div className="p-4 bg-medical-cyan/20 rounded-2xl border border-medical-cyan border-dashed">
              <p className="text-xs text-dark leading-relaxed">
                {appointment.reason || "General health consultation regarding recurring symptoms."}
              </p>
            </div>
          </div>

          {appointment.adminNotes && (
            <div className="space-y-2">
              <h3 className="text-xs font-black text-secondary-text uppercase tracking-widest">
                Triage / Admin Notes
              </h3>
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900 font-medium">
                {appointment.adminNotes}
              </div>
            </div>
          )}
        </div>

        <div className="p-5 bg-gray-50 border-t border-border-gray flex flex-wrap justify-end gap-3">
          <button onClick={onClose} className="btn-secondary px-6 text-xs">Close</button>
          
          {role !== 'patient' && appointment.status === 'Pending Review' && (
            <>
              <button 
                onClick={() => onAction?.('cancel', appointment.id)}
                className="px-5 py-2 bg-red-50 text-red-700 font-bold rounded-xl text-xs border border-red-200 flex items-center gap-1.5 hover:bg-red-100"
              >
                <XCircle className="w-4 h-4" /> Reject
              </button>
              <button 
                onClick={() => onAction?.('confirm', appointment.id)}
                className="px-5 py-2 bg-primary text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-md shadow-primary/20"
              >
                <CheckCircle className="w-4 h-4" /> Approve & Confirm
              </button>
            </>
          )}

          {appointment.status === 'Confirmed' && role === 'admin' && (
            <button 
              onClick={() => onAction?.('cancel', appointment.id)}
              className="px-5 py-2 bg-red-50 text-red-700 font-bold rounded-xl text-xs border border-red-200 flex items-center gap-1.5 hover:bg-red-100"
            >
              <XCircle className="w-4 h-4" /> Cancel Appointment
            </button>
          )}

          {role === 'doctor' && appointment.status === 'Confirmed' && (
            <button 
              onClick={() => onAction?.('complete', appointment.id)}
              className="px-5 py-2 bg-success-green text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-md hover:bg-green-700"
            >
              <CheckCircle className="w-4 h-4" /> Mark Completed
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
