import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DATA_DIR } from './paths.js';
import { hashPassword } from './security.js';
import type { Appointment, Doctor, Notification, User } from './types.js';

/**
 * File-based local persistence.
 *
 *  - Every collection lives in a .dat file (JSON Lines: one JSON record per line).
 *  - Writes are ATOMIC (temp file + fsync + rename) so a crash can never leave a half-written file.
 *  - Only files whose content actually changed are rewritten.
 *  - An APPEND-ONLY, hash-chained activity log (activity-log.dat) permanently records every
 *    create / update / delete / login event. It is never rewritten or truncated.
 *  - On every start-up the current .dat files are copied to data/backups/<timestamp>/.
 */
export { DATA_DIR };
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const MAX_BACKUPS = 20;

export const FILES = {
  patients: 'patients.dat',
  doctors: 'doctors.dat',
  doctorUsers: 'doctor-users.dat',
  admins: 'admins.dat',
  appointments: 'appointments.dat',
  notifications: 'notifications.dat',
  departments: 'departments.dat'
} as const;
export const LOG_FILE = 'activity-log.dat';
export const SESSIONS_FILE = 'sessions.dat';

fs.mkdirSync(DATA_DIR, { recursive: true });

/* ------------------------------------------------------------------ */
/* Low-level file helpers                                              */
/* ------------------------------------------------------------------ */
function readDat<T>(fileName: string): T[] {
  const filePath = path.join(DATA_DIR, fileName);
  if (!fs.existsSync(filePath)) return [];
  const text = fs.readFileSync(filePath, 'utf8');
  const out: T[] = [];
  const bad: string[] = [];
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    try { out.push(JSON.parse(line) as T); }
    catch { bad.push(`line ${i + 1}: ${line}`); }
  });
  if (bad.length) {
    // Never crash or silently lose data: keep the unreadable lines for manual recovery.
    const quarantine = path.join(DATA_DIR, `${fileName}.corrupt-${Date.now()}.txt`);
    fs.writeFileSync(quarantine, bad.join('\n') + '\n', 'utf8');
    console.warn(`[store] ${bad.length} unreadable line(s) in ${fileName} moved to ${path.basename(quarantine)}`);
  }
  return out;
}

function atomicWrite(fileName: string, content: string) {
  const filePath = path.join(DATA_DIR, fileName);
  const tmp = `${filePath}.${process.pid}.tmp`;
  const fd = fs.openSync(tmp, 'w');
  try { fs.writeSync(fd, content, 0, 'utf8'); fs.fsyncSync(fd); }
  finally { fs.closeSync(fd); }
  fs.renameSync(tmp, filePath);
}

const lastWritten = new Map<string, string>();
function serialize<T>(data: T[]) {
  return data.map(item => JSON.stringify(item)).join('\n') + (data.length ? '\n' : '');
}
function writeDat<T>(fileName: string, data: T[]) {
  const content = serialize(data);
  if (lastWritten.get(fileName) === content) return; // unchanged -> skip disk write
  atomicWrite(fileName, content);
  lastWritten.set(fileName, content);
}

