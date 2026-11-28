import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';

const __serverDir = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__serverDir, '../../.env') });
dotenv.config();
import { appointments, departments, doctors, notifications, users, addNotification, persistAll, logEvent, readLog, verifyLog, relativeTime, setActor, DATA_DIR } from './store.js';
import {
  createToken,
  hashPassword,
  listUserSessions,
  revokeOtherUserSessions,
  revokeSessionById,
  revokeToken,
  revokeUserSessions,
  verifyPassword,
} from './security.js';
import {
  consumeLoginOtp,
  consumeRecoveryOtp,
  consumeVerifiedEmail,
  EmailNotConfiguredError,
  isEmailVerified,
  isValidEmail,
  issueEmailOtp,
  issueLoginOtp,
  issueRecoveryOtp,
  sendUsernameReminderEmail,
  verifyEmailOtp,
  verifyLoginOtp,
  verifyRecoveryOtp,
} from './otp.js';
import { authenticate, publicUser, requireRole } from './middleware.js';
import { buildSystemMonitor } from './systemMonitor.js';
import type { Appointment, AppointmentPriority, AppointmentStatus, Role } from './types.js';

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use((_req, res, next) => { res.header('Access-Control-Allow-Origin', '*'); res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization'); res.header('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS'); if (_req.method === 'OPTIONS') return res.sendStatus(204); next(); });
app.use(express.json({ limit: '1mb' }));

app.get('/', (_req, res) => res.json({ status: 'ok', service: 'medicare-hospital-api', health: '/api/health' }));
app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'medicare-hospital-api', database: 'not-used', persistence: 'local-.dat-files', activityLog: verifyLog() }));

app.post('/api/auth/login', async (req, res) => {
  const { usernameOrEmail, password, role, otp } = req.body ?? {};
  if (!usernameOrEmail || !password) return res.status(400).json({ message: 'usernameOrEmail and password are required' });
  const identifier = String(usernameOrEmail).trim().toLowerCase();
  const user = users.find(u =>
    (u.username.toLowerCase() === identifier || u.email.toLowerCase() === identifier || u.id.toLowerCase() === identifier) &&
    (!role || u.role === role)
  );
  if (!user || !verifyPassword(String(password), user.passwordHash)) {
    logEvent('LOGIN_FAILED', 'auth', String(usernameOrEmail).trim(), role ? { role } : {}, 'anonymous');
    return res.status(401).json({ message: 'Invalid username/email or password' });
  }

  if (user.twoFactorEnabled) {
    const trimmedOtp = String(otp ?? '').trim();
    if (!trimmedOtp) {
      try {
        const issued = await issueLoginOtp(user.email);
        if (!issued.ok) return res.status(issued.status).json({ message: issued.message });
        return res.json({
          requiresTwoFactor: true,
          email: user.email,
          message: `Two-factor OTP sent to ${user.email}`,
        });
      } catch (err: any) {
        const status = err instanceof EmailNotConfiguredError ? 503 : 502;
        return res.status(status).json({ message: err?.message || 'Unable to send 2FA OTP email' });
      }
    }
    const check = verifyLoginOtp(user.email, trimmedOtp);
    if (!check.ok) return res.status(check.status).json({ message: check.message });
    consumeLoginOtp(user.email);
  }

  const token = createToken(user.id);
  logEvent('LOGIN', 'auth', user.id, { role: user.role }, `${user.role}:${user.id}`);
  res.json({ token, user: publicUser(user) });
});

app.post('/api/auth/send-otp', async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  if (!isValidEmail(email)) return res.status(400).json({ message: 'Please enter a valid email address' });
  if (users.some(u => u.email.toLowerCase() === email)) return res.status(409).json({ message: 'Email is already registered' });
  try {
    const result = await issueEmailOtp(email);
    if (!result.ok) return res.status(result.status).json({ message: result.message });
    res.json({ message: result.message, expiresInSeconds: result.expiresInSeconds });
  } catch (err: any) {
    console.error('[OTP] Send error:', err);
    const status = err instanceof EmailNotConfiguredError ? 503 : 502;
    res.status(status).json({ message: err?.message || 'Unable to send OTP email' });
  }
});

