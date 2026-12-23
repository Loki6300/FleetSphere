import { useState } from 'react';
import { getInitials } from '../data/driversData';
import { Icon } from './Icons';

const STATUS_FILTERS = ['All', 'In Transit', 'Completed', 'Delayed', 'Scheduled'];

const STATUS_CLASS_MAP = {
  'In Transit': 'status-in-transit',
  Completed: 'status-completed',
  Delayed: 'status-delayed',
  Scheduled: 'status-scheduled',
  Cancelled: 'status-inactive',
};

function formatShortDate(dateValue) {
  if (!dateValue) return '—';
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return String(dateValue);
  return parsed.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function RecentTripsTable({
  trips = [],
  searchQuery = '',
  loading = false,
}) {
  const [statusFilter, setStatusFilter] = useState('All');

  const query = searchQuery.trim().toLowerCase();
  const filteredTrips = trips.filter((trip) => {
    const matchesStatus =
      statusFilter === 'All' || trip.status === statusFilter;
    const matchesQuery =
      !query ||
      trip.trip_code.toLowerCase().includes(query) ||
      trip.vehicle_model.toLowerCase().includes(query) ||
      trip.registration_number.toLowerCase().includes(query) ||
      trip.driver_name.toLowerCase().includes(query) ||
      trip.source.toLowerCase().includes(query) ||
      trip.destination.toLowerCase().includes(query);

    return matchesStatus && matchesQuery;
  });

  return (
    <section className="panel-card" aria-label="Recent Trips">
      <div className="panel-header table-toolbar">
        <div>
          <h2 className="panel-title">Recent Trips</h2>
          <p className="panel-subtitle">
            Latest dispatch log and delivery status across active corridors
          </p>
        </div>

        <div
          className="filter-pills"
          role="group"
          aria-label="Filter trips by status"
        >
          {STATUS_FILTERS.map((status) => (
            <button
              key={status}
              type="button"
              className={`filter-pill ${statusFilter === status ? 'is-active' : ''}`}
              onClick={() => setStatusFilter(status)}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      <div className="table-scroll">
        <table className="trips-table">
          <thead>
            <tr>
              <th>Trip ID</th>
              <th>Vehicle</th>
              <th>Driver</th>
              <th>Route</th>
              <th>Start Date</th>
              <th>Expected Arrival</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="7" className="empty-table-state">
                  Loading recent trips...
                </td>
              </tr>
            ) : filteredTrips.length === 0 ? (
              <tr>
                <td colSpan="7" className="empty-table-state">
                  {trips.length === 0
                    ? 'No trips recorded in the database yet.'
                    : 'No trips match your current filter or search query.'}
                </td>
              </tr>
            ) : (
              filteredTrips.map((trip) => (
                <tr key={trip.id}>
                  <td className="trip-id">{trip.trip_code}</td>
                  <td>
                    <div className="vehicle-cell">
                      <span className="vehicle-name">{trip.vehicle_model}</span>
                      <span className="vehicle-plate">
                        {trip.registration_number}
                      </span>
                    </div>
                  </td>
                  <td>
                    <div className="driver-cell">
                      <span className="driver-avatar">
                        {getInitials(trip.driver_name)}
                      </span>
                      <span>{trip.driver_name}</span>
                    </div>
                  </td>
                  <td>
                    <div className="route-cell">
                      <span>{trip.source}</span>
                      <span className="route-arrow">
                        <Icon name="arrowRight" size={14} />
                      </span>
                      <span>{trip.destination}</span>
                    </div>
                  </td>
                  <td className="numeric-cell">
                    {formatShortDate(trip.start_date)}
                  </td>
                  <td className="numeric-cell">
                    {formatShortDate(trip.expected_arrival)}
                  </td>
                  <td>
                    <span
                      className={`status-badge ${STATUS_CLASS_MAP[trip.status] || ''}`}
                    >
                      <span className="status-dot" aria-hidden="true" />
                      {trip.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
