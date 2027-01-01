import { createHash } from 'node:crypto';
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

/** The installed app: a name for this build in the page and in version.json, and sw.js with the list of its files. Same code, same name. */
let build = '';
const app: Plugin = {
  name: 'app', apply: 'build',
  transformIndexHtml: { order: 'post', handler(html, { bundle }) {
    build = createHash('sha256').update(html).update(Object.keys(bundle ?? {}).sort().join()).update(readFileSync(new URL('./src/app/sw.js', import.meta.url))).digest('hex').slice(0, 12);
    return html.replace('</title>', `</title>\n<meta name="build" content="${build}">`);
  } },
  writeBundle({ dir }) {
    const all = readdirSync(dir + '/assets').filter(f => !/\.(br|gz)$/.test(f)).map(f => '/assets/' + f);
    const sw = readFileSync(new URL('./src/app/sw.js', import.meta.url), 'utf8');
    writeFileSync(dir + '/sw.js', sw.replace('__BUILD__', build).replace('__FILES__', JSON.stringify(all)));
    writeFileSync(dir + '/version.json', JSON.stringify({ build }));
  },
};

// target: phones from about 2020. The map is big on purpose, so no size warning below 1.5 MB.
export default defineConfig({ plugins: [squeeze, app], build: { target: 'es2020', chunkSizeWarningLimit: 1500, assetsInlineLimit: 0 }, json: { stringify: true } });
