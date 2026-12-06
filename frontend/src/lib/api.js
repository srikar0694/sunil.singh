import { seed } from './seed';

export const CDN_URL = (import.meta.env.VITE_CDN_URL || '').replace(/\/$/, '');
export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

// With no API configured the editor runs in demo mode: password "demo",
// uploads stay in the browser and publishing saves to localStorage.
export const DEMO = !API_URL;

const TOKEN_KEY = 'ss-admin-token';
const DEMO_CONTENT_KEY = 'ss-demo-content';

export const getToken = () => {
  try { return sessionStorage.getItem(TOKEN_KEY); } catch { return null; }
};
const setToken = (t) => {
  try { t ? sessionStorage.setItem(TOKEN_KEY, t) : sessionStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ }
};

const tokenExpired = (t) => {
  try {
    const { exp } = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return exp * 1000 < Date.now();
  } catch { return true; }
};

export const isLoggedIn = () => {
  const t = getToken();
  if (!t) return false;
  if (DEMO) return t === 'demo';
  if (tokenExpired(t)) { setToken(null); return false; }
  return true;
};

export const logout = () => setToken(null);

const authed = async (path, options = {}) => {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}`, ...options.headers },
  });
  if (res.status === 401) { setToken(null); throw new Error('Your session has expired. Please sign in again.'); }
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Request failed (${res.status})`);
  return res.json();
};

export const login = async (password) => {
  if (DEMO) {
    if (password !== 'demo') throw new Error('Demo mode: the password is "demo".');
    setToken('demo');
    return;
  }
  const res = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) throw new Error(res.status === 429 ? 'Too many attempts. Wait a minute and try again.' : 'Incorrect password.');
  const { token } = await res.json();
  setToken(token);
};

/** Public: loads the published site.json from CloudFront, falling back to the seed. */
export const loadContent = async () => {
  if (DEMO) {
    try {
      const saved = localStorage.getItem(DEMO_CONTENT_KEY);
      if (saved) return JSON.parse(saved);
    } catch { /* ignore */ }
    return seed;
  }
  try {
    const res = await fetch(`${CDN_URL}/content/site.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error();
    return await res.json();
  } catch {
    return seed;
  }
};

export const publishContent = async (content) => {
  const body = { ...content, updatedAt: new Date().toISOString() };
  if (DEMO) {
    // Blob URLs do not survive a reload, so demo publishes drop them.
    const persisted = JSON.parse(JSON.stringify(body, (k, v) => (typeof v === 'string' && v.startsWith('blob:') ? '' : v)));
    try { localStorage.setItem(DEMO_CONTENT_KEY, JSON.stringify(persisted)); } catch { /* ignore */ }
    return body;
  }
  await authed('/content', { method: 'PUT', body: JSON.stringify(body) });
  return body;
};

export const resetDemoContent = () => {
  try { localStorage.removeItem(DEMO_CONTENT_KEY); } catch { /* ignore */ }
};

/** Uploads one file straight to S3 with a presigned URL; resolves to its CloudFront URL. */
export const uploadFile = async (file, category, onProgress) => {
  if (DEMO) {
    for (let p = 0; p <= 100; p += 25) { onProgress?.(p); await new Promise((r) => setTimeout(r, 60)); }
    return { url: URL.createObjectURL(file), key: '' };
  }
  const { uploadUrl, key } = await authed('/uploads', {
    method: 'POST',
    body: JSON.stringify({ filename: file.name, contentType: file.type, size: file.size, category }),
  });
  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl);
    xhr.setRequestHeader('Content-Type', file.type);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error('Upload failed — check your connection.'));
    xhr.send(file);
  });
  return { url: `${CDN_URL}/${key}`, key };
};

export const deleteMedia = async (key) => {
  if (DEMO || !key) return;
  await authed('/media', { method: 'DELETE', body: JSON.stringify({ key }) });
};
