import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Live validation matching backend rules
  const errors = {};
  if (form.name && form.name.trim().length < 2) errors.name = 'Name must be at least 2 characters.';
  if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) errors.email = 'Enter a valid email address.';
  if (form.password && form.password.length < 6) errors.password = 'Password must be at least 6 characters.';
  const canSubmit = form.name.trim() && form.email && form.password && Object.keys(errors).length === 0 && !submitting;

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register(form.name.trim(), form.email, form.password);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-wrap">
      <form className="card form" onSubmit={handleSubmit}>
        <h1>Create an account</h1>
        <p className="muted">Register as a customer to save cars, book test drives, and place orders.</p>

        <label>
          Full name
          <input autoComplete="name" placeholder="Jane Doe" value={form.name} onChange={update('name')} />
        </label>
        {errors.name && <p className="field-error" role="alert">{errors.name}</p>}

        <label>
          Email
          <input type="email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={update('email')} />
        </label>
        {errors.email && <p className="field-error" role="alert">{errors.email}</p>}

        <label>
          Password
          <input
            type="password"
            autoComplete="new-password"
            placeholder="Minimum 6 characters"
            value={form.password}
            onChange={update('password')}
          />
        </label>
        {errors.password && <p className="field-error" role="alert">{errors.password}</p>}

        {error && <p className="alert error" role="alert">{error}</p>}

        <div className="row" style={{ marginTop: 18 }}>
          <button type="submit" style={{ width: '100%' }} disabled={!canSubmit}>
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </div>

        <p className="muted" style={{ textAlign: 'center', marginBottom: 0 }}>
          Already registered? <Link to="/login">Sign in</Link>
        </p>
      </form>
    </div>
  );
}
