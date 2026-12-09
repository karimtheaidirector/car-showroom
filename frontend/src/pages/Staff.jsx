import { useEffect, useState } from 'react';
import { api, BASE } from '../api';
import { resolveImageUrl } from '../components/CarImage';
import SupportRequestsTab from '../components/SupportRequestsTab';

const emptyCar = {
  brandId: '', categoryId: '', model: '', year: new Date().getFullYear(), price: '',
  mileage: 0, color: '', imageUrl: '', description: '', status: 'available',
};

// Staff & Admin panel with 4 tabs: Cars Inventory, Test Drives, Orders, Support Requests
export default function Staff() {
  const [tab, setTab] = useState('cars');

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Staff Panel</h1>
          <p className="muted">Add or update vehicles, upload car photos, and manage test drives, orders, or support requests.</p>
        </div>
      </div>

      <div className="tabs" role="tablist" aria-label="Staff management sections">
        <button type="button" role="tab" aria-selected={tab === 'cars'} className={tab === 'cars' ? '' : 'secondary'} onClick={() => setTab('cars')}>
          Cars Inventory
        </button>
        <button type="button" role="tab" aria-selected={tab === 'drives'} className={tab === 'drives' ? '' : 'secondary'} onClick={() => setTab('drives')}>
          Test Drives
        </button>
        <button type="button" role="tab" aria-selected={tab === 'orders'} className={tab === 'orders' ? '' : 'secondary'} onClick={() => setTab('orders')}>
          Orders
        </button>
        <button type="button" role="tab" aria-selected={tab === 'support'} className={tab === 'support' ? '' : 'secondary'} onClick={() => setTab('support')}>
          Support Requests
        </button>
      </div>

      {tab === 'cars' && <CarsTab />}
      {tab === 'drives' && (
        <RequestsTab
          path="/test-drives"
          actions={['approved', 'rejected', 'completed']}
          when="scheduled_at"
          dateLabel="Scheduled For"
        />
      )}
      {tab === 'orders' && (
        <RequestsTab
          path="/orders"
          actions={['confirmed', 'cancelled']}
          when="created_at"
          dateLabel="Ordered On"
          pendingOnly
        />
      )}
      {tab === 'support' && <SupportRequestsTab />}
    </>
  );
}

