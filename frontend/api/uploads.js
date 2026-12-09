// POST /api/uploads { filename, contentType, size, category } -> { uploadUrl, key }
// The browser then PUTs the file straight to R2, so large videos never pass through Vercel.
import { randomUUID } from 'node:crypto';
import { HttpError, presignPut, requireAuth, route } from './_lib/server.js';

const MAX_UPLOAD_BYTES = 300 * 1024 * 1024;
const ALLOWED_TYPES = /^(image\/(jpeg|png|webp|avif|gif|heic|heif)|video\/(mp4|quicktime|webm))$/;
const safeSegment = (s, fallback) => String(s || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40) || fallback;

export default route(['POST'], async ({ filename = '', contentType = '', size = 0, category }, req) => {
  requireAuth(req);
  if (!ALLOWED_TYPES.test(contentType)) throw new HttpError(400, `File type ${contentType || 'unknown'} is not allowed`);
  if (size > MAX_UPLOAD_BYTES) throw new HttpError(400, 'File is larger than 300 MB. Put long videos on YouTube and add the link instead.');
  const ext = (filename.match(/\.([a-z0-9]{2,5})$/i)?.[1] || contentType.split('/')[1]).toLowerCase();
  const key = `media/${safeSegment(category, 'misc')}/${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${ext}`;
  return { uploadUrl: await presignPut(key), key };
});
