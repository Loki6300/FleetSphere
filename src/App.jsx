import { Suspense, lazy, useEffect, useState } from 'react';
import './App.css';
import { NAV_ITEMS } from './data/dashboardData';
import {
  getAuthToken,
  setUnauthorizedHandler,
} from './services/api';
import { fetchCurrentUser, logoutUser } from './services/authService';
import { canWriteFleetRecords } from './utils/permissions';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { LoginPage } from './components/LoginPage';
import { DashboardPage } from './components/DashboardPage';

const lazyPage = (loader, exportName) =>
  lazy(() => loader().then((module) => ({ default: module[exportName] })));

const VehiclesPage = lazyPage(() => import('./components/VehiclesPage'), 'VehiclesPage');
const DriversPage = lazyPage(() => import('./components/DriversPage'), 'DriversPage');
const TripsPage = lazyPage(() => import('./components/TripsPage'), 'TripsPage');
const TrackingPage = lazyPage(() => import('./components/TrackingPage'), 'TrackingPage');
const MaintenancePage = lazyPage(() => import('./components/MaintenancePage'), 'MaintenancePage');
const FuelManagementPage = lazyPage(
  () => import('./components/FuelManagementPage'),
  'FuelManagementPage'
);
const ReportsPage = lazyPage(() => import('./components/ReportsPage'), 'ReportsPage');

export function App() {
  const [activeSection, setActiveSection] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [currentUser, setCurrentUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(() =>
    Boolean(getAuthToken())
  );
  const [authError, setAuthError] = useState('');

  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [trips, setTrips] = useState([]);
  const [maintenanceRecords, setMaintenanceRecords] = useState([]);
  const [fuelRecords, setFuelRecords] = useState([]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setCurrentUser(null);
      setAuthError('Your session has expired. Please sign in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    if (!getAuthToken()) {
      return;
    }

    let cancelled = false;

    fetchCurrentUser()
      .then((user) => {
        if (cancelled) return;
        setCurrentUser(user);
        setAuthError('');
      })
      .catch(() => {
        if (cancelled) return;
        logoutUser();
        setCurrentUser(null);
        setAuthError('Your session has expired. Please sign in again.');
      })
      .finally(() => {
        if (!cancelled) {
          setAuthChecking(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleAuthenticated = (user) => {
    setCurrentUser(user);
    setAuthError('');
    setActiveSection('dashboard');
    setSearchQuery('');
  };

  const handleLogout = () => {
    logoutUser();
    setCurrentUser(null);
    setAuthError('');
    setActiveSection('dashboard');
    setSearchQuery('');
    setVehicles([]);
    setDrivers([]);
    setTrips([]);
    setMaintenanceRecords([]);
    setFuelRecords([]);
  };

  const handleSelectSection = (sectionId) => {
    setActiveSection(sectionId);
    setSearchQuery('');
  };

  const canWrite = canWriteFleetRecords(currentUser);

  if (authChecking) {
    return (
      <div className="auth-shell">
        <div className="auth-checking-card">Verifying FleetSphere session...</div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LoginPage
        initialError={authError}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  return (
    <div className="app-shell">
      <Sidebar
        navItems={NAV_ITEMS}
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        currentUser={currentUser}
        onLogout={handleLogout}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="main-workspace">
        <Header
          activeSection={activeSection}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenSidebar={() => setSidebarOpen(true)}
        />

        <main className="dashboard-content">
          <Suspense
            fallback={
              <div className="page-loading-card" role="status" aria-live="polite">
                Loading page...
              </div>
            }
          >
            {activeSection === 'vehicles' ? (
              <VehiclesPage
                vehicles={vehicles}
                setVehicles={setVehicles}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                canWrite={canWrite}
              />
            ) : activeSection === 'drivers' ? (
              <DriversPage
                drivers={drivers}
                setDrivers={setDrivers}
                vehicles={vehicles}
                setVehicles={setVehicles}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                canWrite={canWrite}
              />
            ) : activeSection === 'trips' ? (
              <TripsPage
                trips={trips}
                setTrips={setTrips}
                vehicles={vehicles}
                setVehicles={setVehicles}
                drivers={drivers}
                setDrivers={setDrivers}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                canWrite={canWrite}
              />
            ) : activeSection === 'tracking' ? (
              <TrackingPage
                vehicles={vehicles}
                setVehicles={setVehicles}
                trips={trips}
                setTrips={setTrips}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                canWrite={canWrite}
              />
            ) : activeSection === 'maintenance' ? (
              <MaintenancePage
                records={maintenanceRecords}
                setRecords={setMaintenanceRecords}
                vehicles={vehicles}
                setVehicles={setVehicles}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                canWrite={canWrite}
              />
            ) : activeSection === 'fuel' ? (
              <FuelManagementPage
                records={fuelRecords}
                setRecords={setFuelRecords}
                vehicles={vehicles}
                setVehicles={setVehicles}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                canWrite={canWrite}
              />
            ) : activeSection === 'reports' ? (
              <ReportsPage />
            ) : (
              <DashboardPage searchQuery={searchQuery} />
            )}
          </Suspense>
        </main>
      </div>
    </div>
  );
}

export default App;
