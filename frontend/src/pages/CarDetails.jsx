import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import CarImage from '../components/CarImage';

export default function CarDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const [car, setCar] = useState(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState(null);
  const [when, setWhen] = useState('');

  const loadCar = () => api.get(`/cars/${id}`).then(setCar).catch((err) => setError(err.message));

  useEffect(() => {
    loadCar();
  }, [id]);

  useEffect(() => {
    if (user?.role !== 'customer') return;
    api.get('/favorites')
      .then((favs) => setIsFavorite(favs.some((f) => String(f.id) === String(id))))
      .catch(() => {});
  }, [id, user]);

  async function run(action, successText) {
    try {
      await action();
      setMessage({ text: successText, ok: true });
      loadCar();
    } catch (err) {
      setMessage({ text: err.message, ok: false });
    }
  }

  async function toggleFavorite() {
    if (isFavorite) {
      await run(() => api.del(`/favorites/${id}`), 'Removed from favorites.');
      setIsFavorite(false);
    } else {
      await run(() => api.post(`/favorites/${id}`), 'Saved to your favorites.');
      setIsFavorite(true);
    }
  }

  if (error) return <p className="alert error" role="alert">{error}</p>;
  if (!car) return <p className="muted">Loading vehicle details...</p>;

  const dateError = when && new Date(when) <= new Date() ? 'Please choose a future date and time.' : '';

  return (
    <>
      <Link to="/" className="back-link">← Back to Showroom</Link>

      <div className="details">
        <div className="details-media">
          <CarImage car={car} />
        </div>

        <div className="card">
          <h1>{car.brand} {car.model}</h1>
          <div className="details-price-row">
            <span className="details-price">${Number(car.price).toLocaleString()}</span>
            <span className={`status ${car.status}`}>{car.status}</span>
          </div>

          <div className="spec-grid">
            <div className="spec-item"><span className="spec-label">Brand</span><span className="spec-value">{car.brand}</span></div>
            <div className="spec-item"><span className="spec-label">Category</span><span className="spec-value">{car.category}</span></div>
            <div className="spec-item"><span className="spec-label">Year</span><span className="spec-value">{car.year}</span></div>
            <div className="spec-item"><span className="spec-label">Color</span><span className="spec-value">{car.color || 'N/A'}</span></div>
            <div className="spec-item"><span className="spec-label">Mileage</span><span className="spec-value">{car.mileage.toLocaleString()} km</span></div>
            <div className="spec-item"><span className="spec-label">Availability</span><span className="spec-value">{car.status}</span></div>
          </div>

          <p>{car.description || 'No description provided for this vehicle.'}</p>

          {!user && (
            <div className="booking-box">
              <p className="muted" style={{ marginBottom: 10 }}>
                Sign in with a customer account to reserve this car, save favorites, or schedule a test drive.
              </p>
              <div className="row" style={{ margin: 0 }}>
                <Link to="/login" className="btn small">Login</Link>
                <Link to="/register" className="btn secondary small">Create account</Link>
              </div>
            </div>
          )}

          {user && user.role !== 'customer' && (
            <div className="booking-box">
              <p className="muted" style={{ marginBottom: 10 }}>
                Logged in as <strong>{user.role}</strong>. Manage this vehicle&apos;s listing or status in the Staff Panel.
              </p>
              <Link to="/staff" className="btn secondary small">Open Staff Panel</Link>
            </div>
          )}

          {user?.role === 'customer' && (
            <>
              <div className="row">
                <button
                  type="button"
                  disabled={car.status !== 'available'}
                  onClick={() => run(() => api.post('/orders', { carId: id }), 'Order placed! Staff will confirm it soon.')}
                >
                  {car.status === 'available' ? 'Buy / Reserve Car' : `Currently ${car.status}`}
                </button>
                <button type="button" className="secondary" onClick={toggleFavorite}>
                  {isFavorite ? '♥ Saved in Favorites' : '♡ Save to Favorites'}
                </button>
              </div>

              <div className="booking-box">
                <h3>Book a Test Drive</h3>
                <p className="muted" style={{ fontSize: '0.88rem', marginBottom: 8 }}>
                  Choose an upcoming date and time. Sold vehicles cannot be booked.
                </p>
                <label>
                  Preferred date &amp; time
                  <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
                </label>
                {dateError && <p className="field-error" role="alert">{dateError}</p>}
                <div className="row" style={{ marginBottom: 0 }}>
                  <button
                    type="button"
                    disabled={!when || !!dateError || car.status === 'sold'}
                    onClick={() => run(() => api.post('/test-drives', { carId: id, scheduledAt: new Date(when).toISOString() }), 'Test drive requested!')}
                  >
                    Request Test Drive
                  </button>
                </div>
              </div>
            </>
          )}

          {message && (
            <p className={`alert ${message.ok ? 'success' : 'error'}`} role="alert">
              {message.text}
            </p>
          )}
        </div>
      </div>
    </>
  );
}