/* ------------------------------------------------------------------ */
/* Seed data (only when the data folder is brand new)                  */
/* ------------------------------------------------------------------ */
const DEFAULT_DOCTORS: Doctor[] = [
  {
    id: 'doc1',
    doctorId: 'doc1',
    name: 'Dr. Rahul Sharma',
    specialty: 'Cardiology',
    email: 'dr.rahul@medicare.com',
    phone: '+1 234 567 8901',
    image: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=400&h=400&fit=crop',
    availability: 'Mon, Wed, Fri (09:00 AM - 05:00 PM)',
    rating: 4.8
  },
  {
    id: 'doc2',
    doctorId: 'doc2',
    name: 'Dr. Priya Varma',
    specialty: 'Pediatrics',
    email: 'dr.priya@medicare.com',
    phone: '+1 234 567 8902',
    image: 'https://images.unsplash.com/photo-1594824476967-48c8b964273f?w=400&h=400&fit=crop',
    availability: 'Tue, Thu, Sat (09:00 AM - 05:00 PM)',
    rating: 4.9
  },
  {
    id: 'doc3',
    doctorId: 'doc3',
    name: 'Dr. Amit Patel',
    specialty: 'Orthopedics',
    email: 'dr.amit@medicare.com',
    phone: '+1 234 567 8903',
    image: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=400&h=400&fit=crop',
    availability: 'Daily (09:00 AM - 05:00 PM)',
    rating: 4.7
  },
  {
    id: 'doc4',
    doctorId: 'doc4',
    name: 'Dr. Sneha Reddy',
    specialty: 'Dermatology',
    email: 'dr.sneha@medicare.com',
    phone: '+1 234 567 8904',
    image: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=400&h=400&fit=crop',
    availability: 'Mon, Tue, Thu (09:00 AM - 05:00 PM)',
    rating: 4.6
  },
  {
    id: 'doc5',
    doctorId: 'doc5',
    name: 'Dr. Arjun Mehta',
    specialty: 'General Medicine',
    email: 'dr.arjun@medicare.com',
    phone: '+1 234 567 8905',
    image: 'https://images.unsplash.com/photo-1537368910025-700350fe46c7?w=400&h=400&fit=crop',
    availability: 'Daily (09:00 AM - 05:00 PM)',
    rating: 4.8
  },
  {
    id: 'doc6',
    doctorId: 'doc6',
    name: 'Dr. Vikram Nair',
    specialty: 'Neurology',
    email: 'dr.vikram@medicare.com',
    phone: '+1 234 567 8906',
    image: 'https://images.unsplash.com/photo-1582750433449-648ed127bb54?w=400&h=400&fit=crop',
    availability: 'Mon, Wed, Fri (10:00 AM - 06:00 PM)',
    rating: 4.9
  },
  {
    id: 'doc7',
    doctorId: 'doc7',
    name: 'Dr. Meera Joshi',
    specialty: 'Gynecology',
    email: 'dr.meera@medicare.com',
    phone: '+1 234 567 8907',
    image: 'https://images.unsplash.com/photo-1651008376811-b90baee60c1f?w=400&h=400&fit=crop',
    availability: 'Tue, Thu, Sat (09:00 AM - 05:00 PM)',
    rating: 4.8
  },
  {
    id: 'doc8',
    doctorId: 'doc8',
    name: 'Dr. Kavita Kulkarni',
    specialty: 'Ophthalmology',
    email: 'dr.kavita@medicare.com',
    phone: '+1 234 567 8908',
    image: 'https://images.unsplash.com/photo-1614608682850-e0d6ed316d47?w=400&h=400&fit=crop',
    availability: 'Mon, Thu, Sat (09:30 AM - 05:30 PM)',
    rating: 4.7
  }
];

function toDoctorUser(d: Doctor): User {
  return {
    id: d.id,
    doctorId: d.doctorId,
    username: d.email.split('@')[0],
    email: d.email,
    name: d.name,
    passwordHash: hashPassword('password123'),
    role: 'doctor',
    specialty: d.specialty,
    phone: d.phone,
    image: d.image,
    availability: d.availability
  };
}

