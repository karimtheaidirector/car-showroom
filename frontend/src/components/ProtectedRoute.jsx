import { Navigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';

// Route guard: not logged in -> login page, wrong role -> home page
// (The real protection is in the backend; this only improves the user experience.)
export default function ProtectedRoute({ roles, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}
