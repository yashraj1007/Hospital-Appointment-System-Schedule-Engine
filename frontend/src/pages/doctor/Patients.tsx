import React, { useMemo, useState } from 'react';
import PanelLayout from '../../components/layout/PanelLayout';
import { Search, Calendar, ChevronRight, FileText, Activity } from 'lucide-react';
import PatientMedicalReportModal, { ReportPatientInfo } from '../../components/modals/PatientMedicalReportModal';
import { useAuth } from '../../context/AuthContext';
import { useAppointments } from '../../context/AppointmentContext';

const DEMO_PATIENTS = [
  { id: 1, name: 'John Doe', age: 34, gender: 'Male', lastAppointment: 'Aug 24, 2026', condition: 'Hypertension', status: 'Stable' },
  { id: 2, name: 'Sarah Wilson', age: 28, gender: 'Female', lastAppointment: 'Sep 01, 2026', condition: 'Regular Checkup', status: 'Healthy' },
  { id: 3, name: 'Robert Brown', age: 45, gender: 'Male', lastAppointment: 'Aug 15, 2026', condition: 'Chronic Chest Pain', status: 'Critical' },
  { id: 4, name: 'Emily Davis', age: 22, gender: 'Female', lastAppointment: 'Aug 30, 2026', condition: 'Arrhythmia', status: 'Monitoring' },
];

export default function DoctorPatients() {
  const { user } = useAuth();
  const { getDoctorAppointments } = useAppointments();
  const [search, setSearch] = useState('');
  const [reportPatient, setReportPatient] = useState<ReportPatientInfo | null>(null);

  const myPatients = useMemo(() => {
    const docApps = getDoctorAppointments(user?.doctorId, user?.name);
    const byName = new Map<string, typeof DEMO_PATIENTS[number]>();

    for (const app of docApps) {
      const key = app.patientName.toLowerCase();
      if (!byName.has(key)) {
        byName.set(key, {
          id: app.patientId || app.id as any,
          name: app.patientName,
          age: app.age || 30,
          gender: app.gender || 'N/A',
          lastAppointment: app.date,
          condition: app.reason || 'Consultation',
          status: app.priority === 'Emergency' ? 'Critical' : app.status === 'Completed' ? 'Stable' : 'Monitoring'
        });
      }
    }

    for (const demo of DEMO_PATIENTS) {
      if (!byName.has(demo.name.toLowerCase())) {
        byName.set(demo.name.toLowerCase(), demo);
      }
    }

    return Array.from(byName.values());
  }, [getDoctorAppointments, user?.doctorId, user?.name]);

  const filteredPatients = myPatients.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.condition.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <PanelLayout role="doctor">
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-dark mb-1">My Patient List</h1>
          <p className="text-sm text-secondary-text">Monitor your assigned patients and their medical histories.</p>
        </div>

        <div className="card p-4">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-secondary-text w-5 h-5" />
            <input
              type="text"
              placeholder="Search by patient name or medical condition..."
              className="input-field pl-12"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {filteredPatients.map((patient) => (
            <div key={patient.id} className="card p-6 flex flex-col gap-6 hover:border-primary transition-all group">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-medical-cyan flex items-center justify-center font-bold text-primary text-xl">
                    {patient.name[0]}
                  </div>
                  <div>
                    <h3 className="font-bold text-dark">{patient.name}</h3>
                    <p className="text-[10px] font-bold text-secondary-text uppercase tracking-widest">{patient.age} Years • Male</p>
                  </div>
                </div>
                <span className={cn(
                  "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border",
                  patient.status === 'Critical' ? "bg-red-50 text-red-700 border-red-100" :
                  patient.status === 'Stable' ? "bg-blue-50 text-blue-700 border-blue-100" :
                  "bg-green-50 text-green-700 border-green-100"
                )}>
                  {patient.status}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 bg-medical-cyan/30 p-4 rounded-xl border border-border-gray">
                <div>
                  <p className="text-[10px] font-bold text-secondary-text uppercase tracking-widest mb-1">Condition</p>
                  <div className="flex items-center gap-2">
                    <Activity className="w-3 h-3 text-primary" />
                    <span className="text-xs font-bold text-dark">{patient.condition}</span>
                  </div>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-secondary-text uppercase tracking-widest mb-1">Last Seen</p>
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3 h-3 text-primary" />
                    <span className="text-xs font-bold text-dark">{patient.lastAppointment}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setReportPatient({
                    id: patient.id,
                    name: patient.name,
                    age: patient.age,
                    gender: patient.gender,
                    condition: patient.condition,
                    status: patient.status,
                    lastVisit: patient.lastAppointment
                  })}
                  className="flex items-center gap-2 text-xs font-bold text-primary hover:underline"
                >
                  <FileText className="w-3.5 h-3.5" /> View Medical History
                </button>
                <button
                  type="button"
                  onClick={() => setReportPatient({
                    id: patient.id,
                    name: patient.name,
                    age: patient.age,
                    gender: patient.gender,
                    condition: patient.condition,
                    status: patient.status,
                    lastVisit: patient.lastAppointment
                  })}
                  className="p-2 hover:bg-medical-cyan rounded-lg text-secondary-text hover:text-primary transition-all"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <PatientMedicalReportModal
          patient={reportPatient}
          onClose={() => setReportPatient(null)}
        />
      </div>
    </PanelLayout>
  );
}

function cn(...classes: string[]) {
  return classes.filter(Boolean).join(' ');
}
