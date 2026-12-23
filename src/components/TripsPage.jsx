import { useEffect, useState } from 'react';
import { fetchDrivers } from '../services/driverService';
import {
  cancelTrip,
  createTrip,
  fetchTripById,
  fetchTrips,
  updateTrip,
} from '../services/tripService';
import { fetchVehicles } from '../services/vehicleService';
import { Icon } from './Icons';
import { KpiCard } from './KpiCard';
import { TripModal } from './TripModal';
import { TripViewModal } from './TripViewModal';

const STATUS_FILTERS = ['All', 'Scheduled', 'In Transit', 'Completed', 'Delayed'];

const TRIP_STATUS_CLASS = {
  Scheduled: 'status-scheduled',
  'In Transit': 'status-in-transit',
  Completed: 'status-completed',
  Delayed: 'status-delayed',
  Cancelled: 'status-inactive',
};

export function TripsPage({
  trips,
  setTrips,
  vehicles,
  setVehicles,
  drivers,
  setDrivers,
  searchQuery,
  onSearchChange,
  canWrite = false,
}) {
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState(null);
  const [viewingTrip, setViewingTrip] = useState(null);
  const [cancellingTrip, setCancellingTrip] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  const handleRetry = () => {
    setLoading(true);
    setError('');
    setReloadKey((prev) => prev + 1);
  };

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      fetchTrips(),
      fetchVehicles().catch(() => null),
      fetchDrivers().catch(() => null),
    ])
      .then(([tripsData, vehiclesData, driversData]) => {
        if (cancelled) return;
        setError('');
        setTrips(tripsData);
        if (Array.isArray(vehiclesData) && setVehicles) {
          setVehicles(vehiclesData);
        }
        if (Array.isArray(driversData) && setDrivers) {
          setDrivers(driversData);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err?.status === 401) {
          setError(
            'Authentication required (401). Sign in with a valid JWT token to load trips.'
          );
        } else {
          setError(
            err?.message || 'Unable to load trips from the FleetSphere API.'
          );
        }
        setTrips([]);
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey, setTrips, setVehicles, setDrivers]);

  const getVehicleLabel = (vehicleId) => {
    const match = vehicles.find((v) => v.id === vehicleId);
    if (!match) return `Vehicle #${vehicleId}`;
    return `${match.model} (${match.registrationNumber || match.registration_number})`;
  };

  const getDriverLabel = (driverId) => {
    const match = drivers.find((d) => d.id === driverId);
    if (!match) return `Driver #${driverId}`;
    return match.name;
  };

  const totalCount = trips.length;
  const activeCount = trips.filter(
    (t) => t.status === 'In Transit' || t.status === 'Scheduled'
  ).length;
  const completedCount = trips.filter((t) => t.status === 'Completed').length;
  const delayedCount = trips.filter((t) => t.status === 'Delayed').length;

  const summaryCards = [
    {
      id: 'trips-total',
      label: 'Total Trips',
      value: loading ? '—' : String(totalCount),
      trend: loading ? '...' : 'All dispatches',
      trendTone: 'is-positive',
      subtext: 'Scheduled & historical routes',
      icon: 'route',
      tone: 'tone-blue',
    },
    {
      id: 'trips-active',
      label: 'Active Trips',
      value: loading ? '—' : String(activeCount),
      trend: loading ? '...' : 'In Transit & Scheduled',
      trendTone: 'is-neutral',
      subtext: 'Currently active fleet dispatches',
      icon: 'truck',
      tone: 'tone-sky',
    },
    {
      id: 'trips-completed',
      label: 'Completed Trips',
      value: loading ? '—' : String(completedCount),
      trend: loading
        ? '...'
        : `${totalCount ? Math.round((completedCount / totalCount) * 100) : 0}% rate`,
      trendTone: 'is-positive',
      subtext: 'Delivered on destination',
      icon: 'checkCircle',
      tone: 'tone-emerald',
    },
    {
      id: 'trips-delayed',
      label: 'Delayed Trips',
      value: loading ? '—' : String(delayedCount),
      trend: delayedCount > 0 ? 'Needs attention' : 'On schedule',
      trendTone: delayedCount > 0 ? 'is-warning' : 'is-positive',
      subtext: 'Weather or traffic delays',
      icon: 'alertTriangle',
      tone: 'tone-amber',
    },
  ];

  const query = searchQuery.trim().toLowerCase();
  const filteredTrips = trips.filter((trip) => {
    const tripCode = (trip.trip_code || trip.tripCode || '').toLowerCase();
    const vehicleLabel = getVehicleLabel(trip.vehicle_id).toLowerCase();
    const driverLabel = getDriverLabel(trip.driver_id).toLowerCase();

    const matchesStatus =
      statusFilter === 'All' || trip.status === statusFilter;
    const matchesQuery =
      !query ||
      tripCode.includes(query) ||
      vehicleLabel.includes(query) ||
      driverLabel.includes(query) ||
      (trip.source || '').toLowerCase().includes(query) ||
      (trip.destination || '').toLowerCase().includes(query);
    return matchesStatus && matchesQuery;
  });

  const handleOpenCreate = () => {
    setEditingTrip(null);
    setModalError('');
    setModalOpen(true);
  };

  const handleOpenEdit = (trip) => {
    setEditingTrip(trip);
    setModalError('');
    setModalOpen(true);
  };

  const handleViewTrip = async (trip) => {
    setError('');
    try {
      const fresh = await fetchTripById(trip.id);
      setViewingTrip(fresh);
    } catch (err) {
      setError(err?.message || 'Unable to load trip details.');
    }
  };

  const handleSaveTrip = async (tripData) => {
    setSubmitting(true);
    setModalError('');
    try {
      if (editingTrip?.id) {
        const updated = await updateTrip(editingTrip.id, tripData);
        setTrips((prev) =>
          prev.map((t) => (t.id === updated.id ? updated : t))
        );
      } else {
        const created = await createTrip(tripData);
        setTrips((prev) => [created, ...prev]);
      }
      setModalOpen(false);
      setEditingTrip(null);
    } catch (err) {
      setModalError(err?.message || 'Failed to save trip.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancellingTrip) return;
    setSubmitting(true);
    setError('');
    try {
      const updated = await cancelTrip(cancellingTrip.id);
      setTrips((prev) =>
        prev.map((t) => (t.id === updated.id ? updated : t))
      );
      setCancellingTrip(null);
    } catch (err) {
      setError(err?.message || 'Failed to cancel trip.');
      setCancellingTrip(null);
    } finally {
      setSubmitting(false);
    }
  };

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
          <h2 className="page-heading">Trip Dispatch Log</h2>
          <p className="page-subheading">
            Showing {filteredTrips.length} of {totalCount} scheduled and active trips
          </p>
        </div>

        {canWrite && (
          <button
            type="button"
            className="btn-primary"
            onClick={handleOpenCreate}
          >
            <Icon name="plus" size={16} />
            <span>Create New Trip</span>
          </button>
        )}
      </div>

      <section className="summary-grid-4" aria-label="Trip Summary">
        {summaryCards.map((metric) => (
          <KpiCard key={metric.id} metric={metric} />
        ))}
      </section>

      <section className="panel-card" aria-label="Trips Directory">
        <div className="panel-header table-toolbar">
          <div className="vehicles-search-wrap">
            <span className="header-search-icon">
              <Icon name="search" size={16} />
            </span>
            <input
              type="search"
              className="table-search-input"
              placeholder="Filter by trip ID, vehicle, driver, route..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              aria-label="Search trips"
            />
          </div>

          <div
            className="filter-pills"
            role="group"
            aria-label="Filter trips by status"
          >
            {STATUS_FILTERS.map((status) => (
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

        <div className="table-scroll">
          <table className="trips-table">
            <thead>
              <tr>
                <th>Trip ID</th>
                <th>Vehicle</th>
                <th>Driver</th>
                <th>Source</th>
                <th>Destination</th>
                <th>Start Date</th>
                <th>Expected Arrival</th>
                <th>Trip Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="9" className="empty-table-state">
                    Loading trips...
                  </td>
                </tr>
              ) : filteredTrips.length === 0 ? (
                <tr>
                  <td colSpan="9" className="empty-table-state">
                    {trips.length === 0
                      ? 'No trips scheduled in the database yet.'
                      : 'No trips match your current filter or search query.'}
                  </td>
                </tr>
              ) : (
                filteredTrips.map((trip) => {
                  const isCancelled = trip.status === 'Cancelled';
                  const isCompleted = trip.status === 'Completed';
                  const tripCode = trip.trip_code || trip.tripCode;

                  return (
                    <tr key={trip.id}>
                      <td className="trip-id">{tripCode}</td>
                      <td className="vehicle-name">
                        {getVehicleLabel(trip.vehicle_id)}
                      </td>
                      <td>{getDriverLabel(trip.driver_id)}</td>
                      <td>{trip.source}</td>
                      <td>{trip.destination}</td>
                      <td className="numeric-cell">{trip.startDate}</td>
                      <td className="numeric-cell">{trip.expectedArrival}</td>
                      <td>
                        <span
                          className={`status-badge ${TRIP_STATUS_CLASS[trip.status] || ''}`}
                        >
                          <span className="status-dot" aria-hidden="true" />
                          {trip.status}
                        </span>
                      </td>
                      <td>
                        <div className="table-actions">
                          <button
                            type="button"
                            className="action-btn"
                            onClick={() => handleViewTrip(trip)}
                            aria-label={`View ${tripCode}`}
                            title="View trip"
                          >
                            <Icon name="eye" size={15} />
                            <span>View</span>
                          </button>
                          {canWrite && (
                            <>
                              <button
                                type="button"
                                className="action-btn"
                                onClick={() => handleOpenEdit(trip)}
                                aria-label={`Edit ${tripCode}`}
                                title="Edit trip"
                                disabled={isCancelled}
                              >
                                <Icon name="edit" size={15} />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                className="action-btn action-btn-danger"
                                onClick={() => setCancellingTrip(trip)}
                                aria-label={`Cancel ${tripCode}`}
                                title="Cancel trip"
                                disabled={isCancelled || isCompleted}
                              >
                                <Icon name="xCircle" size={15} />
                                <span>Cancel Trip</span>
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {modalOpen && (
        <TripModal
          key={editingTrip?.id || 'new-trip'}
          initialTrip={editingTrip}
          existingTrips={trips}
          vehicles={vehicles}
          drivers={drivers}
          submitting={submitting}
          apiError={modalError}
          onSave={handleSaveTrip}
          onClose={() => {
            setModalOpen(false);
            setEditingTrip(null);
            setModalError('');
          }}
        />
      )}

      {viewingTrip && (
        <TripViewModal
          trip={viewingTrip}
          vehicleLabel={getVehicleLabel(viewingTrip.vehicle_id)}
          driverLabel={getDriverLabel(viewingTrip.driver_id)}
          statusClass={TRIP_STATUS_CLASS[viewingTrip.status] || ''}
          onClose={() => setViewingTrip(null)}
        />
      )}

      {cancellingTrip && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-trip-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) {
              setCancellingTrip(null);
            }
          }}
        >
          <div className="modal-card" style={{ maxWidth: '440px' }}>
            <div className="modal-header">
              <div>
                <h2 id="cancel-trip-title" className="panel-title">
                  Cancel Scheduled Trip
                </h2>
                <p className="panel-subtitle">
                  Cancelling frees the assigned vehicle and driver for other trips.
                </p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setCancellingTrip(null)}
                disabled={submitting}
                aria-label="Close confirmation dialog"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <div className="modal-form">
              <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)' }}>
                Are you sure you want to cancel{' '}
                <strong>
                  {cancellingTrip.trip_code || cancellingTrip.tripCode}
                </strong>{' '}
                ({cancellingTrip.source} to {cancellingTrip.destination})?
              </p>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setCancellingTrip(null)}
                  disabled={submitting}
                >
                  Keep Trip
                </button>
                <button
                  type="button"
                  className="btn-danger"
                  onClick={handleConfirmCancel}
                  disabled={submitting}
                >
                  {submitting ? 'Cancelling...' : 'Confirm Cancel'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
