import api from './api';

export function mapFuelFromApi(f) {
  return {
    id: f.id,
    fuel_code: f.fuel_code,
    fuelCode: f.fuel_code,
    vehicle_id: f.vehicle_id,
    fuel_type: f.fuel_type,
    fuelType: f.fuel_type,
    quantity: f.quantity,
    price_per_litre: f.price_per_litre,
    pricePerLitre: f.price_per_litre,
    date: f.date,
    odometer: f.odometer,
    mileage_km_per_l: f.mileage_km_per_l,
    mileageKmPerL: f.mileage_km_per_l,
    total_cost: f.total_cost,
    totalCost: f.total_cost,
    created_at: f.created_at,
  };
}

export function mapFuelToApi(form) {
  const mileageVal =
    form.mileageKmPerL !== '' &&
    form.mileageKmPerL !== null &&
    form.mileageKmPerL !== undefined
      ? Number(form.mileageKmPerL)
      : null;

  return {
    fuel_code: String(form.fuel_code || form.fuelCode || '')
      .trim()
      .toUpperCase(),
    vehicle_id: Number(form.vehicle_id),
    fuel_type: form.fuelType || form.fuel_type,
    quantity: Number(form.quantity),
    price_per_litre: Number(form.pricePerLitre ?? form.price_per_litre),
    date: form.date,
    odometer: Number(form.odometer),
    mileage_km_per_l:
      mileageVal !== null && Number.isFinite(mileageVal) ? mileageVal : null,
  };
}

export async function fetchFuelRecords(params = {}) {
  const response = await api.get('/fuel/', { params });
  return Array.isArray(response.data)
    ? response.data.map(mapFuelFromApi)
    : [];
}

export async function fetchFuelById(fuelId) {
  const response = await api.get(`/fuel/${fuelId}`);
  return mapFuelFromApi(response.data);
}

export async function createFuelRecord(payload) {
  const response = await api.post('/fuel/', mapFuelToApi(payload));
  return mapFuelFromApi(response.data);
}

export async function updateFuelRecord(fuelId, payload) {
  const response = await api.put(`/fuel/${fuelId}`, mapFuelToApi(payload));
  return mapFuelFromApi(response.data);
}

export async function deleteFuelRecord(fuelId) {
  await api.delete(`/fuel/${fuelId}`);
}
