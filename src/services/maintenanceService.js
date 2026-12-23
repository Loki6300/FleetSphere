import api from './api';

export function mapMaintenanceFromApi(m) {
  return {
    id: m.id,
    maintenance_code: m.maintenance_code,
    maintenanceCode: m.maintenance_code,
    vehicle_id: m.vehicle_id,
    service_type: m.service_type,
    serviceType: m.service_type,
    service_date: m.service_date,
    serviceDate: m.service_date,
    next_service_date: m.next_service_date,
    nextServiceDate: m.next_service_date || '',
    cost: m.cost,
    status: m.status,
    notes: m.notes || '',
    created_at: m.created_at,
    updated_at: m.updated_at,
  };
}

export function mapMaintenanceToApi(form) {
  const nextDate = form.nextServiceDate || form.next_service_date;
  return {
    maintenance_code: String(
      form.maintenance_code || form.maintenanceCode || ''
    )
      .trim()
      .toUpperCase(),
    vehicle_id: Number(form.vehicle_id),
    service_type: String(form.serviceType || form.service_type || '').trim(),
    service_date: form.serviceDate || form.service_date,
    next_service_date: nextDate ? String(nextDate) : null,
    cost: Number(form.cost),
    status: form.status,
    notes: form.notes ? String(form.notes).trim() : null,
  };
}

export async function fetchMaintenanceRecords(params = {}) {
  const response = await api.get('/maintenance/', { params });
  return Array.isArray(response.data)
    ? response.data.map(mapMaintenanceFromApi)
    : [];
}

export async function fetchMaintenanceById(maintenanceId) {
  const response = await api.get(`/maintenance/${maintenanceId}`);
  return mapMaintenanceFromApi(response.data);
}

export async function createMaintenanceRecord(payload) {
  const response = await api.post(
    '/maintenance/',
    mapMaintenanceToApi(payload)
  );
  return mapMaintenanceFromApi(response.data);
}

export async function updateMaintenanceRecord(maintenanceId, payload) {
  const response = await api.put(
    `/maintenance/${maintenanceId}`,
    mapMaintenanceToApi(payload)
  );
  return mapMaintenanceFromApi(response.data);
}

export async function deleteMaintenanceRecord(maintenanceId) {
  await api.delete(`/maintenance/${maintenanceId}`);
}
