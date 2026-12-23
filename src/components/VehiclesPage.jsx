import { useEffect, useState } from 'react';
import {
  createVehicle,
  deleteVehicle,
  fetchVehicleById,
  fetchVehicles,
  updateVehicle,
} from '../services/vehicleService';
import { Icon } from './Icons';
import { KpiCard } from './KpiCard';
import { VehicleModal } from './VehicleModal';

const STATUS_FILTERS = ['All', 'Available', 'On Trip', 'In Maintenance'];

const VEHICLE_STATUS_CLASS = {
  Available: 'status-completed',
  'On Trip': 'status-in-transit',
  'In Maintenance': 'status-delayed',
};

export function VehiclesPage({
  vehicles,
  setVehicles,
  searchQuery,
  onSearchChange,
  canWrite = false,
}) {
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [viewingVehicle, setViewingVehicle] = useState(null);
  const [deletingVehicle, setDeletingVehicle] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  const handleRetry = () => {
    setLoading(true);
    setError('');
    setReloadKey((prev) => prev + 1);
  };

  useEffect(() => {
    let cancelled = false;

    fetchVehicles()
      .then((data) => {
        if (cancelled) return;
        setError('');
        setVehicles(data);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err?.status === 401) {
          setError(
            'Authentication required (401). Sign in with a valid JWT token to load vehicles.'
          );
        } else {
          setError(
            err?.message || 'Unable to load vehicles from the FleetSphere API.'
          );
        }
        setVehicles([]);
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey, setVehicles]);

  const totalCount = vehicles.length;
  const availableCount = vehicles.filter((v) => v.status === 'Available').length;
  const maintenanceCount = vehicles.filter(
    (v) => v.status === 'In Maintenance'
  ).length;

  const summaryCards = [
    {
      id: 'vehicles-total',
      label: 'Total Vehicles',
      value: loading ? '—' : String(totalCount),
      trend: loading ? '...' : 'Active fleet',
      trendTone: 'is-positive',
      subtext: 'Registered commercial units',
      icon: 'truck',
      tone: 'tone-blue',
    },
    {
      id: 'vehicles-available',
      label: 'Available Vehicles',
      value: loading ? '—' : String(availableCount),
      trend: loading
        ? '...'
        : `${totalCount ? Math.round((availableCount / totalCount) * 100) : 0}% ready`,
      trendTone: 'is-positive',
      subtext: 'Cleared for immediate dispatch',
      icon: 'checkCircle',
      tone: 'tone-emerald',
    },
    {
      id: 'vehicles-maintenance',
      label: 'In Maintenance',
      value: loading ? '—' : String(maintenanceCount),
      trend: maintenanceCount > 0 ? 'Attention' : 'All clear',
      trendTone: maintenanceCount > 0 ? 'is-warning' : 'is-positive',
      subtext: 'Scheduled service & inspections',
      icon: 'wrench',
      tone: 'tone-amber',
    },
  ];

  const query = searchQuery.trim().toLowerCase();
  const filteredVehicles = vehicles.filter((v) => {
    const regNo = (v.registration_number || v.registrationNumber || '').toLowerCase();
    const vType = (v.vehicle_type || v.type || '').toLowerCase();
    const fuel = (v.fuel_type || v.fuelType || '').toLowerCase();

    const matchesStatus =
      statusFilter === 'All' || v.status === statusFilter;
    const matchesQuery =
      !query ||
      regNo.includes(query) ||
      (v.model || '').toLowerCase().includes(query) ||
      vType.includes(query) ||
      fuel.includes(query);
    return matchesStatus && matchesQuery;
  });

  const handleOpenAdd = () => {
    setEditingVehicle(null);
    setModalError('');
    setModalOpen(true);
  };

  const handleOpenEdit = (vehicle) => {
    setEditingVehicle(vehicle);
    setModalError('');
    setModalOpen(true);
  };

  const handleViewVehicle = async (vehicle) => {
    setError('');
    try {
      const fresh = await fetchVehicleById(vehicle.id);
      setViewingVehicle(fresh);
    } catch (err) {
      setError(err?.message || 'Unable to load vehicle details.');
    }
  };

  const handleSaveVehicle = async (vehicleData) => {
    setSubmitting(true);
    setModalError('');
    try {
      if (editingVehicle?.id) {
        const updated = await updateVehicle(editingVehicle.id, vehicleData);
        setVehicles((prev) =>
          prev.map((v) => (v.id === updated.id ? updated : v))
        );
      } else {
        const created = await createVehicle(vehicleData);
        setVehicles((prev) => [created, ...prev]);
      }
      setModalOpen(false);
      setEditingVehicle(null);
    } catch (err) {
      setModalError(err?.message || 'Failed to save vehicle.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingVehicle) return;
    setSubmitting(true);
    setError('');
    try {
      await deleteVehicle(deletingVehicle.id);
      setVehicles((prev) => prev.filter((v) => v.id !== deletingVehicle.id));
      setDeletingVehicle(null);
    } catch (err) {
      setError(err?.message || 'Failed to delete vehicle.');
      setDeletingVehicle(null);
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
          <h2 className="page-heading">Fleet Directory</h2>
          <p className="page-subheading">
            Showing {filteredVehicles.length} of {totalCount} registered vehicles
          </p>
        </div>

        {canWrite && (
          <button
            type="button"
            className="btn-primary"
            onClick={handleOpenAdd}
          >
            <Icon name="plus" size={16} />
            <span>Add Vehicle</span>
          </button>
        )}
      </div>

      <section className="summary-grid-3" aria-label="Vehicle Summary">
        {summaryCards.map((metric) => (
          <KpiCard key={metric.id} metric={metric} />
        ))}
      </section>

      <section className="panel-card" aria-label="Fleet Vehicles Directory">
        <div className="panel-header table-toolbar">
          <div className="vehicles-search-wrap">
            <span className="header-search-icon">
              <Icon name="search" size={16} />
            </span>
            <input
              type="search"
              className="table-search-input"
              placeholder="Filter by reg. number, model, type..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              aria-label="Search vehicles"
            />
          </div>

          <div
            className="filter-pills"
            role="group"
            aria-label="Filter vehicles by status"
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
                <th>Registration Number</th>
                <th>Vehicle Model</th>
                <th>Type</th>
                <th>Fuel Type</th>
                <th>Capacity</th>
                <th>Mileage</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" className="empty-table-state">
                    Loading vehicles...
                  </td>
                </tr>
              ) : filteredVehicles.length === 0 ? (
                <tr>
                  <td colSpan="8" className="empty-table-state">
                    {vehicles.length === 0
                      ? 'No vehicles registered in the database yet.'
                      : 'No vehicles match your current filter or search query.'}
                  </td>
                </tr>
              ) : (
                filteredVehicles.map((vehicle) => (
                  <tr key={vehicle.id}>
                    <td className="trip-id">{vehicle.registrationNumber}</td>
                    <td className="vehicle-name">{vehicle.model}</td>
                    <td>{vehicle.type}</td>
                    <td>{vehicle.fuelType}</td>
                    <td className="numeric-cell">{vehicle.capacity}</td>
                    <td className="numeric-cell">
                      {vehicle.mileage !== null && vehicle.mileage !== undefined
                        ? `${Number(vehicle.mileage).toLocaleString()} km`
                        : '—'}
                    </td>
                    <td>
                      <span
                        className={`status-badge ${VEHICLE_STATUS_CLASS[vehicle.status] || ''}`}
                      >
                        <span className="status-dot" aria-hidden="true" />
                        {vehicle.status}
                      </span>
                    </td>
                    <td>
                      <div className="table-actions">
                        <button
                          type="button"
                          className="action-btn"
                          onClick={() => handleViewVehicle(vehicle)}
                          aria-label={`View ${vehicle.registrationNumber}`}
                          title="View vehicle"
                        >
                          <Icon name="eye" size={15} />
                          <span>View</span>
                        </button>
                        {canWrite && (
                          <>
                            <button
                              type="button"
                              className="action-btn"
                              onClick={() => handleOpenEdit(vehicle)}
                              aria-label={`Edit ${vehicle.registrationNumber}`}
                              title="Edit vehicle"
                            >
                              <Icon name="edit" size={15} />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              className="action-btn action-btn-danger"
                              onClick={() => setDeletingVehicle(vehicle)}
                              aria-label={`Delete ${vehicle.registrationNumber}`}
                              title="Delete vehicle"
                            >
                              <Icon name="trash" size={15} />
                              <span>Delete</span>
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {modalOpen && (
        <VehicleModal
          key={editingVehicle?.id || 'new-vehicle'}
          initialVehicle={editingVehicle}
          existingVehicles={vehicles}
          submitting={submitting}
          apiError={modalError}
          onSave={handleSaveVehicle}
          onClose={() => {
            setModalOpen(false);
            setEditingVehicle(null);
            setModalError('');
          }}
        />
      )}

      {viewingVehicle && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="view-vehicle-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setViewingVehicle(null);
          }}
        >
          <div className="modal-card">
            <div className="modal-header">
              <div>
                <h2 id="view-vehicle-title" className="panel-title">
                  Vehicle Details · {viewingVehicle.registrationNumber}
                </h2>
                <p className="panel-subtitle">{viewingVehicle.model}</p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setViewingVehicle(null)}
                aria-label="Close vehicle details"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <div className="modal-form">
              <div className="detail-grid">
                <div className="detail-item">
                  <span className="detail-label">Registration Number</span>
                  <span className="detail-value">
                    {viewingVehicle.registrationNumber}
                  </span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Status</span>
                  <div>
                    <span
                      className={`status-badge ${VEHICLE_STATUS_CLASS[viewingVehicle.status] || ''}`}
                    >
                      <span className="status-dot" aria-hidden="true" />
                      {viewingVehicle.status}
                    </span>
                  </div>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Vehicle Model</span>
                  <span className="detail-value">{viewingVehicle.model}</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Vehicle Type</span>
                  <span className="detail-value">{viewingVehicle.type}</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Fuel Type</span>
                  <span className="detail-value">
                    {viewingVehicle.fuelType}
                  </span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Capacity</span>
                  <span className="detail-value numeric-cell">
                    {viewingVehicle.capacity}
                  </span>
                </div>
                <div className="detail-item detail-item-full">
                  <span className="detail-label">Mileage</span>
                  <span className="detail-value numeric-cell">
                    {viewingVehicle.mileage !== null &&
                    viewingVehicle.mileage !== undefined
                      ? `${Number(viewingVehicle.mileage).toLocaleString()} km`
                      : '—'}
                  </span>
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setViewingVehicle(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {deletingVehicle && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-vehicle-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) {
              setDeletingVehicle(null);
            }
          }}
        >
          <div className="modal-card" style={{ maxWidth: '440px' }}>
            <div className="modal-header">
              <div>
                <h2 id="delete-vehicle-title" className="panel-title">
                  Confirm Vehicle Removal
                </h2>
                <p className="panel-subtitle">
                  This action will remove the vehicle from your active fleet list.
                </p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setDeletingVehicle(null)}
                disabled={submitting}
                aria-label="Close confirmation dialog"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <div className="modal-form">
              <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)' }}>
                Are you sure you want to delete{' '}
                <strong>{deletingVehicle.registrationNumber}</strong> (
                {deletingVehicle.model})?
              </p>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setDeletingVehicle(null)}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-danger"
                  onClick={handleConfirmDelete}
                  disabled={submitting}
                >
                  {submitting ? 'Deleting...' : 'Delete Vehicle'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
