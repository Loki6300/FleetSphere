import { useEffect, useState } from 'react';
import { TRACKING_STATUS_FILTERS } from '../data/trackingData';
import {
  createTrackingLog,
  fetchTrackedVehicles,
  fetchVehicleTrackingHistory,
} from '../services/trackingService';
import { fetchTrips } from '../services/tripService';
import { fetchVehicles } from '../services/vehicleService';
import { Icon } from './Icons';
import { KpiCard } from './KpiCard';
import { TrackingMap } from './TrackingMap';

const TRACKING_BADGE_CLASS = {
  Moving: 'status-in-transit',
  Stopped: 'status-completed',
  Delayed: 'status-delayed',
};

function formatRecordedAt(isoStr) {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return String(isoStr);
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function TrackingPage({
  vehicles,
  setVehicles,
  trips,
  setTrips,
  searchQuery,
  onSearchChange,
  canWrite = false,
}) {
  const [trackingLogs, setTrackingLogs] = useState([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState(null);
  const [historyState, setHistoryState] = useState({
    vehicleId: null,
    items: [],
  });
  const [statusFilter, setStatusFilter] = useState('All');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logSubmitting, setLogSubmitting] = useState(false);
  const [logError, setLogError] = useState('');
  const [logForm, setLogForm] = useState({
    vehicle_id: '',
    trip_id: '',
    latitude: '',
    longitude: '',
    speed: '',
  });

  const handleRetry = () => {
    setLoading(true);
    setError('');
    setReloadKey((prev) => prev + 1);
  };

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      fetchTrackedVehicles(),
      fetchVehicles().catch(() => null),
      fetchTrips().catch(() => null),
    ])
      .then(([logsData, vehiclesData, tripsData]) => {
        if (cancelled) return;
        setError('');
        setTrackingLogs(logsData);
        if (Array.isArray(vehiclesData) && setVehicles) {
          setVehicles(vehiclesData);
        }
        if (Array.isArray(tripsData) && setTrips) {
          setTrips(tripsData);
        }
        if (logsData.length > 0) {
          setSelectedVehicleId((prev) => prev ?? logsData[0].vehicle_id);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err?.status === 401) {
          setError(
            'Authentication required (401). Sign in with a valid JWT token to load tracking logs.'
          );
        } else {
          setError(
            err?.message ||
              'Unable to load tracking logs from the FleetSphere API.'
          );
        }
        setTrackingLogs([]);
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey, setVehicles, setTrips]);

  useEffect(() => {
    if (!selectedVehicleId) {
      return;
    }

    let cancelled = false;

    fetchVehicleTrackingHistory(selectedVehicleId, 50)
      .then((historyData) => {
        if (!cancelled) {
          setHistoryState({
            vehicleId: selectedVehicleId,
            items: historyData,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHistoryState({
            vehicleId: selectedVehicleId,
            items: [],
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedVehicleId, reloadKey]);

  const selectedHistory =
    selectedVehicleId && historyState.vehicleId === selectedVehicleId
      ? historyState.items
      : [];
  const historyLoading =
    Boolean(selectedVehicleId) && historyState.vehicleId !== selectedVehicleId;

  const backendVehicles = vehicles.filter(
    (v) => typeof v.id === 'number' && Number.isFinite(v.id)
  );

  const totalVehiclesCount = backendVehicles.length;
  const onTripCount = backendVehicles.filter(
    (v) => v.status === 'On Trip'
  ).length;
  const availableCount = backendVehicles.filter(
    (v) => v.status === 'Available'
  ).length;
  const delayedTripsCount = trips.filter((t) => t.status === 'Delayed').length;

  const summaryCards = [
    {
      id: 'trk-total',
      label: 'Total Vehicles',
      value: loading ? '—' : String(totalVehiclesCount),
      trend: loading ? '...' : `${trackingLogs.length} tracked`,
      trendTone: 'is-neutral',
      subtext: 'Registered commercial units',
      icon: 'truck',
      tone: 'tone-blue',
    },
    {
      id: 'trk-on-trip',
      label: 'Vehicles on Trip',
      value: loading ? '—' : String(onTripCount),
      trend: loading ? '...' : 'Active routes',
      trendTone: 'is-positive',
      subtext: 'Currently dispatched on corridors',
      icon: 'route',
      tone: 'tone-sky',
    },
    {
      id: 'trk-available',
      label: 'Vehicles Available',
      value: loading ? '—' : String(availableCount),
      trend: loading
        ? '...'
        : `${totalVehiclesCount ? Math.round((availableCount / totalVehiclesCount) * 100) : 0}% ready`,
      trendTone: 'is-positive',
      subtext: 'Standby at regional hubs',
      icon: 'checkCircle',
      tone: 'tone-emerald',
    },
    {
      id: 'trk-delayed',
      label: 'Delayed Trips',
      value: loading ? '—' : String(delayedTripsCount),
      trend: delayedTripsCount > 0 ? 'Attention' : 'On schedule',
      trendTone: delayedTripsCount > 0 ? 'is-warning' : 'is-positive',
      subtext: 'Weather or traffic advisories',
      icon: 'alertTriangle',
      tone: 'tone-amber',
    },
  ];

  const enrichedLogs = trackingLogs.map((log) => {
    const vehicle = vehicles.find((v) => v.id === log.vehicle_id);
    const trip = log.trip_id
      ? trips.find((t) => t.id === log.trip_id)
      : null;

    let trackingStatus = 'Stopped';
    if (trip?.status === 'Delayed') {
      trackingStatus = 'Delayed';
    } else if (log.speed !== null && log.speed !== undefined && log.speed > 0) {
      trackingStatus = 'Moving';
    }

    return {
      ...log,
      registrationNumber:
        vehicle?.registrationNumber ||
        vehicle?.registration_number ||
        `Vehicle #${log.vehicle_id}`,
      vehicleModel: vehicle?.model || 'Fleet Vehicle',
      tripCode: trip?.trip_code || trip?.tripCode || (log.trip_id ? `Trip #${log.trip_id}` : 'No active trip'),
      source: trip?.source || '—',
      destination: trip?.destination || '—',
      trackingStatus,
    };
  });

  const query = searchQuery.trim().toLowerCase();
  const filteredLogs = enrichedLogs.filter((item) => {
    const matchesStatus =
      statusFilter === 'All' || item.trackingStatus === statusFilter;
    const matchesQuery =
      !query ||
      item.registrationNumber.toLowerCase().includes(query) ||
      item.vehicleModel.toLowerCase().includes(query) ||
      item.tripCode.toLowerCase().includes(query);
    return matchesStatus && matchesQuery;
  });

  const handleOpenLogModal = () => {
    const defaultVehId =
      selectedVehicleId || (backendVehicles[0] ? backendVehicles[0].id : '');
    setLogForm({
      vehicle_id: defaultVehId ? String(defaultVehId) : '',
      trip_id: '',
      latitude: '',
      longitude: '',
      speed: '',
    });
    setLogError('');
    setLogModalOpen(true);
  };

  const handleCreateLog = async (e) => {
    e.preventDefault();
    const lat = Number(logForm.latitude);
    const lng = Number(logForm.longitude);
    const hasSpeed = String(logForm.speed).trim() !== '';
    const spd = hasSpeed ? Number(logForm.speed) : null;

    if (
      !logForm.vehicle_id ||
      !Number.isFinite(lat) ||
      lat < -90 ||
      lat > 90 ||
      !Number.isFinite(lng) ||
      lng < -180 ||
      lng > 180
    ) {
      setLogError(
        'Select a vehicle and enter valid Latitude (-90 to 90) and Longitude (-180 to 180).'
      );
      return;
    }

    if (hasSpeed && (!Number.isFinite(spd) || spd < 0)) {
      setLogError('Speed must be a non-negative number.');
      return;
    }

    setLogSubmitting(true);
    setLogError('');
    try {
      const created = await createTrackingLog(logForm);
      setLogModalOpen(false);
      setSelectedVehicleId(created.vehicle_id);
      setReloadKey((prev) => prev + 1);
    } catch (err) {
      setLogError(err?.message || 'Failed to record tracking log.');
    } finally {
      setLogSubmitting(false);
    }
  };

  const selectedVehicleTrips = trips.filter(
    (t) => String(t.vehicle_id) === String(logForm.vehicle_id)
  );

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

      <div className="page-top-bar">
        <div>
          <h2 className="page-heading">Stored Position &amp; Route History</h2>
          <p className="page-subheading">
            Latest stored tracking logs and route history from MySQL
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div className="map-legend" aria-label="Marker Legend">
            <span className="legend-item">
              <span className="legend-dot" style={{ background: '#2563eb' }} />
              Moving
            </span>
            <span className="legend-item">
              <span className="legend-dot" style={{ background: '#059669' }} />
              Stopped
            </span>
            <span className="legend-item">
              <span className="legend-dot" style={{ background: '#dc2626' }} />
              Delayed
            </span>
          </div>

          {canWrite && (
            <button
              type="button"
              className="btn-primary"
              onClick={handleOpenLogModal}
            >
              <Icon name="plus" size={16} />
              <span>Add Tracking Log</span>
            </button>
          )}
        </div>
      </div>

      <section className="summary-grid-4" aria-label="Tracking Summary">
        {summaryCards.map((metric) => (
          <KpiCard key={metric.id} metric={metric} />
        ))}
      </section>

      <div className="tracking-layout">
        <section className="panel-card tracking-map-panel" aria-label="Fleet Map">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Interactive Fleet Map</h2>
              <p className="panel-subtitle">
                Click any marker to view stored coordinates, speed, and recorded time
              </p>
            </div>
            <span className="kpi-trend is-neutral">
              {loading ? '...' : `${filteredLogs.length} shown`}
            </span>
          </div>
          <div className="tracking-map-body">
            <TrackingMap
              vehicles={filteredLogs}
              selectedVehicleId={selectedVehicleId}
              selectedHistory={selectedHistory}
              onSelectVehicle={setSelectedVehicleId}
            />
          </div>
        </section>

        <aside
          className="panel-card tracking-list-panel"
          aria-label="Tracked Vehicles List"
        >
          <div className="panel-header tracking-list-header">
            <div className="vehicles-search-wrap" style={{ maxWidth: '100%' }}>
              <span className="header-search-icon">
                <Icon name="search" size={16} />
              </span>
              <input
                type="search"
                className="table-search-input"
                placeholder="Search vehicle number or trip ID..."
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                aria-label="Search tracked vehicles"
              />
            </div>

            <div
              className="filter-pills"
              role="group"
              aria-label="Filter tracked vehicles"
            >
              {TRACKING_STATUS_FILTERS.map((status) => (
                <button
                  key={status}
                  type="button"
                  className={`filter-pill ${statusFilter === status ? 'is-active' : ''}`}
                  onClick={() => setStatusFilter(status)}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          <div className="tracking-vehicle-list">
            {loading ? (
              <div className="empty-table-state">Loading tracking logs...</div>
            ) : filteredLogs.length === 0 ? (
              <div className="empty-table-state">
                {enrichedLogs.length === 0
                  ? 'No tracking logs stored in the database yet.'
                  : 'No tracked vehicles match your filter or search.'}
              </div>
            ) : (
              filteredLogs.map((item) => {
                const isSelected = item.vehicle_id === selectedVehicleId;
                return (
                  <button
                    key={item.vehicle_id}
                    type="button"
                    className={`tracking-vehicle-card ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => setSelectedVehicleId(item.vehicle_id)}
                  >
                    <div className="tracking-card-top">
                      <div>
                        <span className="trip-id">{item.registrationNumber}</span>
                        <span className="tracking-trip-code">
                          {' '}
                          · {item.tripCode}
                        </span>
                      </div>
                      <span
                        className={`status-badge ${TRACKING_BADGE_CLASS[item.trackingStatus] || ''}`}
                      >
                        <span className="status-dot" aria-hidden="true" />
                        {item.trackingStatus}
                      </span>
                    </div>

                    <div className="tracking-card-driver">
                      <strong>{item.vehicleModel}</strong> ·{' '}
                      {item.speed !== null && item.speed !== undefined
                        ? `${item.speed} km/h`
                        : 'Speed N/A'}
                    </div>

                    <div className="tracking-card-route">
                      <span>{item.source}</span>
                      <span className="route-arrow">
                        <Icon name="arrowRight" size={13} />
                      </span>
                      <span>{item.destination}</span>
                    </div>

                    <div className="tracking-card-meta">
                      <span>
                        {Number(item.latitude).toFixed(4)},{' '}
                        {Number(item.longitude).toFixed(4)}
                      </span>
                      <span>{formatRecordedAt(item.recorded_at)}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>
      </div>

      {selectedVehicleId && (
        <section className="panel-card" aria-label="Vehicle Tracking History">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">
                Stored Tracking History ·{' '}
                {enrichedLogs.find((l) => l.vehicle_id === selectedVehicleId)
                  ?.registrationNumber || `Vehicle #${selectedVehicleId}`}
              </h2>
              <p className="panel-subtitle">
                Historical coordinates recorded in MySQL for the selected vehicle
              </p>
            </div>
            <span className="kpi-trend is-neutral">
              {historyLoading ? '...' : `${selectedHistory.length} log(s)`}
            </span>
          </div>

          <div className="table-scroll">
            <table className="trips-table">
              <thead>
                <tr>
                  <th>Log ID</th>
                  <th>Trip ID</th>
                  <th>Latitude</th>
                  <th>Longitude</th>
                  <th>Speed</th>
                  <th>Recorded At</th>
                </tr>
              </thead>
              <tbody>
                {historyLoading ? (
                  <tr>
                    <td colSpan="6" className="empty-table-state">
                      Loading tracking history...
                    </td>
                  </tr>
                ) : selectedHistory.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="empty-table-state">
                      No tracking history recorded for this vehicle.
                    </td>
                  </tr>
                ) : (
                  selectedHistory.map((pt) => (
                    <tr key={pt.id}>
                      <td className="trip-id">LOG-{pt.id}</td>
                      <td>{pt.trip_id ? `Trip #${pt.trip_id}` : '—'}</td>
                      <td className="numeric-cell">
                        {Number(pt.latitude).toFixed(6)}
                      </td>
                      <td className="numeric-cell">
                        {Number(pt.longitude).toFixed(6)}
                      </td>
                      <td className="numeric-cell">
                        {pt.speed !== null && pt.speed !== undefined
                          ? `${pt.speed} km/h`
                          : '—'}
                      </td>
                      <td className="numeric-cell">
                        {formatRecordedAt(pt.recorded_at)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {logModalOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tracking-log-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !logSubmitting) {
              setLogModalOpen(false);
            }
          }}
        >
          <div className="modal-card">
            <div className="modal-header">
              <div>
                <h2 id="tracking-log-modal-title" className="panel-title">
                  Add Tracking Log
                </h2>
                <p className="panel-subtitle">
                  Record a vehicle position coordinate into the backend database
                </p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setLogModalOpen(false)}
                disabled={logSubmitting}
                aria-label="Close modal"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateLog} className="modal-form">
              {logError && <div className="form-error">{logError}</div>}

              <div className="form-grid">
                <label className="form-field">
                  <span className="form-label">Vehicle *</span>
                  <select
                    className="form-input"
                    value={logForm.vehicle_id}
                    onChange={(e) =>
                      setLogForm((prev) => ({
                        ...prev,
                        vehicle_id: e.target.value,
                        trip_id: '',
                      }))
                    }
                  >
                    {backendVehicles.length === 0 ? (
                      <option value="">No vehicles available</option>
                    ) : (
                      backendVehicles.map((v) => (
                        <option key={v.id} value={String(v.id)}>
                          {v.registrationNumber || v.registration_number} —{' '}
                          {v.model}
                        </option>
                      ))
                    )}
                  </select>
                </label>

                <label className="form-field">
                  <span className="form-label">Trip (optional)</span>
                  <select
                    className="form-input"
                    value={logForm.trip_id}
                    onChange={(e) =>
                      setLogForm((prev) => ({
                        ...prev,
                        trip_id: e.target.value,
                      }))
                    }
                  >
                    <option value="">No active trip</option>
                    {selectedVehicleTrips.map((t) => (
                      <option key={t.id} value={String(t.id)}>
                        {t.trip_code || t.tripCode} ({t.source} → {t.destination})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="form-field">
                  <span className="form-label">Latitude *</span>
                  <input
                    type="number"
                    step="any"
                    min="-90"
                    max="90"
                    className="form-input"
                    placeholder="e.g. 19.0760"
                    value={logForm.latitude}
                    onChange={(e) =>
                      setLogForm((prev) => ({
                        ...prev,
                        latitude: e.target.value,
                      }))
                    }
                  />
                </label>

                <label className="form-field">
                  <span className="form-label">Longitude *</span>
                  <input
                    type="number"
                    step="any"
                    min="-180"
                    max="180"
                    className="form-input"
                    placeholder="e.g. 72.8777"
                    value={logForm.longitude}
                    onChange={(e) =>
                      setLogForm((prev) => ({
                        ...prev,
                        longitude: e.target.value,
                      }))
                    }
                  />
                </label>

                <label className="form-field form-field-full">
                  <span className="form-label">Speed (km/h, optional)</span>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    className="form-input"
                    placeholder="e.g. 62"
                    value={logForm.speed}
                    onChange={(e) =>
                      setLogForm((prev) => ({ ...prev, speed: e.target.value }))
                    }
                  />
                </label>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setLogModalOpen(false)}
                  disabled={logSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={logSubmitting}
                >
                  {logSubmitting ? 'Saving...' : 'Save Tracking Log'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