app.post('/api/auth/verify-otp', (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const otp = String(req.body?.otp ?? '').trim();
  if (!isValidEmail(email) || !/^\d{6}$/.test(otp)) {
    return res.status(400).json({ message: 'Valid email and 6-digit OTP are required' });
  }
  const result = verifyEmailOtp(email, otp);
  if (!result.ok) return res.status(result.status).json({ message: result.message });
  res.json({ verified: true, message: result.message });
});

app.post('/api/auth/register', (req, res) => {
  const { username, email, name, password, phone, age, gender, address } = req.body ?? {};
  if (!username || !email || !name || !password) return res.status(400).json({ message: 'username, email, name and password are required' });
  const normalizedEmail = String(email).trim().toLowerCase();
  if (!isEmailVerified(normalizedEmail)) return res.status(400).json({ message: 'Please verify your email address with the OTP first' });
  if (String(password).length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters long' });
  if (users.some(u => u.username.toLowerCase() === String(username).trim().toLowerCase() || u.email.toLowerCase() === normalizedEmail)) return res.status(409).json({ message: 'Username or email is already registered' });
  const id = `p${Date.now()}`;
  const user = { id, username: String(username).trim(), email: normalizedEmail, name: String(name).trim(), passwordHash: hashPassword(String(password)), role: 'patient' as const, phone: phone?.trim(), location: address?.trim(), age: age !== undefined && age !== '' ? Number(age) : undefined, gender: gender || undefined };
  setActor('anonymous');
  users.push(user);
  consumeVerifiedEmail(normalizedEmail);
  persistAll();
  res.status(201).json({ user: publicUser(user), message: 'Account registered successfully' });
});

app.post('/api/auth/forgot-send-otp', async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  if (!isValidEmail(email)) return res.status(400).json({ message: 'Please enter a valid email address' });
  const user = users.find(u => u.email.toLowerCase() === email);
  if (!user) return res.status(404).json({ message: 'No account found with that email address' });
  try {
    const result = await issueRecoveryOtp(email);
    if (!result.ok) return res.status(result.status).json({ message: result.message });
    res.json({ message: result.message, expiresInSeconds: result.expiresInSeconds });
  } catch (err: any) {
    console.error('[OTP] Recovery send error:', err);
    const status = err instanceof EmailNotConfiguredError ? 503 : 502;
    res.status(status).json({ message: err?.message || 'Unable to send recovery OTP' });
  }
});

app.post('/api/auth/forgot-username', async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const otp = String(req.body?.otp ?? '').trim();
  if (!isValidEmail(email) || !/^\d{6}$/.test(otp)) {
    return res.status(400).json({ message: 'Valid email and 6-digit OTP are required' });
  }
  const user = users.find(u => u.email.toLowerCase() === email);
  if (!user) return res.status(404).json({ message: 'No account found with that email address' });
  const verification = verifyRecoveryOtp(email, otp);
  if (!verification.ok) return res.status(verification.status).json({ message: verification.message });
  try {
    await sendUsernameReminderEmail(email, user.username);
    consumeRecoveryOtp(email);
    logEvent('USERNAME_RECOVERY', 'auth', user.id, { role: user.role }, `${user.role}:${user.id}`);
    res.json({ username: user.username, message: `Your username has been sent to ${email}` });
  } catch (err: any) {
    console.error('[OTP] Username reminder error:', err);
    const status = err instanceof EmailNotConfiguredError ? 503 : 502;
    res.status(status).json({ message: err?.message || 'Unable to send username reminder email' });
  }
});

app.post('/api/auth/reset-password', (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const otp = String(req.body?.otp ?? '').trim();
  const newPassword = String(req.body?.newPassword ?? '');
  if (!isValidEmail(email) || !/^\d{6}$/.test(otp)) {
    return res.status(400).json({ message: 'Valid email and 6-digit OTP are required' });
  }
  if (newPassword.length < 8) {
    return res.status(400).json({ message: 'New password must be at least 8 characters long' });
  }
  const user = users.find(u => u.email.toLowerCase() === email);
  if (!user) return res.status(404).json({ message: 'No account found with that email address' });
  const verification = verifyRecoveryOtp(email, otp);
  if (!verification.ok) return res.status(verification.status).json({ message: verification.message });

  setActor(`${user.role}:${user.id}`);
  user.passwordHash = hashPassword(newPassword);
  revokeUserSessions(user.id);
  consumeRecoveryOtp(email);
  logEvent('PASSWORD_RESET', 'auth', user.id, { role: user.role });
  persistAll();
  res.json({ message: 'Password reset successfully. Please sign in with your new password.' });
});

