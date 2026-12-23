import { Icon } from './Icons';

export function TripViewModal({
  trip,
  vehicleLabel,
  driverLabel,
  statusClass,
  onClose,
}) {
  if (!trip) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="view-trip-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h2 id="view-trip-title" className="panel-title">
              Trip Details · {trip.trip_code || trip.tripCode}
            </h2>
            <p className="panel-subtitle">
              {trip.source} to {trip.destination}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close trip details"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="modal-form">
          <div className="detail-grid">
            <div className="detail-item">
              <span className="detail-label">Trip Status</span>
              <div>
                <span className={`status-badge ${statusClass}`}>
                  <span className="status-dot" aria-hidden="true" />
                  {trip.status}
                </span>
              </div>
            </div>

            <div className="detail-item">
              <span className="detail-label">Assigned Driver</span>
              <span className="detail-value">{driverLabel}</span>
            </div>

            <div className="detail-item detail-item-full">
              <span className="detail-label">Assigned Vehicle</span>
              <span className="detail-value">{vehicleLabel}</span>
            </div>

            <div className="detail-item">
              <span className="detail-label">Source</span>
              <span className="detail-value">{trip.source}</span>
            </div>

            <div className="detail-item">
              <span className="detail-label">Destination</span>
              <span className="detail-value">{trip.destination}</span>
            </div>

            <div className="detail-item">
              <span className="detail-label">Start Date</span>
              <span className="detail-value numeric-cell">
                {trip.startDate}
              </span>
            </div>

            <div className="detail-item">
              <span className="detail-label">Expected Arrival</span>
              <span className="detail-value numeric-cell">
                {trip.expectedArrival}
              </span>
            </div>

            <div className="detail-item detail-item-full">
              <span className="detail-label">Dispatch Notes</span>
              <span className="detail-value">
                {trip.notes || 'No dispatch notes recorded.'}
              </span>
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-primary" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
