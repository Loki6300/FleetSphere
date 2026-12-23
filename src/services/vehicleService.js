import api from './api';

export function mapVehicleFromApi(v) {
  return {
    id: v.id,
    registration_number: v.registration_number,
    registrationNumber: v.registration_number,
    model: v.model,
    vehicle_type: v.vehicle_type,
    type: v.vehicle_type,
    fuel_type: v.fuel_type,
    fuelType: v.fuel_type,
    capacity: v.capacity,
    mileage: v.mileage,
    status: v.status,
    created_at: v.created_at,
    updated_at: v.updated_at,
  };
}

export function mapVehicleToApi(form) {
  return {
    registration_number: String(form.registrationNumber || '').trim().toUpperCase(),
    model: String(form.model || '').trim(),
    vehicle_type: String(form.type || form.vehicle_type || '').trim(),
    fuel_type: form.fuelType || form.fuel_type,
    capacity: Number(form.capacity),
    mileage:
      form.mileage === '' || form.mileage === null || form.mileage === undefined
        ? null
        : Number(form.mileage),
    status: form.status,
  };
}

export async function fetchVehicles(params = {}) {
  const response = await api.get('/vehicles/', { params });
  return Array.isArray(response.data)
    ? response.data.map(mapVehicleFromApi)
    : [];
}

export async function fetchVehicleById(vehicleId) {
  const response = await api.get(`/vehicles/${vehicleId}`);
  return mapVehicleFromApi(response.data);
}

export async function createVehicle(payload) {
  const response = await api.post('/vehicles/', mapVehicleToApi(payload));
  return mapVehicleFromApi(response.data);
}

export async function updateVehicle(vehicleId, payload) {
  const response = await api.put(
    `/vehicles/${vehicleId}`,
    mapVehicleToApi(payload)
  );
  return mapVehicleFromApi(response.data);
}

export async function deleteVehicle(vehicleId) {
  await api.delete(`/vehicles/${vehicleId}`);
}
