// All calls to the backend go through this file.
// It adds the access token and, if the token expired (401), refreshes it once and retries.
export const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export function saveSession(data) {
  localStorage.setItem('accessToken', data.accessToken);
  localStorage.setItem('refreshToken', data.refreshToken);
  localStorage.setItem('user', JSON.stringify(data.user));
}

export function clearSession() {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('user');
}

async function refreshTokens() {
  const refreshToken = localStorage.getItem('refreshToken');
  if (!refreshToken) return false;
  const res = await fetch(`${BASE}/api/v1/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  if (!res.ok) {
    clearSession();
    window.dispatchEvent(new Event('session-expired')); // tells AuthContext to log out
    return false;
  }
  saveSession(await res.json());
  return true;
}

async function request(path, method = 'GET', body, canRetry = true) {
  const token = localStorage.getItem('accessToken');
  const res = await fetch(`${BASE}/api/v1${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401 && canRetry && token && (await refreshTokens())) {
    return request(path, method, body, false);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, 'POST', body),
  put: (path, body) => request(path, 'PUT', body),
  patch: (path, body) => request(path, 'PATCH', body || {}),
  del: (path) => request(path, 'DELETE'),
};
