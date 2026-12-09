// Usage: node scripts/hash-password.mjs "your-password"
// Prints salt:hash for the ADMIN_PASSWORD_HASH environment variable on Vercel.
import { randomBytes, scryptSync } from 'node:crypto';

const password = process.argv[2];
if (!password || password.length < 10) {
  console.error('Pass a password of at least 10 characters: node scripts/hash-password.mjs "..."');
  process.exit(1);
}
const salt = randomBytes(16);
console.log(`${salt.toString('hex')}:${scryptSync(password, salt, 64).toString('hex')}`);
