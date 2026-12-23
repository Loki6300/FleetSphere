import api from './api';

export function mapDriverFromApi(d) {
  return {
    id: d.id,
    driver_code: d.driver_code,
    driverCode: d.driver_code,
    name: d.name,
    phone: d.phone,
    license_number: d.license_number,
    licenseNumber: d.license_number,
    license_expiry: d.license_expiry,
    licenseExpiry: d.license_expiry,
    assigned_vehicle_id: d.assigned_vehicle_id,
    assignedVehicleId: d.assigned_vehicle_id,
    status: d.status,
    created_at: d.created_at,
    updated_at: d.updated_at,
  };
}

export function mapDriverToApi(form) {
  const vehicleId =
    form.assigned_vehicle_id === '' ||
    form.assigned_vehicle_id === null ||
    form.assigned_vehicle_id === undefined
      ? null
      : Number(form.assigned_vehicle_id);

  return {
    driver_code: String(form.driver_code || form.driverCode || '')
      .trim()
      .toUpperCase(),
    name: String(form.name || '').trim(),
    phone: String(form.phone || '').trim(),
    license_number: String(form.license_number || form.licenseNumber || '')
      .trim()
      .toUpperCase(),
    license_expiry: form.license_expiry || form.licenseExpiry,
    assigned_vehicle_id:
      vehicleId !== null && Number.isFinite(vehicleId) ? vehicleId : null,
    status: form.status,
  };
}

export async function fetchDrivers(params = {}) {
  const response = await api.get('/drivers/', { params });
  return Array.isArray(response.data)
    ? response.data.map(mapDriverFromApi)
    : [];
}

export async function fetchDriverById(driverId) {
  const response = await api.get(`/drivers/${driverId}`);
  return mapDriverFromApi(response.data);
}

export async function createDriver(payload) {
  const response = await api.post('/drivers/', mapDriverToApi(payload));
  return mapDriverFromApi(response.data);
}

export async function updateDriver(driverId, payload) {
  const response = await api.put(
    `/drivers/${driverId}`,
    mapDriverToApi(payload)
  );
  return mapDriverFromApi(response.data);
}

export async function deleteDriver(driverId) {
  await api.delete(`/drivers/${driverId}`);
}