app.post('/api/auth/logout', authenticate, (req, res) => {
  logEvent('LOGOUT', 'auth', req.authUser!.id);
  revokeToken(req.header('authorization')?.replace(/^Bearer\s+/i, ''));
  res.json({ message: 'Logged out successfully' });
});
app.get('/api/auth/me', authenticate, (req, res) => res.json({ user: publicUser(req.authUser!) }));

app.get('/api/auth/sessions', authenticate, (req, res) => {
  const currentToken = req.header('authorization')?.replace(/^Bearer\s+/i, '');
  res.json({ sessions: listUserSessions(req.authUser!.id, currentToken) });
});

app.delete('/api/auth/sessions', authenticate, (req, res) => {
  const currentToken = req.header('authorization')?.replace(/^Bearer\s+/i, '');
  const revoked = revokeOtherUserSessions(req.authUser!.id, currentToken);
  logEvent('SESSIONS_REVOKED', 'auth', req.authUser!.id, { count: revoked });
  res.json({ revoked, message: `Signed out of ${revoked} other session(s)` });
});

app.delete('/api/auth/sessions/:id', authenticate, (req, res) => {
  const ok = revokeSessionById(req.authUser!.id, String(req.params.id));
  if (!ok) return res.status(404).json({ message: 'Session not found' });
  logEvent('SESSION_REVOKED', 'auth', req.authUser!.id, { sessionId: req.params.id });
  res.json({ message: 'Session revoked' });
});

app.get('/api/departments', (_req, res) => res.json({ departments }));
app.get('/api/doctors', (_req, res) => res.json({ doctors }));
app.get('/api/doctors/:id/slots', (req, res) => {
  const { date } = req.query;
  const booked = appointments.filter(a => a.doctorId === req.params.id && a.date === date && ['Confirmed','Pending Review'].includes(a.status)).map(a => a.time);
  res.json({ bookedSlots: booked });
});

app.get('/api/appointments', authenticate, (req, res) => {
  const u = req.authUser!;
  let result = appointments;
  if (u.role === 'patient') result = appointments.filter(a => a.patientId === u.id);
  if (u.role === 'doctor') result = appointments.filter(a => a.doctorId === u.doctorId || a.doctorId === u.id);
  const { status, date, priority } = req.query;
  if (status) result = result.filter(a => a.status === status);
  if (date) result = result.filter(a => a.date === date);
  if (priority) result = result.filter(a => a.priority === priority);
  res.json({ appointments: sortAppointments(result) });
});

app.post('/api/appointments', authenticate, (req, res) => {
  const u = req.authUser!;
  if (u.role !== 'patient' && u.role !== 'admin') return res.status(403).json({ message: 'Only patients or administrators can create appointments' });
  const b = req.body ?? {};
  const doctor = doctors.find(d => d.id === b.doctorId);
  if (!doctor) return res.status(400).json({ message: 'Selected doctor was not found' });
  const priority = (b.priority || 'Routine') as AppointmentPriority;
  const emergency = priority === 'Emergency' || Boolean(b.isEmergency);
  const date = emergency ? today() : String(b.date || '');
  const time = emergency ? (b.time || 'ASAP (Emergency)') : String(b.time || '');
  if (!date || !time) return res.status(400).json({ message: 'date and time are required' });
  if (!emergency && isSlotInPast(time, date)) return res.status(400).json({ message: 'Cannot schedule an appointment in the past' });
  const patient = u.role === 'patient' ? u : users.find(x => x.id === b.patientId);
  if (!patient) return res.status(400).json({ message: 'Patient was not found' });
  const appointee: Appointment = {
    id: newAppointmentId(emergency),
    patientId: patient.id, patientName: patient.name, phone: b.phone || patient.phone || '',
    age: b.age, gender: b.gender, department: b.department || doctor.specialty, doctorId: doctor.id, doctor: doctor.name,
    date, time, reason: b.reason || '', priority, status: emergency ? 'Confirmed' : 'Pending Review',
    isEmergency: emergency, autoScheduled: emergency, adminNotes: b.adminNotes || (emergency ? 'Immediate emergency appointment auto-scheduled.' : ''),
    createdAt: new Date().toISOString(), priorityScore: priorityScore(priority, date, time)
  };
  appointments.unshift(appointee);
  persistAll();
  addNotification({ recipientId: doctor.id, title: emergency ? `🚨 EMERGENCY CASE: ${patient.name}` : `New Consultation Request: ${patient.name}`, message: `Appointment requested for ${date} at ${time}.`, time: '', type: 'appointment', appointmentId: appointee.id });
  addNotification({ recipientId: 'admin1', title: emergency ? `🚨 EMERGENCY TRIAGE: ${patient.name}` : `New Request: ${patient.name}`, message: `${doctor.name} • ${appointee.department}`, time: '', type: 'appointment', appointmentId: appointee.id });
  if (emergency) addNotification({ recipientId: patient.id, title: 'Emergency Appointment Confirmed', message: `Your emergency consultation with ${doctor.name} is scheduled for today.`, time: '', type: 'appointment', appointmentId: appointee.id });
  res.status(201).json({ appointment: appointee });
});