function CarsTab() {
  const [cars, setCars] = useState([]);
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(emptyCar);
  const [editingId, setEditingId] = useState(null);
  const [newBrand, setNewBrand] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [showAddBrand, setShowAddBrand] = useState(false);
  const [showAddCat, setShowAddCat] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewError, setPreviewError] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    setCars((await api.get('/cars?limit=50')).data);
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
    api.get('/brands').then(setBrands).catch(() => {});
    api.get('/categories').then(setCategories).catch(() => {});
  }, []);

  // Live validation matching backend schema
  const errors = {};
  if (!form.brandId) errors.brandId = 'Choose a brand.';
  if (!form.categoryId) errors.categoryId = 'Choose a category.';
  if (!form.model.trim()) errors.model = 'Model is required.';
  if (Number(form.year) < 1990 || Number(form.year) > 2100) errors.year = 'Year must be 1990–2100.';
  if (!(Number(form.price) > 0)) errors.price = 'Price must be greater than 0.';
  const valid = Object.keys(errors).length === 0;

  const update = (field) => (e) => {
    if (field === 'imageUrl') setPreviewError(false);
    setForm({ ...form, [field]: e.target.value });
  };

  async function createLookup(type, name, resetFn, field) {
    if (!name.trim()) return;
    setError('');
    try {
      const created = await api.post(`/${type}`, { name: name.trim() });
      if (type === 'brands') setBrands((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      else setCategories((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      setForm((prev) => ({ ...prev, [field]: created.id }));
      resetFn();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handlePhotoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    setPreviewError(false);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${BASE}/api/v1/uploads`, {
        method: 'POST',
        headers: {
          'Content-Type': file.type,
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: file,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Photo upload failed.');
      setForm((prev) => ({ ...prev, imageUrl: data.url }));
      setNotice('Photo uploaded and attached to the vehicle form.');
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      if (editingId) {
        await api.put(`/cars/${editingId}`, form);
        setNotice('Vehicle updated.');
      } else {
        await api.post('/cars', form);
        setNotice('New vehicle added to showroom.');
      }
      setForm(emptyCar);
      setEditingId(null);
      setPreviewError(false);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  function startEdit(car) {
    setEditingId(car.id);
    setNotice('');
    setPreviewError(false);
    setForm({
      brandId: car.brand_id,
      categoryId: car.category_id,
      model: car.model,
      year: car.year,
      price: car.price,
      mileage: car.mileage,
      color: car.color,
      imageUrl: car.image_url,
      description: car.description,
      status: car.status,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this car from inventory?')) return;
    setError('');
    setNotice('');
    try {
      await api.del(`/cars/${id}`);
      setNotice('Vehicle deleted.');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  const previewSrc = resolveImageUrl(form.imageUrl);

  return (
    <>
      <form className="card form wide" onSubmit={handleSubmit}>
        <h2>{editingId ? 'Edit Vehicle' : 'Add a New Vehicle'}</h2>

        <div className="form-grid">
          <div>
            <label>
              Brand
              <div className="inline-field">
                <select value={form.brandId} onChange={update('brandId')}>
                  <option value="">Choose brand...</option>
                  {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
                <button type="button" className="secondary small" onClick={() => setShowAddBrand(!showAddBrand)}>
                  {showAddBrand ? 'Done' : '+ New'}
                </button>
              </div>
            </label>
            {showAddBrand && (
              <div className="inline-field">
                <input
                  placeholder="New brand (e.g. Porsche)"
                  value={newBrand}
                  onChange={(e) => setNewBrand(e.target.value)}
                />
                <button
                  type="button"
                  className="small"
                  onClick={() => createLookup('brands', newBrand, () => { setNewBrand(''); setShowAddBrand(false); }, 'brandId')}
                >
                  Save
                </button>
              </div>
            )}
            {errors.brandId && <p className="field-error">{errors.brandId}</p>}
          </div>

          <div>
            <label>
              Category
              <div className="inline-field">
                <select value={form.categoryId} onChange={update('categoryId')}>
                  <option value="">Choose category...</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <button type="button" className="secondary small" onClick={() => setShowAddCat(!showAddCat)}>
                  {showAddCat ? 'Done' : '+ New'}
                </button>
              </div>
            </label>
            {showAddCat && (
              <div className="inline-field">
                <input
                  placeholder="New category (e.g. Convertible)"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                />
                <button
                  type="button"
                  className="small"
                  onClick={() => createLookup('categories', newCategory, () => { setNewCategory(''); setShowAddCat(false); }, 'categoryId')}
                >
                  Save
                </button>
              </div>
            )}
            {errors.categoryId && <p className="field-error">{errors.categoryId}</p>}
          </div>

          <label>
            Model
            <input placeholder="e.g. Camry" value={form.model} onChange={update('model')} />
            {errors.model && <p className="field-error">{errors.model}</p>}
          </label>

          <label>
            Year
            <input type="number" value={form.year} onChange={update('year')} />
            {errors.year && <p className="field-error">{errors.year}</p>}
          </label>

          <label>
            Price ($)
            <input type="number" placeholder="28500" value={form.price} onChange={update('price')} />
            {errors.price && <p className="field-error">{errors.price}</p>}
          </label>

          <label>
            Mileage (km)
            <input type="number" min="0" value={form.mileage} onChange={update('mileage')} />
          </label>

          <label>
            Color
            <input placeholder="e.g. Black" value={form.color} onChange={update('color')} />
          </label>

          <label>
            Status
            <select value={form.status} onChange={update('status')}>
              <option value="available">available</option>
              <option value="reserved">reserved</option>
              <option value="sold">sold</option>
            </select>
          </label>

          <div className="full photo-row">
            <div>
              <label>
                Car Photo URL (or upload a file)
                <input placeholder="https://... or upload below" value={form.imageUrl} onChange={update('imageUrl')} />
              </label>
              <label className="btn secondary small upload-label">
                {uploading ? 'Uploading...' : 'Upload Photo File'}
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={uploading} onChange={handlePhotoUpload} />
              </label>
              {previewError && <p className="field-error">Could not load preview from this URL.</p>}
            </div>

            <div className="photo-preview">
              {previewSrc && !previewError ? (
                <img src={previewSrc} alt="Vehicle preview" onError={() => setPreviewError(true)} />
              ) : (
                <span>Photo preview</span>
              )}
            </div>
          </div>

          <label className="full">
            Description &amp; Details
            <textarea placeholder="Trim, engine, condition, or key highlights..." value={form.description} onChange={update('description')} />
          </label>
        </div>

        {error && <p className="alert error" role="alert">{error}</p>}
        {notice && <p className="alert success" role="status">{notice}</p>}

        <div className="row" style={{ marginBottom: 0 }}>
          <button type="submit" disabled={!valid || uploading}>{editingId ? 'Save Changes' : 'Add Vehicle'}</button>
          {editingId && (
            <button type="button" className="secondary" onClick={() => { setEditingId(null); setForm(emptyCar); setPreviewError(false); }}>
              Cancel Edit
            </button>
          )}
        </div>
      </form>

      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Vehicle</th><th>Category</th><th>Year</th><th>Color</th><th>Price</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {cars.map((c) => (
              <tr key={c.id}>
                <td><strong>{c.brand} {c.model}</strong></td>
                <td>{c.category}</td>
                <td>{c.year}</td>
                <td>{c.color || '—'}</td>
                <td>${Number(c.price).toLocaleString()}</td>
                <td><span className={`status ${c.status}`}>{c.status}</span></td>
                <td>
                  <div className="actions-cell">
                    <button type="button" className="secondary small" onClick={() => startEdit(c)}>Edit</button>
                    <button type="button" className="danger small" onClick={() => handleDelete(c.id)}>Delete</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

// Shared table for test drives and orders
function RequestsTab({ path, actions, when, dateLabel, pendingOnly = false }) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');

  const load = () => api.get(path).then(setRows).catch((err) => setError(err.message));
  useEffect(() => { load(); }, [path]);

  async function change(id, status) {
    setError('');
    try {
      await api.patch(`${path}/${id}/status`, { status });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      {error && <p className="alert error" role="alert">{error}</p>}
      {rows.length === 0 ? (
        <div className="card"><p className="muted" style={{ margin: 0 }}>No requests found yet.</p></div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>#</th><th>Customer</th><th>Vehicle</th><th>{dateLabel}</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>#{r.id}</td>
                  <td>{r.customer}</td>
                  <td><strong>{r.brand} {r.model}</strong></td>
                  <td>{new Date(r[when]).toLocaleString()}</td>
                  <td><span className={`status ${r.status}`}>{r.status}</span></td>
                  <td>
                    <div className="actions-cell">
                      {actions.map((a) => {
                        const disabled = pendingOnly ? r.status !== 'pending' : r.status === a;
                        const btnClass = a === 'rejected' || a === 'cancelled' ? 'danger small' : 'secondary small';
                        return (
                          <button
                            key={a}
                            type="button"
                            className={btnClass}
                            disabled={disabled}
                            onClick={() => change(r.id, a)}
                          >
                            {a}
                          </button>
                        );
                      })}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
