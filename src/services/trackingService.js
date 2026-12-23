import api from './api';

export async function fetchTrackedVehicles() {
  const response = await api.get('/tracking/vehicles');
  return Array.isArray(response.data) ? response.data : [];
}

export async function fetchVehicleLatestTracking(vehicleId) {
  const response = await api.get(`/tracking/vehicles/${vehicleId}`);
  return response.data;
}

export async function fetchVehicleTrackingHistory(vehicleId, limit = 100) {
  const response = await api.get(`/tracking/vehicles/${vehicleId}/history`, {
    params: { limit },
  });
  return Array.isArray(response.data) ? response.data : [];
}

export async function createTrackingLog(payload) {
  const body = {
    vehicle_id: Number(payload.vehicle_id),
    trip_id:
      payload.trip_id === '' ||
      payload.trip_id === null ||
      payload.trip_id === undefined
        ? null
        : Number(payload.trip_id),
    latitude: Number(payload.latitude),
    longitude: Number(payload.longitude),
    speed:
      payload.speed === '' ||
      payload.speed === null ||
      payload.speed === undefined
        ? null
        : Number(payload.speed),
  };
  if (payload.recorded_at) {
    body.recorded_at = payload.recorded_at;
  }
  const response = await api.post('/tracking/logs', body);
  return response.data;
}
