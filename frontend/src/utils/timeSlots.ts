/**
 * NOTE: Departments and Doctors are fetched live from the API.
 * Do NOT hardcode them here — use AuthContext.doctorsList and
 * the /api/departments endpoint instead.
 *
 * This file only exports time-slot generation utilities.
 */

// Single configuration constant for all daily slots
export const SLOT_CONFIG = {
  startHour: 8, // 08:00 AM
  endHour: 24,  // 12:00 AM midnight
  intervalMinutes: 30
};

// Generates time slots continuously from startHour up to 12:00 AM (midnight)
export const generateDailyTimeSlots = (config = SLOT_CONFIG): string[] => {
  const slots: string[] = [];
  const totalMinutes = (config.endHour - config.startHour) * 60;

  for (let m = 0; m <= totalMinutes; m += config.intervalMinutes) {
    const currentTotalMin = config.startHour * 60 + m;
    const hour = Math.floor(currentTotalMin / 60);
    const minute = currentTotalMin % 60;

    if (hour > 24) break;

    // Format display string
    const modifier = (hour >= 12 && hour < 24) ? 'PM' : 'AM';
    let displayHour = hour % 12;
    if (displayHour === 0) displayHour = 12;

    const formatted = `${displayHour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')} ${modifier}`;
    slots.push(formatted);
  }
  return slots;
};

export const TIME_SLOTS = generateDailyTimeSlots();

// Appointments come from the backend via /api/appointments — do not hardcode them here.
