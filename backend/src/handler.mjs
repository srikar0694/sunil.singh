// One Lambda behind an API Gateway HTTP API.
//   POST   /auth/login  { password }                       -> { token }
//   POST   /uploads     { filename, contentType, category } -> { uploadUrl, key }   (auth)
//   PUT    /content     site.json body                      -> { ok }               (auth)
//   DELETE /media       { key }                             -> { ok }               (auth)
// Media is stored in S3 under media/ and served through CloudFront.

import { createHmac, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { CloudFrontClient, CreateInvalidationCommand } from '@aws-sdk/client-cloudfront';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const { BUCKET, DISTRIBUTION_ID, JWT_SECRET, ADMIN_PASSWORD_HASH, ALLOWED_ORIGIN = '*' } = process.env;
const TOKEN_TTL_SECONDS = 60 * 60 * 8;
const MAX_UPLOAD_BYTES = 1024 * 1024 * 1024;
const MAX_CONTENT_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = /^(image\/(jpeg|png|webp|avif|gif|heic|heif)|video\/(mp4|quicktime|webm))$/;

const s3 = new S3Client({});
const cloudfront = new CloudFrontClient({});

const json = (statusCode, body) => ({
  statusCode,
  headers: {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  },
  body: JSON.stringify(body),
});

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

// ---------- tokens (HS256 JWT, no dependencies) ----------
const b64url = (buf) => Buffer.from(buf).toString('base64url');

const sign = (payload) => {
  const head = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64url(JSON.stringify(payload));
  const sig = createHmac('sha256', JWT_SECRET).update(`${head}.${body}`).digest('base64url');
  return `${head}.${body}.${sig}`;
};

const verify = (token) => {
  const [head, body, sig] = String(token).split('.');
  if (!head || !body || !sig) return null;
  const expected = createHmac('sha256', JWT_SECRET).update(`${head}.${body}`).digest();
  const given = Buffer.from(sig, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const payload = JSON.parse(Buffer.from(body, 'base64url').toString());
  return payload.exp > Date.now() / 1000 ? payload : null;
};

const requireAuth = (event) => {
  const header = event.headers?.authorization || event.headers?.Authorization || '';
  if (!verify(header.replace(/^Bearer\s+/i, ''))) throw new HttpError(401, 'Not signed in');
};

// ---------- password (scrypt, format "salt:hash" in hex) ----------
const passwordMatches = (password) => {
  const [salt, hash] = String(ADMIN_PASSWORD_HASH).split(':');
  if (!salt || !hash) throw new HttpError(500, 'ADMIN_PASSWORD_HASH is not configured');
  const candidate = scryptSync(String(password), Buffer.from(salt, 'hex'), 64);
  const stored = Buffer.from(hash, 'hex');
  return stored.length === candidate.length && timingSafeEqual(stored, candidate);
};

// ---------- routes ----------
const login = async (body) => {
  // Small constant delay slows down guessing; API Gateway throttling does the rest.
  await new Promise((r) => setTimeout(r, 400));
  if (!passwordMatches(body.password)) throw new HttpError(401, 'Incorrect password');
  const now = Math.floor(Date.now() / 1000);
  return { token: sign({ sub: 'admin', iat: now, exp: now + TOKEN_TTL_SECONDS }) };
};

const safeSegment = (s, fallback) => String(s || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40) || fallback;

const createUpload = async (body) => {
  const { filename = '', contentType = '', size = 0, category } = body;
  if (!ALLOWED_TYPES.test(contentType)) throw new HttpError(400, `File type ${contentType || 'unknown'} is not allowed`);
  if (size > MAX_UPLOAD_BYTES) throw new HttpError(400, 'File is larger than 1 GB');
  const ext = (filename.match(/\.([a-z0-9]{2,5})$/i)?.[1] || contentType.split('/')[1]).toLowerCase();
  const key = `media/${safeSegment(category, 'misc')}/${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${ext}`;
  const uploadUrl = await getSignedUrl(
    s3,
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      ContentType: contentType,
      CacheControl: 'public, max-age=31536000, immutable',
    }),
    { expiresIn: 900 },
  );
  return { uploadUrl, key };
};

const validateContent = (body) => {
  if (!body || typeof body !== 'object') throw new HttpError(400, 'Invalid content');
  if (!body.profile || !Array.isArray(body.categories)) throw new HttpError(400, 'Content must have profile and categories');
  for (const c of body.categories) {
    if (!c.slug || !Array.isArray(c.items)) throw new HttpError(400, `Section "${c.title || '?'}" is malformed`);
  }
};

const saveContent = async (raw, body) => {
  if (raw.length > MAX_CONTENT_BYTES) throw new HttpError(413, 'Content is too large');
  validateContent(body);
  await s3.send(new PutObjectCommand({
    Bucket: BUCKET,
    Key: 'content/site.json',
    Body: JSON.stringify(body),
    ContentType: 'application/json',
    CacheControl: 'no-cache',
  }));
  // Keep a dated backup so an accidental publish can be rolled back from S3.
  await s3.send(new PutObjectCommand({
    Bucket: BUCKET,
    Key: `content/history/${new Date().toISOString()}.json`,
    Body: JSON.stringify(body),
    ContentType: 'application/json',
  }));
  if (DISTRIBUTION_ID) {
    await cloudfront.send(new CreateInvalidationCommand({
      DistributionId: DISTRIBUTION_ID,
      InvalidationBatch: { CallerReference: randomUUID(), Paths: { Quantity: 1, Items: ['/content/site.json'] } },
    }));
  }
  return { ok: true };
};

const deleteMedia = async ({ key }) => {
  if (typeof key !== 'string' || !key.startsWith('media/') || key.includes('..')) throw new HttpError(400, 'Invalid key');
  await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
  return { ok: true };
};

export const handler = async (event) => {
  const method = event.requestContext?.http?.method;
  const path = event.rawPath;
  const raw = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString() : event.body || '';

  try {
    let body = {};
    try { body = raw ? JSON.parse(raw) : {}; } catch { throw new HttpError(400, 'Body must be JSON'); }

    if (method === 'POST' && path === '/auth/login') return json(200, await login(body));

    requireAuth(event);
    if (method === 'POST' && path === '/uploads') return json(200, await createUpload(body));
    if (method === 'PUT' && path === '/content') return json(200, await saveContent(raw, body));
    if (method === 'DELETE' && path === '/media') return json(200, await deleteMedia(body));
    return json(404, { error: 'Not found' });
  } catch (err) {
    if (err instanceof HttpError) return json(err.status, { error: err.message });
    console.error(err);
    return json(500, { error: 'Something went wrong' });
  }
};
