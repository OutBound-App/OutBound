import 'dotenv/config';
import { decryptSecret } from './keyCrypto.js';

export const mongoConfig = {
  serverUrl: process.env.MONGO_URI || 'mongodb://localhost:27017/?replicaSet=rs0',
  database: 'outbound'
};

// Encrypted with the salt in config/secret.js (not in git).
const encryptedMapsKey = '+hE3PT4EuFrSSoWMV6jpLA==:ya3PFRw4Sfp/rWUD:QfiR1bKcyEyIvv2gs81Ylg==:MlZ1sCZVxWsU55r5YPRIE30EPgyQJHv6y4/L9L84Gxnhuksmhv3p';

/**
 * @author tianyi
 * @date 2026-12-11 11:54
 * @description Decrypt the Google Maps key; empty if the salt file is missing or wrong.
 */
const loadMapsKey = async () => {
  try {
    const { keySalt } = await import('./secret.js');
    return decryptSecret(encryptedMapsKey, keySalt);
  } catch (e) {
    console.warn('Google Maps is off: ' + e.message);
    return '';
  }
};

export const googleMapsKey = await loadMapsKey();
