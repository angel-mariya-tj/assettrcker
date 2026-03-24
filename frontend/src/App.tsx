import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import Sidebar from './components/Sidebar';
import Home from './pages/Home';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import Assets from './pages/Assets';
import Assignments from './pages/Assignments';
import Maintenance from './pages/Maintenance';
import MaintenanceRequests from './pages/MaintenanceRequests';
import ReportIssue from './pages/ReportIssue';
import Reports from './pages/Reports';
import Notifications from './pages/Notifications';
import UserManagement from './pages/UserManagement';

function Layout() {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f8fafc' }}>
      <Sidebar />
      <main style={{ marginLeft: 256, flex: 1, padding: 32, minHeight: '100vh' }}>
        <Outlet />
      </main>
    </div>
  );
}

function RoleGuard({ roles }: { roles: string[] }) {
  const { user } = useAuth();
  if (!user || !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

function PublicRoute() {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster position="top-right" />
        <Routes>

          <Route path="/" element={<Home />} />

          <Route element={<PublicRoute />}>
            <Route path="/login"  element={<Login />}  />
            <Route path="/signup" element={<Signup />} />
          </Route>

          <Route element={<Layout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/assets"    element={<Assets />}    />
            <Route path="/reports"   element={<Reports />}   />

            {/* Technical access granted to Maintenance */}
            <Route element={<RoleGuard roles={['admin', 'manager', 'staff', 'technical']} />}>
              <Route path="/maintenance"          element={<Maintenance />}         />
            </Route>
            
            {/* Admin, Manager, Staff only */}
            <Route element={<RoleGuard roles={['admin', 'manager', 'staff']} />}>
              <Route path="/assignments"          element={<Assignments />}         />
              <Route path="/maintenance/requests" element={<MaintenanceRequests />} />
              <Route path="/report-issue"         element={<ReportIssue />}         />
            </Route>

            {/* Admin, Manager, Technical only */}
            <Route element={<RoleGuard roles={['admin', 'manager', 'technical']} />}>
              <Route path="/notifications"        element={<Notifications />}       />
            </Route>

            {/* Admin only */}
            <Route element={<RoleGuard roles={['admin']} />}>
              <Route path="/admin/users"          element={<UserManagement />}      />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />

        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}