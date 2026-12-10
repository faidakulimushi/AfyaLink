import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Layout from '../components/common/Layout';
import LoadingSpinner from '../components/common/LoadingSpinner';

// Default landing page per role
const ROLE_HOME = {
  admin: '/emergency',
  super_admin: '/dashboard',
  facility_admin: '/dashboard',
  doctor: '/emergency',
  nurse: '/emergency',
  pharmacist: '/emergency',
  receptionist: '/patients',
  laboratory_technician: '/emergency',
  healthcare_worker: '/emergency',
  community_health_worker: '/emergency',
  refugee: '/emergency',
};

/**
 * Wraps routes that require authentication.
 * Optionally enforces specific roles.
 */
const ProtectedRoute = ({ roles, allowedEmailsByRole }) => {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) return <LoadingSpinner fullPage />;

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  if (roles && user && !roles.includes(user.role)) {
    const home = ROLE_HOME[user.role] || '/emergency';
    return <Navigate to={home} replace />;
  }

  const allowedEmails = user && allowedEmailsByRole?.[user.role];
  if (allowedEmails && !allowedEmails.includes(user.email?.trim().toLowerCase())) {
    const home = user.role === 'super_admin' ? '/emergency' : ROLE_HOME[user.role] || '/emergency';
    return <Navigate to={home} replace />;
  }

  return (
    <Layout>
      <Outlet />
    </Layout>
  );
};

export default ProtectedRoute;