app.patch('/api/appointments/:id', authenticate, requireRole('admin','doctor'), (req, res) => {
  const item = appointments.find(a => a.id === req.params.id);
  if (!item) return res.status(404).json({ message: 'Appointment not found' });
  if (req.authUser!.role === 'doctor' && item.doctorId !== req.authUser!.doctorId && item.doctorId !== req.authUser!.id) return res.status(403).json({ message: 'You cannot modify this appointment' });
  const allowed = ['date','time','priority','adminNotes','doctorId','doctor','department','status'] as const;
  for (const key of allowed) if (req.body?.[key] !== undefined) (item as any)[key] = req.body[key];
  item.priorityScore = priorityScore(item.priority, item.date, item.time);
  persistAll();
  res.json({ appointment: item });
});

app.patch('/api/appointments/:id/status', authenticate, requireRole('admin','doctor'), (req, res) => {
  const item = appointments.find(a => a.id === req.params.id);
  if (!item) return res.status(404).json({ message: 'Appointment not found' });
  const status = req.body?.status as AppointmentStatus;
  if (!['Confirmed','Pending Review','Completed','Cancelled'].includes(status)) return res.status(400).json({ message: 'Invalid appointment status' });
  if (req.authUser!.role === 'doctor' && item.doctorId !== req.authUser!.doctorId && item.doctorId !== req.authUser!.id) return res.status(403).json({ message: 'You cannot update this appointment' });
  item.status = status;
  if (req.body?.adminNotes !== undefined) item.adminNotes = req.body.adminNotes;
  persistAll();
  addNotification({ recipientId: item.patientId, title: `Appointment ${status}: ${item.doctor}`, message: `Your appointment on ${item.date} at ${item.time} is now ${status}.`, time: '', type: 'appointment', appointmentId: item.id });
  addNotification({ recipientId: item.doctorId, title: `Appointment ${status}: ${item.patientName}`, message: `Consultation on ${item.date} at ${item.time} is now ${status}.`, time: '', type: 'appointment', appointmentId: item.id });
  res.json({ appointment: item });
});

app.delete('/api/appointments/:id', authenticate, requireRole('admin'), (req, res) => {
  const index = appointments.findIndex(a => a.id === req.params.id);
  if (index < 0) return res.status(404).json({ message: 'Appointment not found' });
  appointments.splice(index, 1);
  persistAll();
  res.status(204).send();
});

