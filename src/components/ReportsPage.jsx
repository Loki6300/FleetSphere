import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  downloadReportsCsv,
  fetchAllReports,
} from '../services/reportService';
import { Icon } from './Icons';
import { KpiCard } from './KpiCard';

const STATUS_COLORS = {
  Completed: '#059669',
  'In Transit': '#0284c7',
  Scheduled: '#d97706',
  'In Progress': '#2563eb',
  Overdue: '#dc2626',
  Delayed: '#dc2626',
  Cancelled: '#64748b',
  Available: '#10b981',
  'On Trip': '#2563eb',
  'In Maintenance': '#f59e0b',
};

export function ReportsPage() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [overview, setOverview] = useState(null);
  const [vehiclePerformance, setVehiclePerformance] = useState([]);
  const [fuelAnalysis, setFuelAnalysis] = useState(null);
  const [maintenanceAnalysis, setMaintenanceAnalysis] = useState(null);

  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const dateRangeInvalid =
    Boolean(startDate) && Boolean(endDate) && endDate < startDate;

  const handleRetry = () => {
    setLoading(true);
    setError('');
    setReloadKey((prev) => prev + 1);
  };

  useEffect(() => {
    if (dateRangeInvalid) {
      return;
    }

    let cancelled = false;

    fetchAllReports(startDate, endDate)
      .then((data) => {
        if (cancelled) return;
        setError('');
        setOverview(data.overview);
        setVehiclePerformance(data.vehiclePerformance);
        setFuelAnalysis(data.fuelAnalysis);
        setMaintenanceAnalysis(data.maintenanceAnalysis);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err?.status === 401) {
          setError(
            'Authentication required (401). Sign in with a valid JWT token to load reports.'
          );
        } else {
          setError(
            err?.message ||
              'Unable to load analytics reports from the FleetSphere API.'
          );
        }
        setOverview(null);
        setVehiclePerformance([]);
        setFuelAnalysis(null);
        setMaintenanceAnalysis(null);
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [startDate, endDate, dateRangeInvalid, reloadKey]);

  const handleStartDateChange = (val) => {
    setLoading(true);
    setStartDate(val);
  };

  const handleEndDateChange = (val) => {
    setLoading(true);
    setEndDate(val);
  };

  const handleResetFilters = () => {
    setLoading(true);
    setError('');
    setStartDate('');
    setEndDate('');
  };

  const handleExportCsv = async () => {
    if (dateRangeInvalid) return;
    setExporting(true);
    setError('');
    try {
      await downloadReportsCsv(startDate, endDate);
    } catch (err) {
      setError(err?.message || 'Failed to export CSV report.');
    } finally {
      setExporting(false);
    }
  };

  const totalTrips = overview?.total_trips ?? 0;
  const completedTrips = overview?.completed_trips ?? 0;
  const cancelledTrips = overview?.cancelled_trips ?? 0;
  const totalFuelExpenses = overview?.total_fuel_expenses ?? 0;
  const totalMaintenanceExpenses = overview?.total_maintenance_expenses ?? 0;

  const summaryCards = [
    {
      id: 'rep-total-trips',
      label: 'Total Trips',
      value: loading ? '—' : String(totalTrips),
      trend: loading ? '...' : 'Filtered range',
      trendTone: 'is-neutral',
      subtext: 'Dispatches in selected period',
      icon: 'route',
      tone: 'tone-blue',
    },
    {
      id: 'rep-completed-trips',
      label: 'Completed Trips',
      value: loading ? '—' : String(completedTrips),
      trend: loading
        ? '...'
        : `${totalTrips ? Math.round((completedTrips / totalTrips) * 100) : 0}% completion`,
      trendTone: 'is-positive',
      subtext: `${cancelledTrips} cancelled`,
      icon: 'checkCircle',
      tone: 'tone-emerald',
    },
    {
      id: 'rep-fuel-expenses',
      label: 'Total Fuel Expenses',
      value: loading
        ? '—'
        : `$${Number(totalFuelExpenses).toLocaleString(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`,
      trend: loading
        ? '...'
        : `${fuelAnalysis?.total_litres ?? 0} L consumed`,
      trendTone: 'is-neutral',
      subtext: `Avg $${Number(fuelAnalysis?.average_price_per_litre ?? 0).toFixed(2)}/L`,
      icon: 'fuel',
      tone: 'tone-sky',
    },
    {
      id: 'rep-maintenance-expenses',
      label: 'Total Maintenance Expenses',
      value: loading
        ? '—'
        : `$${Number(totalMaintenanceExpenses).toLocaleString(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`,
      trend: loading
        ? '...'
        : `${maintenanceAnalysis?.total_records ?? 0} services`,
      trendTone: 'is-warning',
      subtext: 'Inspections, repairs & parts',
      icon: 'wrench',
      tone: 'tone-amber',
    },
  ];

  const tripOutcomeData = useMemo(() => {
    if (!overview) return [];
    const active = overview.fleet_summary?.active_trips ?? 0;
    return [
      { name: 'Total', count: totalTrips },
      { name: 'Completed', count: completedTrips },
      { name: 'Active', count: active },
      { name: 'Cancelled', count: cancelledTrips },
    ];
  }, [overview, totalTrips, completedTrips, cancelledTrips]);

  const vehicleAvailability = useMemo(() => {
    return ['Available', 'On Trip', 'In Maintenance']
      .map((status) => ({
        name: status,
        value: vehiclePerformance.filter((v) => v.status === status).length,
      }))
      .filter((item) => item.value > 0);
  }, [vehiclePerformance]);

  const monthlyExpenses = useMemo(() => {
    const map = new Map();
    (fuelAnalysis?.monthly_trends || []).forEach((item) => {
      map.set(item.period, {
        period: item.period,
        fuel: item.total_cost,
        maintenance: 0,
      });
    });
    (maintenanceAnalysis?.monthly_trends || []).forEach((item) => {
      if (!map.has(item.period)) {
        map.set(item.period, {
          period: item.period,
          fuel: 0,
          maintenance: item.total_cost,
        });
      } else {
        map.get(item.period).maintenance = item.total_cost;
      }
    });
    return Array.from(map.values()).sort((a, b) =>
      a.period.localeCompare(b.period)
    );
  }, [fuelAnalysis, maintenanceAnalysis]);

  const fuelByType = fuelAnalysis?.by_fuel_type || [];
  const maintenanceByStatus = maintenanceAnalysis?.by_status || [];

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

      {dateRangeInvalid && (
        <div className="dashboard-status-banner is-error" role="alert">
          <span>To Date cannot be earlier than From Date.</span>
        </div>
      )}

      <div className="page-top-bar">
        <div>
          <h2 className="page-heading">Operational Performance &amp; Cost Reports</h2>
          <p className="page-subheading">
            Live analytics calculated from MySQL trips, vehicles, fuel, and maintenance records
          </p>
        </div>

        <button
          type="button"
          className="btn-primary"
          disabled={exporting || dateRangeInvalid}
          onClick={handleExportCsv}
        >
          <Icon name="download" size={16} />
          <span>{exporting ? 'Exporting...' : 'Export Report'}</span>
        </button>
      </div>

      {/* Filters Bar */}
      <section className="panel-card reports-filter-bar" aria-label="Report Filters">
        <div className="reports-filters-grid">
          <label className="form-field">
            <span className="form-label">From Date</span>
            <input
              type="date"
              className="form-input"
              value={startDate}
              onChange={(e) => handleStartDateChange(e.target.value)}
            />
          </label>

          <label className="form-field">
            <span className="form-label">To Date</span>
            <input
              type="date"
              className="form-input"
              value={endDate}
              onChange={(e) => handleEndDateChange(e.target.value)}
            />
          </label>

          <div className="reports-filter-reset">
            <button
              type="button"
              className="btn-secondary"
              onClick={handleResetFilters}
            >
              Reset Filters
            </button>
          </div>
        </div>
      </section>

      {/* Summary Cards */}
      <section className="summary-grid-4" aria-label="Reports Summary">
        {summaryCards.map((metric) => (
          <KpiCard key={metric.id} metric={metric} />
        ))}
      </section>

      {/* Section 1: Trip & Fleet Availability */}
      <div className="reports-grid-2">
        <section className="panel-card" aria-label="Trip Outcomes">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Trip Analytics · Outcomes</h3>
              <p className="panel-subtitle">
                Total, Completed, Active, and Cancelled trips
              </p>
            </div>
          </div>
          <div className="panel-body">
            {loading ? (
              <div className="empty-table-state">Loading trip analytics...</div>
            ) : totalTrips === 0 ? (
              <div className="empty-table-state">
                No trip records found for the selected date range.
              </div>
            ) : (
              <div className="recharts-box">
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={tripOutcomeData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Trips" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </section>

        <section className="panel-card" aria-label="Vehicle Availability Statistics">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Vehicle Availability Statistics</h3>
              <p className="panel-subtitle">
                Fleet readiness across Available, On Trip, and In Maintenance
              </p>
            </div>
          </div>
          <div className="panel-body">
            {loading ? (
              <div className="empty-table-state">Loading vehicle availability...</div>
            ) : vehicleAvailability.length === 0 ? (
              <div className="empty-table-state">
                No vehicles registered in the database yet.
              </div>
            ) : (
              <div className="recharts-box">
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie
                      data={vehicleAvailability}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={92}
                      paddingAngle={3}
                    >
                      {vehicleAvailability.map((entry) => (
                        <Cell
                          key={entry.name}
                          fill={STATUS_COLORS[entry.name] || '#2563eb'}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Section 2: Vehicle Performance & Fuel Breakdown */}
      <div className="reports-grid-2">
        <section className="panel-card" aria-label="Vehicle Performance">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Vehicle Performance · Most Used Vehicles</h3>
              <p className="panel-subtitle">
                Total dispatches and completed trips per vehicle registration
              </p>
            </div>
          </div>
          <div className="panel-body">
            {loading ? (
              <div className="empty-table-state">Loading vehicle performance...</div>
            ) : vehiclePerformance.length === 0 ? (
              <div className="empty-table-state">No vehicle performance data.</div>
            ) : (
              <div className="recharts-box">
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={vehiclePerformance}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="registration_number" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="total_trips" name="Total Trips" fill="#2563eb" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="completed_trips" name="Completed Trips" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </section>

        <section className="panel-card" aria-label="Fuel Analysis by Type">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Fuel Analysis · By Fuel Type</h3>
              <p className="panel-subtitle">
                Litres consumed and total cost per fuel type
              </p>
            </div>
          </div>
          <div className="panel-body">
            {loading ? (
              <div className="empty-table-state">Loading fuel analysis...</div>
            ) : fuelByType.length === 0 ? (
              <div className="empty-table-state">
                No fuel records found for the selected date range.
              </div>
            ) : (
              <div className="recharts-box">
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={fuelByType}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="fuel_type" tick={{ fontSize: 12, fill: '#64748b' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="total_litres" name="Litres (L)" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="total_cost" name="Cost ($)" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Section 3: Maintenance Analysis & Monthly Expense Trends */}
      <div className="reports-grid-2">
        <section className="panel-card" aria-label="Maintenance Analysis">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Maintenance Analysis · By Status</h3>
              <p className="panel-subtitle">
                Service record counts and costs grouped by status
              </p>
            </div>
          </div>
          <div className="panel-body">
            {loading ? (
              <div className="empty-table-state">Loading maintenance analysis...</div>
            ) : maintenanceByStatus.length === 0 ? (
              <div className="empty-table-state">
                No maintenance records found for the selected date range.
              </div>
            ) : (
              <div className="recharts-box">
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie
                      data={maintenanceByStatus}
                      dataKey="count"
                      nameKey="status"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={92}
                      paddingAngle={3}
                    >
                      {maintenanceByStatus.map((entry) => (
                        <Cell
                          key={entry.status}
                          fill={STATUS_COLORS[entry.status] || '#2563eb'}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </section>

        <section className="panel-card" aria-label="Expense Analysis">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Expense Analysis · Monthly Trends</h3>
              <p className="panel-subtitle">
                Fuel expenses vs. maintenance expenses over time ($)
              </p>
            </div>
          </div>
          <div className="panel-body">
            {loading ? (
              <div className="empty-table-state">Loading expense trends...</div>
            ) : monthlyExpenses.length === 0 ? (
              <div className="empty-table-state">
                No expense data available for the selected date range.
              </div>
            ) : (
              <div className="recharts-box">
                <ResponsiveContainer width="100%" height={260}>
                  <AreaChart data={monthlyExpenses}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="period" tick={{ fontSize: 12, fill: '#64748b' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                    <Tooltip formatter={(value) => `$${Number(value).toFixed(2)}`} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Area
                      type="monotone"
                      dataKey="fuel"
                      name="Fuel Expenses ($)"
                      stroke="#2563eb"
                      fill="rgba(37, 99, 235, 0.16)"
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="maintenance"
                      name="Maintenance Expenses ($)"
                      stroke="#d97706"
                      fill="rgba(217, 119, 6, 0.16)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
