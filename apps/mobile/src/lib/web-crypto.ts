import { CryptoDigestAlgorithm, digest, getRandomValues } from 'expo-crypto';

/**
 * supabase-js makes the PKCE verifier and challenge of the sign-in link with WebCrypto
 * (crypto.getRandomValues and crypto.subtle.digest). Hermes has neither, so without this it falls back
 * to Math.random and a "plain" challenge. This lends it expo-crypto's, only where they are missing
 * (browsers already have them). Import it before creating the Supabase client.
 */
const ALGORITHMS: Record<string, CryptoDigestAlgorithm> = {
  'SHA-1': CryptoDigestAlgorithm.SHA1,
  'SHA-256': CryptoDigestAlgorithm.SHA256,
  'SHA-384': CryptoDigestAlgorithm.SHA384,
  'SHA-512': CryptoDigestAlgorithm.SHA512,
};

type Data = Parameters<typeof digest>[1];
type WebCrypto = {
  getRandomValues?: unknown;
  subtle?: { digest?: (algorithm: string | { name: string }, data: Data) => Promise<ArrayBuffer> };
};

const scope = globalThis as { crypto?: WebCrypto };

try {
  scope.crypto ??= {};
  const crypto = scope.crypto;
  if (typeof crypto.getRandomValues !== 'function') crypto.getRandomValues = getRandomValues;
  if (typeof crypto.subtle?.digest !== 'function') {
    crypto.subtle = {
      digest: (algorithm, data) => {
        const name = (typeof algorithm === 'string' ? algorithm : algorithm.name).toUpperCase();
        const known = ALGORITHMS[name];
        return known ? digest(known, data) : Promise.reject(new Error(`Unsupported digest: ${name}`));
      },
    };
  }
} catch (e) {
  console.warn('[web-crypto] could not install', e);
}
