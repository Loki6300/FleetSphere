import { Icon } from './Icons';

const HEADER_CONFIG = {
  vehicles: {
    title: 'Vehicle Management',
    subtitle: 'Manage fleet registrations, vehicle types, mileage, and availability',
    searchPlaceholder: 'Search reg. number, model, type...',
  },
  drivers: {
    title: 'Drivers Management',
    subtitle: 'Manage commercial drivers, license expirations, and vehicle assignments',
    searchPlaceholder: 'Search driver ID, name, license...',
  },
  trips: {
    title: 'Trips Management',
    subtitle: 'Schedule dispatches, track active routes, and manage trip statuses',
    searchPlaceholder: 'Search trip ID, vehicle, driver, route...',
  },
  tracking: {
    title: 'Live Fleet Tracking',
    subtitle: 'Simulated vehicle positions, active route corridors, and ETAs',
    searchPlaceholder: 'Search vehicle number, driver, trip ID...',
  },
  maintenance: {
    title: 'Maintenance Management',
    subtitle: 'Schedule vehicle servicing, track overdue inspections, and monitor costs',
    searchPlaceholder: 'Search ID, reg. number, model, service...',
  },
  fuel: {
    title: 'Fuel Management',
    subtitle: 'Track fuel fill-ups, per-litre pricing, consumption, and fleet mileage',
    searchPlaceholder: 'Search record ID, reg. number, fuel type...',
  },
  reports: {
    title: 'Reports & Analytics',
    subtitle: 'Comprehensive fleet performance, trip analytics, and expense insights',
    searchPlaceholder: 'Search fleet...',
  },
  default: {
    title: 'Fleet Operations Dashboard',
    subtitle: 'Real-time overview of vehicles, active dispatches, and fuel spend',
    searchPlaceholder: 'Search trip, vehicle, driver...',
  },
};

export function Header({
  activeSection,
  searchQuery,
  onSearchChange,
  onOpenSidebar,
}) {
  const { title, subtitle, searchPlaceholder } =
    HEADER_CONFIG[activeSection] || HEADER_CONFIG.default;

  return (
    <header className="top-header">
      <div className="header-left">
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={onOpenSidebar}
          aria-label="Open navigation menu"
        >
          <Icon name="menu" size={18} />
        </button>
        <div className="header-title-group">
          <h1 className="header-title">{title}</h1>
          <p className="header-subtitle">{subtitle}</p>
        </div>
      </div>

      <div className="header-actions">
        {activeSection !== 'reports' && (
          <div className="header-search">
            <span className="header-search-icon">
              <Icon name="search" size={16} />
            </span>
            <input
              type="search"
              className="header-search-input"
              placeholder={searchPlaceholder}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              aria-label={searchPlaceholder}
            />
          </div>
        )}

        <div className="header-date-pill" title="Live telemetry active">
          <span className="live-dot" aria-hidden="true" />
          <span>Live · Dec 2026</span>
        </div>

        <button
          type="button"
          className="icon-btn"
          aria-label="Notifications (7 maintenance alerts)"
          title="7 maintenance alerts"
        >
          <Icon name="bell" size={18} />
          <span className="notification-badge" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
