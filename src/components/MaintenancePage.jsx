import { useEffect, useState } from 'react';
import { isUpcomingServiceDate } from '../data/maintenanceData';
import {
  createMaintenanceRecord,
  deleteMaintenanceRecord,
  fetchMaintenanceById,
  fetchMaintenanceRecords,
  updateMaintenanceRecord,
} from '../services/maintenanceService';
import { fetchVehicles } from '../services/vehicleService';
import { Icon } from './Icons';
import { KpiCard } from './KpiCard';
import { MaintenanceModal } from './MaintenanceModal';
import { MaintenanceViewModal } from './MaintenanceViewModal';

const STATUS_FILTERS = [
  'All',
  'Scheduled',
  'In Progress',
  'Completed',
  'Overdue',
];

const MAINTENANCE_STATUS_CLASS = {
  Scheduled: 'status-scheduled',
  'In Progress': 'status-in-transit',
  Completed: 'status-completed',
  Overdue: 'status-delayed',
};

export function MaintenancePage({
  records,
  setRecords,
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
  const [editingRecord, setEditingRecord] = useState(null);
  const [viewingRecord, setViewingRecord] = useState(null);
  const [deletingRecord, setDeletingRecord] = useState(null);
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
      fetchMaintenanceRecords(),
      fetchVehicles().catch(() => null),
    ])
      .then(([recordsData, vehiclesData]) => {
        if (cancelled) return;
        setError('');
        setRecords(recordsData);
        if (Array.isArray(vehiclesData) && setVehicles) {
          setVehicles(vehiclesData);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err?.status === 401) {
          setError(
            'Authentication required (401). Sign in with a valid JWT token to load maintenance records.'
          );
        } else {
          setError(
            err?.message ||
              'Unable to load maintenance records from the FleetSphere API.'
          );
        }
        setRecords([]);
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey, setRecords, setVehicles]);

  const getVehicleInfo = (vehicleId) => {
    const match = vehicles.find((v) => v.id === vehicleId);
    if (!match) {
      return {
        registrationNumber: `Vehicle #${vehicleId}`,
        model: '—',
      };
    }
    return {
      registrationNumber:
        match.registrationNumber || match.registration_number,
      model: match.model,
    };
  };

  const totalCount = records.length;
  const scheduledCount = records.filter((r) => r.status === 'Scheduled').length;
  const inProgressCount = records.filter(
    (r) => r.status === 'In Progress'
  ).length;
  const overdueCount = records.filter((r) => r.status === 'Overdue').length;

  const summaryCards = [
    {
      id: 'mnt-total',
      label: 'Total Maintenance Records',
      value: loading ? '—' : String(totalCount),
      trend: loading ? '...' : 'All logs',
      trendTone: 'is-positive',
      subtext: 'Preventive & corrective services',
      icon: 'wrench',
      tone: 'tone-blue',
    },
    {
      id: 'mnt-scheduled',
      label: 'Scheduled Services',
      value: loading ? '—' : String(scheduledCount),
      trend: loading ? '...' : 'Upcoming',
      trendTone: 'is-neutral',
      subtext: 'Booked in service bays',
      icon: 'checkCircle',
      tone: 'tone-emerald',
    },
    {
      id: 'mnt-in-progress',
      label: 'In Progress',
      value: loading ? '—' : String(inProgressCount),
      trend: loading ? '...' : 'Active bay',
      trendTone: 'is-neutral',
      subtext: 'Currently under inspection',
      icon: 'truck',
      tone: 'tone-sky',
    },
    {
      id: 'mnt-overdue',
      label: 'Overdue Services',
      value: loading ? '—' : String(overdueCount),
      trend: overdueCount > 0 ? 'Action needed' : 'All on track',
      trendTone: overdueCount > 0 ? 'is-warning' : 'is-positive',
      subtext: 'Past target service window',
      icon: 'alertTriangle',
      tone: 'tone-amber',
    },
  ];

  const query = searchQuery.trim().toLowerCase();
  const filteredRecords = records.filter((r) => {
    const code = (r.maintenance_code || r.maintenanceCode || '').toLowerCase();
    const serviceType = (r.serviceType || r.service_type || '').toLowerCase();
    const vInfo = getVehicleInfo(r.vehicle_id);

    const matchesStatus =
      statusFilter === 'All' || r.status === statusFilter;
    const matchesQuery =
      !query ||
      code.includes(query) ||
      vInfo.registrationNumber.toLowerCase().includes(query) ||
      vInfo.model.toLowerCase().includes(query) ||
      serviceType.includes(query);
    return matchesStatus && matchesQuery;
  });

  const handleOpenAdd = () => {
    setEditingRecord(null);
    setModalError('');
    setModalOpen(true);
  };

  const handleOpenEdit = (record) => {
    setEditingRecord(record);
    setModalError('');
    setModalOpen(true);
  };

  const handleViewRecord = async (record) => {
    setError('');
    try {
      const fresh = await fetchMaintenanceById(record.id);
      setViewingRecord(fresh);
    } catch (err) {
      setError(err?.message || 'Unable to load maintenance record details.');
    }
  };

  const handleSaveRecord = async (recordData) => {
    setSubmitting(true);
    setModalError('');
    try {
      if (editingRecord?.id) {
        const updated = await updateMaintenanceRecord(
          editingRecord.id,
          recordData
        );
        setRecords((prev) =>
          prev.map((r) => (r.id === updated.id ? updated : r))
        );
      } else {
        const created = await createMaintenanceRecord(recordData);
        setRecords((prev) => [created, ...prev]);
      }
      setModalOpen(false);
      setEditingRecord(null);
    } catch (err) {
      setModalError(err?.message || 'Failed to save maintenance record.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingRecord) return;
    setSubmitting(true);
    setError('');
    try {
      await deleteMaintenanceRecord(deletingRecord.id);
      setRecords((prev) => prev.filter((r) => r.id !== deletingRecord.id));
      setDeletingRecord(null);
    } catch (err) {
      setError(err?.message || 'Failed to delete maintenance record.');
      setDeletingRecord(null);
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
          <h2 className="page-heading">Service &amp; Inspection Log</h2>
          <p className="page-subheading">
            Showing {filteredRecords.length} of {totalCount} maintenance records
          </p>
        </div>

        {canWrite && (
          <button type="button" className="btn-primary" onClick={handleOpenAdd}>
            <Icon name="plus" size={16} />
            <span>Schedule Maintenance</span>
          </button>
        )}
      </div>

      <section className="summary-grid-4" aria-label="Maintenance Summary">
        {summaryCards.map((metric) => (
          <KpiCard key={metric.id} metric={metric} />
        ))}
      </section>

      <section className="panel-card" aria-label="Maintenance Records Table">
        <div className="panel-header table-toolbar">
          <div className="vehicles-search-wrap">
            <span className="header-search-icon">
              <Icon name="search" size={16} />
            </span>
            <input
              type="search"
              className="table-search-input"
              placeholder="Filter by ID, reg. number, model, service..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              aria-label="Search maintenance records"
            />
          </div>

          <div
            className="filter-pills"
            role="group"
            aria-label="Filter maintenance by status"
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
                <th>Maintenance ID</th>
                <th>Vehicle Reg. No.</th>
                <th>Vehicle Model</th>
                <th>Service Type</th>
                <th>Service Date</th>
                <th>Next Service Date</th>
                <th>Maintenance Cost</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="9" className="empty-table-state">
                    Loading maintenance records...
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan="9" className="empty-table-state">
                    {records.length === 0
                      ? 'No maintenance records logged in the database yet.'
                      : 'No maintenance records match your current filter or search.'}
                  </td>
                </tr>
              ) : (
                filteredRecords.map((record) => {
                  const code = record.maintenance_code || record.maintenanceCode;
                  const nextDate =
                    record.nextServiceDate || record.next_service_date;
                  const isOverdue = record.status === 'Overdue';
                  const isUpcoming = isUpcomingServiceDate(nextDate);
                  const rowClass = isOverdue
                    ? 'row-overdue'
                    : isUpcoming
                      ? 'row-expiring'
                      : undefined;
                  const vInfo = getVehicleInfo(record.vehicle_id);

                  return (
                    <tr key={record.id} className={rowClass}>
                      <td className="trip-id">{code}</td>
                      <td className="vehicle-name">
                        {vInfo.registrationNumber}
                      </td>
                      <td>{vInfo.model}</td>
                      <td>{record.serviceType || record.service_type}</td>
                      <td className="numeric-cell">
                        {record.serviceDate || record.service_date}
                      </td>
                      <td>
                        <div className="expiry-cell">
                          <span className="numeric-cell">
                            {nextDate || '—'}
                          </span>
                          {isUpcoming && (
                            <span className="expiry-warning-badge">
                              Upcoming
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="numeric-cell">
                        ${Number(record.cost || 0).toFixed(2)}
                      </td>
                      <td>
                        <span
                          className={`status-badge ${MAINTENANCE_STATUS_CLASS[record.status] || ''}`}
                        >
                          <span className="status-dot" aria-hidden="true" />
                          {record.status}
                        </span>
                      </td>
                      <td>
                        <div className="table-actions">
                          <button
                            type="button"
                            className="action-btn"
                            onClick={() => handleViewRecord(record)}
                            aria-label={`View ${code}`}
                            title="View record"
                          >
                            <Icon name="eye" size={15} />
                            <span>View</span>
                          </button>
                          {canWrite && (
                            <>
                              <button
                                type="button"
                                className="action-btn"
                                onClick={() => handleOpenEdit(record)}
                                aria-label={`Edit ${code}`}
                                title="Edit record"
                              >
                                <Icon name="edit" size={15} />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                className="action-btn action-btn-danger"
                                onClick={() => setDeletingRecord(record)}
                                aria-label={`Delete ${code}`}
                                title="Delete record"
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
        <MaintenanceModal
          key={editingRecord?.id || 'new-maintenance'}
          initialRecord={editingRecord}
          existingRecords={records}
          vehicles={vehicles}
          submitting={submitting}
          apiError={modalError}
          onSave={handleSaveRecord}
          onClose={() => {
            setModalOpen(false);
            setEditingRecord(null);
            setModalError('');
          }}
        />
      )}

      {viewingRecord && (
        <MaintenanceViewModal
          record={viewingRecord}
          vehicleInfo={getVehicleInfo(viewingRecord.vehicle_id)}
          statusClass={MAINTENANCE_STATUS_CLASS[viewingRecord.status] || ''}
          onClose={() => setViewingRecord(null)}
        />
      )}

      {deletingRecord && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-maintenance-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) {
              setDeletingRecord(null);
            }
          }}
        >
          <div className="modal-card" style={{ maxWidth: '440px' }}>
            <div className="modal-header">
              <div>
                <h2 id="delete-maintenance-title" className="panel-title">
                  Delete Maintenance Record
                </h2>
                <p className="panel-subtitle">
                  This will remove the record from the maintenance log.
                </p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setDeletingRecord(null)}
                disabled={submitting}
                aria-label="Close confirmation dialog"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <div className="modal-form">
              <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)' }}>
                Are you sure you want to delete{' '}
                <strong>
                  {deletingRecord.maintenance_code ||
                    deletingRecord.maintenanceCode}
                </strong>{' '}
                ({getVehicleInfo(deletingRecord.vehicle_id).registrationNumber}{' '}
                — {deletingRecord.serviceType || deletingRecord.service_type})?
              </p>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setDeletingRecord(null)}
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
                  {submitting ? 'Deleting...' : 'Delete Record'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