function seedIfEmpty() {
  const anyExisting = Object.values(FILES).some(file => {
    const p = path.join(DATA_DIR, file);
    return fs.existsSync(p) && fs.statSync(p).size > 0;
  });
  if (anyExisting) return;

  const today = new Date();
  const dateString = (offset = 0) => {
    const d = new Date(today); d.setDate(d.getDate() + offset);
    return d.toISOString().slice(0, 10);
  };
  const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

  const seededDoctors: Doctor[] = DEFAULT_DOCTORS.map(d => ({ ...d }));
  const seededPatients: User[] = [
    { id: 'p1', username: 'patient', email: 'patient@medicare.com', name: 'Rahul Patil', passwordHash: hashPassword('password123'), role: 'patient', phone: '+1 555-0123', location: 'Pune' },
    { id: 'p2', username: 'vikram', email: 'vikram@medicare.com', name: 'Vikram Malhotra', passwordHash: hashPassword('password123'), role: 'patient', phone: '+1 555-0199', location: 'Pune' },
    { id: 'p3', username: 'ananya', email: 'ananya@medicare.com', name: 'Ananya Sen', passwordHash: hashPassword('password123'), role: 'patient', phone: '+1 555-0345', location: 'Pune' },
    { id: 'p4', username: 'kavita', email: 'kavita@medicare.com', name: 'Kavita Rao', passwordHash: hashPassword('password123'), role: 'patient', phone: '+1 555-0567', location: 'Pune' },
    { id: 'p5', username: 'rohan', email: 'rohan@medicare.com', name: 'Rohan Kapoor', passwordHash: hashPassword('password123'), role: 'patient', phone: '+1 555-0789', location: 'Pune' }
  ];
  const seededAdmins: User[] = [
    { id: 'admin1', username: 'admin', email: 'admin@medicare.com', name: 'Hospital Administrator', passwordHash: hashPassword('password123'), role: 'admin' }
  ];
  const seededDoctorUsers: User[] = seededDoctors.map(d => ({
    id: d.id, doctorId: d.doctorId, username: d.email.split('@')[0], email: d.email,
    name: d.name, passwordHash: hashPassword('password123'), role: 'doctor', specialty: d.specialty,
    phone: d.phone, image: d.image, availability: d.availability
  }));
  const seededAppointments: Appointment[] = [
    { id: 'EMG-701', patientId: 'p2', patientName: 'Vikram Malhotra', phone: '+1 555-0199', age: 52, gender: 'Male', department: 'Cardiology', doctorId: 'doc1', doctor: 'Dr. Rahul Sharma', date: dateString(), time: '09:00 AM', reason: 'Acute severe chest tightness and radiating left arm pain.', priority: 'Emergency', status: 'Confirmed', isEmergency: true, autoScheduled: true, adminNotes: 'Emergency auto-scheduled by system engine.', createdAt: ago(1800000), priorityScore: 100000 },
    { id: 'REQ-102', patientId: 'p1', patientName: 'Rahul Patil', phone: '+1 555-0123', age: 28, gender: 'Male', department: 'Cardiology', doctorId: 'doc1', doctor: 'Dr. Rahul Sharma', date: dateString(), time: '10:30 AM', reason: 'Occasional palpitations during running.', priority: 'High', status: 'Confirmed', adminNotes: 'Regular follow-up scheduled.', createdAt: ago(7200000), priorityScore: 50000 },
    { id: 'REQ-103', patientId: 'p3', patientName: 'Ananya Sen', phone: '+1 555-0345', age: 7, gender: 'Female', department: 'Pediatrics', doctorId: 'doc2', doctor: 'Dr. Priya Varma', date: dateString(), time: '11:30 AM', reason: 'Persistent high fever and throat irritation.', priority: 'High', status: 'Confirmed', createdAt: ago(10800000), priorityScore: 50000 },
    { id: 'REQ-104', patientId: 'p4', patientName: 'Kavita Rao', phone: '+1 555-0567', age: 41, gender: 'Female', department: 'Orthopedics', doctorId: 'doc3', doctor: 'Dr. Amit Patel', date: dateString(1), time: '02:00 PM', reason: 'Knee joint stiffness and minor swelling.', priority: 'Normal', status: 'Pending Review', createdAt: ago(3600000), priorityScore: 20000 },
    { id: 'REQ-105', patientId: 'p5', patientName: 'Rohan Kapoor', phone: '+1 555-0789', age: 33, gender: 'Male', department: 'Dermatology', doctorId: 'doc4', doctor: 'Dr. Sneha Reddy', date: dateString(2), time: '03:00 PM', reason: 'Skin allergy rash assessment.', priority: 'Routine', status: 'Pending Review', createdAt: ago(14400000), priorityScore: 10000 }
  ];
  const seededNotifications: Notification[] = [
    { id: '1', recipientId: 'doc1', title: 'New Appointment Assigned', message: 'Patient Vikram Malhotra has been scheduled for Cardiology consultation.', time: '', createdAt: ago(300000), isRead: false, type: 'appointment' },
    { id: '2', recipientId: 'p1', title: 'Appointment Confirmed', message: 'Your appointment with Dr. Rahul Sharma has been confirmed.', time: '', createdAt: ago(1200000), isRead: false, type: 'appointment' },
    { id: '3', recipientId: 'admin1', title: 'Triage System Alert', message: 'New incoming patient requests are pending review.', time: '', createdAt: ago(3600000), isRead: false, type: 'system' }
  ];

  writeDat(FILES.patients, seededPatients);
  writeDat(FILES.doctors, seededDoctors);
  writeDat(FILES.admins, seededAdmins);
  writeDat(FILES.doctorUsers, seededDoctorUsers);
  writeDat(FILES.appointments, seededAppointments);
  writeDat(FILES.notifications, seededNotifications);
  writeDat(FILES.departments, ['General Medicine', 'Cardiology', 'Orthopedics', 'Dermatology', 'Neurology', 'Pediatrics', 'Gynecology', 'Ophthalmology']);
  lastWritten.clear();
}

