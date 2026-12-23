import { getInitials } from '../data/driversData';
import { Icon } from './Icons';

export function Sidebar({
  navItems,
  activeSection,
  onSelectSection,
  currentUser,
  onLogout,
  isOpen,
  onClose,
}) {
  const displayName = currentUser?.full_name || 'Fleet User';
  const displayRole = currentUser?.role
    ? currentUser.role.charAt(0).toUpperCase() + currentUser.role.slice(1)
    : 'Viewer';
  const initials = getInitials(displayName) || 'FS';

  return (
    <>
      <div
        className={`sidebar-backdrop ${isOpen ? 'is-open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`sidebar ${isOpen ? 'is-open' : ''}`}
        aria-label="Primary Navigation"
      >
        <div className="sidebar-brand">
          <div className="brand-lockup">
            <div className="brand-logo">
              <Icon name="sphere" size={20} />
            </div>
            <div className="brand-text">
              <span className="brand-name">FleetSphere</span>
              <span className="brand-subtitle">Smart Fleet OS</span>
            </div>
          </div>
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <nav className="sidebar-nav-wrapper">
          <div className="sidebar-section-label">Operations</div>
          <ul className="sidebar-nav">
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`sidebar-link ${isActive ? 'is-active' : ''}`}
                    onClick={() => {
                      onSelectSection(item.id);
                      onClose();
                    }}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <span className="sidebar-link-icon">
                      <Icon name={item.icon} size={18} />
                    </span>
                    <span>{item.label}</span>
                    {item.badge && (
                      <span className="sidebar-badge">{item.badge}</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="sidebar-footer">
          <div className="user-profile-row">
            <div className="user-profile">
              <div className="user-avatar">{initials}</div>
              <div className="user-meta">
                <div className="user-name">{displayName}</div>
                <div className="user-role">{displayRole}</div>
              </div>
            </div>
            <button
              type="button"
              className="sidebar-logout-btn"
              onClick={onLogout}
              title="Sign out"
              aria-label="Sign out"
            >
              <Icon name="logOut" size={16} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
