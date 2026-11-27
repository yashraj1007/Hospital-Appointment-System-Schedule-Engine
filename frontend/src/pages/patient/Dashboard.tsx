import React, { useMemo } from 'react';
import PanelLayout from '../../components/layout/PanelLayout';
import { Calendar, ClipboardList, CheckCircle, Bell, ChevronRight, User, Clock, Flame, ShieldAlert, Ban } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useAppointments } from '../../context/AppointmentContext';
import { format, startOfWeek, addDays, isSameDay, isBefore, startOfDay } from 'date-fns';
import { clsx } from 'clsx';

export default function PatientDashboard() {
  const { user } = useAuth();
  const { getPatientAppointments, liveCurrentTime } = useAppointments();

  const patientAppointments = getPatientAppointments(user?.id, user?.name);

  // Dynamic metrics from actual state
  const upcomingApps = patientAppointments.filter(a => a.status === 'Confirmed');
  const pendingApps = patientAppointments.filter(a => a.status === 'Pending Review');
  const completedApps = patientAppointments.filter(a => a.status === 'Completed');
  const emergencyApps = patientAppointments.filter(a => (a.priority === 'Emergency' || a.isEmergency) && a.status !== 'Completed' && a.status !== 'Cancelled');

  const nextAppointment = upcomingApps[0] || pendingApps[0];

  const stats = [
    { title: 'Upcoming Appointments', value: upcomingApps.length.toString(), icon: Calendar, color: 'text-primary', bg: 'bg-primary/10' },
    { title: 'Pending Review', value: pendingApps.length.toString(), icon: ClipboardList, color: 'text-warning-orange', bg: 'bg-warning-orange/10' },
    { title: 'Emergency Triage Active', value: emergencyApps.length.toString(), icon: Flame, color: 'text-error-red', bg: 'bg-error-red/10' },
    { title: 'Completed Consultations', value: completedApps.length.toString(), icon: CheckCircle, color: 'text-success-green', bg: 'bg-success-green/10' },
  ];

  // Recompute week days whenever the live clock ticks past midnight so the
  // schedule always reflects the real current day — never stale.
  const todayStart = useMemo(() => startOfDay(liveCurrentTime), [liveCurrentTime.toDateString()]);

  // Dynamic real-time week days (Mon–Sun of current week)
  const currentWeekDays = useMemo(() => {
    const start = startOfWeek(todayStart, { weekStartsOn: 1 }); // Monday
    return Array.from({ length: 7 }).map((_, i) => addDays(start, i));
  }, [todayStart]);

  return (
    <PanelLayout role="patient">
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-black text-dark mb-1">Welcome Back, {user?.name || 'Patient'}!</h1>
            <p className="text-secondary-text text-sm">
              Today is <strong className="text-dark">{format(liveCurrentTime, 'EEEE, dd MMMM yyyy')}</strong>. Here is your health schedule.
            </p>
          </div>
          <Link
            to="/patient/book-appointment"
            className="btn-primary flex items-center gap-2"
          >
            <Calendar className="w-4 h-4" /> Book Appointment
          </Link>
        </div>

        {/* Emergency Alert Banner if user has an active emergency appointment */}
        {emergencyApps.length > 0 && (
          <div className="card p-5 bg-red-50 border-2 border-red-300 flex items-center justify-between gap-4 animate-in slide-in-from-top-2">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-500 text-white flex items-center justify-center shrink-0 animate-pulse">
                <Flame className="w-5 h-5 fill-current" />
              </div>
              <div>
                <h3 className="text-sm font-black text-red-900 uppercase">Emergency Appointment Active</h3>
                <p className="text-xs text-red-700">
                  {emergencyApps[0].patientName} is scheduled with {emergencyApps[0].doctor} on {emergencyApps[0].date} @ {emergencyApps[0].time}.
                </p>
              </div>
            </div>
            <Link
              to="/patient/appointments"
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl transition-all shadow-sm"
            >
              View Triage Details
            </Link>
          </div>
        )}

        {/* Dynamic Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {stats.map((stat, i) => (
            <div key={i} className="card p-6 flex items-center gap-4 hover:border-primary/30 transition-all">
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
          <div className="lg:col-span-2 space-y-8">
            {/* Real-time Dynamic Weekly Schedule */}
            <div className="card p-6 sm:p-8">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
                <div>
                  <h2 className="text-lg font-bold text-dark flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-primary" /> Live Weekly Schedule ({format(currentWeekDays[0], 'MMM dd')} - {format(currentWeekDays[6], 'MMM dd')})
                  </h2>
                  <p className="text-xs text-secondary-text mt-0.5">Real-time calendar view of available consultation slots.</p>
                </div>
                <div className="flex flex-wrap gap-3 text-[10px] font-black uppercase tracking-wider text-secondary-text">
                  <span className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-green-500"></div> Open Slots
                  </span>
                  <span className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-primary"></div> My Consultation
                  </span>
                  <span className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-gray-400"></div> Unavailable
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-2 sm:gap-3">
                {currentWeekDays.map((day) => {
                  const isCurrentToday = isSameDay(day, todayStart);
                  const isPastDay = isBefore(day, todayStart);
                  const dayStr = format(day, 'yyyy-MM-dd');
                  const dayApps = patientAppointments.filter(a => a.date === dayStr);

                  return (
                    <div
                      key={day.toISOString()}
                      className={clsx(
                        "p-2.5 sm:p-3 rounded-2xl border text-center transition-all flex flex-col items-center justify-between min-h-[110px]",
                        isCurrentToday
                          ? "bg-primary/5 border-primary ring-2 ring-primary/20 shadow-xs"
                          : isPastDay
                            ? "bg-gray-100/70 border-border-gray/70 opacity-75"
                            : "bg-gray-50/70 border-border-gray hover:border-primary/40"
                      )}
                    >
                      <div>
                        <p className={clsx("text-[10px] font-black uppercase tracking-wider", isCurrentToday ? "text-primary" : "text-secondary-text")}>
                          {format(day, 'EEE')}
                        </p>
                        <p className={clsx("text-base font-black", isPastDay ? "text-secondary-text" : "text-dark")}>{format(day, 'dd')}</p>
                      </div>

                      <div className="w-full mt-2 space-y-1">
                        {dayApps.length > 0 ? (
                          <div className={clsx(
                            "py-1 px-1 rounded-lg text-[9px] font-black uppercase truncate",
                            dayApps[0].priority === 'Emergency' ? "bg-red-500 text-white" : "bg-primary text-white"
                          )}>
                            {dayApps[0].time}
                          </div>
                        ) : isPastDay ? (
                          <div className="py-1 px-1 rounded-lg text-[9px] font-bold bg-gray-200/80 text-gray-500 border border-gray-300/80 flex items-center justify-center gap-1">
                            <Ban className="w-2.5 h-2.5 hidden sm:inline shrink-0" />
                            <span className="truncate">Unavailable</span>
                          </div>
                        ) : (
                          <div className="py-1 px-1 rounded-lg text-[9px] font-bold bg-green-50 text-green-700 border border-green-200">
                            Available
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Next Scheduled Appointment */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-dark">Upcoming Consultation</h2>
                <Link to="/patient/appointments" className="text-primary text-xs font-bold hover:underline">
                  View All Appointments →
                </Link>
              </div>

              {nextAppointment ? (
                <div className={clsx(
                  "card p-6 border-l-4 transition-all",
                  nextAppointment.priority === 'Emergency' ? "border-l-red-500 bg-red-50/20" : "border-l-primary"
                )}>
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-2xl bg-medical-cyan border border-border-gray flex flex-col items-center justify-center font-black text-primary shrink-0">
                        <span className="text-[10px] uppercase opacity-75">{format(new Date(nextAppointment.date), 'MMM')}</span>
                        <span className="text-2xl">{format(new Date(nextAppointment.date), 'dd')}</span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-dark text-lg">{nextAppointment.doctor}</h3>
                          <span className={clsx(
                            "px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase",
                            nextAppointment.priority === 'Emergency' ? "bg-red-500 text-white" : "bg-primary text-white"
                          )}>
                            {nextAppointment.priority}
                          </span>
                        </div>
                        <p className="text-primary text-xs font-semibold">{nextAppointment.department}</p>
                        <div className="flex items-center gap-4 mt-2">
                          <span className="flex items-center gap-1 text-xs text-secondary-text">
                            <Clock className="w-3.5 h-3.5 text-primary" /> {nextAppointment.time}
                          </span>
                          <span className="flex items-center gap-1 text-xs text-secondary-text">
                            <Calendar className="w-3.5 h-3.5 text-primary" /> {nextAppointment.date}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2 w-full md:w-auto">
                      <span className={clsx(
                        "px-4 py-1 text-xs font-bold rounded-full text-center border",
                        nextAppointment.status === 'Confirmed' ? "bg-success-green/10 text-success-green border-success-green/20" : "bg-warning-orange/10 text-warning-orange border-warning-orange/20"
                      )}>
                        {nextAppointment.status}
                      </span>
                      <Link to="/patient/appointments" className="btn-secondary h-[36px] text-xs px-4 flex items-center justify-center">
                        View Details
                      </Link>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="card p-8 text-center space-y-3">
                  <Calendar className="w-10 h-10 text-primary mx-auto" />
                  <p className="text-sm font-bold text-dark">No upcoming appointments</p>
                  <p className="text-xs text-secondary-text">Schedule a consultation with our hospital specialists anytime.</p>
                  <Link to="/patient/book-appointment" className="btn-primary inline-block text-xs">
                    Book Now
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Quick Actions & System Info */}
          <div className="space-y-6">
            <h2 className="text-xl font-bold text-dark">Quick Hospital Actions</h2>
            <div className="card p-6 space-y-3">
              <Link
                to="/patient/book-appointment"
                className="p-3.5 rounded-xl bg-primary/5 hover:bg-primary/10 border border-primary/20 flex items-center gap-3 transition-all text-left block"
              >
                <div className="bg-primary text-white p-2 rounded-lg">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-dark">Book Specialist</p>
                  <p className="text-[10px] text-secondary-text">Cardiology, Pediatrics, Ortho & more</p>
                </div>
              </Link>

              <Link
                to="/patient/book-appointment"
                className="p-3.5 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 flex items-center gap-3 transition-all text-left block"
              >
                <div className="bg-red-600 text-white p-2 rounded-lg animate-pulse">
                  <Flame className="w-5 h-5 fill-current" />
                </div>
                <div>
                  <p className="text-xs font-bold text-red-900">Emergency Triage</p>
                  <p className="text-[10px] text-red-600">Immediate direct auto-scheduling</p>
                </div>
              </Link>

              <Link
                to="/patient/appointments"
                className="p-3.5 rounded-xl bg-gray-50 hover:bg-gray-100 border border-border-gray flex items-center gap-3 transition-all text-left block"
              >
                <div className="bg-gray-200 text-dark p-2 rounded-lg">
                  <ClipboardList className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-dark">Past Consultations</p>
                  <p className="text-[10px] text-secondary-text">View history and prescriptions</p>
                </div>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </PanelLayout>
  );
}
