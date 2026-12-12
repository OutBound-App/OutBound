import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';

/**
 * @author tianyi
 * @date 2026-12-11 11:54
 * @description Encrypt a secret with the salt; returns random:iv:tag:data in base64.
 */
export function encryptSecret(text, salt) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('Nothing to encrypt');
  if (typeof salt !== 'string' || !salt.trim()) throw new Error('A salt is required');

  const random = randomBytes(16);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', scryptSync(salt.trim(), random, 32), iv);
  const data = Buffer.concat([cipher.update(text.trim(), 'utf8'), cipher.final()]);
  return [random, iv, cipher.getAuthTag(), data].map(part => part.toString('base64')).join(':');
}

/**
 * @author tianyi
 * @date 2026-12-11 11:54
 * @description Decrypt a value made by encryptSecret; throws if the salt is wrong.
 */
export function decryptSecret(value, salt) {
  if (typeof value !== 'string' || value.split(':').length !== 4) throw new Error('Bad encrypted value');
  if (typeof salt !== 'string' || !salt.trim()) throw new Error('A salt is required');

  const [random, iv, tag, data] = value.split(':').map(part => Buffer.from(part, 'base64'));
  const decipher = createDecipheriv('aes-256-gcm', scryptSync(salt.trim(), random, 32), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}
