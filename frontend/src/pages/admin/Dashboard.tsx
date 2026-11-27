import React, { useEffect, useMemo, useState } from 'react';
import PanelLayout from '../../components/layout/PanelLayout';
import { Users, Stethoscope, Calendar, Clock, AlertCircle, CheckCircle2, TrendingUp, Activity, Flame, ShieldAlert, ChevronRight, ServerCog, Gauge, Cpu, HardDrive, TimerReset, Layers3 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAppointments } from '../../context/AppointmentContext';
import { format, startOfWeek, addDays, isSameDay } from 'date-fns';
import { clsx } from 'clsx';
import { api } from '../../services/api';

export default function AdminDashboard() {
  const { appointments, getAdminStats, liveCurrentTime } = useAppointments();
  const [systemMonitor, setSystemMonitor] = useState<any>(null);
  const statsData = getAdminStats();

  useEffect(() => {
    let isActive = true;

    const loadMonitor = async () => {
      try {
        const data = await api('/admin/system-monitor');
        if (isActive) setSystemMonitor(data);
      } catch (error) {
        console.error('Failed to load system monitor', error);
      }
    };

    loadMonitor();
    const interval = setInterval(loadMonitor, 15000);
    return () => {
      isActive = false;
      clearInterval(interval);
    };
  }, []);

  const emergencyAppointments = appointments.filter(
    a => (a.priority === 'Emergency' || a.isEmergency) && a.status !== 'Completed' && a.status !== 'Cancelled'
  );

  const pendingRequests = appointments.filter(a => a.status === 'Pending Review');

  const stats = [
    { title: 'Total Registered Patients', value: statsData.totalPatients.toLocaleString(), icon: Users, color: 'text-primary', bg: 'bg-primary/10', trend: '+12%', up: true },
    { title: 'Active Specialists', value: statsData.activeDoctors.toString(), icon: Stethoscope, color: 'text-success-green', bg: 'bg-success-green/10', trend: 'Online', up: true },
    { title: "Today's Consultations", value: statsData.todayAppointments.toString(), icon: Calendar, color: 'text-warning-orange', bg: 'bg-warning-orange/10', trend: '+8%', up: true },
    { title: 'Emergency Triage Queue', value: statsData.emergencyCount.toString(), icon: Flame, color: 'text-error-red', bg: 'bg-error-red/10', trend: 'Live Triage', up: false },
  ];

  // Dynamic real-time week days
  const currentWeekDays = useMemo(() => {
    const start = startOfWeek(new Date(), { weekStartsOn: 1 });
    return Array.from({ length: 7 }).map((_, i) => addDays(start, i));
  }, []);

  const handleDownloadReport = () => {
    const csvContent = "data:text/csv;charset=utf-8,"
      + ["Metric,Value"].join(",") + "\n"
      + [
        `Total Patients,${statsData.totalPatients}`,
        `Active Doctors,${statsData.activeDoctors}`,
        `Today's Appointments,${statsData.todayAppointments}`,
        `Pending Requests,${statsData.pendingRequests}`,
        `Emergency Cases,${statsData.emergencyCount}`,
        `Completed Consultations,${statsData.completedCount}`,
        `Report Generated At,${new Date().toISOString()}`
      ].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `medicare_admin_report_${format(new Date(), 'yyyy-MM-dd')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <PanelLayout role="admin">
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-black text-dark tracking-tight mb-1">Hospital Central Command</h1>
            <p className="text-secondary-text text-sm">
              Live Operations & Real-Time Emergency Scheduling Hub • <strong className="text-dark">{format(liveCurrentTime, 'EEEE, dd MMMM yyyy')}</strong>
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleDownloadReport}
              className="btn-primary text-xs"
            >
              Export Operations Report
            </button>
          </div>
        </div>

        {/* Real-time Emergency Alert Banner */}
        {emergencyAppointments.length > 0 && (
          <div className="card p-5 bg-gradient-to-r from-red-600 via-red-700 to-amber-700 text-white shadow-xl shadow-red-200 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 animate-in slide-in-from-top-3">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0 animate-pulse">
                <Flame className="w-7 h-7 text-white fill-current" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded bg-white text-red-700 text-[10px] font-black uppercase tracking-wider">
                    CRITICAL EMERGENCY TRIAGE
                  </span>
                  <span className="text-xs text-red-100">{emergencyAppointments.length} Active Emergency Patient(s)</span>
                </div>
                <h3 className="text-base font-black text-white mt-1">
                  Highest Priority Case: {emergencyAppointments[0].patientName} → Assigned to {emergencyAppointments[0].doctor} ({emergencyAppointments[0].department})
                </h3>
                <p className="text-xs text-red-100">{emergencyAppointments[0].date} @ {emergencyAppointments[0].time} • "{emergencyAppointments[0].reason}"</p>
              </div>
            </div>
            <Link
              to="/admin/appointments"
              className="px-4 py-2 bg-white text-red-700 font-bold rounded-xl text-xs hover:bg-red-50 transition-all shadow-sm whitespace-nowrap self-end md:self-center"
            >
              Manage Emergency Cases
            </Link>
          </div>
        )}

        {/* Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {stats.map((stat, i) => (
            <div key={i} className="card p-6 space-y-4 hover:border-primary/40 transition-all">
              <div className="flex justify-between items-start">
                <div className={`${stat.bg} p-3 rounded-2xl`}>
                  <stat.icon className={`${stat.color} w-8 h-8`} />
                </div>
                <span className="text-xs font-bold text-success-green flex items-center gap-1">
                  {stat.trend}
                </span>
              </div>
              <div>
                <p className="text-3xl font-black text-dark">{stat.value}</p>
                <p className="text-xs text-secondary-text font-medium mt-0.5">{stat.title}</p>
              </div>
            </div>
          ))}
        </div>

        {systemMonitor && (
          <div className="card p-6 space-y-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <ServerCog className="w-5 h-5 text-primary" />
                  <h2 className="text-xl font-bold text-dark">System Monitor</h2>
                </div>
                <p className="text-xs text-secondary-text mt-1">Live hospital runtime: processes, queues, resources, and system health</p>
              </div>
              <span className={clsx(
                'px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-[0.16em]',
                systemMonitor.systemStatus.level === 'Healthy' ? 'bg-success-green/10 text-success-green' :
                systemMonitor.systemStatus.level === 'Warning' ? 'bg-warning-orange/10 text-warning-orange' :
                'bg-error-red/10 text-error-red'
              )}>
                {systemMonitor.systemStatus.level}
              </span>
            </div>

            <div className="grid lg:grid-cols-4 gap-4">
              <div className="rounded-2xl bg-primary/5 p-4 border border-primary/10">
                <div className="flex items-center gap-2 text-primary text-xs font-bold uppercase tracking-wide"><Cpu className="w-4 h-4" /> Processes</div>
                <div className="mt-3 text-2xl font-black text-dark">{systemMonitor.processes.length}</div>
                <p className="text-[11px] text-secondary-text">Active runtime tasks</p>
              </div>

              <div className="rounded-2xl bg-warning-orange/10 p-4 border border-warning-orange/20">
                <div className="flex items-center gap-2 text-warning-orange text-xs font-bold uppercase tracking-wide"><Gauge className="w-4 h-4" /> Queue Load</div>
                <div className="mt-3 text-2xl font-black text-dark">{systemMonitor.resources.queue.pendingRequests}</div>
                <p className="text-[11px] text-secondary-text">Pending reviews</p>
              </div>

              <div className="rounded-2xl bg-success-green/10 p-4 border border-success-green/20">
                <div className="flex items-center gap-2 text-success-green text-xs font-bold uppercase tracking-wide"><HardDrive className="w-4 h-4" /> Resources</div>
                <div className="mt-3 text-2xl font-black text-dark">{systemMonitor.resources.doctors.free}</div>
                <p className="text-[11px] text-secondary-text">Specialists free</p>
              </div>

              <div className="rounded-2xl bg-red-50 p-4 border border-red-200">
                <div className="flex items-center gap-2 text-red-600 text-xs font-bold uppercase tracking-wide"><TimerReset className="w-4 h-4" /> Status</div>
                <div className="mt-3 text-sm font-black text-dark">{systemMonitor.systemStatus.message}</div>
              </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-5">
              <div className="rounded-2xl border border-border-gray bg-gray-50 p-4">
                <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wide text-dark mb-3"><Layers3 className="w-4 h-4 text-primary" /> Processes</div>
                <div className="space-y-2">
                  {systemMonitor.processes.map((process: any) => (
                    <div key={process.id} className="flex items-center justify-between gap-3 rounded-xl bg-white p-3 border border-border-gray">
                      <div>
                        <p className="text-xs font-bold text-dark">{process.name}</p>
                        <p className="text-[10px] text-secondary-text">{process.detail}</p>
                      </div>
                      <div className="text-right">
                        <span className={clsx(
                          'inline-block px-2 py-1 rounded-full text-[9px] font-black uppercase',
                          process.state === 'Running' ? 'bg-success-green/10 text-success-green' :
                          process.state === 'Waiting' ? 'bg-warning-orange/10 text-warning-orange' :
                          process.state === 'Blocked' ? 'bg-error-red/10 text-error-red' : 'bg-primary/10 text-primary'
                        )}>{process.state}</span>
                        <p className="text-xs font-black text-dark mt-1">{process.count}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-border-gray bg-gray-50 p-4">
                <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wide text-dark mb-3"><Activity className="w-4 h-4 text-primary" /> Queues & Resources</div>
                <div className="space-y-3">
                  <div className="rounded-xl bg-white p-3 border border-border-gray">
                    <p className="text-[10px] uppercase tracking-wide text-secondary-text font-bold">Priority queue</p>
                    {systemMonitor.priorityQueue.map((item: any) => (
                      <div key={item.id} className="mt-2 flex justify-between gap-3 text-xs">
                        <span className="font-bold text-dark">{item.patient}</span>
                        <span className="text-secondary-text">{item.priority}</span>
                        <span className="font-mono text-primary">{item.score}</span>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-xl bg-white p-3 border border-border-gray">
                    <p className="text-[10px] uppercase tracking-wide text-secondary-text font-bold">FCFS backlog</p>
                    {systemMonitor.fcfsQueue.map((item: any) => (
                      <div key={item.id} className="mt-2 flex justify-between gap-3 text-xs">
                        <span className="font-bold text-dark">{item.patient}</span>
                        <span className="text-secondary-text">{item.priority}</span>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-xl bg-white p-3 border border-border-gray text-xs space-y-2">
                    <div className="flex justify-between"><span className="text-secondary-text">Doctors</span><span className="font-bold text-dark">{systemMonitor.resources.doctors.active}/{systemMonitor.resources.doctors.total}</span></div>
                    <div className="flex justify-between"><span className="text-secondary-text">Beds</span><span className="font-bold text-dark">{systemMonitor.resources.beds.free} free</span></div>
                    <div className="flex justify-between"><span className="text-secondary-text">Equipment</span><span className="font-bold text-dark">{systemMonitor.resources.equipment.available} available</span></div>
                    <div className="flex justify-between"><span className="text-secondary-text">Memory</span><span className="font-bold text-dark">{systemMonitor.memory.usedPercent}% used</span></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            {/* Live Requests / Priority Queue Table */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-dark">Live Priority Triage & Requests</h2>
                  <p className="text-xs text-secondary-text">Incoming appointments dynamically sorted by priority score</p>
                </div>
                <Link to="/admin/requests" className="text-primary text-xs font-bold hover:underline">
                  View All ({pendingRequests.length} Pending) →
                </Link>
              </div>

              <div className="card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-medical-cyan-light border-b border-border-gray">
                      <tr>
                        <th className="px-6 py-4 text-xs font-black text-dark uppercase tracking-wider">Patient</th>
                        <th className="px-6 py-4 text-xs font-black text-dark uppercase tracking-wider">Doctor & Dept</th>
                        <th className="px-6 py-4 text-xs font-black text-dark uppercase tracking-wider">Date / Time</th>
                        <th className="px-6 py-4 text-xs font-black text-dark uppercase tracking-wider">Priority</th>
                        <th className="px-6 py-4 text-xs font-black text-dark uppercase tracking-wider">Status</th>
                        <th className="px-6 py-4 text-xs font-black text-dark uppercase tracking-wider text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-gray">
                      {appointments.slice(0, 5).map((row) => {
                        const isEmergency = row.priority === 'Emergency' || row.isEmergency;
                        return (
                          <tr key={row.id} className={clsx("hover:bg-medical-cyan-light/60 transition-colors", isEmergency && "bg-red-50/40")}>
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3">
                                <div className={clsx(
                                  "w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs",
                                  isEmergency ? "bg-red-500 text-white" : "bg-primary/10 text-primary"
                                )}>
                                  {row.patientName.charAt(0)}
                                </div>
                                <div>
                                  <span className="text-sm font-bold text-dark block">{row.patientName}</span>
                                  <span className="text-[10px] text-secondary-text">{row.id}</span>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <p className="text-sm font-bold text-dark">{row.doctor}</p>
                              <p className="text-xs text-secondary-text">{row.department}</p>
                            </td>
                            <td className="px-6 py-4 text-xs">
                              <p className="font-bold text-dark">{row.date}</p>
                              <p className="text-secondary-text">{row.time}</p>
                            </td>
                            <td className="px-6 py-4">
                              <span className={clsx(
                                "text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full",
                                isEmergency ? "bg-red-600 text-white" :
                                row.priority === 'High' ? "bg-warning-orange text-white" :
                                "bg-primary text-white"
                              )}>
                                {row.priority}
                              </span>
                            </td>
                            <td className="px-6 py-4">
                              <span className={clsx(
                                "text-[10px] font-black uppercase px-2 py-0.5 rounded border",
                                row.status === 'Confirmed' ? "bg-success-green/10 text-success-green border-success-green/20" :
                                row.status === 'Completed' ? "bg-blue-50 text-blue-600 border-blue-200" :
                                "bg-warning-orange/10 text-warning-orange border-warning-orange/20"
                              )}>
                                {row.status}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-right">
                              <Link to="/admin/appointments" className="text-primary hover:underline text-xs font-bold">
                                Details
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Real-time Dynamic Weekly Hospital Load Calendar */}
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-dark flex items-center gap-2">
                <Calendar className="w-5 h-5 text-primary" /> Live Weekly Appointment Distribution
              </h2>
              <div className="card p-6">
                <div className="grid grid-cols-7 gap-2.5">
                  {currentWeekDays.map((day) => {
                    const isCurrentToday = isSameDay(day, new Date());
                    const dayStr = format(day, 'yyyy-MM-dd');
                    const dayApps = appointments.filter(a => a.date === dayStr && a.status !== 'Cancelled');
                    const dayEmergency = dayApps.filter(a => a.priority === 'Emergency' || a.isEmergency).length;

                    return (
                      <div
                        key={day.toISOString()}
                        className={clsx(
                          "flex flex-col items-center gap-2 p-3 rounded-2xl border transition-all text-center",
                          isCurrentToday
                            ? "bg-primary/5 border-primary shadow-xs ring-2 ring-primary/20"
                            : "bg-gray-50 border-border-gray hover:border-primary/40"
                        )}
                      >
                        <span className={clsx("text-[10px] font-black uppercase tracking-widest", isCurrentToday ? "text-primary" : "text-secondary-text")}>
                          {format(day, 'EEE')}
                        </span>
                        <span className="text-lg font-black text-dark">{format(day, 'dd')}</span>
                        <span className="text-[10px] font-bold text-secondary-text">
                          {dayApps.length} Appts
                        </span>
                        {dayEmergency > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-red-500 text-white text-[8px] font-black uppercase">
                            {dayEmergency} EMG
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* System Telemetry & Quick Management */}
          <div className="space-y-6">
            <h2 className="text-xl font-bold text-dark">Live System Telemetry</h2>
            
            <div className="card p-6 space-y-6">
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-dark">Specialist Slot Capacity</span>
                  <span className="text-primary font-mono">82%</span>
                </div>
                <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div className="h-full bg-primary rounded-full w-[82%]"></div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-dark">Emergency Response Readiness</span>
                  <span className="text-success-green font-mono">100% (Instant Auto-Schedule)</span>
                </div>
                <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div className="h-full bg-success-green rounded-full w-[100%]"></div>
                </div>
              </div>

              <div className="pt-4 border-t border-border-gray flex items-center gap-3">
                <div className="bg-medical-cyan p-2.5 rounded-xl">
                  <Activity className="text-primary w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-dark">Triage Engine Status</p>
                  <p className="text-[10px] text-success-green font-bold">Operational • Real-Time Broadcast Active</p>
                </div>
              </div>
            </div>

            <div className="card p-6 space-y-3">
              <h3 className="font-bold text-dark text-sm mb-1">Administrative Navigation</h3>
              <Link
                to="/admin/requests"
                className="p-3 rounded-xl bg-gray-50 hover:bg-medical-cyan-light border border-border-gray flex items-center justify-between text-xs font-bold text-dark transition-all block"
              >
                <span>Pending Requests Triage ({pendingRequests.length})</span>
                <ChevronRight className="w-4 h-4 text-secondary-text" />
              </Link>
              <Link
                to="/admin/appointments"
                className="p-3 rounded-xl bg-gray-50 hover:bg-medical-cyan-light border border-border-gray flex items-center justify-between text-xs font-bold text-dark transition-all block"
              >
                <span>All Hospital Appointments Database</span>
                <ChevronRight className="w-4 h-4 text-secondary-text" />
              </Link>
              <Link
                to="/admin/doctors"
                className="p-3 rounded-xl bg-gray-50 hover:bg-medical-cyan-light border border-border-gray flex items-center justify-between text-xs font-bold text-dark transition-all block"
              >
                <span>Doctor Rosters & Availability</span>
                <ChevronRight className="w-4 h-4 text-secondary-text" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </PanelLayout>
  );
}
