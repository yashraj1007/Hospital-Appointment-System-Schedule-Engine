import React from 'react';
import PanelLayout from '../../components/layout/PanelLayout';
import { Calendar, Users, CheckCircle, Clock, ChevronRight, User, AlertCircle, FileText, Flame, ShieldAlert, Phone } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAppointments } from '../../context/AppointmentContext';
import { clsx } from 'clsx';
import { format, isToday, parseISO } from 'date-fns';
import { Link } from 'react-router-dom';

export default function DoctorDashboard() {
  const { user } = useAuth();
  const { getDoctorAppointments, getDoctorTodayStats, updateStatus, liveCurrentTime } = useAppointments();

  const doctorAppointments = getDoctorAppointments(user?.doctorId, user?.name);
  const statsData = getDoctorTodayStats(user?.doctorId, user?.name);

  // Today's appointments
  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const todayAppointments = doctorAppointments.filter(a => a.date === todayStr && a.status !== 'Cancelled');

  const emergencyAppointments = doctorAppointments.filter(
    a => (a.priority === 'Emergency' || a.isEmergency) && a.status !== 'Completed' && a.status !== 'Cancelled'
  );

  const stats = [
    { title: "Today's Consultations", value: statsData.todayCount.toString(), icon: Calendar, color: 'text-primary', bg: 'bg-primary/10' },
    { title: 'Emergency Triage Cases', value: statsData.emergencyCount.toString(), icon: Flame, color: 'text-error-red', bg: 'bg-error-red/10' },
    { title: 'Pending Review', value: statsData.pendingCount.toString(), icon: AlertCircle, color: 'text-warning-orange', bg: 'bg-warning-orange/10' },
    { title: 'Completed Consultations', value: statsData.completedCount.toString(), icon: CheckCircle, color: 'text-success-green', bg: 'bg-success-green/10' },
  ];

  const handleMarkComplete = (id: string) => {
    updateStatus(id, 'Completed', 'Consultation successfully concluded by doctor.');
  };

  const handleConfirm = (id: string) => {
    updateStatus(id, 'Confirmed', 'Approved by doctor.');
  };

  return (
    <PanelLayout role="doctor">
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-black text-dark tracking-tight">Dr. Schedule: {user?.name}</h1>
              <span className="px-3 py-0.5 rounded-full text-xs font-black uppercase bg-primary/10 text-primary">
                {user?.specialty || 'Specialist'}
              </span>
            </div>
            <p className="text-secondary-text text-sm mt-1">
              Live System Time: <strong className="text-dark">{format(liveCurrentTime, 'EEEE, dd MMMM yyyy • hh:mm:ss a')}</strong>
            </p>
          </div>

          <Link
            to="/doctor/appointments"
            className="btn-primary text-xs flex items-center gap-2"
          >
            <Calendar className="w-4 h-4" /> View Full Schedule
          </Link>
        </div>

        {/* Emergency Alert Banner if Emergency patient is booked */}
        {emergencyAppointments.length > 0 && (
          <div className="card p-5 bg-gradient-to-r from-red-600 to-red-700 text-white shadow-xl shadow-red-200 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 animate-in slide-in-from-top-3">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0 animate-pulse">
                <Flame className="w-7 h-7 text-white fill-current" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-white text-red-700 text-[10px] font-black uppercase tracking-wider">
                    CRITICAL EMERGENCY
                  </span>
                  <span className="text-xs text-red-100">{emergencyAppointments.length} Case(s) Auto-Scheduled</span>
                </div>
                <h3 className="text-lg font-black text-white mt-0.5">
                  {emergencyAppointments[0].patientName} — {emergencyAppointments[0].time} ({emergencyAppointments[0].date})
                </h3>
                <p className="text-xs text-red-100 line-clamp-1">"{emergencyAppointments[0].reason}"</p>
              </div>
            </div>
            <div className="flex gap-2 w-full md:w-auto">
              <button
                onClick={() => handleMarkComplete(emergencyAppointments[0].id)}
                className="px-4 py-2 bg-white text-red-700 font-bold rounded-xl text-xs hover:bg-red-50 transition-all shadow-sm"
              >
                Mark Attended
              </button>
              <Link
                to="/doctor/appointments"
                className="px-4 py-2 bg-red-800 hover:bg-red-900 text-white font-bold rounded-xl text-xs transition-all text-center"
              >
                View Emergency Queue
              </Link>
            </div>
          </div>
        )}

        {/* Dynamic Doctor Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {stats.map((stat, i) => (
            <div key={i} className="card p-6 flex items-center gap-4 hover:border-primary/40 transition-all">
              <div className={`${stat.bg} p-3 rounded-2xl`}>
                <stat.icon className={`${stat.color} w-8 h-8`} />
              </div>
              <div>
                <p className="text-2xl font-black text-dark">{stat.value}</p>
                <p className="text-xs text-secondary-text font-medium">{stat.title}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Today's Schedule & Priority Queue */}
          <div className="lg:col-span-2 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-dark flex items-center gap-2">
                  <Clock className="w-5 h-5 text-primary" /> Today's Triage & Consultation Queue
                </h2>
                <p className="text-xs text-secondary-text">Prioritized automatically by Emergency & Urgency Score</p>
              </div>
              <span className="text-xs font-bold text-primary font-mono">{todayAppointments.length} Patients Today</span>
            </div>

            <div className="space-y-4">
              {todayAppointments.length === 0 ? (
                <div className="card p-12 text-center space-y-3">
                  <CheckCircle className="w-12 h-12 text-success-green mx-auto" />
                  <h3 className="text-lg font-bold text-dark">No appointments scheduled for today</h3>
                  <p className="text-secondary-text text-xs">All scheduled consultations for today are clear. Check upcoming schedule.</p>
                </div>
              ) : (
                todayAppointments.map((app) => {
                  const isEmergency = app.priority === 'Emergency' || app.isEmergency;
                  return (
                    <div
                      key={app.id}
                      className={clsx(
                        "card p-6 group transition-all",
                        isEmergency
                          ? "border-2 border-red-500 bg-red-50/30 shadow-md ring-2 ring-red-200"
                          : app.priority === 'High'
                            ? "border-warning-orange/50 bg-amber-50/20"
                            : "hover:border-primary"
                      )}
                    >
                      <div className="flex flex-col md:flex-row justify-between gap-6">
                        <div className="flex gap-4">
                          <div className="relative">
                            <div className={clsx(
                              "w-16 h-16 rounded-2xl flex flex-col items-center justify-center font-black border",
                              isEmergency
                                ? "bg-red-500 text-white border-red-600 animate-pulse"
                                : "bg-medical-cyan-light text-primary border-border-gray"
                            )}>
                              <span className="text-[10px] uppercase font-bold opacity-80">Slot</span>
                              <span className="text-xs">{app.time}</span>
                            </div>
                          </div>
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-bold text-dark text-lg">{app.patientName}</h3>
                              <span className={clsx(
                                "text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full",
                                isEmergency ? "bg-red-600 text-white" :
                                app.priority === 'High' ? "bg-warning-orange text-white" :
                                "bg-primary text-white"
                              )}>
                                {app.priority} Priority
                              </span>
                              <span className={clsx(
                                "text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border",
                                app.status === 'Confirmed' ? "bg-success-green/10 text-success-green border-success-green/20" :
                                app.status === 'Completed' ? "bg-blue-50 text-blue-600 border-blue-200" :
                                "bg-warning-orange/10 text-warning-orange border-warning-orange/20"
                              )}>
                                {app.status}
                              </span>
                            </div>

                            <p className="text-xs text-secondary-text flex items-center gap-2">
                              <Phone className="w-3.5 h-3.5 text-primary" /> {app.phone} • Age: {app.age || 28} ({app.gender || 'Male'})
                            </p>

                            {app.reason && (
                              <p className="text-xs text-dark/80 italic pt-1 line-clamp-2">
                                Reason: "{app.reason}"
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 w-full md:w-auto self-end md:self-center">
                          {app.status === 'Pending Review' && (
                            <button
                              onClick={() => handleConfirm(app.id)}
                              className="px-4 py-2 bg-success-green text-white rounded-xl text-xs font-bold hover:bg-green-700 transition-all"
                            >
                              Approve
                            </button>
                          )}
                          {app.status === 'Confirmed' && (
                            <button
                              onClick={() => handleMarkComplete(app.id)}
                              className="btn-primary h-[38px] px-4 text-xs flex-1 md:flex-none"
                            >
                              Mark Completed
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Quick Doctor Tools & Emergency Protocol */}
          <div className="space-y-6">
            <h2 className="text-xl font-bold text-dark">Priority Protocol</h2>
            
            <div className="card p-6 bg-gradient-to-br from-primary/10 to-medical-cyan-light border border-primary/20 space-y-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-primary" />
                <h3 className="font-bold text-dark text-sm">Emergency Auto-Scheduling Active</h3>
              </div>
              <p className="text-xs text-secondary-text leading-relaxed">
                When patients book under Emergency priority, the system engine immediately secures and confirms the slot for you, notifying both your dashboard and hospital admin in real-time.
              </p>
              <div className="p-3 bg-white rounded-xl border border-border-gray text-[11px] space-y-1.5 font-medium text-dark">
                <div className="flex justify-between">
                  <span className="text-red-600 font-bold">1. Emergency:</span>
                  <span>Direct auto-confirm (Score 100k)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-warning-orange font-bold">2. High:</span>
                  <span>Urgent Review (Score 50k)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-primary font-bold">3. Normal / Routine:</span>
                  <span>Standard Queue (Score 20k/10k)</span>
                </div>
              </div>
            </div>

            <div className="card p-6 space-y-3">
              <h3 className="font-bold text-dark text-sm mb-2">Doctor Quick Actions</h3>
              <Link
                to="/doctor/appointments"
                className="p-3 rounded-xl bg-gray-50 hover:bg-medical-cyan-light border border-border-gray flex items-center justify-between text-xs font-bold text-dark transition-all block"
              >
                <span>View Full Patient Appointments</span>
                <ChevronRight className="w-4 h-4 text-secondary-text" />
              </Link>
              <Link
                to="/doctor/patients"
                className="p-3 rounded-xl bg-gray-50 hover:bg-medical-cyan-light border border-border-gray flex items-center justify-between text-xs font-bold text-dark transition-all block"
              >
                <span>Assigned Patients Registry</span>
                <ChevronRight className="w-4 h-4 text-secondary-text" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </PanelLayout>
  );
}
