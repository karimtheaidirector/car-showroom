import { useEffect, useState } from 'react';
import { api } from '../api';
import CarCard from '../components/CarCard';
import Pagination from '../components/Pagination';

const emptyFilters = { search: '', brandId: '', categoryId: '', status: '', maxPrice: '', sort: 'newest' };

export default function Cars() {
  const [filters, setFilters] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ data: [], total: 0, totalPages: 1 });
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/brands').then(setBrands).catch(() => {});
    api.get('/categories').then(setCategories).catch(() => {});
  }, []);

  // Reload cars from the backend whenever a filter or page changes
  useEffect(() => {
    const params = new URLSearchParams({ page, limit: 6 });
    for (const [key, value] of Object.entries(filters)) {
      if (value) params.set(key, value);
    }
    setLoading(true);
    api.get('/cars?' + params)
      .then((data) => {
        setResult(data);
        setError('');
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [filters, page]);

  function updateFilter(name, value) {
    setFilters((prev) => ({ ...prev, [name]: value }));
    setPage(1);
  }

  function resetFilters() {
    setFilters(emptyFilters);
    setPage(1);
  }

  const hasFilters = Object.entries(filters).some(([k, v]) => (k === 'sort' ? v !== 'newest' : Boolean(v)));

  return (
    <>
      <section className="hero">
        <div>
          <span className="hero-badge">Verified Showroom Inventory</span>
          <h1>Find Your Next Drive</h1>
          <p>Browse inspected vehicles, save your favorites, schedule a test drive, or reserve your car online.</p>
        </div>
        <div className="hero-chips" role="group" aria-label="Quick category filter">
          <button
            type="button"
            className={`chip ${filters.categoryId === '' ? 'active' : ''}`}
            onClick={() => updateFilter('categoryId', '')}
          >
            All ({result.total})
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`chip ${String(filters.categoryId) === String(c.id) ? 'active' : ''}`}
              onClick={() => updateFilter('categoryId', String(c.id))}
            >
              {c.name}
            </button>
          ))}
        </div>
      </section>

      <section className="card filter-bar" aria-label="Vehicle filters">
        <div className="filters">
          <label>
            Search
            <input
              name="search"
              value={filters.search}
              onChange={(e) => updateFilter('search', e.target.value)}
              placeholder="Model or brand"
            />
          </label>
          <label>
            Brand
            <select name="brandId" value={filters.brandId} onChange={(e) => updateFilter('brandId', e.target.value)}>
              <option value="">All brands</option>
              {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
          <label>
            Category
            <select name="categoryId" value={filters.categoryId} onChange={(e) => updateFilter('categoryId', e.target.value)}>
              <option value="">All categories</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label>
            Status
            <select name="status" value={filters.status} onChange={(e) => updateFilter('status', e.target.value)}>
              <option value="">All statuses</option>
              <option value="available">Available</option>
              <option value="reserved">Reserved</option>
              <option value="sold">Sold</option>
            </select>
          </label>
          <label>
            Max price ($)
            <input
              name="maxPrice"
              type="number"
              min="0"
              placeholder="e.g. 50000"
              value={filters.maxPrice}
              onChange={(e) => updateFilter('maxPrice', e.target.value)}
            />
          </label>
          <label>
            Sort by
            <select name="sort" value={filters.sort} onChange={(e) => updateFilter('sort', e.target.value)}>
              <option value="newest">Newest</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
            </select>
          </label>
        </div>

        <div className="filter-meta">
          <span className="muted">
            {loading ? 'Loading inventory...' : `Showing ${result.data.length} of ${result.total} vehicles`}
          </span>
          {hasFilters && (
            <button type="button" className="secondary small" onClick={resetFilters}>
              Reset filters
            </button>
          )}
        </div>
      </section>

      {error && <p className="alert error" role="alert">{error}</p>}

      {!loading && !error && result.data.length === 0 && (
        <div className="card empty-state">
          <h3>No matching cars found</h3>
          <p className="muted">Try adjusting your search criteria or clearing filters.</p>
          <button type="button" onClick={resetFilters}>Clear all filters</button>
        </div>
      )}

      <div className="grid">
        {result.data.map((car) => <CarCard key={car.id} car={car} />)}
      </div>

      {result.total > 0 && (
        <Pagination page={page} totalPages={result.totalPages} onChange={setPage} />
      )}
    </>
  );
}
