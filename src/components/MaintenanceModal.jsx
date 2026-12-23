import { useState } from 'react';
import {
  MAINTENANCE_STATUSES,
  SERVICE_TYPES,
} from '../data/maintenanceData';
import { getDateAfterDays, getTodayDateString } from '../utils/dateUtils';
import { getNextPrefixedId } from '../utils/idUtils';
import { Icon } from './Icons';

export function MaintenanceModal({
  initialRecord,
  existingRecords = [],
  vehicles = [],
  submitting = false,
  apiError = '',
  onSave,
  onClose,
}) {
  const isEditing = Boolean(initialRecord);

  const backendVehicles = vehicles.filter(
    (v) => typeof v.id === 'number' && Number.isFinite(v.id)
  );

  const [form, setForm] = useState(
    initialRecord
      ? {
          maintenance_code:
            initialRecord.maintenance_code ||
            initialRecord.maintenanceCode ||
            '',
          vehicle_id: String(initialRecord.vehicle_id),
          serviceType:
            initialRecord.serviceType ||
            initialRecord.service_type ||
            SERVICE_TYPES[0],
          serviceDate:
            initialRecord.serviceDate || initialRecord.service_date || '',
          nextServiceDate:
            initialRecord.nextServiceDate ||
            initialRecord.next_service_date ||
            '',
          cost:
            initialRecord.cost !== null && initialRecord.cost !== undefined
              ? String(initialRecord.cost)
              : '0',
          status: initialRecord.status || 'Scheduled',
          notes: initialRecord.notes || '',
        }
      : {
          maintenance_code: '',
          vehicle_id: backendVehicles[0] ? String(backendVehicles[0].id) : '',
          serviceType: SERVICE_TYPES[0],
          serviceDate: getTodayDateString(),
          nextServiceDate: getDateAfterDays(90),
          cost: '',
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
    if (!form.vehicle_id || !form.serviceDate || form.cost === '') {
      setError('Please fill in all required maintenance fields.');
      return;
    }

    if (form.nextServiceDate && form.nextServiceDate < form.serviceDate) {
      setError('Next Service Date cannot be earlier than Service Date.');
      return;
    }

    const numericCost = Number(form.cost);
    if (!Number.isFinite(numericCost) || numericCost < 0) {
      setError('Please enter a valid non-negative maintenance cost.');
      return;
    }

    const generatedCode = getNextPrefixedId(
      existingRecords.map((r) => ({
        id: r.maintenance_code || r.maintenanceCode,
      })),
      'MNT',
      3041
    );
    const normalizedCode = (
      form.maintenance_code.trim() || generatedCode
    ).toUpperCase();

    onSave({
      ...(initialRecord || {}),
      maintenance_code: normalizedCode,
      vehicle_id: Number(form.vehicle_id),
      serviceType: form.serviceType,
      serviceDate: form.serviceDate,
      nextServiceDate: form.nextServiceDate || null,
      cost: numericCost,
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
      aria-labelledby="maintenance-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h2 id="maintenance-modal-title" className="panel-title">
              {isEditing
                ? `Edit Maintenance · ${initialRecord.maintenance_code || initialRecord.maintenanceCode}`
                : 'Schedule Vehicle Maintenance'}
            </h2>
            <p className="panel-subtitle">
              {isEditing
                ? 'Update service details, dates, cost, or status'
                : 'Select a fleet vehicle and schedule a service record'}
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
            <label className="form-field form-field-full">
              <span className="form-label">Select Vehicle *</span>
              <select
                className="form-input"
                value={form.vehicle_id}
                onChange={(e) => handleChange('vehicle_id', e.target.value)}
              >
                {backendVehicles.length === 0 ? (
                  <option value="">No vehicles available</option>
                ) : (
                  backendVehicles.map((v) => (
                    <option key={v.id} value={String(v.id)}>
                      {v.registrationNumber || v.registration_number} — {v.model}
                    </option>
                  ))
                )}
              </select>
            </label>

            <label className="form-field">
              <span className="form-label">Service Type</span>
              <select
                className="form-input"
                value={form.serviceType}
                onChange={(e) => handleChange('serviceType', e.target.value)}
              >
                {SERVICE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span className="form-label">Status</span>
              <select
                className="form-input"
                value={form.status}
                onChange={(e) => handleChange('status', e.target.value)}
              >
                {MAINTENANCE_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span className="form-label">Service Date *</span>
              <input
                type="date"
                className="form-input"
                value={form.serviceDate}
                onChange={(e) => handleChange('serviceDate', e.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="form-label">Next Service Date</span>
              <input
                type="date"
                className="form-input"
                value={form.nextServiceDate}
                onChange={(e) =>
                  handleChange('nextServiceDate', e.target.value)
                }
              />
            </label>

            <label className="form-field">
              <span className="form-label">Maintenance Cost ($) *</span>
              <input
                type="number"
                step="0.01"
                min="0"
                className="form-input"
                placeholder="e.g. 450"
                value={form.cost}
                onChange={(e) => handleChange('cost', e.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="form-label">Service Notes</span>
              <input
                type="text"
                className="form-input"
                placeholder="Optional inspection notes"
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
                  : 'Schedule Maintenance'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
