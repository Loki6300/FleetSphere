import { useEffect, useState } from 'react';
import { fetchDashboardData } from '../services/dashboardService';
import { KpiCard } from './KpiCard';
import { TripStatsChart } from './TripStatsChart';
import { FuelExpensesChart } from './FuelExpensesChart';
import { RecentTripsTable } from './RecentTripsTable';

export function DashboardPage({ searchQuery }) {
  const [summary, setSummary] = useState(null);
  const [tripStats, setTripStats] = useState([]);
  const [fuelExpenses, setFuelExpenses] = useState([]);
  const [recentTrips, setRecentTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const handleRetry = () => {
    setLoading(true);
    setError('');
    setReloadKey((prev) => prev + 1);
  };

  useEffect(() => {
    let cancelled = false;

    fetchDashboardData(10)
      .then((data) => {
        if (cancelled) return;
        setError('');
        setSummary(data.summary);
        setTripStats(Array.isArray(data.tripStats) ? data.tripStats : []);
        setFuelExpenses(
          Array.isArray(data.fuelExpenses) ? data.fuelExpenses : []
        );
        setRecentTrips(
          Array.isArray(data.recentTrips) ? data.recentTrips : []
        );
      })
      .catch((err) => {
        if (cancelled) return;
        const status = err?.status;
        if (status === 401) {
          setError(
            'Authentication required (401). Sign in with a valid JWT token to load live dashboard data.'
          );
        } else {
          setError(
            err?.message || 'Unable to reach the FleetSphere backend API.'
          );
        }
        setSummary(null);
        setTripStats([]);
        setFuelExpenses([]);
        setRecentTrips([]);
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const totalVehicles = summary?.total_vehicles ?? 0;
  const availableVehicles = summary?.available_vehicles ?? 0;
  const activeDrivers = summary?.active_drivers ?? 0;
  const totalDrivers = summary?.total_drivers ?? 0;
  const activeTrips = summary?.active_trips ?? 0;
  const maintenanceAlerts = summary?.maintenance_alerts ?? 0;
  const inMaintenance = summary?.vehicles_in_maintenance ?? 0;

  const readyPct =
    totalVehicles > 0
      ? `${Math.round((availableVehicles / totalVehicles) * 100)}% ready`
      : '0% ready';

  const kpiCards = [
    {
      id: 'total-vehicles',
      label: 'Total Vehicles',
      value: loading ? '—' : String(totalVehicles),
      trend: loading ? '...' : 'Fleet total',
      trendTone: 'is-positive',
      subtext: `${inMaintenance} in maintenance`,
      icon: 'truck',
      tone: 'tone-blue',
    },
    {
      id: 'available-vehicles',
      label: 'Available Vehicles',
      value: loading ? '—' : String(availableVehicles),
      trend: loading ? '...' : readyPct,
      trendTone: 'is-positive',
      subtext: 'Ready for immediate dispatch',
      icon: 'checkCircle',
      tone: 'tone-emerald',
    },
    {
      id: 'active-drivers',
      label: 'Active Drivers',
      value: loading ? '—' : String(activeDrivers),
      trend: loading ? '...' : `of ${totalDrivers} total`,
      trendTone: 'is-positive',
      subtext: 'Drivers available or on shift',
      icon: 'users',
      tone: 'tone-indigo',
    },
    {
      id: 'active-trips',
      label: 'Active Trips',
      value: loading ? '—' : String(activeTrips),
      trend: loading ? '...' : 'Live dispatches',
      trendTone: 'is-neutral',
      subtext: 'Scheduled, in transit & delayed',
      icon: 'route',
      tone: 'tone-sky',
    },
    {
      id: 'maintenance-alerts',
      label: 'Maintenance Alerts',
      value: loading ? '—' : String(maintenanceAlerts),
      trend: maintenanceAlerts > 0 ? 'Attention' : 'All clear',
      trendTone: maintenanceAlerts > 0 ? 'is-warning' : 'is-positive',
      subtext: 'Scheduled, in progress & overdue',
      icon: 'alertTriangle',
      tone: 'tone-amber',
    },
  ];

  return (
    <>
      {error && (
        <div className="dashboard-status-banner is-error" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="btn-secondary"
            onClick={handleRetry}
          >
            Retry
          </button>
        </div>
      )}

      <section className="kpi-grid" aria-label="Key Fleet Metrics">
        {kpiCards.map((metric) => (
          <KpiCard key={metric.id} metric={metric} />
        ))}
      </section>

      <div className="charts-grid">
        <TripStatsChart tripStats={tripStats} loading={loading} />
        <FuelExpensesChart fuelExpenses={fuelExpenses} loading={loading} />
      </div>

      <RecentTripsTable
        trips={recentTrips}
        searchQuery={searchQuery}
        loading={loading}
      />
    </>
  );
}
