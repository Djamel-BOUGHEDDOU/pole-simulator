import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import doors from '../../packages/map/data/doors.json';

/** The rules of CONTRIBUTING.md that a machine can check. */
const files = (dir: string): string[] => readdirSync(dir).filter(n => n != 'node_modules').flatMap(n => { const p = join(dir, n); return statSync(p).isDirectory() ? files(p) : [p.replaceAll('\\', '/')]; });
const code = (dir: string) => files(dir).filter(f => /\.(ts|js)$/.test(f)).map(f => ({ f, t: readFileSync(f, 'utf8') }));
const imports = (t: string) => [...t.matchAll(/(?:from\s+|import\s*\(?\s*)['"]([^'"]+)['"]/g)].map(m => m[1]);

describe('structure', () => {
  it('packages/shared runs everywhere: no libraries, no browser, no clock, no chance', () => {
    for (const { f, t } of code('packages/shared/src')) {
      expect(imports(t).filter(i => !i.startsWith('.')), f).toEqual([]);
      const bare = t.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
      expect(bare, f).not.toMatch(/Date\.now|Math\.random|\bdocument\.|\bwindow\.|\bprocess\./);
    }
  });
  it('game and server never import each other', () => {
    for (const { f, t } of code('apps/client/src')) expect(imports(t).filter(i => /apps\/server|\.\.\/server|@pole\/server|^@colyseus\/core|^node:/.test(i)), f).toEqual([]);
    for (const { f, t } of code('apps/server/src')) expect(imports(t).filter(i => /apps\/client|\.\.\/client|@pole\/client|^three$/.test(i)), f).toEqual([]);
  });
  it('the lessons, with their answers, are never sent to a phone', () => {
    for (const { f, t } of [...code('apps/client/src'), ...code('places')]) expect(imports(t).filter(i => /lessons/.test(i)), f).toEqual([]);
    expect(readFileSync('packages/content/src/index.ts', 'utf8')).not.toMatch(/lessons/);
  });
  it('a building only uses its own folder and what is shared', () => {
    for (const { f, t } of code('places')) for (const i of imports(t)) expect(i.startsWith('./') || i.startsWith('../_shared/') || i.startsWith('@pole/content'), `${f} imports ${i}`).toBe(true);
  });
  it('every door belongs to exactly one building, and has a front', () => {
    const of = new Map<string, string>();
    for (const c of readdirSync('places', { withFileTypes: true }).filter(d => d.isDirectory())) for (const p of readdirSync(`places/${c.name}`)) {
      if (p.startsWith('_')) continue;
      const dir = `places/${c.name}/${p}`;
      if (existsSync(`${dir}/restaurant.json`)) { expect(readdirSync(dir), `${dir}: a restaurant is only its restaurant.json`).toEqual(['restaurant.json']); continue; }
      const j = JSON.parse(readFileSync(`${dir}/place.json`, 'utf8'));
      expect(typeof j.name, dir).toBe('string');
      expect(Array.isArray(j.builders), dir).toBe(true);
      if (existsSync(`${dir}/inside.js`) || existsSync(`${dir}/inside.ts`)) expect(j.room, `${dir}: inside.js needs a "room" in place.json`).toBeTruthy();
      if (existsSync(`${dir}/near.js`) || existsSync(`${dir}/near.ts`)) expect(j.doors.length || j.at, `${dir}: near.js needs a door or "at" in place.json`).toBeTruthy();
      for (const k of j.doors) { expect(of.get(k), `door ${k} is in two buildings`).toBeUndefined(); of.set(k, dir); expect(existsSync(`${dir}/door.js`) || existsSync(`${dir}/door.ts`), `${dir} has no front`).toBe(true); }
    }
    expect([...of.keys()].sort()).toEqual(doors.map(d => d.key).sort());
  });
  it('textures say where they come from and stay small', () => {
    for (const f of files('assets/textures')) {
      if (/\.(webp|png|jpg)$/.test(f)) { expect(statSync(f).size, f).toBeLessThan(400e3); expect(existsSync(f.replace(/[^/]+$/, 'meta.json')), f).toBe(true); }
      if (f.endsWith('meta.json')) expect(JSON.parse(readFileSync(f, 'utf8')), f).toMatchObject({ shows: expect.any(String), metres: expect.any(Number), author: expect.any(String) });
    }
  });
});
