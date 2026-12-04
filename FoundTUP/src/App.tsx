import { Routes, Route, Navigate } from 'react-router';

import { HomeRedirect, ProtectedRoute } from './routes/ProtectedRoutes.tsx';
import Auth from './pages/Auth.tsx';
import AdminLayout from './pages/AdminLayout.tsx';
import AdminDashboard from './components/admin/pages/Dashboard.tsx';
import AdminItems from './components/admin/pages/Items.tsx';
import AdminReports from './components/admin/pages/Reports.tsx';
import AdminRetrievals from './components/admin/pages/Retrievals.tsx';
import AdminTracking from './components/admin/pages/Tracking.tsx';
import AdminClients from './components/admin/pages/Clients.tsx';
import AdminCategories from './components/admin/pages/Categories.tsx';
import Home from './pages/Home.tsx';

function App() {
  return (
    <Routes>
      <Route path="/auth" element={<Auth />} />

      <Route element={<ProtectedRoute allow={["admin"]} />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="items" element={<AdminItems />} />
          <Route path="reports" element={<AdminReports />} />
          <Route path="retrievals" element={<AdminRetrievals />} />
          <Route path="tracking" element={<AdminTracking />} />
          <Route path="clients" element={<AdminClients />} />
          <Route path="categories" element={<AdminCategories />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute allow={["user"]} />}>
        <Route path="/home" element={<Home />} />
      </Route>

      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}

export default App;
