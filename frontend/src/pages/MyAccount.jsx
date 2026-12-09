import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import CarImage from '../components/CarImage';

// Customer account overview: favorites, scheduled test drives, and orders
export default function MyAccount() {
  const [favorites, setFavorites] = useState([]);
  const [drives, setDrives] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    try {
      const [favs, tds, ords] = await Promise.all([
        api.get('/favorites'),
        api.get('/test-drives'),
        api.get('/orders'),
      ]);
      setFavorites(favs);
      setDrives(tds);
      setOrders(ords);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function run(action) {
    try {
      await action();
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <p className="muted">Loading your account...</p>;

  return (
    <>
      <div className="page-header">
        <div>
          <h1>My Account</h1>
          <p className="muted">Track your saved vehicles, test drive bookings, and car orders.</p>
        </div>
        <Link to="/" className="btn secondary small">Browse Showroom</Link>
      </div>

      {error && <p className="alert error" role="alert">{error}</p>}

      <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        <div className="card stat"><p className="muted">Saved Favorites</p><h2>{favorites.length}</h2></div>
        <div className="card stat"><p className="muted">Test Drives</p><h2>{drives.length}</h2></div>
        <div className="card stat"><p className="muted">Orders</p><h2>{orders.length}</h2></div>
      </div>

      <section style={{ marginBottom: 28 }}>
        <h2>Saved Favorites</h2>
        {favorites.length === 0 ? (
          <div className="card">
            <p className="muted" style={{ margin: 0 }}>No favorites saved yet. Open any car in the showroom to save it here.</p>
          </div>
        ) : (
          <div className="grid">
            {favorites.map((car) => (
              <div key={car.id} className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div className="car-media">
                  <CarImage car={car} />
                  <span className={`status ${car.status}`}>{car.status}</span>
                </div>
                <div className="car-body">
                  <h3 className="car-title">{car.brand} {car.model}</h3>
                  <p className="car-meta">${Number(car.price).toLocaleString()} · {car.year}</p>
                  <div className="row" style={{ margin: '6px 0 0' }}>
                    <Link to={`/cars/${car.id}`} className="btn small">View</Link>
                    <button
                      type="button"
                      className="secondary small"
                      onClick={() => run(() => api.del(`/favorites/${car.id}`))}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section style={{ marginBottom: 28 }}>
        <h2>My Test Drives</h2>
        {drives.length === 0 ? (
          <div className="card"><p className="muted" style={{ margin: 0 }}>No test drives booked yet.</p></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Vehicle</th><th>Scheduled For</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                {drives.map((d) => (
                  <tr key={d.id}>
                    <td><Link to={`/cars/${d.car_id}`}>{d.brand} {d.model}</Link></td>
                    <td>{new Date(d.scheduled_at).toLocaleString()}</td>
                    <td><span className={`status ${d.status}`}>{d.status}</span></td>
                    <td>
                      {['pending', 'approved'].includes(d.status) ? (
                        <button
                          type="button"
                          className="secondary small"
                          onClick={() => run(() => api.patch(`/test-drives/${d.id}/cancel`))}
                        >
                          Cancel
                        </button>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h2>My Orders</h2>
        {orders.length === 0 ? (
          <div className="card"><p className="muted" style={{ margin: 0 }}>No orders placed yet.</p></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Vehicle</th><th>Order Price</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td><Link to={`/cars/${o.car_id}`}>{o.brand} {o.model}</Link></td>
                    <td>${Number(o.price).toLocaleString()}</td>
                    <td><span className={`status ${o.status}`}>{o.status}</span></td>
                    <td>
                      {o.status === 'pending' ? (
                        <button
                          type="button"
                          className="secondary small"
                          onClick={() => run(() => api.patch(`/orders/${o.id}/cancel`))}
                        >
                          Cancel order
                        </button>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
