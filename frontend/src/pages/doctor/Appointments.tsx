import React, { useState } from 'react';
import PanelLayout from '../../components/layout/PanelLayout';
import { Search, Filter, Calendar, Clock, User, CheckCircle, ChevronRight, FileText, Flame, Phone } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAppointments, Appointment } from '../../context/AppointmentContext';
import { clsx } from 'clsx';
import { format } from 'date-fns';
import AppointmentDetailsModal from '../../components/modals/AppointmentDetailsModal';

export default function DoctorAppointments() {
  const { user } = useAuth();
  const { getDoctorAppointments, updateStatus } = useAppointments();

  const [searchTerm, setSearchTerm] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedApp, setSelectedApp] = useState<Appointment | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Retrieve appointments exclusively for this doctor
  const appointments = getDoctorAppointments(user?.doctorId, user?.name);

  const filteredAppointments = appointments.filter(app => {
    const matchesSearch =
      app.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      app.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (app.reason && app.reason.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesPriority = priorityFilter === 'All' || app.priority === priorityFilter;
    const matchesStatus = statusFilter === 'All' || app.status === statusFilter;

    return matchesSearch && matchesPriority && matchesStatus;
  });

  const handleAction = (action: 'confirm' | 'cancel' | 'complete', id: string) => {
    const newStatus = action === 'confirm' ? 'Confirmed' : action === 'cancel' ? 'Cancelled' : 'Completed';
    updateStatus(id, newStatus, `Action performed by ${user?.name}.`);
    setIsModalOpen(false);
  };

  return (
    <PanelLayout role="doctor">
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-black text-dark mb-1">My Patient Consultations</h1>
            <p className="text-secondary-text text-sm">
              Schedule & medical history for <strong className="text-primary">{user?.name}</strong>.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 w-full md:w-auto">
            {/* Priority Filter */}
            <select
              value={priorityFilter}
              onChange={e => setPriorityFilter(e.target.value)}
              className="bg-white border border-border-gray text-xs font-bold text-dark rounded-xl px-3 py-2 focus:outline-none"
            >
              <option value="All">All Priorities</option>
              <option value="Emergency">Emergency Priority</option>
              <option value="High">High Priority</option>
              <option value="Normal">Normal Priority</option>
              <option value="Routine">Routine Priority</option>
            </select>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="bg-white border border-border-gray text-xs font-bold text-dark rounded-xl px-3 py-2 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Pending Review">Pending Review</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>

            <div className="flex-1 md:flex-none relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search patient or ID..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="input-field pl-10 h-[40px] text-xs w-full md:w-56"
              />
            </div>
          </div>
        </div>

        <div className="grid gap-4">
          {filteredAppointments.length === 0 ? (
            <div className="card p-16 text-center space-y-3">
              <Calendar className="w-12 h-12 text-primary mx-auto opacity-50" />
              <h3 className="text-lg font-bold text-dark">No appointments found</h3>
              <p className="text-secondary-text text-xs">No patient consultations match your current search or filter criteria.</p>
            </div>
          ) : (
            filteredAppointments.map((app) => {
              const isEmergency = app.priority === 'Emergency' || app.isEmergency;
              const dateObj = new Date(app.date);

              return (
                <div
                  key={app.id}
                  className={clsx(
                    "card p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 transition-all",
                    isEmergency
                      ? "border-2 border-red-500 bg-red-50/20 shadow-md ring-2 ring-red-200"
                      : app.priority === 'High'
                        ? "border-amber-300 bg-amber-50/10 hover:border-warning-orange"
                        : "hover:border-primary"
                  )}
                >
                  <div className="flex items-start md:items-center gap-4">
                    <div className={clsx(
                      "w-16 h-16 rounded-2xl flex flex-col items-center justify-center border shrink-0",
                      isEmergency
                        ? "bg-red-50 border-red-300 text-red-700 font-black"
                        : "bg-medical-cyan-light border-border-gray text-primary font-bold"
                    )}>
                      <span className="text-[10px] font-black uppercase opacity-75">{format(dateObj, 'MMM')}</span>
                      <span className="text-2xl font-black">{format(dateObj, 'dd')}</span>
                      <span className="text-[8px] font-bold uppercase">{format(dateObj, 'EEE')}</span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="text-lg font-bold text-dark">{app.patientName}</h3>
                        <span className="text-[10px] bg-medical-cyan border border-primary/20 text-primary px-2 py-0.5 rounded uppercase font-black">
                          {app.id}
                        </span>
                        <span className={clsx(
                          "px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase flex items-center gap-1",
                          isEmergency ? "bg-red-600 text-white" :
                          app.priority === 'High' ? "bg-warning-orange text-white" :
                          "bg-primary text-white"
                        )}>
                          {isEmergency && <Flame className="w-3 h-3 fill-current" />}
                          {app.priority} Priority
                        </span>
                        <span className={clsx(
                          "px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border",
                          app.status === 'Confirmed' ? "bg-success-green/10 text-success-green border-success-green/20" :
                          app.status === 'Completed' ? "bg-blue-50 text-blue-600 border-blue-200" :
                          app.status === 'Cancelled' ? "bg-gray-100 text-gray-500 border-gray-200" :
                          "bg-warning-orange/10 text-warning-orange border-warning-orange/20"
                        )}>
                          {app.status}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-secondary-text">
                        <span className="flex items-center gap-1 font-medium text-dark">
                          <Clock className="w-3.5 h-3.5 text-primary" /> {app.time}
                        </span>
                        <span>•</span>
                        <span>Date: {app.date}</span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 text-primary" /> {app.phone}
                        </span>
                      </div>

                      {app.reason && (
                        <p className="text-xs text-secondary-text italic line-clamp-1 pt-0.5">
                          "{app.reason}"
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 w-full md:w-auto self-end md:self-center">
                    {app.status === 'Confirmed' && (
                      <button
                        onClick={() => handleAction('complete', app.id)}
                        className="px-4 py-2 bg-success-green hover:bg-green-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs"
                      >
                        Complete
                      </button>
                    )}
                    <button
                      onClick={() => { setSelectedApp(app); setIsModalOpen(true); }}
                      className="btn-secondary h-[38px] px-4 text-xs flex-1 md:flex-none"
                    >
                      View Details
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <AppointmentDetailsModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        appointment={selectedApp}
        role="doctor"
        onAction={handleAction}
      />
    </PanelLayout>
  );
}
