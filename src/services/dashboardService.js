import api from './api';

export async function fetchDashboardSummary() {
  const response = await api.get('/dashboard/summary');
  return response.data;
}

export async function fetchDashboardTripStats() {
  const response = await api.get('/dashboard/trip-stats');
  return response.data;
}

export async function fetchDashboardFuelExpenses() {
  const response = await api.get('/dashboard/fuel-expenses');
  return response.data;
}

export async function fetchDashboardRecentTrips(limit = 10) {
  const response = await api.get('/dashboard/recent-trips', {
    params: { limit },
  });
  return response.data;
}

export async function fetchDashboardData(limit = 10) {
  const [summary, tripStats, fuelExpenses, recentTrips] = await Promise.all([
    fetchDashboardSummary(),
    fetchDashboardTripStats(),
    fetchDashboardFuelExpenses(),
    fetchDashboardRecentTrips(limit),
  ]);

  return {
    summary,
    tripStats,
    fuelExpenses,
    recentTrips,
  };
}
