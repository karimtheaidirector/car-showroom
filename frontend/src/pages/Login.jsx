import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const emailError = form.email && !/^\S+@\S+\.\S+$/.test(form.email) ? 'Enter a valid email address.' : '';
  const canSubmit = form.email && form.password && !emailError && !submitting;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(form.email, form.password);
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
        <h1>Welcome back</h1>
        <p className="muted">Sign in with your account email and password.</p>

        <label>
          Email
          <input
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </label>
        {emailError && <p className="field-error" role="alert">{emailError}</p>}

        <label>
          Password
          <input
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
        </label>

        {error && <p className="alert error" role="alert">{error}</p>}

        <div className="row" style={{ marginTop: 18 }}>
          <button type="submit" style={{ width: '100%' }} disabled={!canSubmit}>
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </div>

        <p className="muted" style={{ textAlign: 'center', marginBottom: 0 }}>
          Don&apos;t have an account? <Link to="/register">Create one</Link>
        </p>
      </form>
    </div>
  );
}
