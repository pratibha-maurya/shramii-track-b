import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import { ProtectedRoute } from './auth/ProtectedRoute';
import { homePath } from './auth/roles';
import { FullPageSpinner } from './components/Feedback';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';

// Each dashboard (and the Leaflet map page) is its own chunk, downloaded only when that route opens.
// A customer never downloads the admin code, and nobody downloads Leaflet just to log in.
const CustomerDashboard = lazy(() => import('./pages/customer/CustomerDashboard'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AgentDashboard = lazy(() => import('./pages/agent/AgentDashboard'));
const TrackOrderPage = lazy(() => import('./pages/TrackOrderPage'));
const PaymentResultPage = lazy(() => import('./pages/customer/PaymentResultPage'));
const HomePage = lazy(() => import('./pages/home/HomePage'));
const RestaurantPage = lazy(() => import('./pages/restaurant/RestaurantPage'));
const CartPage = lazy(() => import('./pages/cart/CartPage'));
const VendorDashboard = lazy(() => import('./pages/vendor/VendorDashboard'));

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <FullPageSpinner />;
  return <Navigate to={user ? homePath(user.role) : '/'} replace />;
}

export function App() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route element={<Layout />}>
          {/* Public: anyone can browse restaurants and menus. */}
          <Route path="/" element={<HomePage />} />
          <Route path="/restaurants/:slug" element={<RestaurantPage />} />
          <Route element={<ProtectedRoute allow={['CUSTOMER']} />}>
            <Route path="/cart" element={<CartPage />} />
            <Route path="/customer" element={<CustomerDashboard />} />
            <Route path="/customer/orders/:id" element={<TrackOrderPage />} />
            <Route path="/customer/payment-result" element={<PaymentResultPage />} />
          </Route>
          <Route element={<ProtectedRoute allow={['ADMIN']} />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/orders/:id" element={<TrackOrderPage />} />
          </Route>
          <Route element={<ProtectedRoute allow={['VENDOR']} />}>
            <Route path="/vendor" element={<VendorDashboard />} />
            <Route path="/vendor/orders/:id" element={<TrackOrderPage />} />
          </Route>
          <Route element={<ProtectedRoute allow={['AGENT']} />}>
            <Route path="/agent" element={<AgentDashboard />} />
            <Route path="/agent/orders/:id" element={<TrackOrderPage />} />
          </Route>
        </Route>
        <Route path="*" element={<HomeRedirect />} />
      </Routes>
    </Suspense>
  );
}
