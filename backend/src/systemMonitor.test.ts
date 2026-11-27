import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSystemMonitor } from './systemMonitor.js';

test('buildSystemMonitor derives live OS-style status from real hospital data', () => {
  const appointments = [
    { id: 'A1', priority: 'Emergency', status: 'Confirmed', createdAt: '2026-10-09T09:00:00.000Z', patientId: 'p1', doctorId: 'd1', department: 'Cardiology', reason: 'Chest pain' },
    { id: 'A2', priority: 'High', status: 'Pending Review', createdAt: '2026-10-09T09:05:00.000Z', patientId: 'p2', doctorId: 'd2', department: 'Pediatrics', reason: 'Fever' },
    { id: 'A3', priority: 'Normal', status: 'Confirmed', createdAt: '2026-10-09T09:10:00.000Z', patientId: 'p3', doctorId: 'd3', department: 'Orthopedics', reason: 'Knee pain' },
  ] as any[];

  const doctors = [
    { id: 'd1', doctorId: 'd1', name: 'Dr. One', specialty: 'Cardiology' },
    { id: 'd2', doctorId: 'd2', name: 'Dr. Two', specialty: 'Pediatrics' },
    { id: 'd3', doctorId: 'd3', name: 'Dr. Three', specialty: 'Orthopedics' },
  ] as any[];

  const users = [
    { id: 'p1', role: 'patient' },
    { id: 'p2', role: 'patient' },
    { id: 'p3', role: 'patient' },
    { id: 'admin1', role: 'admin' },
  ] as any[];

  const departments = ['Cardiology', 'Pediatrics', 'Orthopedics'];
  const monitor = buildSystemMonitor({ appointments, doctors, users, departments });

  assert.equal(monitor.priorityQueue.length, 3);
  assert.equal(monitor.fcfsQueue.length, 3);
  assert.equal(monitor.resources.doctors.total, 3);
  assert.equal(monitor.resources.queue.pendingRequests, 1);
  assert.equal(monitor.processes.length, 5);
  assert.ok(['Healthy', 'Warning', 'Critical'].includes(monitor.systemStatus.level));
});
