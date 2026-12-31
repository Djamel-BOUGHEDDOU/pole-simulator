import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { createServer } from 'node:tls';
import { fileURLToPath } from 'node:url';
import { generate } from 'selfsigned';

const DIR = fileURLToPath(new URL('../../../.cert/', import.meta.url)); // not in Git
const YEAR = 365 * 864e5;

/** Phones only give the microphone to https pages. This certificate is made here, so the phone shows a warning once. */
async function certificate(addresses: string[]): Promise<{ key: string; cert: string }> {
  const file = DIR + 'local.json', wanted = addresses.join();
  if (existsSync(file)) {
    const c = JSON.parse(readFileSync(file, 'utf8'));
    if (c.for == wanted && c.until > Date.now()) return c;
  }
  const p = await generate([{ name: 'commonName', value: 'Pole Simulator at home' }], {
    keySize: 2048, algorithm: 'sha256', notAfterDate: new Date(Date.now() + YEAR),
    extensions: [{ name: 'basicConstraints', cA: false }, { name: 'subjectAltName', altNames: [{ type: 2, value: 'localhost' }, ...['127.0.0.1', ...addresses].map(ip => ({ type: 7 as const, ip }))] }],
  });
  mkdirSync(DIR, { recursive: true });
  const c = { for: wanted, until: Date.now() + YEAR - 864e5, key: p.private, cert: p.cert };
  writeFileSync(file, JSON.stringify(c), { mode: 0o600 });
  return c;
}

/** The ports of connections that came through the https door: they look local, but are not. */
export const relayed = new Set<number>();

/** An https door in front of the game: takes the encryption off and passes everything on, websockets included. */
export async function openSecureDoor(port: number, to: number, addresses: string[]) {
  const { key, cert } = await certificate(addresses);
  const door = createServer({ key, cert, ALPNProtocols: ['http/1.1'] }, outside => {
    const inside = connect(to, '127.0.0.1');
    let mine = 0;
    inside.on('connect', () => { mine = inside.localPort!; relayed.add(mine); outside.pipe(inside).pipe(outside); }); // known before the first byte goes in
    const end = () => { outside.destroy(); inside.destroy(); };
    inside.on('close', () => { relayed.delete(mine); end(); }).on('error', end);
    outside.on('close', end).on('error', end);
    outside.setNoDelay(true);
    inside.setNoDelay(true);
  });
  door.on('tlsClientError', () => { /* the phone has not accepted the certificate yet */ });
  await new Promise<void>((ok, no) => { door.once('error', no); door.listen(port, ok); });
}
