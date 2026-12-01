import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import { ProtectedRoute } from './auth/ProtectedRoute';
import { homePath } from './auth/roles';
import { FullPageSpinner } from './components/Feedback';
import { Layout } from './components/Layout';
import AdminDashboard from './pages/admin/AdminDashboard';
import AgentDashboard from './pages/agent/AgentDashboard';
import CustomerDashboard from './pages/customer/CustomerDashboard';
import { PaymentResultPage } from './pages/customer/PaymentResultPage';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { TrackOrderPage } from './pages/TrackOrderPage';

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <FullPageSpinner />;
  return <Navigate to={user ? homePath(user.role) : '/login'} replace />;
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route element={<Layout />}>
        <Route element={<ProtectedRoute allow={['CUSTOMER']} />}>
          <Route path="/customer" element={<CustomerDashboard />} />
          <Route path="/customer/orders/:id" element={<TrackOrderPage />} />
          <Route path="/customer/payment-result" element={<PaymentResultPage />} />
        </Route>
        <Route element={<ProtectedRoute allow={['ADMIN']} />}>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/orders/:id" element={<TrackOrderPage />} />
        </Route>
        <Route element={<ProtectedRoute allow={['AGENT']} />}>
          <Route path="/agent" element={<AgentDashboard />} />
          <Route path="/agent/orders/:id" element={<TrackOrderPage />} />
        </Route>
      </Route>
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}
