export type Role = 'patient' | 'doctor' | 'admin';
export type AppointmentPriority = 'Emergency' | 'High' | 'Normal' | 'Routine';
export type AppointmentStatus = 'Confirmed' | 'Pending Review' | 'Completed' | 'Cancelled';

export interface User {
  id: string;
  username: string;
  email: string;
  name: string;
  passwordHash: string;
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
  ratingCount?: number;
}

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
  doctorRating?: number;
  doctorReview?: string;
}

export interface Notification {
  id: string;
  recipientId: string;
  title: string;
  message: string;
  time: string;
  createdAt?: string;
  isRead: boolean;
  type: 'appointment' | 'system' | 'message';
  appointmentId?: string;
}
