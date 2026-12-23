export function getTodayDateString() {
  return new Date().toISOString().slice(0, 10);
}

export function getDateAfterDays(days) {
  const target = new Date();
  target.setDate(target.getDate() + days);
  return target.toISOString().slice(0, 10);
}
