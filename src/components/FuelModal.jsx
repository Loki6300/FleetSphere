import { useState } from 'react';
import { FUEL_TYPES } from '../data/vehiclesData';
import { getTodayDateString } from '../utils/dateUtils';
import { getNextPrefixedId } from '../utils/idUtils';
import { Icon } from './Icons';

export function FuelModal({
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
  const defaultVehicle = backendVehicles[0];

  const [form, setForm] = useState(
    initialRecord
      ? {
          fuel_code: initialRecord.fuel_code || initialRecord.fuelCode || '',
          vehicle_id: String(initialRecord.vehicle_id),
          fuelType:
            initialRecord.fuelType || initialRecord.fuel_type || FUEL_TYPES[0],
          quantity: String(initialRecord.quantity),
          pricePerLitre: String(
            initialRecord.pricePerLitre ?? initialRecord.price_per_litre
          ),
          date: initialRecord.date || '',
          odometer: String(initialRecord.odometer),
          mileageKmPerL:
            initialRecord.mileageKmPerL !== null &&
            initialRecord.mileageKmPerL !== undefined
              ? String(initialRecord.mileageKmPerL)
              : '',
        }
      : {
          fuel_code: '',
          vehicle_id: defaultVehicle ? String(defaultVehicle.id) : '',
          fuelType:
            defaultVehicle?.fuelType ||
            defaultVehicle?.fuel_type ||
            FUEL_TYPES[0],
          quantity: '',
          pricePerLitre: '',
          date: getTodayDateString(),
          odometer: '',
          mileageKmPerL: '',
        }
  );
  const [error, setError] = useState('');

  const parsedQty = Number(form.quantity);
  const parsedPrice = Number(form.pricePerLitre);
  const calculatedTotal =
    Number.isFinite(parsedQty) &&
    Number.isFinite(parsedPrice) &&
    parsedQty > 0 &&
    parsedPrice > 0
      ? Math.round(parsedQty * parsedPrice * 100) / 100
      : 0;

  const handleVehicleChange = (vehicleIdStr) => {
    const matched = backendVehicles.find(
      (v) => String(v.id) === vehicleIdStr
    );
    setForm((prev) => ({
      ...prev,
      vehicle_id: vehicleIdStr,
      fuelType: matched?.fuelType || matched?.fuel_type || prev.fuelType,
    }));
    if (error) setError('');
  };

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (error) setError('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const qty = Number(form.quantity);
    const price = Number(form.pricePerLitre);
    const odo = Number(form.odometer);
    const hasMileage = String(form.mileageKmPerL).trim() !== '';
    const mileage = hasMileage ? Number(form.mileageKmPerL) : null;

    if (
      !form.vehicle_id ||
      !form.date ||
      !Number.isFinite(qty) ||
      qty <= 0 ||
      !Number.isFinite(price) ||
      price <= 0 ||
      !Number.isFinite(odo) ||
      odo < 0
    ) {
      setError(
        'Please select a vehicle and enter valid positive numbers for Quantity, Price per Litre, and Odometer Reading.'
      );
      return;
    }

    if (hasMileage && (!Number.isFinite(mileage) || mileage <= 0)) {
      setError('Mileage (km/L) must be a positive number when provided.');
      return;
    }

    const generatedCode = getNextPrefixedId(
      existingRecords.map((r) => ({ id: r.fuel_code || r.fuelCode })),
      'FUEL',
      508
    );
    const normalizedCode = (form.fuel_code.trim() || generatedCode).toUpperCase();

    onSave({
      ...(initialRecord || {}),
      fuel_code: normalizedCode,
      vehicle_id: Number(form.vehicle_id),
      fuelType: form.fuelType,
      quantity: Number(qty.toFixed(2)),
      pricePerLitre: Number(price.toFixed(2)),
      date: form.date,
      odometer: odo,
      mileageKmPerL: mileage,
    });
  };

  const displayError = error || apiError;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fuel-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h2 id="fuel-modal-title" className="panel-title">
              {isEditing
                ? `Edit Fuel Record · ${initialRecord.fuel_code || initialRecord.fuelCode}`
                : 'Add Fuel Record'}
            </h2>
            <p className="panel-subtitle">
              {isEditing
                ? 'Update fuel quantity, price per litre, or odometer reading'
                : 'Log a fuel fill-up; total cost is calculated on the backend'}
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
              <span className="form-label">Select Vehicle *</span>
              <select
                className="form-input"
                value={form.vehicle_id}
                onChange={(e) => handleVehicleChange(e.target.value)}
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
              <span className="form-label">Fuel Type</span>
              <select
                className="form-input"
                value={form.fuelType}
                onChange={(e) => handleChange('fuelType', e.target.value)}
              >
                {FUEL_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span className="form-label">Quantity (Litres) *</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                className="form-input"
                placeholder="e.g. 120"
                value={form.quantity}
                onChange={(e) => handleChange('quantity', e.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="form-label">Price per Litre ($) *</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                className="form-input"
                placeholder="e.g. 1.58"
                value={form.pricePerLitre}
                onChange={(e) => handleChange('pricePerLitre', e.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="form-label">Date *</span>
              <input
                type="date"
                className="form-input"
                value={form.date}
                onChange={(e) => handleChange('date', e.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="form-label">Odometer Reading (km) *</span>
              <input
                type="number"
                step="any"
                min="0"
                className="form-input"
                placeholder="e.g. 84500"
                value={form.odometer}
                onChange={(e) => handleChange('odometer', e.target.value)}
              />
            </label>

            <label className="form-field form-field-full">
              <span className="form-label">Efficiency (km/L, optional)</span>
              <input
                type="number"
                step="0.1"
                min="0.1"
                className="form-input"
                placeholder="e.g. 7.2"
                value={form.mileageKmPerL}
                onChange={(e) => handleChange('mileageKmPerL', e.target.value)}
              />
            </label>

            <div className="form-field form-field-full">
              <div className="calculated-cost-box">
                <span>Estimated Total Cost (Quantity &times; Price/L)</span>
                <strong>${calculatedTotal.toFixed(2)}</strong>
              </div>
            </div>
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
                  : 'Add Fuel Record'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
