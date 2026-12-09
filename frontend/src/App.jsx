import { Link, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import Chatbot from './components/Chatbot';
import ProtectedRoute from './components/ProtectedRoute';
import Cars from './pages/Cars';
import CarDetails from './pages/CarDetails';
import Login from './pages/Login';
import Register from './pages/Register';
import MyAccount from './pages/MyAccount';
import Staff from './pages/Staff';
import Dashboard from './pages/Dashboard';

export default function App() {
  return (
    <div className="app-shell">
      <Navbar />
      <main className="container">
        <Routes>
          <Route path="/" element={<Cars />} />
          <Route path="/cars/:id" element={<CarDetails />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/account" element={<ProtectedRoute roles={['customer']}><MyAccount /></ProtectedRoute>} />
          <Route path="/staff" element={<ProtectedRoute roles={['staff', 'admin']}><Staff /></ProtectedRoute>} />
          <Route path="/dashboard" element={<ProtectedRoute roles={['staff', 'admin']}><Dashboard /></ProtectedRoute>} />
          <Route
            path="*"
            element={
              <div className="card empty-state">
                <h1>Page not found</h1>
                <p className="muted">The page you requested does not exist.</p>
                <Link to="/" className="btn">Back to Showroom</Link>
              </div>
            }
          />
        </Routes>
      </main>
      <footer className="footer">
        <div className="footer-inner">
          <span>Apex Auto Showroom · Full-Stack Web Engineering Project</span>
          <span>Browse inventory · Book test drives · Live order tracking</span>
        </div>
      </footer>
      <Chatbot />
    </div>
  );
}
