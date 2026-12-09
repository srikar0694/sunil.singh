// DELETE /api/media { key } -> { ok }
import { HttpError, deleteObject, requireAuth, route } from './_lib/server.js';

export default route(['DELETE'], async ({ key }, req) => {
  requireAuth(req);
  if (typeof key !== 'string' || !key.startsWith('media/') || key.includes('..')) throw new HttpError(400, 'Invalid key');
  await deleteObject(key);
  return { ok: true };
});
