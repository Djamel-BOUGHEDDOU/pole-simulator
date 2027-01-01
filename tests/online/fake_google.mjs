// A pretend Google for the tests: its keys at /keys, and a signed answer at /sign?sub=1&nonce=...&aud=...
import { generateKeyPairSync, sign } from 'node:crypto';
import { createServer } from 'node:http';
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 }), b = o => Buffer.from(JSON.stringify(o)).toString('base64url');
createServer((q, s) => {
  const u = new URL(q.url, 'http://x'), t = Math.floor(Date.now() / 1000), p = k => u.searchParams.get(k);
  if (u.pathname == '/keys') return s.end(JSON.stringify({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256' }] }));
  const m = `${b({ alg: 'RS256', kid: 'k1' })}.${b({ iss: 'https://accounts.google.com', aud: p('aud'), sub: p('sub'), iat: t, exp: t + 3600, nonce: p('nonce') })}`;
  s.setHeader('Access-Control-Allow-Origin', '*');
  s.end(`${m}.${sign('RSA-SHA256', Buffer.from(m), privateKey).toString('base64url')}`);
}).listen(Number(process.argv[2]), '127.0.0.1');
