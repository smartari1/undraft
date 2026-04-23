import { BrowserRouter, Routes, Route, Navigate, useParams } from 'react-router';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Privacy from './pages/Privacy';
import DeveloperSettings from './pages/DeveloperSettings';
import Device from './pages/Device';

function RedirectToProject() {
  const { slug } = useParams();
  return <Navigate to={`/project/${slug}/`} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/login" element={<Navigate to="/dashboard" replace />} />
        <Route element={<Layout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/settings/api-keys" element={<DeveloperSettings />} />
          <Route path="/device" element={<Device />} />
          <Route path="/dashboard/new" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard/:slug" element={<RedirectToProject />} />
          <Route path="/dashboard/:slug/analytics" element={<RedirectToProject />} />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
