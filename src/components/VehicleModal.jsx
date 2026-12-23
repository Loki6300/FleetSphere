import { useState } from 'react';
import {
  FUEL_TYPES,
  VEHICLE_STATUSES,
  VEHICLE_TYPES,
} from '../data/vehiclesData';
import { Icon } from './Icons';

const EMPTY_FORM = {
  registrationNumber: '',
  model: '',
  type: VEHICLE_TYPES[0],
  fuelType: FUEL_TYPES[0],
  capacity: '',
  mileage: '',
  status: VEHICLE_STATUSES[0],
};

export function VehicleModal({
  initialVehicle,
  existingVehicles = [],
  submitting = false,
  apiError = '',
  onSave,
  onClose,
}) {
  const isEditing = Boolean(initialVehicle);
  const [form, setForm] = useState(
    initialVehicle
      ? {
          registrationNumber:
            initialVehicle.registration_number ||
            initialVehicle.registrationNumber ||
            '',
          model: initialVehicle.model || '',
          type: initialVehicle.vehicle_type || initialVehicle.type || VEHICLE_TYPES[0],
          fuelType:
            initialVehicle.fuel_type || initialVehicle.fuelType || FUEL_TYPES[0],
          capacity:
            initialVehicle.capacity !== null &&
            initialVehicle.capacity !== undefined
              ? String(initialVehicle.capacity)
              : '',
          mileage:
            initialVehicle.mileage !== null &&
            initialVehicle.mileage !== undefined
              ? String(initialVehicle.mileage)
              : '',
          status: initialVehicle.status || VEHICLE_STATUSES[0],
        }
      : EMPTY_FORM
  );
  const [error, setError] = useState('');

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (error) setError('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const parsedCapacity = Number(form.capacity);
    const hasMileage = String(form.mileage).trim() !== '';
    const parsedMileage = hasMileage ? Number(form.mileage) : null;

    if (!form.registrationNumber.trim() || !form.model.trim()) {
      setError('Registration Number and Vehicle Model are required.');
      return;
    }

    if (!Number.isFinite(parsedCapacity) || parsedCapacity <= 0) {
      setError('Capacity must be a positive number.');
      return;
    }

    if (
      hasMileage &&
      (!Number.isFinite(parsedMileage) || parsedMileage < 0)
    ) {
      setError('Mileage must be a non-negative number.');
      return;
    }

    const normalizedReg = form.registrationNumber.trim().toUpperCase();
    const isDuplicateReg = existingVehicles.some(
      (v) =>
        (v.registration_number || v.registrationNumber || '').toUpperCase() ===
          normalizedReg && v.id !== initialVehicle?.id
    );
    if (isDuplicateReg) {
      setError(
        `Registration number "${normalizedReg}" is already registered.`
      );
      return;
    }

    onSave({
      ...(initialVehicle || {}),
      registrationNumber: normalizedReg,
      model: form.model.trim(),
      type: form.type,
      fuelType: form.fuelType,
      capacity: parsedCapacity,
      mileage: parsedMileage,
      status: form.status,
    });
  };

  const displayError = error || apiError;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vehicle-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h2 id="vehicle-modal-title" className="panel-title">
              {isEditing ? 'Edit Vehicle' : 'Add New Vehicle'}
            </h2>
            <p className="panel-subtitle">
              {isEditing
                ? 'Update fleet vehicle specifications and operational status'
                : 'Register a new vehicle into the FleetSphere fleet'}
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
              <span className="form-label">Registration Number *</span>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. CA-904-FS"
                value={form.registrationNumber}
                onChange={(e) =>
                  handleChange('registrationNumber', e.target.value)
                }
              />
            </label>

            <label className="form-field">
              <span className="form-label">Vehicle Model *</span>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Volvo FH16"
                value={form.model}
                onChange={(e) => handleChange('model', e.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="form-label">Vehicle Type</span>
              <select
                className="form-input"
                value={form.type}
                onChange={(e) => handleChange('type', e.target.value)}
              >
                {VEHICLE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span className="form-label">Fuel Type</span>
              <select
                className="form-input"
                value={form.fuelType}
                onChange={(e) => handleChange('fuelType', e.target.value)}
              >
                {FUEL_TYPES.map((fuel) => (
                  <option key={fuel} value={fuel}>
                    {fuel}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span className="form-label">Capacity (Tons / Units) *</span>
              <input
                type="number"
                step="any"
                min="0.1"
                className="form-input"
                placeholder="e.g. 20"
                value={form.capacity}
                onChange={(e) => handleChange('capacity', e.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="form-label">Mileage (km)</span>
              <input
                type="number"
                step="any"
                min="0"
                className="form-input"
                placeholder="e.g. 42500"
                value={form.mileage}
                onChange={(e) => handleChange('mileage', e.target.value)}
              />
            </label>

            <label className="form-field form-field-full">
              <span className="form-label">Operational Status</span>
              <select
                className="form-input"
                value={form.status}
                onChange={(e) => handleChange('status', e.target.value)}
              >
                {VEHICLE_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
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
                  : 'Add Vehicle'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
