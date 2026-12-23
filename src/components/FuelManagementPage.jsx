import { useEffect, useState } from 'react';
import { FUEL_TYPE_FILTERS } from '../data/fuelData';
import {
  createFuelRecord,
  deleteFuelRecord,
  fetchFuelById,
  fetchFuelRecords,
  updateFuelRecord,
} from '../services/fuelService';
import { fetchVehicles } from '../services/vehicleService';
import { Icon } from './Icons';
import { KpiCard } from './KpiCard';
import { FuelConsumptionChart } from './FuelConsumptionChart';
import { FuelModal } from './FuelModal';

export function FuelManagementPage({
  records,
  setRecords,
  vehicles,
  setVehicles,
  searchQuery,
  onSearchChange,
  canWrite = false,
}) {
  const [vehicleFilter, setVehicleFilter] = useState('All');
  const [fuelTypeFilter, setFuelTypeFilter] = useState('All');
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

    Promise.all([fetchFuelRecords(), fetchVehicles().catch(() => null)])
      .then(([fuelData, vehiclesData]) => {
        if (cancelled) return;
        setError('');
        setRecords(fuelData);
        if (Array.isArray(vehiclesData) && setVehicles) {
          setVehicles(vehiclesData);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err?.status === 401) {
          setError(
            'Authentication required (401). Sign in with a valid JWT token to load fuel records.'
          );
        } else {
          setError(
            err?.message ||
              'Unable to load fuel records from the FleetSphere API.'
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

  const getRegNumber = (vehicleId) => {
    const match = vehicles.find((v) => v.id === vehicleId);
    if (!match) return `Vehicle #${vehicleId}`;
    return match.registrationNumber || match.registration_number;
  };

  const enrichedRecords = records.map((rec) => ({
    ...rec,
    registrationNumber: getRegNumber(rec.vehicle_id),
    fuelType: rec.fuelType || rec.fuel_type,
    pricePerLitre: rec.pricePerLitre ?? rec.price_per_litre,
    totalCost: rec.totalCost ?? rec.total_cost,
  }));

  const uniqueVehicles = [
    'All',
    ...Array.from(
      new Set(enrichedRecords.map((r) => r.registrationNumber))
    ),
  ];

  const query = searchQuery.trim().toLowerCase();
  const filteredRecords = enrichedRecords.filter((rec) => {
    const code = (rec.fuel_code || rec.fuelCode || '').toLowerCase();
    const matchesVehicle =
      vehicleFilter === 'All' || rec.registrationNumber === vehicleFilter;
    const matchesFuelType =
      fuelTypeFilter === 'All' || rec.fuelType === fuelTypeFilter;
    const matchesQuery =
      !query ||
      code.includes(query) ||
      rec.registrationNumber.toLowerCase().includes(query) ||
      rec.fuelType.toLowerCase().includes(query);
    return matchesVehicle && matchesFuelType && matchesQuery;
  });

  const totalExpenses = enrichedRecords.reduce(
    (sum, r) => sum + Number(r.totalCost || 0),
    0
  );
  const totalLitres = enrichedRecords.reduce(
    (sum, r) => sum + Number(r.quantity || 0),
    0
  );
  const avgPrice = totalLitres > 0 ? totalExpenses / totalLitres : 0;
  const mileageItems = enrichedRecords.filter(
    (r) =>
      r.mileage_km_per_l !== null &&
      r.mileage_km_per_l !== undefined &&
      Number.isFinite(Number(r.mileage_km_per_l))
  );
  const avgMileage =
    mileageItems.length > 0
      ? mileageItems.reduce((sum, r) => sum + Number(r.mileage_km_per_l), 0) /
        mileageItems.length
      : 0;

  const summaryCards = [
    {
      id: 'fuel-total-expenses',
      label: 'Total Fuel Expenses',
      value: loading
        ? '—'
        : `$${totalExpenses.toLocaleString(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`,
      trend: loading ? '...' : `${enrichedRecords.length} logs`,
      trendTone: 'is-neutral',
      subtext: 'Cumulative spend across fleet',
      icon: 'fuel',
      tone: 'tone-blue',
    },
    {
      id: 'fuel-total-litres',
      label: 'Total Fuel Consumed (Litres)',
      value: loading
        ? '—'
        : `${totalLitres.toLocaleString(undefined, {
            maximumFractionDigits: 1,
          })} L`,
      trend: loading ? '...' : 'Volume',
      trendTone: 'is-positive',
      subtext: 'Diesel, petrol & EV equivalent',
      icon: 'chart',
      tone: 'tone-sky',
    },
    {
      id: 'fuel-avg-price',
      label: 'Average Fuel Price',
      value: loading ? '—' : `$${avgPrice.toFixed(2)}/L`,
      trend: loading ? '...' : 'Weighted avg',
      trendTone: 'is-neutral',
      subtext: 'Across all logged fill-ups',
      icon: 'checkCircle',
      tone: 'tone-emerald',
    },
    {
      id: 'fuel-avg-mileage',
      label: 'Average Mileage',
      value: loading ? '—' : `${avgMileage.toFixed(1)} km/L`,
      trend: loading ? '...' : 'Avg efficiency',
      trendTone: 'is-positive',
      subtext: 'Fleet fuel efficiency average',
      icon: 'truck',
      tone: 'tone-indigo',
    },
  ];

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
      const fresh = await fetchFuelById(record.id);
      setViewingRecord(fresh);
    } catch (err) {
      setError(err?.message || 'Unable to load fuel record details.');
    }
  };

  const handleSaveRecord = async (recordData) => {
    setSubmitting(true);
    setModalError('');
    try {
      if (editingRecord?.id) {
        const updated = await updateFuelRecord(editingRecord.id, recordData);
        setRecords((prev) =>
          prev.map((r) => (r.id === updated.id ? updated : r))
        );
      } else {
        const created = await createFuelRecord(recordData);
        setRecords((prev) => [created, ...prev]);
      }
      setModalOpen(false);
      setEditingRecord(null);
    } catch (err) {
      setModalError(err?.message || 'Failed to save fuel record.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingRecord) return;
    setSubmitting(true);
    setError('');
    try {
      await deleteFuelRecord(deletingRecord.id);
      setRecords((prev) => prev.filter((r) => r.id !== deletingRecord.id));
      setDeletingRecord(null);
    } catch (err) {
      setError(err?.message || 'Failed to delete fuel record.');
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
          <h2 className="page-heading">Fuel Consumption &amp; Expenses</h2>
          <p className="page-subheading">
            Showing {filteredRecords.length} of {enrichedRecords.length} fuel fill-up records
          </p>
        </div>

        {canWrite && (
          <button type="button" className="btn-primary" onClick={handleOpenAdd}>
            <Icon name="plus" size={16} />
            <span>Add Fuel Record</span>
          </button>
        )}
      </div>

      <section className="summary-grid-4" aria-label="Fuel Summary">
        {summaryCards.map((metric) => (
          <KpiCard key={metric.id} metric={metric} />
        ))}
      </section>

      <FuelConsumptionChart records={filteredRecords} />

      <section className="panel-card" aria-label="Fuel Records Table">
        <div className="panel-header table-toolbar">
          <div className="fuel-toolbar-left">
            <div className="vehicles-search-wrap">
              <span className="header-search-icon">
                <Icon name="search" size={16} />
              </span>
              <input
                type="search"
                className="table-search-input"
                placeholder="Search ID, reg. number, fuel type..."
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                aria-label="Search fuel records"
              />
            </div>

            <select
              className="toolbar-select"
              value={vehicleFilter}
              onChange={(e) => setVehicleFilter(e.target.value)}
              aria-label="Filter by vehicle"
            >
              {uniqueVehicles.map((reg) => (
                <option key={reg} value={reg}>
                  {reg === 'All' ? 'All Vehicles' : reg}
                </option>
              ))}
            </select>
          </div>

          <div
            className="filter-pills"
            role="group"
            aria-label="Filter by fuel type"
          >
            {FUEL_TYPE_FILTERS.map((type) => (
              <button
                key={type}
                type="button"
                className={`filter-pill ${fuelTypeFilter === type ? 'is-active' : ''}`}
                onClick={() => setFuelTypeFilter(type)}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        <div className="table-scroll">
          <table className="trips-table">
            <thead>
              <tr>
                <th>Record ID</th>
                <th>Vehicle Reg. No.</th>
                <th>Fuel Type</th>
                <th>Quantity (Litres)</th>
                <th>Price per Litre</th>
                <th>Total Cost</th>
                <th>Date</th>
                <th>Odometer Reading</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="9" className="empty-table-state">
                    Loading fuel records...
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan="9" className="empty-table-state">
                    {enrichedRecords.length === 0
                      ? 'No fuel records logged in the database yet.'
                      : 'No fuel records match your current filter or search.'}
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => {
                  const code = rec.fuel_code || rec.fuelCode;
                  return (
                    <tr key={rec.id}>
                      <td className="trip-id">{code}</td>
                      <td className="vehicle-name">{rec.registrationNumber}</td>
                      <td>{rec.fuelType}</td>
                      <td className="numeric-cell">{rec.quantity} L</td>
                      <td className="numeric-cell">
                        ${Number(rec.pricePerLitre).toFixed(2)}
                      </td>
                      <td className="numeric-cell" style={{ fontWeight: 700 }}>
                        ${Number(rec.totalCost).toFixed(2)}
                      </td>
                      <td className="numeric-cell">{rec.date}</td>
                      <td className="numeric-cell">
                        {Number(rec.odometer).toLocaleString()} km
                      </td>
                      <td>
                        <div className="table-actions">
                          <button
                            type="button"
                            className="action-btn"
                            onClick={() => handleViewRecord(rec)}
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
                                onClick={() => handleOpenEdit(rec)}
                                aria-label={`Edit ${code}`}
                                title="Edit record"
                              >
                                <Icon name="edit" size={15} />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                className="action-btn action-btn-danger"
                                onClick={() => setDeletingRecord(rec)}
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
        <FuelModal
          key={editingRecord?.id || 'new-fuel'}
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
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="view-fuel-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setViewingRecord(null);
          }}
        >
          <div className="modal-card">
            <div className="modal-header">
              <div>
                <h2 id="view-fuel-title" className="panel-title">
                  Fuel Record ·{' '}
                  {viewingRecord.fuel_code || viewingRecord.fuelCode}
                </h2>
                <p className="panel-subtitle">
                  {getRegNumber(viewingRecord.vehicle_id)} ·{' '}
                  {viewingRecord.fuelType || viewingRecord.fuel_type}
                </p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setViewingRecord(null)}
                aria-label="Close fuel details"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <div className="modal-form">
              <div className="detail-grid">
                <div className="detail-item">
                  <span className="detail-label">Vehicle Reg. No.</span>
                  <span className="detail-value">
                    {getRegNumber(viewingRecord.vehicle_id)}
                  </span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Fuel Type</span>
                  <span className="detail-value">
                    {viewingRecord.fuelType || viewingRecord.fuel_type}
                  </span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Quantity</span>
                  <span className="detail-value numeric-cell">
                    {viewingRecord.quantity} L
                  </span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Price per Litre</span>
                  <span className="detail-value numeric-cell">
                    $
                    {Number(
                      viewingRecord.pricePerLitre ??
                        viewingRecord.price_per_litre
                    ).toFixed(2)}
                  </span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Total Cost</span>
                  <span className="detail-value numeric-cell">
                    $
                    {Number(
                      viewingRecord.totalCost ?? viewingRecord.total_cost
                    ).toFixed(2)}
                  </span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Date</span>
                  <span className="detail-value numeric-cell">
                    {viewingRecord.date}
                  </span>
                </div>
                <div className="detail-item detail-item-full">
                  <span className="detail-label">Odometer Reading</span>
                  <span className="detail-value numeric-cell">
                    {Number(viewingRecord.odometer).toLocaleString()} km
                  </span>
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setViewingRecord(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {deletingRecord && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-fuel-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) {
              setDeletingRecord(null);
            }
          }}
        >
          <div className="modal-card" style={{ maxWidth: '440px' }}>
            <div className="modal-header">
              <div>
                <h2 id="delete-fuel-title" className="panel-title">
                  Delete Fuel Record
                </h2>
                <p className="panel-subtitle">
                  This will remove the fill-up log and update fuel totals.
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
                  {deletingRecord.fuel_code || deletingRecord.fuelCode}
                </strong>{' '}
                ({deletingRecord.registrationNumber})?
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
