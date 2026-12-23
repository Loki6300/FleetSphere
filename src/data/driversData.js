export const DRIVER_STATUSES = ['Available', 'On Trip', 'Inactive'];

/**
 * Returns true if the license expiry date is within the next 60 days (or already past).
 */
export function isLicenseExpiringSoon(expiryDateStr) {
  if (!expiryDateStr) return false;
  const expiry = new Date(`${expiryDateStr}T00:00:00`);
  if (Number.isNaN(expiry.getTime())) return false;
  const now = new Date();
  const diffDays = (expiry - now) / (1000 * 60 * 60 * 24);
  return diffDays <= 60;
}

export function getInitials(name) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}
