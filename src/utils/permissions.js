const WRITE_ROLES = new Set(['admin', 'dispatcher']);

export function normalizeUserRole(userOrRole) {
  const rawRole =
    typeof userOrRole === 'string' ? userOrRole : userOrRole?.role;
  return typeof rawRole === 'string' ? rawRole.trim().toLowerCase() : 'viewer';
}

export function canWriteFleetRecords(userOrRole) {
  return WRITE_ROLES.has(normalizeUserRole(userOrRole));
}
