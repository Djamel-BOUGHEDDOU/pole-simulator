import { createPublicKey, verify, type webcrypto } from 'node:crypto';

const KEYS = process.env.TEST_GOOGLE_KEYS || 'https://www.googleapis.com/oauth2/v3/certs', FRESH = 3600e3, WAIT = 5000, LATE = 60;
const FROM = ['https://accounts.google.com', 'accounts.google.com'];
type Key = webcrypto.JsonWebKey & { kid?: string };

/** Google's public keys, asked again every hour, or when a new one appears. */
export function googleKeys(url = KEYS) {
  let keys: Key[] = [], at = 0;
  return async (kid: string): Promise<Key | undefined> => {
    const age = Date.now() - at;
    if (age > FRESH || (age > 60e3 && !keys.some(k => k.kid == kid))) {
      const r = await fetch(url, { signal: AbortSignal.timeout(WAIT) });
      if (!r.ok) throw new Error(`Google keys: ${r.status}`);
      keys = ((await r.json()) as { keys: Key[] }).keys; at = Date.now();
    }
    return keys.find(k => k.kid == kid);
  };
}

/** Checks what Google signed: the signature, for this game, still valid, and asked for by us a moment ago. Returns the number of the person, or null. */
export async function readCredential(jwt: unknown, client: string, nonce: (n: unknown) => boolean, key: (kid: string) => Promise<Key | undefined>, now = Date.now()): Promise<string | null> {
  if (typeof jwt != 'string' || jwt.length > 4096) return null;
  const [h, b, s, more] = jwt.split('.');
  if (!h || !b || !s || more !== undefined) return null;
  let head: any, body: any; // any: text from outside, checked below
  try { [head, body] = [h, b].map(p => JSON.parse(Buffer.from(p, 'base64url').toString())); } catch { return null; }
  if (head?.alg != 'RS256' || typeof head.kid != 'string') return null;
  const k = await key(head.kid);
  if (!k || !verify('RSA-SHA256', Buffer.from(`${h}.${b}`), createPublicKey({ key: k, format: 'jwk' }), Buffer.from(s, 'base64url'))) return null;
  const t = now / 1000;
  if (!FROM.includes(body?.iss) || body.aud !== client || !(body.exp > t - LATE) || !(body.iat < t + LATE) || typeof body.sub != 'string' || !/^\d{1,255}$/.test(body.sub) || !nonce(body.nonce)) return null;
  return body.sub;
}
