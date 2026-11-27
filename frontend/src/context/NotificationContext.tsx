import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { api } from '../services/api';
import { useAuth } from './AuthContext';

export interface Notification {
  id: string; recipientId: string; title: string; message: string; time: string;
  isRead: boolean; type: 'appointment' | 'system' | 'message'; appointmentId?: string;
}
interface NotificationContextType {
  notifications: Notification[]; userNotifications: Notification[]; unreadCount: number;
  markAsRead: (id: string) => Promise<void>; markAllAsRead: () => Promise<void>;
  addNotification: (n: Omit<Notification, 'id'|'isRead'>) => Promise<void>;
}
const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const refresh = async () => {
    if (!user) { setNotifications([]); return; }
    try { const r = await api<{ notifications: Notification[] }>('/notifications'); setNotifications(r.notifications); }
    catch (e) { console.error(e); }
  };
  useEffect(() => { refresh(); const timer = setInterval(refresh, 5000); return () => clearInterval(timer); }, [user?.id]);

  const userNotifications = notifications;
  const markAsRead = async (id: string) => { await api(`/notifications/${id}/read`, { method: 'PATCH' }); await refresh(); };
  const markAllAsRead = async () => { await api('/notifications/read-all', { method: 'POST' }); await refresh(); };
  const addNotification = async (_n: Omit<Notification,'id'|'isRead'>) => { await refresh(); };
  return <NotificationContext.Provider value={{ notifications, userNotifications, unreadCount: userNotifications.filter(n=>!n.isRead).length, markAsRead, markAllAsRead, addNotification }}>{children}</NotificationContext.Provider>;
}
export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotifications must be used within NotificationProvider');
  return context;
}
