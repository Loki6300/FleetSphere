import { useEffect, useState } from 'react';
import { getInitials, isLicenseExpiringSoon } from '../data/driversData';
import {
  createDriver,
  deleteDriver,
  fetchDriverById,
  fetchDrivers,
  updateDriver,
} from '../services/driverService';
import { fetchVehicles } from '../services/vehicleService';
import { Icon } from './Icons';
import { KpiCard } from './KpiCard';
import { DriverModal } from './DriverModal';

const STATUS_FILTERS = ['All', 'Available', 'On Trip', 'Inactive'];

const DRIVER_STATUS_CLASS = {
  Available: 'status-completed',
  'On Trip': 'status-in-transit',
  Inactive: 'status-inactive',
};

export function DriversPage({
  drivers,
  setDrivers,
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
  const [editingDriver, setEditingDriver] = useState(null);
  const [viewingDriver, setViewingDriver] = useState(null);
  const [deletingDriver, setDeletingDriver] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  const handleRetry = () => {
    setLoading(true);
    setError('');
    setReloadKey((prev) => prev + 1);
  };

  useEffect(() => {
    let cancelled = false;

    Promise.all([fetchDrivers(), fetchVehicles().catch(() => null)])
      .then(([driversData, vehiclesData]) => {
        if (cancelled) return;
        setError('');
        setDrivers(driversData);
        if (Array.isArray(vehiclesData) && setVehicles) {
          setVehicles(vehiclesData);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err?.status === 401) {
          setError(
            'Authentication required (401). Sign in with a valid JWT token to load drivers.'
          );
        } else {
          setError(
            err?.message || 'Unable to load drivers from the FleetSphere API.'
          );
        }
        setDrivers([]);
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey, setDrivers, setVehicles]);

  const getAssignedVehicleLabel = (assignedVehicleId) => {
    if (assignedVehicleId === null || assignedVehicleId === undefined) {
      return 'Unassigned';
    }
    const match = vehicles.find((v) => v.id === assignedVehicleId);
    if (!match) return `Vehicle #${assignedVehicleId}`;
    return `${match.model} (${match.registrationNumber || match.registration_number})`;
  };

  const totalCount = drivers.length;
  const availableCount = drivers.filter((d) => d.status === 'Available').length;
  const onTripCount = drivers.filter((d) => d.status === 'On Trip').length;
  const expiringCount = drivers.filter((d) =>
    isLicenseExpiringSoon(d.license_expiry || d.licenseExpiry)
  ).length;

  const summaryCards = [
    {
      id: 'drivers-total',
      label: 'Total Drivers',
      value: loading ? '—' : String(totalCount),
      trend: loading ? '...' : 'Active roster',
      trendTone: 'is-positive',
      subtext: 'Verified commercial drivers',
      icon: 'users',
      tone: 'tone-blue',
    },
    {
      id: 'drivers-available',
      label: 'Available Drivers',
      value: loading ? '—' : String(availableCount),
      trend: loading
        ? '...'
        : `${totalCount ? Math.round((availableCount / totalCount) * 100) : 0}% ready`,
      trendTone: 'is-positive',
      subtext: 'Ready for trip assignment',
      icon: 'checkCircle',
      tone: 'tone-emerald',
    },
    {
      id: 'drivers-on-trip',
      label: 'On Trip',
      value: loading ? '—' : String(onTripCount),
      trend: loading ? '...' : 'In transit',
      trendTone: 'is-neutral',
      subtext: 'Currently operating routes',
      icon: 'route',
      tone: 'tone-sky',
    },
    {
      id: 'drivers-expiring',
      label: 'License Expiring Soon',
      value: loading ? '—' : String(expiringCount),
      trend: expiringCount > 0 ? 'Within 60 days' : 'All valid',
      trendTone: expiringCount > 0 ? 'is-warning' : 'is-positive',
      subtext: 'Renewal reminder required',
      icon: 'alertTriangle',
      tone: 'tone-amber',
    },
  ];

  const query = searchQuery.trim().toLowerCase();
  const filteredDrivers = drivers.filter((d) => {
    const code = (d.driver_code || d.driverCode || '').toLowerCase();
    const license = (d.license_number || d.licenseNumber || '').toLowerCase();
    const vehicleLabel = getAssignedVehicleLabel(
      d.assigned_vehicle_id ?? d.assignedVehicleId
    ).toLowerCase();

    const matchesStatus =
      statusFilter === 'All' || d.status === statusFilter;
    const matchesQuery =
      !query ||
      code.includes(query) ||
      (d.name || '').toLowerCase().includes(query) ||
      (d.phone || '').toLowerCase().includes(query) ||
      license.includes(query) ||
      vehicleLabel.includes(query);
    return matchesStatus && matchesQuery;
  });

  const handleOpenAdd = () => {
    setEditingDriver(null);
    setModalError('');
    setModalOpen(true);
  };

  const handleOpenEdit = (driver) => {
    setEditingDriver(driver);
    setModalError('');
    setModalOpen(true);
  };

  const handleViewDriver = async (driver) => {
    setError('');
    try {
      const fresh = await fetchDriverById(driver.id);
      setViewingDriver(fresh);
    } catch (err) {
      setError(err?.message || 'Unable to load driver details.');
    }
  };

  const handleSaveDriver = async (driverData) => {
    setSubmitting(true);
    setModalError('');
    try {
      if (editingDriver?.id) {
        const updated = await updateDriver(editingDriver.id, driverData);
        setDrivers((prev) =>
          prev.map((d) => (d.id === updated.id ? updated : d))
        );
      } else {
        const created = await createDriver(driverData);
        setDrivers((prev) => [created, ...prev]);
      }
      setModalOpen(false);
      setEditingDriver(null);
    } catch (err) {
      setModalError(err?.message || 'Failed to save driver.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingDriver) return;
    setSubmitting(true);
    setError('');
    try {
      await deleteDriver(deletingDriver.id);
      setDrivers((prev) => prev.filter((d) => d.id !== deletingDriver.id));
      setDeletingDriver(null);
    } catch (err) {
      setError(err?.message || 'Failed to delete driver.');
      setDeletingDriver(null);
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
          <h2 className="page-heading">Driver Roster</h2>
          <p className="page-subheading">
            Showing {filteredDrivers.length} of {totalCount} registered drivers
          </p>
        </div>

        {canWrite && (
          <button type="button" className="btn-primary" onClick={handleOpenAdd}>
            <Icon name="plus" size={16} />
            <span>Add Driver</span>
          </button>
        )}
      </div>

      <section className="summary-grid-4" aria-label="Driver Summary">
        {summaryCards.map((metric) => (
          <KpiCard key={metric.id} metric={metric} />
        ))}
      </section>

      <section className="panel-card" aria-label="Drivers Directory">
        <div className="panel-header table-toolbar">
          <div className="vehicles-search-wrap">
            <span className="header-search-icon">
              <Icon name="search" size={16} />
            </span>
            <input
              type="search"
              className="table-search-input"
              placeholder="Filter by ID, name, license, vehicle..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              aria-label="Search drivers"
            />
          </div>

          <div
            className="filter-pills"
            role="group"
            aria-label="Filter drivers by status"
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
                <th>Driver ID</th>
                <th>Driver Name</th>
                <th>Phone Number</th>
                <th>License Number</th>
                <th>License Expiry Date</th>
                <th>Assigned Vehicle</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" className="empty-table-state">
                    Loading drivers...
                  </td>
                </tr>
              ) : filteredDrivers.length === 0 ? (
                <tr>
                  <td colSpan="8" className="empty-table-state">
                    {drivers.length === 0
                      ? 'No drivers registered in the database yet.'
                      : 'No drivers match your current filter or search query.'}
                  </td>
                </tr>
              ) : (
                filteredDrivers.map((driver) => {
                  const expiry =
                    driver.license_expiry || driver.licenseExpiry;
                  const expiringSoon = isLicenseExpiringSoon(expiry);
                  const driverCode = driver.driver_code || driver.driverCode;
                  const licenseNo =
                    driver.license_number || driver.licenseNumber;
                  const vehicleLabel = getAssignedVehicleLabel(
                    driver.assigned_vehicle_id ?? driver.assignedVehicleId
                  );

                  return (
                    <tr
                      key={driver.id}
                      className={expiringSoon ? 'row-expiring' : undefined}
                    >
                      <td className="trip-id">{driverCode}</td>
                      <td>
                        <div className="driver-cell">
                          <span className="driver-avatar">
                            {getInitials(driver.name)}
                          </span>
                          <span className="vehicle-name">{driver.name}</span>
                        </div>
                      </td>
                      <td className="numeric-cell">{driver.phone}</td>
                      <td className="numeric-cell">{licenseNo}</td>
                      <td>
                        <div className="expiry-cell">
                          <span className="numeric-cell">{expiry}</span>
                          {expiringSoon && (
                            <span className="expiry-warning-badge">
                              Expiring Soon
                            </span>
                          )}
                        </div>
                      </td>
                      <td>{vehicleLabel}</td>
                      <td>
                        <span
                          className={`status-badge ${DRIVER_STATUS_CLASS[driver.status] || ''}`}
                        >
                          <span className="status-dot" aria-hidden="true" />
                          {driver.status}
                        </span>
                      </td>
                      <td>
                        <div className="table-actions">
                          <button
                            type="button"
                            className="action-btn"
                            onClick={() => handleViewDriver(driver)}
                            aria-label={`View ${driver.name}`}
                            title="View driver"
                          >
                            <Icon name="eye" size={15} />
                            <span>View</span>
                          </button>
                          {canWrite && (
                            <>
                              <button
                                type="button"
                                className="action-btn"
                                onClick={() => handleOpenEdit(driver)}
                                aria-label={`Edit ${driver.name}`}
                                title="Edit driver"
                              >
                                <Icon name="edit" size={15} />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                className="action-btn action-btn-danger"
                                onClick={() => setDeletingDriver(driver)}
                                aria-label={`Delete ${driver.name}`}
                                title="Delete driver"
                              >
                                <Icon name="trash" size={15} />
                                <span>Delete</span>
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
        <DriverModal
          key={editingDriver?.id || 'new-driver'}
          initialDriver={editingDriver}
          existingDrivers={drivers}
          vehicles={vehicles}
          submitting={submitting}
          apiError={modalError}
          onSave={handleSaveDriver}
          onClose={() => {
            setModalOpen(false);
            setEditingDriver(null);
            setModalError('');
          }}
        />
      )}

      {viewingDriver && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="view-driver-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setViewingDriver(null);
          }}
        >
          <div className="modal-card">
            <div className="modal-header">
              <div>
                <h2 id="view-driver-title" className="panel-title">
                  Driver Details ·{' '}
                  {viewingDriver.driver_code || viewingDriver.driverCode}
                </h2>
                <p className="panel-subtitle">{viewingDriver.name}</p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setViewingDriver(null)}
                aria-label="Close driver details"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <div className="modal-form">
              <div className="detail-grid">
                <div className="detail-item">
                  <span className="detail-label">Driver Code</span>
                  <span className="detail-value">
                    {viewingDriver.driver_code || viewingDriver.driverCode}
                  </span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Status</span>
                  <div>
                    <span
                      className={`status-badge ${DRIVER_STATUS_CLASS[viewingDriver.status] || ''}`}
                    >
                      <span className="status-dot" aria-hidden="true" />
                      {viewingDriver.status}
                    </span>
                  </div>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Full Name</span>
                  <span className="detail-value">{viewingDriver.name}</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Phone Number</span>
                  <span className="detail-value numeric-cell">
                    {viewingDriver.phone}
                  </span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">License Number</span>
                  <span className="detail-value numeric-cell">
                    {viewingDriver.license_number ||
                      viewingDriver.licenseNumber}
                  </span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">License Expiry</span>
                  <span className="detail-value numeric-cell">
                    {viewingDriver.license_expiry ||
                      viewingDriver.licenseExpiry}
                  </span>
                </div>
                <div className="detail-item detail-item-full">
                  <span className="detail-label">Assigned Vehicle</span>
                  <span className="detail-value">
                    {getAssignedVehicleLabel(
                      viewingDriver.assigned_vehicle_id ??
                        viewingDriver.assignedVehicleId
                    )}
                  </span>
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setViewingDriver(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {deletingDriver && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-driver-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) {
              setDeletingDriver(null);
            }
          }}
        >
          <div className="modal-card" style={{ maxWidth: '440px' }}>
            <div className="modal-header">
              <div>
                <h2 id="delete-driver-title" className="panel-title">
                  Confirm Driver Removal
                </h2>
                <p className="panel-subtitle">
                  This action will remove the driver from your active roster.
                </p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setDeletingDriver(null)}
                disabled={submitting}
                aria-label="Close confirmation dialog"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <div className="modal-form">
              <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)' }}>
                Are you sure you want to delete{' '}
                <strong>{deletingDriver.name}</strong> (
                {deletingDriver.driver_code || deletingDriver.driverCode})?
              </p>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setDeletingDriver(null)}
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
                  {submitting ? 'Deleting...' : 'Delete Driver'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
