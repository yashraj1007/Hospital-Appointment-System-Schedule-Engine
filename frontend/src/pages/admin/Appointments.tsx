import React, { useState } from 'react';
import PanelLayout from '../../components/layout/PanelLayout';
import { Search, Filter, Calendar, Clock, User, Stethoscope, ChevronRight, Download, Flame, Phone } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAppointments, Appointment } from '../../context/AppointmentContext';
import { clsx } from 'clsx';
import { format } from 'date-fns';
import AppointmentDetailsModal from '../../components/modals/AppointmentDetailsModal';

export default function AdminAppointments() {
  const { appointments, updateStatus } = useAppointments();
  const { doctorsList } = useAuth();

  const [searchTerm, setSearchTerm] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedApp, setSelectedApp] = useState<Appointment | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const filteredAppointments = appointments.filter(app => {
    const matchesSearch =
      app.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      app.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      app.doctor.toLowerCase().includes(searchTerm.toLowerCase()) ||
      app.department.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesDoctor = doctorFilter === 'All' || app.doctor === doctorFilter || app.doctorId === doctorFilter;
    const matchesPriority = priorityFilter === 'All' || app.priority === priorityFilter;
    const matchesStatus = statusFilter === 'All' || app.status === statusFilter;

    return matchesSearch && matchesDoctor && matchesPriority && matchesStatus;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Confirmed': return 'bg-success-green/10 text-success-green border-success-green/20';
      case 'Pending Review': return 'bg-warning-orange/10 text-warning-orange border-warning-orange/20';
      case 'Cancelled': return 'bg-gray-100 text-gray-500 border-gray-200';
      case 'Completed': return 'bg-blue-50 text-blue-600 border-blue-100';
      default: return 'bg-gray-100 text-gray-500';
    }
  };

  const handleAction = (action: 'confirm' | 'cancel' | 'complete', id: string) => {
    const newStatus = action === 'confirm' ? 'Confirmed' : action === 'cancel' ? 'Cancelled' : 'Completed';
    updateStatus(id, newStatus, 'Status updated by administrator.');
    setIsModalOpen(false);
  };

  const handleExport = () => {
    const csvContent = "data:text/csv;charset=utf-8,"
      + ["ID,Patient,Phone,Doctor,Department,Date,Time,Priority,Status,Notes"].join(",") + "\n"
      + filteredAppointments.map(a =>
        `"${a.id}","${a.patientName}","${a.phone}","${a.doctor}","${a.department}","${a.date}","${a.time}","${a.priority}","${a.status}","${(a.adminNotes || '').replace(/"/g, '""')}"`
      ).join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `medicare_all_appointments_${format(new Date(), 'yyyy-MM-dd')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <PanelLayout role="admin">
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-black text-dark mb-1">Central Appointments Database</h1>
            <p className="text-secondary-text text-sm">
              Real-time directory of all patient consultations across all hospital departments.
            </p>
          </div>
          <div className="flex gap-3 w-full md:w-auto">
            <button
              onClick={handleExport}
              className="btn-secondary flex items-center gap-2 h-[40px] px-4 text-xs font-bold"
            >
              <Download className="w-4 h-4" /> Export CSV ({filteredAppointments.length})
            </button>
          </div>
        </div>

        {/* Filters Bar */}
        <div className="card p-4 flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[200px] relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search by patient, ID, doctor, dept..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="input-field pl-10 h-[38px] text-xs w-full"
            />
          </div>

          <select
            value={doctorFilter}
            onChange={e => setDoctorFilter(e.target.value)}
            className="bg-white border border-border-gray text-xs font-bold text-dark rounded-xl px-3 py-2 focus:outline-none"
          >
            <option value="All">All Specialists</option>
            {doctorsList.map(doc => (
              <option key={doc.id} value={doc.name}>{doc.name} ({doc.specialty})</option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={e => setPriorityFilter(e.target.value)}
            className="bg-white border border-border-gray text-xs font-bold text-dark rounded-xl px-3 py-2 focus:outline-none"
          >
            <option value="All">All Priorities</option>
            <option value="Emergency">🚨 Emergency</option>
            <option value="High">⚡ High Priority</option>
            <option value="Normal">Standard</option>
            <option value="Routine">Routine</option>
          </select>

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
        </div>

        {/* Database Table */}
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-medical-cyan-light border-b border-border-gray">
                <tr>
                  <th className="px-6 py-4 text-xs font-black text-dark uppercase tracking-wider">ID</th>
                  <th className="px-6 py-4 text-xs font-black text-dark uppercase tracking-wider">Patient</th>
                  <th className="px-6 py-4 text-xs font-black text-dark uppercase tracking-wider">Assigned Doctor</th>
                  <th className="px-6 py-4 text-xs font-black text-dark uppercase tracking-wider">Date & Time</th>
                  <th className="px-6 py-4 text-xs font-black text-dark uppercase tracking-wider">Priority</th>
                  <th className="px-6 py-4 text-xs font-black text-dark uppercase tracking-wider">Status</th>
                  <th className="px-6 py-4 text-xs font-black text-dark uppercase tracking-wider text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-gray">
                {filteredAppointments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-secondary-text text-sm">
                      No appointments matching the selected filters.
                    </td>
                  </tr>
                ) : (
                  filteredAppointments.map((app) => {
                    const isEmergency = app.priority === 'Emergency' || app.isEmergency;
                    return (
                      <tr key={app.id} className={clsx("hover:bg-medical-cyan-light/60 transition-colors group", isEmergency && "bg-red-50/40")}>
                        <td className="px-6 py-4">
                          <span className={clsx(
                            "text-xs font-bold px-2 py-1 rounded",
                            isEmergency ? "bg-red-100 text-red-700 font-black" : "text-primary bg-primary/5"
                          )}>
                            {app.id}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className={clsx(
                              "w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs",
                              isEmergency ? "bg-red-500 text-white" : "bg-primary/10 text-primary"
                            )}>
                              {app.patientName.charAt(0)}
                            </div>
                            <div>
                              <span className="text-sm font-bold text-dark block">{app.patientName}</span>
                              <span className="text-[10px] text-secondary-text">{app.phone}</span>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="space-y-0.5">
                            <p className="text-sm font-bold text-dark">{app.doctor}</p>
                            <p className="text-xs text-secondary-text">{app.department}</p>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="space-y-0.5 text-xs">
                            <p className="font-bold text-dark flex items-center gap-1.5">
                              <Calendar className="w-3 h-3 text-primary" /> {app.date}
                            </p>
                            <p className="text-secondary-text flex items-center gap-1.5">
                              <Clock className="w-3 h-3 text-primary" /> {app.time}
                            </p>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={clsx(
                            "text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full flex items-center gap-1 w-fit",
                            isEmergency ? "bg-red-600 text-white" :
                            app.priority === 'High' ? "bg-warning-orange text-white" :
                            "bg-primary text-white"
                          )}>
                            {isEmergency && <Flame className="w-3 h-3 fill-current" />}
                            {app.priority}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <span className={clsx(
                            "px-2.5 py-1 rounded-full text-[10px] font-black uppercase border",
                            getStatusBadge(app.status)
                          )}>
                            {app.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            onClick={() => { setSelectedApp(app); setIsModalOpen(true); }}
                            className="text-secondary-text hover:text-primary transition-colors inline-flex items-center text-xs font-bold group-hover:underline"
                          >
                            <span>Manage</span>
                            <ChevronRight className="w-4 h-4 ml-1" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <AppointmentDetailsModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        appointment={selectedApp}
        role="admin"
        onAction={handleAction}
      />
    </PanelLayout>
  );
}
