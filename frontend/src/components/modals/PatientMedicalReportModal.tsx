import React, { useEffect, useState } from 'react';
import { X, FileText, Calendar, Activity, Stethoscope, Clock, CheckCircle2, ClipboardList, Edit2, Save } from 'lucide-react';
import { useAppointments } from '../../context/AppointmentContext';
import { useAuth } from '../../context/AuthContext';

export interface ReportPatientInfo {
  id: string | number;
  name: string;
  age?: number | string;
  gender?: string;
  condition?: string;
  status?: string;
  lastVisit?: string;
  bloodType?: string;
  phone?: string;
  email?: string;
}

interface PatientMedicalReportModalProps {
  patient: ReportPatientInfo | null;
  onClose: () => void;
}

export default function PatientMedicalReportModal({ patient, onClose }: PatientMedicalReportModalProps) {
  const { user } = useAuth();
  const { appointments, updateAppointment } = useAppointments();

  const [isEditing, setIsEditing] = useState(false);
  const [reportDraft, setReportDraft] = useState('');
  const [markCompleted, setMarkCompleted] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const patientApps = patient
    ? appointments
        .filter(a => a.patientName.toLowerCase() === patient.name.toLowerCase())
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    : [];

  const latestApp = patientApps[0];

  useEffect(() => {
    setIsEditing(false);
    setSaveError(null);
    setReportDraft(latestApp?.adminNotes || '');
    setMarkCompleted(latestApp?.status === 'Completed');
  }, [patient?.id, patient?.name, latestApp?.id]);

  if (!patient) return null;

  const canDoctorWrite =
    user?.role === 'doctor' &&
    Boolean(latestApp) &&
    (latestApp.doctorId === user.doctorId ||
      latestApp.doctorId === user.id ||
      latestApp.doctor.toLowerCase() === user.name.toLowerCase());

  const reportDate = latestApp?.date || patient.lastVisit || 'Recent Visit';
  const reportCondition = latestApp?.reason || patient.condition || 'General Health Evaluation';
  const reportDoctor = latestApp?.doctor || 'Attending Physician';
  const reportDept = latestApp?.department || 'General Medicine';
  const reportStatus = latestApp?.status || patient.status || 'Completed';

  const handleSaveReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!latestApp) return;
    setSaveError(null);
    setIsSaving(true);
    try {
      await updateAppointment(latestApp.id, {
        adminNotes: reportDraft.trim(),
        ...(markCompleted ? { status: 'Completed' } : {})
      });
      setIsEditing(false);
    } catch (err: any) {
      setSaveError(err.message || 'Failed to save medical report');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-dark/50 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-2xl p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto space-y-6">
        <div className="flex items-center justify-between border-b border-border-gray pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-dark">Medical History & Last Report</h2>
              <p className="text-xs text-secondary-text">Report ID: CHK-2026-{patient.id}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-medical-cyan rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-secondary-text" />
          </button>
        </div>

        {/* Patient Summary */}
        <div className="p-4 rounded-2xl bg-medical-cyan/30 border border-border-gray flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-black text-dark">{patient.name}</h3>
            <p className="text-xs text-secondary-text">
              {patient.age ? `${patient.age} Years` : 'Age N/A'} • {patient.gender || 'N/A'}
              {patient.bloodType ? ` • Blood Type: ${patient.bloodType}` : ''}
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-primary/10 text-primary border border-primary/20">
            {reportStatus}
          </span>
        </div>

        {/* Last Report Card */}
        <div className="p-5 rounded-2xl border border-border-gray bg-gray-50/70 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-black uppercase tracking-widest text-primary flex items-center gap-2">
              <ClipboardList className="w-4 h-4" /> Last Medical Report
            </h4>
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-secondary-text flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-primary" /> {reportDate}
              </span>
              {canDoctorWrite && !isEditing && (
                <button
                  type="button"
                  onClick={() => {
                    setReportDraft(latestApp?.adminNotes || '');
                    setIsEditing(true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary text-white text-[11px] font-bold hover:opacity-90 transition-opacity"
                >
                  <Edit2 className="w-3 h-3" /> Write / Edit Report
                </button>
              )}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3 rounded-xl bg-white border border-border-gray">
              <p className="text-[10px] font-black uppercase text-secondary-text mb-1">Attending Specialist</p>
              <p className="font-bold text-dark flex items-center gap-1.5">
                <Stethoscope className="w-3.5 h-3.5 text-primary" /> {reportDoctor}
              </p>
              <p className="text-secondary-text mt-0.5">{reportDept}</p>
            </div>
            <div className="p-3 rounded-xl bg-white border border-border-gray">
              <p className="text-[10px] font-black uppercase text-secondary-text mb-1">Primary Finding / Reason</p>
              <p className="font-bold text-dark flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-primary" /> {reportCondition}
              </p>
            </div>
          </div>

          {isEditing ? (
            <form onSubmit={handleSaveReport} className="p-4 rounded-xl bg-white border border-primary/30 space-y-3">
              <label className="block text-[10px] font-black uppercase text-primary">
                Doctor&apos;s Clinical Report &amp; Prescription Notes
              </label>
              <textarea
                rows={4}
                required
                className="input-field py-2 text-xs resize-y"
                placeholder="Write diagnosis, vitals, prescribed medication, and follow-up instructions..."
                value={reportDraft}
                onChange={e => setReportDraft(e.target.value)}
              />
              <label className="flex items-center gap-2 text-xs font-semibold text-dark cursor-pointer">
                <input
                  type="checkbox"
                  checked={markCompleted}
                  onChange={e => setMarkCompleted(e.target.checked)}
                  className="rounded border-border-gray text-primary focus:ring-primary"
                />
                Mark this consultation as Completed
              </label>
              {saveError && (
                <p className="text-xs font-bold text-red-600">{saveError}</p>
              )}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="btn-secondary h-[34px] px-4 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="btn-primary h-[34px] px-4 text-xs inline-flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  {isSaving ? 'Saving...' : 'Save Report'}
                </button>
              </div>
            </form>
          ) : (
            <div className="p-3.5 rounded-xl bg-white border border-border-gray text-xs space-y-1">
              <p className="text-[10px] font-black uppercase text-secondary-text">Clinical Summary &amp; Notes</p>
              <p className="text-dark leading-relaxed whitespace-pre-line">
                {latestApp?.adminNotes ||
                  `Patient evaluated for ${reportCondition}. Vitals reviewed and clinical follow-up plan documented in the hospital record.`}
              </p>
            </div>
          )}
        </div>

        {/* Consultation History */}
        <div className="space-y-3">
          <h4 className="text-xs font-black uppercase tracking-widest text-secondary-text">
            Consultation History ({patientApps.length > 0 ? patientApps.length : 1})
          </h4>
          {patientApps.length > 0 ? (
            <div className="space-y-2.5">
              {patientApps.map(app => (
                <div key={app.id} className="p-3.5 rounded-xl border border-border-gray flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-dark">{app.doctor} • {app.department}</p>
                    <p className="text-[11px] text-secondary-text">{app.reason}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[11px] font-bold text-dark flex items-center justify-end gap-1">
                      <Clock className="w-3 h-3 text-primary" /> {app.date}
                    </p>
                    <span className="text-[10px] font-black uppercase text-primary">{app.status}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-3.5 rounded-xl border border-border-gray flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-success-green shrink-0" />
                <div>
                  <p className="text-xs font-bold text-dark">{reportCondition}</p>
                  <p className="text-[11px] text-secondary-text">Last recorded consultation</p>
                </div>
              </div>
              <span className="text-xs font-bold text-secondary-text">{reportDate}</span>
            </div>
          )}
        </div>

        <div className="flex justify-end pt-2">
          <button type="button" onClick={onClose} className="btn-primary px-8">
            Close Report
          </button>
        </div>
      </div>
    </div>
  );
}