app.post('/api/appointments/:id/rate', authenticate, requireRole('patient'), (req, res) => {
  const item = appointments.find(a => a.id === req.params.id);
  if (!item) return res.status(404).json({ message: 'Appointment not found' });
  if (item.patientId !== req.authUser!.id && item.patientName.toLowerCase() !== req.authUser!.name.toLowerCase()) {
    return res.status(403).json({ message: 'You can only rate your own appointments' });
  }
  if (item.status === 'Cancelled') {
    return res.status(400).json({ message: 'Cancelled appointments cannot be rated' });
  }
  const rating = Number(req.body?.rating);
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ message: 'Rating must be between 1 and 5' });
  }
  const review = typeof req.body?.review === 'string' ? req.body.review.trim() : '';

  item.doctorRating = Math.round(rating);
  if (review) item.doctorReview = review;

  const doc = doctors.find(d => d.id === item.doctorId || d.name.toLowerCase() === item.doctor.toLowerCase());
  if (doc) {
    const ratedApps = appointments.filter(
      a => (a.doctorId === doc.id || a.doctor.toLowerCase() === doc.name.toLowerCase()) && typeof a.doctorRating === 'number'
    );
    const totalSum = doc.rating + ratedApps.reduce((sum, a) => sum + (a.doctorRating || 0), 0);
    const totalCount = 1 + ratedApps.length;
    doc.rating = Math.round((totalSum / totalCount) * 10) / 10;
    doc.ratingCount = totalCount;
  }

  persistAll();
  logEvent('RATE_DOCTOR', 'appointment', item.id, { doctorId: item.doctorId, rating: item.doctorRating });
  res.json({ appointment: item, doctor: doc });
});

app.get('/api/notifications', authenticate, (req, res) => {
  const u = req.authUser!;
  const list = notifications.filter(n => n.recipientId === u.id || (u.role === 'admin' && n.recipientId === 'admin1'));
  res.json({ notifications: list.map(n => ({ ...n, time: relativeTime(n.createdAt, n.time) })) });
});
app.patch('/api/notifications/:id/read', authenticate, (req, res) => {
  const n = notifications.find(x => x.id === req.params.id);
  if (!n) return res.status(404).json({ message: 'Notification not found' });
  if (n.recipientId !== req.authUser!.id && !(req.authUser!.role === 'admin' && n.recipientId === 'admin1')) return res.status(403).json({ message: 'Forbidden' });
  n.isRead = true; persistAll(); res.json({ notification: { ...n, time: relativeTime(n.createdAt, n.time) } });
});
app.post('/api/notifications/read-all', authenticate, (req, res) => {
  notifications.filter(n => n.recipientId === req.authUser!.id || (req.authUser!.role === 'admin' && n.recipientId === 'admin1')).forEach(n => n.isRead = true);
  persistAll();
  res.json({ message: 'Notifications marked as read' });
});

