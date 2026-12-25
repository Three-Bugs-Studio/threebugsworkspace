import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'crypto';
import { env } from './env';

// From JWT_SECRET, so a new JWT_SECRET means that Slack and the project connections must be entered again.
const key = Buffer.from(hkdfSync('sha256', env.JWT_SECRET, '', 'stored secrets', 32));

/** For secrets of other services, so that a copy of the database alone does not give them away. */
export function encrypt(text: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const content = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), content]).toString('base64');
}

export function decrypt(stored: string): string {
  const data = Buffer.from(stored, 'base64');
  const decipher = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12), { authTagLength: 16 });
  decipher.setAuthTag(data.subarray(12, 28));
  return decipher.update(data.subarray(28), undefined, 'utf8') + decipher.final('utf8');
}