/* ------------------------------------------------------------------ */
/* Start-up backup                                                     */
/* ------------------------------------------------------------------ */
function backupOnStartup() {
  const existing = Object.values(FILES).filter(f => fs.existsSync(path.join(DATA_DIR, f)));
  if (!existing.length) return;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = path.join(BACKUP_DIR, stamp);
  fs.mkdirSync(dir, { recursive: true });
  for (const f of [...existing, LOG_FILE]) {
    const src = path.join(DATA_DIR, f);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(dir, f));
  }
  const all = fs.readdirSync(BACKUP_DIR).sort();
  for (const old of all.slice(0, Math.max(0, all.length - MAX_BACKUPS))) {
    fs.rmSync(path.join(BACKUP_DIR, old), { recursive: true, force: true });
  }
}

/* ------------------------------------------------------------------ */
/* Load                                                                */
/* ------------------------------------------------------------------ */
seedIfEmpty();
backupOnStartup();

export const departments = readDat<string>(FILES.departments);
export const doctors: Doctor[] = readDat<Doctor>(FILES.doctors);
const patients: User[] = readDat<User>(FILES.patients);
const admins: User[] = readDat<User>(FILES.admins);
const doctorUsers: User[] = readDat<User>(FILES.doctorUsers);
export const appointments: Appointment[] = readDat<Appointment>(FILES.appointments);
export const notifications: Notification[] = readDat<Notification>(FILES.notifications);

// Single working list used by authentication / routes. Split by role again on save.
export const users: User[] = [...patients, ...doctorUsers, ...admins];

