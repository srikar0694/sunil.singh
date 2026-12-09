// PUT /api/content <site.json> -> { ok }
import { HttpError, putObject, requireAuth, route } from './_lib/server.js';

const MAX_CONTENT_BYTES = 2 * 1024 * 1024;

const validate = (body) => {
  if (!body || typeof body !== 'object') throw new HttpError(400, 'Invalid content');
  if (!body.profile || !Array.isArray(body.categories)) throw new HttpError(400, 'Content must have profile and categories');
  for (const c of body.categories) {
    if (!c.slug || !Array.isArray(c.items)) throw new HttpError(400, `Section "${c.title || '?'}" is malformed`);
  }
};

export default route(['PUT'], async (body, req) => {
  requireAuth(req);
  validate(body);
  const json = JSON.stringify(body);
  if (Buffer.byteLength(json) > MAX_CONTENT_BYTES) throw new HttpError(413, 'Content is too large');
  await putObject('content/site.json', json, 'application/json', 'no-cache');
  // A dated backup, so an accidental publish can be rolled back from the R2 dashboard.
  await putObject(`content/history/${new Date().toISOString()}.json`, json, 'application/json', 'no-cache');
  return { ok: true };
});
