import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { defineConfig, type Plugin } from 'vite';

/** Leaves file.js.br and file.js.gz next to file.js. The server sends whichever the phone understands. */
const squeeze: Plugin = {
  name: 'squeeze', apply: 'build',
  writeBundle({ dir }) {
    for (const f of readdirSync(dir + '/assets')) if (/\.(js|css)$/.test(f)) {
      const p = `${dir}/assets/${f}`, b = readFileSync(p);
      writeFileSync(p + '.br', brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }));
      writeFileSync(p + '.gz', gzipSync(b, { level: 9 }));
    }
  },
};

// target: phones from about 2020. The map is big on purpose, so no size warning below 1.5 MB.
export default defineConfig({ plugins: [squeeze], build: { target: 'es2020', chunkSizeWarningLimit: 1500, assetsInlineLimit: 0 }, json: { stringify: true } });
