import api from './api';

function buildDateParams(startDate, endDate) {
  const params = {};
  if (startDate) params.start_date = startDate;
  if (endDate) params.end_date = endDate;
  return params;
}

export async function fetchReportsOverview(startDate, endDate) {
  const response = await api.get('/reports/overview', {
    params: buildDateParams(startDate, endDate),
  });
  return response.data;
}

export async function fetchVehiclePerformance(startDate, endDate) {
  const response = await api.get('/reports/vehicle-performance', {
    params: buildDateParams(startDate, endDate),
  });
  return Array.isArray(response.data) ? response.data : [];
}

export async function fetchFuelAnalysis(startDate, endDate) {
  const response = await api.get('/reports/fuel-analysis', {
    params: buildDateParams(startDate, endDate),
  });
  return response.data;
}

export async function fetchMaintenanceAnalysis(startDate, endDate) {
  const response = await api.get('/reports/maintenance-analysis', {
    params: buildDateParams(startDate, endDate),
  });
  return response.data;
}

export async function fetchAllReports(startDate, endDate) {
  const [overview, vehiclePerformance, fuelAnalysis, maintenanceAnalysis] =
    await Promise.all([
      fetchReportsOverview(startDate, endDate),
      fetchVehiclePerformance(startDate, endDate),
      fetchFuelAnalysis(startDate, endDate),
      fetchMaintenanceAnalysis(startDate, endDate),
    ]);

  return {
    overview,
    vehiclePerformance,
    fuelAnalysis,
    maintenanceAnalysis,
  };
}

export async function downloadReportsCsv(startDate, endDate) {
  const response = await api.get('/reports/export/csv', {
    params: buildDateParams(startDate, endDate),
    responseType: 'blob',
  });

  const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute(
    'download',
    `fleetsphere-report-${new Date().toISOString().slice(0, 10)}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}