function ensureDepartmentDoctorsAndImages() {
  let doctorsChanged = false;
  let usersChanged = false;
  const fallbackImage = DEFAULT_DOCTORS[0].image;

  for (const doc of doctors) {
    if (!doc.image) {
      const match = DEFAULT_DOCTORS.find(d => d.id === doc.id || d.specialty === doc.specialty);
      doc.image = match?.image || fallbackImage;
      doctorsChanged = true;
    }
    const docUser = users.find(u => u.role === 'doctor' && (u.id === doc.id || u.doctorId === doc.id));
    if (docUser && !docUser.image) {
      docUser.image = doc.image;
      usersChanged = true;
    }
  }

  for (const dept of departments) {
    if (doctors.some(d => d.specialty === dept)) continue;
    const template = DEFAULT_DOCTORS.find(d => d.specialty === dept);
    const newDoc: Doctor = template
      ? { ...template }
      : {
          id: `doc_${dept.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
          doctorId: `doc_${dept.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
          name: `Dr. ${dept} Specialist`,
          specialty: dept,
          email: `dr.${dept.toLowerCase().replace(/[^a-z0-9]+/g, '')}@medicare.com`,
          phone: '+1 234 567 8999',
          image: fallbackImage,
          availability: 'Daily (09:00 AM - 05:00 PM)',
          rating: 4.7
        };

    doctors.push(newDoc);
    doctorsChanged = true;

    if (!users.some(u => u.role === 'doctor' && (u.id === newDoc.id || u.doctorId === newDoc.id))) {
      users.push(toDoctorUser(newDoc));
      usersChanged = true;
    }
  }

  if (doctorsChanged) writeDat(FILES.doctors, doctors);
  if (usersChanged) writeDat(FILES.doctorUsers, users.filter(u => u.role === 'doctor'));
}

ensureDepartmentDoctorsAndImages();

// Remember what is on disk so we can detect changes and log them.
for (const [name, data] of [
  [FILES.patients, patients], [FILES.doctors, doctors], [FILES.admins, admins],
  [FILES.doctorUsers, doctorUsers], [FILES.appointments, appointments],
  [FILES.notifications, notifications], [FILES.departments, departments]
] as const) lastWritten.set(name, serialize(data as unknown[]));

/* ------------------------------------------------------------------ */
/* Permanent, append-only, hash-chained activity log                   */
/* ------------------------------------------------------------------ */
export interface LogEntry {
  seq: number; ts: string; actor: string; action: string;
  entity: string; entityId: string; details?: unknown; prevHash: string; hash: string;
}
const SECRET_FIELDS = new Set(['passwordHash', 'password']);
function redact(value: any): any {
  if (!value || typeof value !== 'object') return value;
  const out: any = Array.isArray(value) ? [] : {};
  for (const [k, v] of Object.entries(value)) out[k] = SECRET_FIELDS.has(k) ? '[redacted]' : v;
  return out;
}
function hashEntry(e: Omit<LogEntry, 'hash'>) {
  return crypto.createHash('sha256').update(JSON.stringify(e)).digest('hex');
}

let logSeq = 0;
let logPrevHash = 'GENESIS';
(function initLog() {
  const entries = readDat<LogEntry>(LOG_FILE);
  if (entries.length) { const last = entries[entries.length - 1]; logSeq = last.seq; logPrevHash = last.hash; }
})();

let currentActor = 'system';
export function setActor(actor: string) { currentActor = actor || 'system'; }

export function logEvent(action: string, entity: string, entityId: string, details?: unknown, actor = currentActor) {
  const base = { seq: ++logSeq, ts: new Date().toISOString(), actor, action, entity, entityId, details: redact(details), prevHash: logPrevHash };
  const entry: LogEntry = { ...base, hash: hashEntry(base) };
  const fd = fs.openSync(path.join(DATA_DIR, LOG_FILE), 'a');
  try { fs.writeSync(fd, JSON.stringify(entry) + '\n'); fs.fsyncSync(fd); }
  finally { fs.closeSync(fd); }
  logPrevHash = entry.hash;
}

export function readLog(limit = 200, offset = 0) {
  const all = readDat<LogEntry>(LOG_FILE);
  const start = Math.max(0, all.length - offset - limit);
  return { total: all.length, entries: all.slice(start, all.length - offset).reverse() };
}

export function verifyLog() {
  const entries = readDat<LogEntry>(LOG_FILE);
  let prev = 'GENESIS';
  for (const [i, e] of entries.entries()) {
    const { hash, ...rest } = e;
    if (e.prevHash !== prev || hashEntry(rest) !== hash || e.seq !== i + 1) return { valid: false, brokenAtSeq: e.seq, total: entries.length };
    prev = hash;
  }
  return { valid: true, total: entries.length };
}

/* ------------------------------------------------------------------ */
/* Persist (diff -> log -> atomic write)                               */
/* ------------------------------------------------------------------ */
const snapshots = new Map<string, Map<string, string>>();
function snapshotOf(entity: string, rows: { id?: string }[] | string[]) {
  const m = new Map<string, string>();
  (rows as any[]).forEach((r, i) => m.set(typeof r === 'string' ? r : String(r.id ?? i), JSON.stringify(r)));
  snapshots.set(entity, m);
}
function diffAndLog(entity: string, rows: any[]) {
  const prev = snapshots.get(entity) ?? new Map<string, string>();
  const next = new Map<string, string>();
  rows.forEach((r, i) => next.set(typeof r === 'string' ? r : String(r.id ?? i), JSON.stringify(r)));
  for (const [id, json] of next) {
    if (!prev.has(id)) logEvent('CREATE', entity, id, JSON.parse(json));
    else if (prev.get(id) !== json) {
      const before = JSON.parse(prev.get(id)!), after = JSON.parse(json);
      const changed: Record<string, { from: unknown; to: unknown }> = {};
      if (typeof after === 'object') for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
        if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) changed[k] = { from: SECRET_FIELDS.has(k) ? '[redacted]' : before[k], to: SECRET_FIELDS.has(k) ? '[redacted]' : after[k] };
      }
      logEvent('UPDATE', entity, id, changed);
    }
  }
  for (const [id, json] of prev) if (!next.has(id)) logEvent('DELETE', entity, id, JSON.parse(json));
  snapshots.set(entity, next);
}