app.post('/api/admin/doctors', authenticate, requireRole('admin'), (req, res) => {
  const { name, specialty, email, phone, username, password, availability, image } = req.body ?? {};
  if (!name || !specialty || !email || !phone || !username || !password) return res.status(400).json({ message: 'Required doctor fields are missing' });
  if (password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters' });
  if (users.some(u => u.username.toLowerCase() === username.toLowerCase() || u.email.toLowerCase() === email.toLowerCase())) return res.status(409).json({ message: 'Username or email is already taken' });
  const id = `doc${Date.now()}`;
  const doctor = { id, doctorId: id, name: name.trim(), specialty: specialty.trim(), email: email.trim(), phone: phone.trim(), image, availability: availability || 'Daily (09:00 AM - 05:00 PM)', rating: 5 };
  doctors.push(doctor);
  users.push({ ...doctor, username: username.trim(), passwordHash: hashPassword(password), role: 'doctor' });
  persistAll();
  res.status(201).json({ doctor });
});

app.patch('/api/admin/doctors/:id', authenticate, requireRole('admin'), (req, res) => {
  const d = doctors.find(x => x.id === req.params.id);
  const u = users.find(x => x.id === req.params.id && x.role === 'doctor');
  if (!d || !u) return res.status(404).json({ message: 'Doctor not found' });
  const b = req.body ?? {};
  if ((b.username && b.username.toLowerCase() !== u.username.toLowerCase()) || (b.email && b.email.toLowerCase() !== u.email.toLowerCase())) {
    if (users.some(x => x.id !== u.id && ((b.username && x.username.toLowerCase() === String(b.username).toLowerCase()) || (b.email && x.email.toLowerCase() === String(b.email).toLowerCase())))) return res.status(409).json({ message: 'Username or email is already taken' });
  }
  for (const key of ['name','specialty','email','phone','image','availability'] as const) if (b[key] !== undefined) { (d as any)[key] = b[key]; (u as any)[key] = b[key]; }
  if (b.rating !== undefined && !Number.isNaN(Number(b.rating))) d.rating = Number(b.rating);
  if (b.username) u.username = String(b.username).trim();
  if (b.password) {
    if (String(b.password).length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters' });
    u.passwordHash = hashPassword(String(b.password));
    revokeUserSessions(u.id);
  }
  persistAll();
  res.json({ doctor: d });
});
app.delete('/api/admin/doctors/:id', authenticate, requireRole('admin'), (req, res) => {
  const di = doctors.findIndex(x => x.id === req.params.id);
  if (di < 0) return res.status(404).json({ message: 'Doctor not found' });
  doctors.splice(di, 1);
  revokeUserSessions(req.params.id);
  for (let i=users.length-1;i>=0;i--) if (users[i].id === req.params.id || users[i].doctorId === req.params.id) users.splice(i,1);
  persistAll();
  res.status(204).send();
});

app.get('/api/admin/patients', authenticate, requireRole('admin'), (_req, res) => res.json({ patients: users.filter(u => u.role === 'patient').map(publicUser) }));
app.get('/api/admin/stats', authenticate, requireRole('admin'), (_req, res) => res.json(adminStats()));
app.get('/api/admin/system-monitor', authenticate, requireRole('admin'), (_req, res) => {
  res.json(buildSystemMonitor({ appointments, doctors, users, departments, notifications, dataDirectory: DATA_DIR }));
});
app.get('/api/admin/audit-log', authenticate, requireRole('admin'), (req, res) => {
  const limit = Math.min(1000, Math.max(1, Number(req.query.limit) || 200));
  const offset = Math.max(0, Number(req.query.offset) || 0);
  res.json({ ...readLog(limit, offset), integrity: verifyLog() });
});
app.get('/api/admin/audit-log/verify', authenticate, requireRole('admin'), (_req, res) => res.json(verifyLog()));
app.get('/api/admin/data-summary', authenticate, requireRole('admin'), (_req, res) => res.json({
  storage: 'local .dat files',
  location: DATA_DIR,
  files: ['patients.dat', 'doctors.dat', 'admins.dat', 'doctor-users.dat', 'appointments.dat', 'notifications.dat', 'departments.dat', 'activity-log.dat', 'sessions.dat'],
  counts: { patients: users.filter(u => u.role === 'patient').length, doctors: doctors.length, admins: users.filter(u => u.role === 'admin').length, appointments: appointments.length, notifications: notifications.length, departments: departments.length }
}));
app.get('/api/admin/data/:entity', authenticate, requireRole('admin'), (req, res) => {
  const entity = String(req.params.entity).toLowerCase();
  const data: Record<string, unknown> = {
    patients: users.filter(u => u.role === 'patient').map(publicUser),
    doctors,
    admins: users.filter(u => u.role === 'admin').map(publicUser),
    appointments,
    notifications,
    departments
  };
  if (!(entity in data)) return res.status(404).json({ message: 'Unknown data entity' });
  res.json({ entity, records: data[entity] });
});
app.get('/api/doctor/stats', authenticate, requireRole('doctor'), (req, res) => res.json(doctorStats(req.authUser!.doctorId || req.authUser!.id)));
app.get('/api/patient/stats', authenticate, requireRole('patient'), (req, res) => {
  const mine = appointments.filter(a => a.patientId === req.authUser!.id);
  res.json({ total: mine.length, upcoming: mine.filter(a => a.status === 'Confirmed' && !isPastAppointment(a)).length, completed: mine.filter(a => a.status === 'Completed').length, pending: mine.filter(a => a.status === 'Pending Review').length });
});

app.patch('/api/auth/password', authenticate, (req, res) => {
  const { oldPassword, newPassword } = req.body ?? {};
  if (!oldPassword || !newPassword || String(newPassword).length < 8) return res.status(400).json({ message: 'A new password of at least 8 characters is required' });
  const user = req.authUser!;
  if (!verifyPassword(String(oldPassword), user.passwordHash)) return res.status(401).json({ message: 'Current password is incorrect' });
  user.passwordHash = hashPassword(String(newPassword));
  persistAll();
  res.json({ message: 'Password changed successfully' });
});

app.patch('/api/profile', authenticate, (req, res) => {
  const u = req.authUser!;
  const allowed = ['name','phone','bio','location','image','availability','age','gender','twoFactorEnabled'] as const;
  for (const key of allowed) if (req.body?.[key] !== undefined) (u as any)[key] = req.body[key];
  persistAll();
  res.json({ user: publicUser(u) });
});

app.use((_req, res) => res.status(404).json({ message: 'API route not found' }));
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON body' });
  console.error(err);
  res.status(500).json({ message: 'Internal server error' });
});

