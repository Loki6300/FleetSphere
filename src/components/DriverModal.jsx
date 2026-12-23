import { useState } from 'react';
import { DRIVER_STATUSES } from '../data/driversData';
import { getNextPrefixedId } from '../utils/idUtils';
import { Icon } from './Icons';

export function DriverModal({
  initialDriver,
  existingDrivers = [],
  vehicles = [],
  submitting = false,
  apiError = '',
  onSave,
  onClose,
}) {
  const isEditing = Boolean(initialDriver);

  // Only list vehicles that have numeric backend IDs
  const assignableVehicles = vehicles.filter(
    (v) => typeof v.id === 'number' && Number.isFinite(v.id)
  );

  const [form, setForm] = useState(
    initialDriver
      ? {
          driver_code:
            initialDriver.driver_code || initialDriver.driverCode || '',
          name: initialDriver.name || '',
          phone: initialDriver.phone || '',
          license_number:
            initialDriver.license_number || initialDriver.licenseNumber || '',
          license_expiry:
            initialDriver.license_expiry || initialDriver.licenseExpiry || '',
          assigned_vehicle_id:
            initialDriver.assigned_vehicle_id !== null &&
            initialDriver.assigned_vehicle_id !== undefined
              ? String(initialDriver.assigned_vehicle_id)
              : '',
          status: initialDriver.status || DRIVER_STATUSES[0],
        }
      : {
          driver_code: '',
          name: '',
          phone: '',
          license_number: '',
          license_expiry: '',
          assigned_vehicle_id: '',
          status: DRIVER_STATUSES[0],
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
      !form.name.trim() ||
      !form.phone.trim() ||
      !form.license_number.trim() ||
      !form.license_expiry.trim()
    ) {
      setError('Please fill in all required driver fields.');
      return;
    }

    const generatedCode = getNextPrefixedId(
      existingDrivers.map((d) => ({ id: d.driver_code || d.driverCode })),
      'DRV',
      1041
    );
    const normalizedCode = (form.driver_code.trim() || generatedCode).toUpperCase();
    const normalizedLicense = form.license_number.trim().toUpperCase();

    const duplicateCode = existingDrivers.some(
      (d) =>
        (d.driver_code || d.driverCode || '').toUpperCase() === normalizedCode &&
        d.id !== initialDriver?.id
    );
    if (duplicateCode) {
      setError(`Driver Code "${normalizedCode}" already exists.`);
      return;
    }

    const duplicateLicense = existingDrivers.some(
      (d) =>
        (d.license_number || d.licenseNumber || '').toUpperCase() ===
          normalizedLicense && d.id !== initialDriver?.id
    );
    if (duplicateLicense) {
      setError(`License number "${normalizedLicense}" is already registered.`);
      return;
    }

    onSave({
      ...(initialDriver || {}),
      driver_code: normalizedCode,
      name: form.name.trim(),
      phone: form.phone.trim(),
      license_number: normalizedLicense,
      license_expiry: form.license_expiry,
      assigned_vehicle_id:
        form.assigned_vehicle_id === ''
          ? null
          : Number(form.assigned_vehicle_id),
      status: form.status,
    });
  };

  const displayError = error || apiError;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="driver-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h2 id="driver-modal-title" className="panel-title">
              {isEditing ? 'Edit Driver' : 'Add New Driver'}
            </h2>
            <p className="panel-subtitle">
              {isEditing
                ? 'Update driver contact details, license, and vehicle assignment'
                : 'Onboard a new commercial driver into FleetSphere'}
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
              <span className="form-label">Driver Code</span>
              <input
                type="text"
                className="form-input"
                placeholder="Auto-generated if blank (e.g. DRV-1041)"
                value={form.driver_code}
                onChange={(e) => handleChange('driver_code', e.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="form-label">Driver Name *</span>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Jordan Blake"
                value={form.name}
                onChange={(e) => handleChange('name', e.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="form-label">Phone Number *</span>
              <input
                type="tel"
                className="form-input"
                placeholder="e.g. +1 (415) 555-0199"
                value={form.phone}
                onChange={(e) => handleChange('phone', e.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="form-label">License Number *</span>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. CDL-CA-901245"
                value={form.license_number}
                onChange={(e) => handleChange('license_number', e.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="form-label">License Expiry Date *</span>
              <input
                type="date"
                className="form-input"
                value={form.license_expiry}
                onChange={(e) => handleChange('license_expiry', e.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="form-label">Status</span>
              <select
                className="form-input"
                value={form.status}
                onChange={(e) => handleChange('status', e.target.value)}
              >
                {DRIVER_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field form-field-full">
              <span className="form-label">Assigned Vehicle</span>
              <select
                className="form-input"
                value={form.assigned_vehicle_id}
                onChange={(e) =>
                  handleChange('assigned_vehicle_id', e.target.value)
                }
              >
                <option value="">Unassigned</option>
                {assignableVehicles.map((v) => (
                  <option key={v.id} value={String(v.id)}>
                    {v.model} ({v.registrationNumber || v.registration_number})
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
                  : 'Add Driver'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
