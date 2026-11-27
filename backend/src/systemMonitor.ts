export interface SystemMonitorProcess {
  id: string;
  name: string;
  state: 'Running' | 'Queued' | 'Waiting' | 'Blocked';
  count: number;
  detail: string;
}

export interface SystemMonitorSnapshot {
  generatedAt: string;
  systemStatus: {
    level: 'Healthy' | 'Warning' | 'Critical';
    message: string;
    uptime: number;
  };
  processes: SystemMonitorProcess[];
  priorityQueue: Array<{
    id: string;
    patient: string;
    doctor: string;
    priority: string;
    score: number;
    status: string;
  }>;
  fcfsQueue: Array<{
    id: string;
    patient: string;
    priority: string;
    createdAt: string;
  }>;
  resources: {
    doctors: { total: number; active: number; free: number; utilization: number };
    queue: { pendingRequests: number; emergency: number; awaitingReview: number };
    departments: { total: number; active: number };
    beds: { total: number; occupied: number; free: number };
    equipment: { total: number; available: number; utilization: number };
    deadlockRisk: boolean;
  };
  concurrency: {
    activeOperations: number;
    parallelism: number;
  };
  fileSystem: {
    model: string;
    records: number;
    dataDirectory: string;
  };
  memory: {
    usedPercent: number;
    allocated: number;
    capacity: number;
  };
}

export function buildSystemMonitor({
  appointments,
  doctors,
  users,
  departments,
  notifications = [],
  dataDirectory = 'server/data'
}: {
  appointments: any[];
  doctors: any[];
  users: any[];
  departments: any[];
  notifications?: any[];
  dataDirectory?: string;
}): SystemMonitorSnapshot {
  const pendingRequests = appointments.filter((a) => a.status === 'Pending Review').length;
  const emergencyQueue = appointments.filter((a) => (a.priority === 'Emergency' || a.isEmergency) && !['Completed', 'Cancelled'].includes(a.status)).length;
  const activeDoctorIds = new Set(appointments.filter((a) => a.status !== 'Cancelled').map((a) => a.doctorId));
  const activeDoctorCount = [...activeDoctorIds].filter(Boolean).length;
  const totalDoctors = doctors.length;
  const freeDoctors = Math.max(0, totalDoctors - activeDoctorCount);
  const totalBeds = Math.max(8, totalDoctors * 2);
  const occupiedBeds = Math.min(totalBeds, emergencyQueue + pendingRequests);
  const freeBeds = Math.max(0, totalBeds - occupiedBeds);
  const totalEquipment = Math.max(10, totalDoctors * 3);
  const availableEquipment = Math.max(0, totalEquipment - Math.min(totalEquipment, emergencyQueue + pendingRequests));
  const utilization = totalDoctors === 0 ? 0 : Math.round((activeDoctorCount / totalDoctors) * 100);
  const queueLoad = appointments.length === 0 ? 0 : Math.min(100, Math.round((pendingRequests / Math.max(appointments.length, 1)) * 100));
  const memoryUsed = users.length + doctors.length + appointments.length + notifications.length + departments.length;
  const facilityCapacity = Math.max(50, users.length + doctors.length + departments.length + appointments.length + notifications.length + 25);
  const usedPercent = Math.min(100, Math.round((memoryUsed / facilityCapacity) * 100));

  const priorityQueue = [...appointments]
    .sort((a, b) => ((b.priorityScore ?? 0) + (b.priority === 'Emergency' ? 10000 : 0)) - ((a.priorityScore ?? 0) + (a.priority === 'Emergency' ? 10000 : 0)))
    .slice(0, 5)
    .map((a) => ({
      id: a.id,
      patient: a.patientName,
      doctor: a.doctor,
      priority: a.priority,
      score: a.priorityScore ?? 0,
      status: a.status
    }));

  const fcfsQueue = [...appointments]
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .slice(0, 5)
    .map((a) => ({
      id: a.id,
      patient: a.patientName,
      priority: a.priority,
      createdAt: a.createdAt
    }));

  const deadlockRisk = pendingRequests > 0 && freeDoctors === 0 && emergencyQueue > 0;

  const processes: SystemMonitorProcess[] = [
    {
      id: 'priority-scheduler',
      name: 'Priority Scheduling',
      state: emergencyQueue > 0 ? 'Running' : 'Queued',
      count: emergencyQueue,
      detail: emergencyQueue > 0 ? 'Critical cases are being prioritized' : 'No urgent cases in the active queue'
    },
    {
      id: 'fcfs-scheduler',
      name: 'Appointments (FCFS)',
      state: pendingRequests > 0 ? 'Waiting' : 'Running',
      count: pendingRequests,
      detail: pendingRequests > 0 ? 'Pending appointments are awaiting review' : 'Queue is clear'
    },
    {
      id: 'hospital-activities',
      name: 'Hospital Activities',
      state: 'Running',
      count: appointments.length,
      detail: `${appointments.filter((a) => a.status === 'Confirmed').length} confirmed consultations active`
    },
    {
      id: 'resource-allocation',
      name: 'Doctor / Bed / Equipment Allocation',
      state: freeDoctors > 0 ? 'Running' : 'Blocked',
      count: Math.max(0, totalDoctors - freeDoctors),
      detail: `${freeDoctors} free specialists • ${freeBeds} beds available`
    },
    {
      id: 'system-watchdog',
      name: 'System Watchdog',
      state: deadlockRisk ? 'Blocked' : 'Running',
      count: deadlockRisk ? 1 : 0,
      detail: deadlockRisk ? 'Resource contention detected' : 'No contention or deadlock risk'
    }
  ];

  let level: 'Healthy' | 'Warning' | 'Critical' = 'Healthy';
  let message = 'All hospital systems are operating normally.';

  if (deadlockRisk || emergencyQueue >= 3 || pendingRequests >= 10) {
    level = 'Critical';
    message = 'High load: resource contention and urgent case management need attention.';
  } else if (pendingRequests > 3 || queueLoad > 40 || utilization > 75) {
    level = 'Warning';
    message = 'Elevated demand: review queue pressure and specialist availability.';
  }

  return {
    generatedAt: new Date().toISOString(),
    systemStatus: {
      level,
      message,
      uptime: Math.max(1, Math.round((appointments.length + pendingRequests + emergencyQueue + totalDoctors) * 4.2))
    },
    processes,
    priorityQueue,
    fcfsQueue,
    resources: {
      doctors: {
        total: totalDoctors,
        active: activeDoctorCount,
        free: freeDoctors,
        utilization
      },
      queue: {
        pendingRequests,
        emergency: emergencyQueue,
        awaitingReview: pendingRequests
      },
      departments: {
        total: departments.length,
        active: new Set(appointments.map((a) => a.department).filter(Boolean)).size
      },
      beds: {
        total: totalBeds,
        occupied: occupiedBeds,
        free: freeBeds
      },
      equipment: {
        total: totalEquipment,
        available: availableEquipment,
        utilization: totalEquipment === 0 ? 0 : Math.round(((totalEquipment - availableEquipment) / totalEquipment) * 100)
      },
      deadlockRisk
    },
    concurrency: {
      activeOperations: Math.min(100, appointments.length + notifications.length + pendingRequests),
      parallelism: Math.max(1, Math.min(8, Math.ceil((totalDoctors + emergencyQueue + pendingRequests) / 2)))
    },
    fileSystem: {
      model: 'local .dat files',
      records: appointments.length + users.length + doctors.length + notifications.length + departments.length,
      dataDirectory
    },
    memory: {
      usedPercent: usedPercent,
      allocated: memoryUsed,
      capacity: facilityCapacity
    }
  };
}
