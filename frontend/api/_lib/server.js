// Shared helpers for the Vercel Functions in /api. Files under api/_lib are not routes.
// Storage is a Cloudflare R2 bucket, reached through its S3-compatible API.
import { createHmac, scryptSync, timingSafeEqual } from 'node:crypto';
import { AwsClient } from 'aws4fetch';

const env = (name, fallback) => {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') throw new HttpError(500, `${name} is not configured on the server`);
  return value;
};

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

/** Wraps a route: allowed methods, JSON errors, no caching. */
export const route = (methods, fn) => async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (!methods.includes(req.method)) throw new HttpError(405, 'Method not allowed');
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    res.status(200).json(await fn(body, req));
  } catch (err) {
    if (err instanceof SyntaxError) return res.status(400).json({ error: 'Body must be JSON' });
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  }
};

// ---------- tokens (HS256 JWT, no dependencies) ----------
export const TOKEN_TTL_SECONDS = 60 * 60 * 8;
const b64url = (buf) => Buffer.from(buf).toString('base64url');
const hmac = (data) => createHmac('sha256', env('JWT_SECRET')).update(data);

export const signToken = (payload) => {
  const head = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64url(JSON.stringify(payload));
  return `${head}.${body}.${hmac(`${head}.${body}`).digest('base64url')}`;
};

const verifyToken = (token) => {
  const [head, body, sig] = String(token).split('.');
  if (!head || !body || !sig) return null;
  const expected = hmac(`${head}.${body}`).digest();
  const given = Buffer.from(sig, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const payload = JSON.parse(Buffer.from(body, 'base64url').toString());
  return payload.exp > Date.now() / 1000 ? payload : null;
};

export const requireAuth = (req) => {
  const header = req.headers.authorization || '';
  if (!verifyToken(header.replace(/^Bearer\s+/i, ''))) throw new HttpError(401, 'Not signed in');
};

// ---------- credentials ----------
const sameText = (a, b) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export const adminUsername = () => env('ADMIN_USERNAME', 'admin');

export const usernameMatches = (username) =>
  sameText(String(username || '').trim().toLowerCase(), adminUsername().trim().toLowerCase());

/** ADMIN_PASSWORD_HASH is "salt:hash" in hex, made by scripts/hash-password.mjs. */
export const passwordMatches = (password) => {
  const [salt, hash] = env('ADMIN_PASSWORD_HASH').split(':');
  if (!salt || !hash) throw new HttpError(500, 'ADMIN_PASSWORD_HASH is not in salt:hash form');
  const candidate = scryptSync(String(password || ''), Buffer.from(salt, 'hex'), 64);
  const stored = Buffer.from(hash, 'hex');
  return stored.length === candidate.length && timingSafeEqual(stored, candidate);
};

// ---------- R2 ----------
let client;
const r2 = () => {
  client ??= new AwsClient({
    accessKeyId: env('R2_ACCESS_KEY_ID'),
    secretAccessKey: env('R2_SECRET_ACCESS_KEY'),
    service: 's3',
    region: 'auto',
  });
  return client;
};

const objectUrl = (key) =>
  `https://${env('R2_ACCOUNT_ID')}.r2.cloudflarestorage.com/${env('R2_BUCKET')}/${key.split('/').map(encodeURIComponent).join('/')}`;

/** A URL the browser can PUT one file to, valid for 15 minutes. */
export const presignPut = async (key) => {
  const url = new URL(objectUrl(key));
  url.searchParams.set('X-Amz-Expires', '900');
  const signed = await r2().sign(new Request(url, { method: 'PUT' }), { aws: { signQuery: true } });
  return signed.url;
};

export const putObject = async (key, body, contentType, cacheControl) => {
  const res = await r2().fetch(objectUrl(key), {
    method: 'PUT',
    body,
    headers: { 'Content-Type': contentType, 'Cache-Control': cacheControl },
  });
  if (!res.ok) throw new Error(`R2 PUT ${key} failed: ${res.status} ${await res.text()}`);
};

export const deleteObject = async (key) => {
  const res = await r2().fetch(objectUrl(key), { method: 'DELETE' });
  if (!res.ok && res.status !== 404) throw new Error(`R2 DELETE ${key} failed: ${res.status}`);
};
