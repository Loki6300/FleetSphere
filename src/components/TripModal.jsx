import { useState } from 'react';
import { TRIP_STATUSES } from '../data/tripsData';
import { getDateAfterDays, getTodayDateString } from '../utils/dateUtils';
import { getNextPrefixedId } from '../utils/idUtils';
import { Icon } from './Icons';

export function TripModal({
  initialTrip,
  existingTrips = [],
  vehicles = [],
  drivers = [],
  submitting = false,
  apiError = '',
  onSave,
  onClose,
}) {
  const isEditing = Boolean(initialTrip);

  const backendVehicles = vehicles.filter(
    (v) => typeof v.id === 'number' && Number.isFinite(v.id)
  );
  const availableVehicles = backendVehicles.filter(
    (v) => v.status === 'Available' || v.id === initialTrip?.vehicle_id
  );

  const backendDrivers = drivers.filter(
    (d) => typeof d.id === 'number' && Number.isFinite(d.id)
  );
  const availableDrivers = backendDrivers.filter(
    (d) => d.status === 'Available' || d.id === initialTrip?.driver_id
  );

  const [form, setForm] = useState(
    initialTrip
      ? {
          trip_code: initialTrip.trip_code || initialTrip.tripCode || '',
          vehicle_id: String(initialTrip.vehicle_id),
          driver_id: String(initialTrip.driver_id),
          source: initialTrip.source || '',
          destination: initialTrip.destination || '',
          startDate: initialTrip.startDate || '',
          expectedArrival: initialTrip.expectedArrival || '',
          status: initialTrip.status || 'Scheduled',
          notes: initialTrip.notes || '',
        }
      : {
          trip_code: '',
          vehicle_id: availableVehicles[0] ? String(availableVehicles[0].id) : '',
          driver_id: availableDrivers[0] ? String(availableDrivers[0].id) : '',
          source: '',
          destination: '',
          startDate: getTodayDateString(),
          expectedArrival: getDateAfterDays(1),
          status: 'Scheduled',
          notes: '',
        }
  );
  const [error, setError] = useState('');

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (error) setError('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (
      !form.vehicle_id ||
      !form.driver_id ||
      !form.source.trim() ||
      !form.destination.trim() ||
      !form.startDate ||
      !form.expectedArrival
    ) {
      setError('Please fill in all required trip fields.');
      return;
    }

    if (form.expectedArrival < form.startDate) {
      setError('Expected Arrival date cannot be earlier than Start Date.');
      return;
    }

    const generatedCode = getNextPrefixedId(
      existingTrips.map((t) => ({ id: t.trip_code || t.tripCode })),
      'TRP',
      8492
    );
    const normalizedCode = (form.trip_code.trim() || generatedCode).toUpperCase();

    onSave({
      ...(initialTrip || {}),
      trip_code: normalizedCode,
      vehicle_id: Number(form.vehicle_id),
      driver_id: Number(form.driver_id),
      source: form.source.trim(),
      destination: form.destination.trim(),
      startDate: form.startDate,
      expectedArrival: form.expectedArrival,
      status: form.status,
      notes: form.notes.trim(),
    });
  };

  const displayError = error || apiError;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trip-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h2 id="trip-modal-title" className="panel-title">
              {isEditing
                ? `Edit Trip ${initialTrip.trip_code || initialTrip.tripCode}`
                : 'Create New Trip'}
            </h2>
            <p className="panel-subtitle">
              {isEditing
                ? 'Update route schedule, vehicle, or driver assignment'
                : 'Schedule a dispatch with an available vehicle and driver'}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          {displayError && <div className="form-error">{displayError}</div>}

          <div className="form-grid">
            <label className="form-field">
              <span className="form-label">Available Vehicle *</span>
              <select
                className="form-input"
                value={form.vehicle_id}
                onChange={(e) => handleChange('vehicle_id', e.target.value)}
              >
                {availableVehicles.length === 0 ? (
                  <option value="">No available vehicles</option>
                ) : (
                  availableVehicles.map((v) => (
                    <option key={v.id} value={String(v.id)}>
                      {v.model} ({v.registrationNumber || v.registration_number})
                    </option>
                  ))
                )}
              </select>
            </label>

            <label className="form-field">
              <span className="form-label">Available Driver *</span>
              <select
                className="form-input"
                value={form.driver_id}
                onChange={(e) => handleChange('driver_id', e.target.value)}
              >
                {availableDrivers.length === 0 ? (
                  <option value="">No available drivers</option>
                ) : (
                  availableDrivers.map((d) => (
                    <option key={d.id} value={String(d.id)}>
                      {d.name} ({d.driver_code || d.driverCode})
                    </option>
                  ))
                )}
              </select>
            </label>

            <label className="form-field">
              <span className="form-label">Source *</span>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Mumbai, MH"
                value={form.source}
                onChange={(e) => handleChange('source', e.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="form-label">Destination *</span>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Pune, MH"
                value={form.destination}
                onChange={(e) => handleChange('destination', e.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="form-label">Start Date *</span>
              <input
                type="date"
                className="form-input"
                value={form.startDate}
                onChange={(e) => handleChange('startDate', e.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="form-label">Expected Arrival *</span>
              <input
                type="date"
                className="form-input"
                value={form.expectedArrival}
                onChange={(e) =>
                  handleChange('expectedArrival', e.target.value)
                }
              />
            </label>

            <label className="form-field">
              <span className="form-label">Trip Status</span>
              <select
                className="form-input"
                value={form.status}
                onChange={(e) => handleChange('status', e.target.value)}
              >
                {TRIP_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span className="form-label">Dispatch Notes</span>
              <input
                type="text"
                className="form-input"
                placeholder="Optional route or cargo notes"
                value={form.notes}
                onChange={(e) => handleChange('notes', e.target.value)}
              />
            </label>
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={submitting}
            >
              {submitting
                ? 'Saving...'
                : isEditing
                  ? 'Save Changes'
                  : 'Schedule Trip'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
