export const SESSION_COOKIE = 'washnah_session';

export function backendRequest(path, options = {}) {
  const origin = process.env.BACKEND_URL || (
    process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:3001' : undefined
  );
  const url = new URL(origin);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Invalid BACKEND_URL protocol');
  return fetch(new URL(path, url.origin), { ...options, cache: 'no-store', redirect: 'manual' });
}

export function sessionHeaders(token) {
  const headers = new Headers();
  if (token) headers.set('cookie', `${SESSION_COOKIE}=${encodeURIComponent(token)}`);
  return headers;
}

export async function getBackendSession(token) {
  if (!token) return { user: null, status: 401 };
  try {
    const response = await backendRequest('/api/auth/me', { headers: sessionHeaders(token) });
    if (response.status === 401) return { user: null, status: 401 };
    if (response.ok) {
      const { user } = await response.json();
      if (user) return { user, status: 200 };
    }
  } catch {
    // Map connection failures to the same response as a backend outage.
  }
  return { user: null, status: 503 };
}
