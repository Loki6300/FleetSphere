import { Icon } from './Icons';

export function MaintenanceViewModal({
  record,
  vehicleInfo,
  statusClass,
  onClose,
}) {
  if (!record) return null;

  const code = record.maintenance_code || record.maintenanceCode;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="view-maintenance-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h2 id="view-maintenance-title" className="panel-title">
              Maintenance Record · {code}
            </h2>
            <p className="panel-subtitle">
              {vehicleInfo.registrationNumber} — {vehicleInfo.model}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close maintenance details"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="modal-form">
          <div className="detail-grid">
            <div className="detail-item">
              <span className="detail-label">Status</span>
              <div>
                <span className={`status-badge ${statusClass}`}>
                  <span className="status-dot" aria-hidden="true" />
                  {record.status}
                </span>
              </div>
            </div>

            <div className="detail-item">
              <span className="detail-label">Maintenance Cost</span>
              <span className="detail-value numeric-cell">
                ${Number(record.cost || 0).toFixed(2)}
              </span>
            </div>

            <div className="detail-item">
              <span className="detail-label">Vehicle Reg. Number</span>
              <span className="detail-value">
                {vehicleInfo.registrationNumber}
              </span>
            </div>

            <div className="detail-item">
              <span className="detail-label">Vehicle Model</span>
              <span className="detail-value">{vehicleInfo.model}</span>
            </div>

            <div className="detail-item detail-item-full">
              <span className="detail-label">Service Type</span>
              <span className="detail-value">
                {record.serviceType || record.service_type}
              </span>
            </div>

            <div className="detail-item">
              <span className="detail-label">Service Date</span>
              <span className="detail-value numeric-cell">
                {record.serviceDate || record.service_date}
              </span>
            </div>

            <div className="detail-item">
              <span className="detail-label">Next Service Date</span>
              <span className="detail-value numeric-cell">
                {record.nextServiceDate || record.next_service_date || '—'}
              </span>
            </div>

            <div className="detail-item detail-item-full">
              <span className="detail-label">Service Notes</span>
              <span className="detail-value">
                {record.notes || 'No service notes recorded.'}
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
