/**
 * Shared TypeScript types for the MediCare Hospital frontend.
 * These mirror the backend types in server/src/types.ts.
 */

export type Role = 'patient' | 'doctor' | 'admin';

export type AppointmentPriority = 'Emergency' | 'High' | 'Normal' | 'Routine';
export type AppointmentStatus  = 'Confirmed' | 'Pending Review' | 'Completed' | 'Cancelled';
export type NotificationType   = 'appointment' | 'system' | 'message';

/** Authenticated user shape returned by /api/auth/me */
export interface UserAccount {
  id: string;
  username: string;
  email: string;
  name: string;
  role: Role;
  doctorId?: string;
  specialty?: string;
  phone?: string;
  image?: string;
  bio?: string;
  availability?: string;
  location?: string;
  age?: number;
  gender?: string;
  twoFactorEnabled?: boolean;
}

/** Doctor record shape returned by /api/doctors */
export interface Doctor {
  id: string;
  doctorId: string;
  name: string;
  specialty: string;
  email: string;
  phone: string;
  image?: string;
  availability: string;
  rating: number;
}

/** Appointment shape returned by /api/appointments */
export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  phone: string;
  age?: number;
  gender?: string;
  department: string;
  doctorId: string;
  doctor: string;
  date: string;
  time: string;
  reason: string;
  priority: AppointmentPriority;
  status: AppointmentStatus;
  adminNotes?: string;
  createdAt: string;
  isEmergency?: boolean;
  autoScheduled?: boolean;
  priorityScore?: number;
}

/** Notification shape returned by /api/notifications */
export interface Notification {
  id: string;
  recipientId: string;
  title: string;
  message: string;
  time: string;
  isRead: boolean;
  type: NotificationType;
  appointmentId?: string;
}

/** Admin dashboard stats */
export interface AdminStats {
  totalPatients: number;
  activeDoctors: number;
  todayAppointments: number;
  pendingRequests: number;
  emergencyCount: number;
  completedCount: number;
}

/** Doctor dashboard stats */
export interface DoctorStats {
  todayCount: number;
  pendingCount: number;
  emergencyCount: number;
  completedCount: number;
}

/** Patient dashboard stats */
export interface PatientStats {
  total: number;
  upcoming: number;
  completed: number;
  pending: number;
}
