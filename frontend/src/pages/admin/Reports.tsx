import React, { useEffect, useMemo, useState } from 'react';
import PanelLayout from '../../components/layout/PanelLayout';
import { Users, Calendar, Activity, Download, CheckCircle2, AlertTriangle } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { useAppointments } from '../../context/AppointmentContext';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import type { UserAccount } from '../../types';

interface AuditEntry {
  seq: number;
  ts: string;
  actor: string;
  action: string;
  entity: string;
  entityId: string;
}

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

function formatActionLabel(entry: AuditEntry): string {
  const actionText = entry.action.replace(/_/g, ' ').toLowerCase();
  return `${actionText.charAt(0).toUpperCase()}${actionText.slice(1)} (${entry.entity} #${entry.entityId})`;
}

export default function AdminReports() {
  const { appointments } = useAppointments();
  const { doctorsList } = useAuth();
  const [patients, setPatients] = useState<UserAccount[]>([]);
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([]);
  const [rangeDays, setRangeDays] = useState<7 | 30>(7);
  const [showAllLogs, setShowAllLogs] = useState(false);

  useEffect(() => {
    Promise.all([
      api<{ patients: UserAccount[] }>('/admin/patients'),
      api<{ entries: AuditEntry[] }>('/admin/audit-log?limit=20'),
    ])
      .then(([pRes, logRes]) => {
        setPatients(pRes.patients || []);
        setAuditEntries(logRes.entries || []);
      })
      .catch(console.error);
  }, []);

  const metrics = useMemo(() => {
    const total = appointments.length;
    const confirmed = appointments.filter(a => a.status === 'Confirmed').length;
    const pending = appointments.filter(a => a.status === 'Pending Review').length;
    const completed = appointments.filter(a => a.status === 'Completed').length;
    const cancelled = appointments.filter(a => a.status === 'Cancelled').length;
    const emergency = appointments.filter(a => a.priority === 'Emergency' || a.isEmergency).length;
    const high = appointments.filter(a => a.priority === 'High').length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    return [
      {
        name: 'Total Appointments',
        value: total.toLocaleString(),
        subtitle: `${confirmed} Confirmed • ${pending} Pending`,
        icon: Calendar,
      },
      {
        name: 'Registered Patients',
        value: patients.length.toLocaleString(),
        subtitle: `${doctorsList.length} Active Doctors`,
        icon: Users,
      },
      {
        name: 'Completed Visits',
        value: completed.toLocaleString(),
        subtitle: `${completionRate}% completion rate`,
        icon: CheckCircle2,
      },
      {
        name: 'Emergency Cases',
        value: emergency.toLocaleString(),
        subtitle: `${high} High Priority • ${cancelled} Cancelled`,
        icon: AlertTriangle,
      },
    ];
  }, [appointments, patients.length, doctorsList.length]);

  const chartData = useMemo(() => {
    const countsByDate = new Map<string, number>();
    for (const app of appointments) {
      if (!app.date) continue;
      countsByDate.set(app.date, (countsByDate.get(app.date) || 0) + 1);
    }

    const days: { date: string; name: string; appointments: number }[] = [];
    const today = new Date();
    for (let i = rangeDays - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const label =
        rangeDays === 7
          ? d.toLocaleDateString('en-US', { weekday: 'short' })
          : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      days.push({
        date: iso,
        name: label,
        appointments: countsByDate.get(iso) || 0,
      });
    }
    return days;
  }, [appointments, rangeDays]);

  const departmentStats = useMemo(() => {
    const counts = new Map<string, number>();
    for (const app of appointments) {
      const dept = app.department || 'General';
      counts.set(dept, (counts.get(dept) || 0) + 1);
    }
    const opacities = ['bg-primary', 'bg-primary/80', 'bg-primary/65', 'bg-primary/50', 'bg-primary/35'];
    const sorted = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
    const maxCount = sorted[0]?.[1] || 1;
    return sorted.map(([name, count], idx) => ({
      name,
      count,
      widthPct: Math.round((count / maxCount) * 100),
      color: opacities[idx % opacities.length],
    }));
  }, [appointments]);

  const visibleLogs = showAllLogs ? auditEntries : auditEntries.slice(0, 5);

  const handleExport = () => {
    const escapeCsv = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const lines = [
      'Section,Metric,Value,Details',
      ...metrics.map(m => ['Summary', m.name, m.value, m.subtitle].map(escapeCsv).join(',')),
      ...departmentStats.map(d => ['Department', d.name, d.count, 'appointments'].map(escapeCsv).join(',')),
      ...chartData.map(c => [`Last ${rangeDays} Days`, c.date, c.appointments, 'appointments'].map(escapeCsv).join(',')),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'medicare_system_report.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <PanelLayout role="admin">
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-dark mb-1">System Reports & Analytics</h1>
            <p className="text-sm text-secondary-text">Live metrics computed from hospital appointment, patient, and audit records.</p>
          </div>
          <button
            onClick={handleExport}
            className="btn-secondary flex items-center gap-2 self-start"
          >
            <Download className="w-4 h-4" /> Export Data
          </button>
        </div>

        {/* Stats Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {metrics.map((stat) => (
            <div key={stat.name} className="card p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="bg-medical-cyan p-3 rounded-2xl">
                  <stat.icon className="w-6 h-6 text-primary" />
                </div>
                <Activity className="w-4 h-4 text-secondary-text/50" />
              </div>
              <h3 className="text-secondary-text text-xs font-bold uppercase tracking-wider mb-1">{stat.name}</h3>
              <p className="text-2xl font-black text-dark mb-1">{stat.value}</p>
              <p className="text-xs text-secondary-text font-medium">{stat.subtitle}</p>
            </div>
          ))}
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Appointment Distribution Chart */}
          <div className="lg:col-span-2 card p-8">
            <div className="flex items-center justify-between mb-8">
              <h3 className="font-bold text-dark">Appointment Distribution</h3>
              <select
                value={rangeDays}
                onChange={e => setRangeDays(Number(e.target.value) as 7 | 30)}
                className="text-xs font-bold border rounded-lg px-2.5 py-1.5 bg-white border-border-gray"
              >
                <option value={7}>Last 7 Days</option>
                <option value={30}>Last 30 Days</option>
              </select>
            </div>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f1f1" />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fontWeight: 700, fill: '#6b7280' }}
                    dy={10}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fontWeight: 700, fill: '#6b7280' }}
                  />
                  <Tooltip
                    cursor={{ fill: '#f9fafb' }}
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  />
                  <Bar dataKey="appointments" radius={[6, 6, 0, 0]}>
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${entry.date}-${index}`} fill={index % 2 === 0 ? '#D94B56' : '#D94B5680'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Department Performance */}
          <div className="card p-8">
            <h3 className="font-bold text-dark mb-6">Popular Departments</h3>
            {departmentStats.length === 0 ? (
              <p className="text-sm text-secondary-text">No appointment records available yet.</p>
            ) : (
              <div className="space-y-6">
                {departmentStats.map((dept) => (
                  <div key={dept.name} className="space-y-2">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-dark">{dept.name}</span>
                      <span className="text-secondary-text">{dept.count} {dept.count === 1 ? 'app' : 'apps'}</span>
                    </div>
                    <div className="h-2 w-full bg-medical-cyan rounded-full overflow-hidden">
                      <div
                        className={`h-full ${dept.color} transition-all duration-1000`}
                        style={{ width: `${dept.widthPct}%` }}
                      ></div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent System Activity */}
        <div className="card overflow-hidden">
          <div className="p-6 border-b border-border-gray flex items-center justify-between">
            <h3 className="font-bold text-dark">Recent System Activity</h3>
            {auditEntries.length > 5 && (
              <button
                type="button"
                onClick={() => setShowAllLogs(prev => !prev)}
                className="text-xs font-bold text-primary hover:underline"
              >
                {showAllLogs ? 'Show Fewer Logs' : `View All Logs (${auditEntries.length})`}
              </button>
            )}
          </div>
          <div className="divide-y divide-border-gray">
            {visibleLogs.length === 0 ? (
              <p className="p-6 text-sm text-secondary-text">No activity logs recorded yet.</p>
            ) : (
              visibleLogs.map((entry) => (
                <div key={entry.seq} className="p-4 flex items-center justify-between hover:bg-medical-cyan transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-medical-cyan flex items-center justify-center font-bold text-primary text-xs uppercase">
                      {entry.actor?.[0] || 'S'}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-dark">{formatActionLabel(entry)}</p>
                      <p className="text-[10px] font-bold text-secondary-text uppercase tracking-widest">{entry.actor}</p>
                    </div>
                  </div>
                  <span className="text-xs text-secondary-text">{formatRelativeTime(entry.ts)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </PanelLayout>
  );
}