function newAppointmentId(emergency: boolean) {
  let id = '';
  do { id = `${emergency ? 'EMG' : 'REQ'}-${Math.floor(100 + Math.random() * 900)}-${Date.now().toString().slice(-4)}`; }
  while (appointments.some(a => a.id === id));
  return id;
}
function today() { return new Date().toISOString().slice(0,10); }
function isSlotInPast(slot: string, date: string) {
  if (!slot || slot.startsWith('ASAP')) return false;
  const d = new Date(`${date}T00:00:00`);
  const now = new Date(); d.setHours(0,0,0,0);
  const todayD = new Date(); todayD.setHours(0,0,0,0);
  if (d < todayD) return true; if (d > todayD) return false;
  const m = slot.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i); if (!m) return false;
  let h = Number(m[1]); const min = Number(m[2]); const mod=m[3].toUpperCase();
  if (mod==='PM' && h<12) h+=12; if (mod==='AM' && h===12) h=0;
  d.setHours(h,min,0,0); return d <= now;
}
function isPastAppointment(a: Appointment) { return isSlotInPast(a.time,a.date); }
function priorityScore(p: AppointmentPriority,date:string,time:string) {
  const base = p==='Emergency'?100000:p==='High'?50000:p==='Normal'?20000:10000;
  const dt = new Date(`${date} ${time||'12:00 PM'}`).getTime();
  const boost = Number.isNaN(dt)?0:Math.max(0,1000-Math.floor((dt-Date.now())/3600000));
  return base+boost;
}
function sortAppointments(list: Appointment[]) {
  return [...list].sort((a,b)=>(b.priorityScore||0)-(a.priorityScore||0) || new Date(`${a.date} ${a.time}`).getTime()-new Date(`${b.date} ${b.time}`).getTime());
}
function adminStats() {
  const todayStr=today();
  const uniquePatients=new Set(appointments.map(a=>a.patientId)).size;
  return { totalPatients: Math.max(users.filter(u=>u.role==='patient').length, uniquePatients), activeDoctors: doctors.length, todayAppointments: appointments.filter(a=>a.date===todayStr&&a.status==='Confirmed').length, pendingRequests: appointments.filter(a=>a.status==='Pending Review').length, emergencyCount: appointments.filter(a=>(a.priority==='Emergency'||a.isEmergency)&&!['Cancelled','Completed'].includes(a.status)).length, completedCount: appointments.filter(a=>a.status==='Completed').length };
}
function doctorStats(id:string) {
  const mine=appointments.filter(a=>a.doctorId===id);
  const todayStr=today();
  return { todayCount:mine.filter(a=>a.date===todayStr&&a.status==='Confirmed').length, pendingCount:mine.filter(a=>a.status==='Pending Review').length, emergencyCount:mine.filter(a=>(a.priority==='Emergency'||a.isEmergency)&&!['Cancelled','Completed'].includes(a.status)).length, completedCount:mine.filter(a=>a.status==='Completed').length };
}

const server = app.listen(PORT, () => {
  logEvent('SERVER_START', 'system', 'api', { port: PORT }, 'system');
  console.log(`MediCare API running on http://localhost:${PORT}\nData folder: ${DATA_DIR}`);
});
server.on('error', (err: NodeJS.ErrnoException) => {
  console.error(err.code === 'EADDRINUSE' ? `Port ${PORT} is already in use - is another copy of the API running?` : err);
  process.exit(1);
});
for (const sig of ['SIGINT', 'SIGTERM'] as const) process.on(sig, () => {
  logEvent('SERVER_STOP', 'system', 'api', { signal: sig }, 'system');
  process.exit(0);
});
