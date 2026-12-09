// POST /api/auth/login { username, password } -> { token }
import { HttpError, TOKEN_TTL_SECONDS, adminUsername, passwordMatches, route, signToken, usernameMatches } from '../_lib/server.js';

export default route(['POST'], async ({ username, password }) => {
  // A small fixed delay slows down guessing.
  await new Promise((r) => setTimeout(r, 400));
  // Check both every time and give one message, so a wrong username is not revealed.
  const userOk = usernameMatches(username);
  const passOk = passwordMatches(password);
  if (!userOk || !passOk) throw new HttpError(401, 'Incorrect username or password');
  const now = Math.floor(Date.now() / 1000);
  return { token: signToken({ sub: adminUsername(), iat: now, exp: now + TOKEN_TTL_SECONDS }) };
});
