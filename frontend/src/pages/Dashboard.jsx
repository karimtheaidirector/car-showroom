import { useEffect, useState } from 'react';
import { BarChart, Bar, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import Pagination from '../components/Pagination';
import SupportRequestsTab from '../components/SupportRequestsTab';

const tooltipStyle = {
  backgroundColor: 'var(--surface)',
  borderColor: 'var(--border)',
  color: 'var(--text)',
  borderRadius: '8px',
};

export default function Dashboard() {
  const { user } = useAuth();
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  const loadStats = () => api.get('/dashboard/stats').then(setStats).catch((err) => setError(err.message));

  useEffect(() => {
    loadStats();
  }, [tab]);

  if (error) return <p className="alert error" role="alert">{error}</p>;
  if (!stats) return <p className="muted">Loading dashboard metrics...</p>;

  const { totals } = stats;
  const cards = [
    ['Total Vehicles', totals.cars],
    ['Registered Users', totals.users],
    ['Pending Orders', totals.pendingOrders],
    ['Pending Test Drives', totals.pendingTestDrives],
    ['Open Support Tickets', totals.openTickets ?? 0],
    ['Confirmed Revenue', `$${Number(totals.revenue).toLocaleString()}`],
  ];

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Analytics Dashboard</h1>
          <p className="muted">Showroom metrics, customer support requests, and user management.</p>
        </div>
      </div>

      <div className="tabs" role="tablist" aria-label="Dashboard sections">
        <button type="button" role="tab" aria-selected={tab === 'overview'} className={tab === 'overview' ? '' : 'secondary'} onClick={() => setTab('overview')}>
          Analytics &amp; Overview
        </button>
        <button type="button" role="tab" aria-selected={tab === 'support'} className={tab === 'support' ? '' : 'secondary'} onClick={() => setTab('support')}>
          Support Requests ({totals.openTickets ?? 0} open)
        </button>
      </div>

      {tab === 'support' ? (
        <SupportRequestsTab onReplySent={loadStats} />
      ) : (
        <>
          <div className="stat-grid stat-grid-6">
            {cards.map(([label, value]) => (
              <div className="card stat" key={label}>
                <p className="muted">{label}</p>
                <h2>{value}</h2>
              </div>
            ))}
          </div>

          <div className="chart-grid">
            <div className="card">
              <h3>Vehicles by Brand</h3>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={stats.carsByBrand}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--muted)' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: 'var(--muted)' }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" name="Vehicles" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="card">
              <h3>Inventory by Status</h3>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={stats.carsByStatus}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--muted)' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: 'var(--muted)' }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" name="Vehicles" fill="#16a34a" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="card">
              <h3>Orders per Month</h3>
              {stats.ordersByMonth.length === 0 ? (
                <p className="muted" style={{ paddingTop: 24 }}>No orders placed yet.</p>
              ) : (
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={stats.ordersByMonth}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: 'var(--muted)' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: 'var(--muted)' }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="orders" name="Orders" fill="#d97706" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {user.role === 'admin' && <UsersTable currentUserId={user.id} />}
        </>
      )}
    </>
  );
}

// Admin only: manage user roles
function UsersTable({ currentUserId }) {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ data: [], totalPages: 1 });
  const [error, setError] = useState('');

  const load = () => api.get(`/users?page=${page}`).then(setResult).catch((err) => setError(err.message));
  useEffect(() => { load(); }, [page]);

  async function changeRole(id, role) {
    try {
      await api.patch(`/users/${id}/role`, { role });
      setError('');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section>
      <h2>User Role Management</h2>
      {error && <p className="alert error" role="alert">{error}</p>}
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Name</th><th>Email</th><th>Role</th></tr>
          </thead>
          <tbody>
            {result.data.map((u) => (
              <tr key={u.id}>
                <td><strong>{u.name}</strong></td>
                <td className="muted">{u.email}</td>
                <td>
                  <select
                    aria-label={`Role of ${u.name}`}
                    value={u.role}
                    disabled={u.id === currentUserId}
                    onChange={(e) => changeRole(u.id, e.target.value)}
                    style={{ maxWidth: 160, marginTop: 0 }}
                  >
                    <option value="customer">customer</option>
                    <option value="staff">staff</option>
                    <option value="admin">admin</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={page} totalPages={result.totalPages} onChange={setPage} />
    </section>
  );
}
