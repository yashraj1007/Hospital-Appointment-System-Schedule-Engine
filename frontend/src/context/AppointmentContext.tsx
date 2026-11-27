import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { format } from 'date-fns';
import { api } from '../services/api';

export type AppointmentPriority = 'Emergency' | 'High' | 'Normal' | 'Routine';
export type AppointmentStatus = 'Confirmed' | 'Pending Review' | 'Completed' | 'Cancelled';
export interface Appointment {
  id: string; patientId: string; patientName: string; phone: string; age?: number; gender?: string;
  department: string; doctorId: string; doctor: string; date: string; time: string; reason: string;
  priority: AppointmentPriority; status: AppointmentStatus; adminNotes?: string; createdAt: string;
  isEmergency?: boolean; autoScheduled?: boolean; priorityScore?: number;
  doctorRating?: number; doctorReview?: string;
}
interface AppointmentContextType {
  appointments: Appointment[]; liveCurrentTime: Date;
  addAppointment: (appointment: Omit<Appointment,'id'|'createdAt'|'priorityScore'>) => Promise<Appointment>;
  updateAppointment: (id: string, updates: Partial<Appointment>) => Promise<void>;
  updateStatus: (id: string, status: AppointmentStatus, adminNotes?: string) => Promise<void>;
  rateDoctor: (id: string, rating: number, review?: string) => Promise<void>;
  deleteAppointment: (id: string) => Promise<void>;
  getDoctorAppointments: (doctorId?: string, doctorName?: string) => Appointment[];
  getPatientAppointments: (patientId?: string, patientName?: string) => Appointment[];
  getPendingRequests: () => Appointment[]; getEmergencyAppointments: () => Appointment[];
  getDoctorBookedSlots: (doctorId: string, dateStr: string) => string[];
  getDoctorTodayStats: (doctorId?: string, doctorName?: string) => {todayCount:number;pendingCount:number;emergencyCount:number;completedCount:number};
  getAdminStats: () => {totalPatients:number;activeDoctors:number;todayAppointments:number;pendingRequests:number;emergencyCount:number;completedCount:number};
}
const AppointmentContext = createContext<AppointmentContextType | undefined>(undefined);

export function isSlotInPast(slotStr:string,date:string|Date) {
  if (!slotStr || slotStr.startsWith('ASAP')) return false;
  const target = new Date(typeof date === 'string' ? `${date}T00:00:00` : date);
  const now = new Date(); target.setHours(0,0,0,0); const today=new Date(); today.setHours(0,0,0,0);
  if(target<today)return true;if(target>today)return false;
  const m=slotStr.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);if(!m)return false;
  let h=+m[1];const min=+m[2];if(m[3].toUpperCase()==='PM'&&h<12)h+=12;if(m[3].toUpperCase()==='AM'&&h===12)h=0;
  target.setHours(h,min,0,0);return target<=now;
}

export function AppointmentProvider({ children }: { children: ReactNode }) {
  const [appointments,setAppointments]=useState<Appointment[]>([]);
  const [liveCurrentTime,setLiveCurrentTime]=useState(new Date());

  const refresh=async()=>{try{const r=await api<{appointments:Appointment[]}>('/appointments');setAppointments(r.appointments);}catch(e){console.error(e);}};
  useEffect(()=>{refresh();const clock=setInterval(()=>setLiveCurrentTime(new Date()),1000);const poll=setInterval(refresh,5000);return()=>{clearInterval(clock);clearInterval(poll)}},[]);

  const addAppointment=async(data:any)=>{
    const r=await api<{appointment:Appointment}>('/appointments',{method:'POST',body:JSON.stringify(data)});
    await refresh();return r.appointment;
  };
  const updateAppointment=async(id:string,updates:Partial<Appointment>)=>{
    await api(`/appointments/${id}`,{method:'PATCH',body:JSON.stringify(updates)});await refresh();
  };
  const updateStatus=async(id:string,status:AppointmentStatus,adminNotes?:string)=>{
    await api(`/appointments/${id}/status`,{method:'PATCH',body:JSON.stringify({status,adminNotes})});await refresh();
  };
  const rateDoctor=async(id:string,rating:number,review?:string)=>{
    await api(`/appointments/${id}/rate`,{method:'POST',body:JSON.stringify({rating,review})});await refresh();
  };
  const deleteAppointment=async(id:string)=>{await api(`/appointments/${id}`,{method:'DELETE'});await refresh();};

  const getDoctorAppointments=(doctorId?:string,doctorName?:string)=>appointments.filter(a=>(doctorId&&a.doctorId===doctorId)||(doctorName&&a.doctor.toLowerCase()===doctorName.toLowerCase()));
  const getPatientAppointments=(patientId?:string,patientName?:string)=>appointments.filter(a=>(patientId&&a.patientId===patientId)||(patientName&&a.patientName.toLowerCase()===patientName.toLowerCase()));
  const getPendingRequests=()=>appointments.filter(a=>a.status==='Pending Review');
  const getEmergencyAppointments=()=>appointments.filter(a=>a.priority==='Emergency'||a.isEmergency);
  const getDoctorBookedSlots=(doctorId:string,dateStr:string)=>appointments.filter(a=>a.doctorId===doctorId&&a.date===dateStr&&['Confirmed','Pending Review'].includes(a.status)).map(a=>a.time);
  const getDoctorTodayStats=(doctorId?:string,doctorName?:string)=>{
    const mine=getDoctorAppointments(doctorId,doctorName),today=format(new Date(),'yyyy-MM-dd');
    return {todayCount:mine.filter(a=>a.date===today&&a.status==='Confirmed').length,pendingCount:mine.filter(a=>a.status==='Pending Review').length,emergencyCount:mine.filter(a=>(a.priority==='Emergency'||a.isEmergency)&&!['Completed','Cancelled'].includes(a.status)).length,completedCount:mine.filter(a=>a.status==='Completed').length};
  };
  const getAdminStats=()=>{
    const today=format(new Date(),'yyyy-MM-dd');
    return {totalPatients:new Set(appointments.map(a=>a.patientId)).size,activeDoctors:new Set(appointments.map(a=>a.doctorId)).size,todayAppointments:appointments.filter(a=>a.date===today&&a.status==='Confirmed').length,pendingRequests:getPendingRequests().length,emergencyCount:appointments.filter(a=>(a.priority==='Emergency'||a.isEmergency)&&!['Completed','Cancelled'].includes(a.status)).length,completedCount:appointments.filter(a=>a.status==='Completed').length};
  };
  return <AppointmentContext.Provider value={{appointments,liveCurrentTime,addAppointment,updateAppointment,updateStatus,rateDoctor,deleteAppointment,getDoctorAppointments,getPatientAppointments,getPendingRequests,getEmergencyAppointments,getDoctorBookedSlots,getDoctorTodayStats,getAdminStats}}>{children}</AppointmentContext.Provider>;
}
export function useAppointments(){const c=useContext(AppointmentContext);if(!c)throw new Error('useAppointments must be used within AppointmentProvider');return c;}
