import api from './api';

export function toDateInputValue(isoOrDate) {
  if (!isoOrDate) return '';
  return String(isoOrDate).slice(0, 10);
}

export function mapTripFromApi(t) {
  return {
    id: t.id,
    trip_code: t.trip_code,
    tripCode: t.trip_code,
    vehicle_id: t.vehicle_id,
    driver_id: t.driver_id,
    source: t.source,
    destination: t.destination,
    start_date: t.start_date,
    startDate: toDateInputValue(t.start_date),
    expected_arrival: t.expected_arrival,
    expectedArrival: toDateInputValue(t.expected_arrival),
    status: t.status,
    notes: t.notes || '',
    created_at: t.created_at,
    updated_at: t.updated_at,
  };
}

export function mapTripToApi(form) {
  const startStr = toDateInputValue(form.startDate || form.start_date);
  const arrivalStr = toDateInputValue(
    form.expectedArrival || form.expected_arrival
  );

  return {
    trip_code: String(form.trip_code || form.tripCode || '')
      .trim()
      .toUpperCase(),
    vehicle_id: Number(form.vehicle_id),
    driver_id: Number(form.driver_id),
    source: String(form.source || '').trim(),
    destination: String(form.destination || '').trim(),
    start_date: `${startStr}T00:00:00`,
    expected_arrival: `${arrivalStr}T23:59:59`,
    status: form.status,
    notes: form.notes ? String(form.notes).trim() : null,
  };
}

export async function fetchTrips(params = {}) {
  const response = await api.get('/trips/', { params });
  return Array.isArray(response.data)
    ? response.data.map(mapTripFromApi)
    : [];
}

export async function fetchTripById(tripId) {
  const response = await api.get(`/trips/${tripId}`);
  return mapTripFromApi(response.data);
}

export async function createTrip(payload) {
  const response = await api.post('/trips/', mapTripToApi(payload));
  return mapTripFromApi(response.data);
}

export async function updateTrip(tripId, payload) {
  const response = await api.put(`/trips/${tripId}`, mapTripToApi(payload));
  return mapTripFromApi(response.data);
}

export async function cancelTrip(tripId) {
  const response = await api.patch(`/trips/${tripId}/cancel`);
  return mapTripFromApi(response.data);
}
