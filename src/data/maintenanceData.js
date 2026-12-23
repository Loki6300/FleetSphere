export const SERVICE_TYPES = [
  'Engine Oil & Filter',
  'Brake Pad & Rotor Service',
  'Tire Rotation & Alignment',
  'EV Battery Diagnostics',
  'Transmission Inspection',
  'Annual Safety Inspection',
  'AC & Cooling System Service',
];

export const MAINTENANCE_STATUSES = [
  'Scheduled',
  'In Progress',
  'Completed',
  'Overdue',
];

/**
 * Returns true if the next service date is within the next 14 days (upcoming).
 */
export function isUpcomingServiceDate(dateStr) {
  if (!dateStr) return false;
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return false;
  const now = new Date();
  const diffDays = (target - now) / (1000 * 60 * 60 * 24);
  return diffDays >= 0 && diffDays <= 14;
}