snapshotOf('patients', users.filter(u => u.role === 'patient'));
snapshotOf('doctors', doctors);
snapshotOf('admins', users.filter(u => u.role === 'admin'));
snapshotOf('doctor-users', users.filter(u => u.role === 'doctor'));
snapshotOf('appointments', appointments);
snapshotOf('notifications', notifications);
snapshotOf('departments', departments);

export function persistAll() {
  const patientRows = users.filter(u => u.role === 'patient');
  const doctorAccounts = users.filter(u => u.role === 'doctor');
  const adminRows = users.filter(u => u.role === 'admin');

  for (const account of doctorAccounts) {
    const entry = doctors.find(d => d.id === account.id);
    if (entry) Object.assign(entry, {
      name: account.name, email: account.email,
      phone: account.phone || entry.phone, specialty: account.specialty || entry.specialty,
      image: account.image, availability: account.availability || entry.availability
    });
  }

  diffAndLog('patients', patientRows);
  diffAndLog('doctors', doctors);
  diffAndLog('admins', adminRows);
  diffAndLog('doctor-users', doctorAccounts);
  diffAndLog('appointments', appointments);
  diffAndLog('notifications', notifications);
  diffAndLog('departments', departments);

  writeDat(FILES.patients, patientRows);
  writeDat(FILES.doctors, doctors);
  writeDat(FILES.admins, adminRows);
  writeDat(FILES.doctorUsers, doctorAccounts);
  writeDat(FILES.appointments, appointments);
  writeDat(FILES.notifications, notifications);
  writeDat(FILES.departments, departments);
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
export function cryptoId() { return crypto.randomUUID(); }

export function addNotification(data: Omit<Notification, 'id' | 'isRead' | 'createdAt'>) {
  const n: Notification = { ...data, id: cryptoId(), isRead: false, createdAt: new Date().toISOString() };
  notifications.unshift(n);
  persistAll();
  return n;
}

export function relativeTime(iso?: string, fallback = '') {
  if (!iso) return fallback;
  const diff = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diff)) return fallback;
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m} min${m === 1 ? '' : 's'} ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.floor(h / 24);
  return `${d} day${d === 1 ? '' : 's'} ago`;
}

export function getDataFiles() {
  return [...Object.values(FILES), LOG_FILE, SESSIONS_FILE].map(f => path.join(DATA_DIR, f));
}
