import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { openStore } from '../../apps/server/src/feedback/store.ts';
import { parseFeedback, type FeedbackMsg } from '../../packages/shared/src/index.ts';

const folder = mkdtempSync(join(tmpdir(), 'pole-')), s = openStore(folder);
afterAll(() => { s.close(); rmSync(folder, { recursive: true }); });
const msg = (text: string): FeedbackMsg => parseFeedback({ kind: 'mode', text, name: 'Zed', context: { x: 1.4, fps: 30 } })!;

describe('what a player sends', () => {
  it('is cleaned and limited', () => {
    expect(msg('  a football\u0000 mode\n\n\n\nplease ')).toMatchObject({ kind: 'mode', text: 'a football mode\n\nplease', name: 'Zed', context: { x: 1, z: 0, fps: 30, device: '' } });
    for (const m of [null, 'x', {}, { kind: 'mode' }, { kind: 'admin', text: 'long enough' }, { kind: 'bug', text: '    a   ' }, { kind: 'bug', text: 'x'.repeat(601) }, { kind: 'bug', text: { length: 9 } }]) expect(parseFeedback(m)).toBeNull();
  });
});

describe('the list', () => {
  it('keeps text as text, whatever is in it', () => {
    const id = s.add(msg("'); DROP TABLE feedback; --"));
    expect(s.get(id)).toMatchObject({ text: "'); DROP TABLE feedback; --", status: 'new', same: 0 });
  });
  it('lets the agent build only what the owner approved', () => {
    const id = s.add(msg('a chess table'));
    expect(s.change(id, { status: 'approved' }, 'agent')).toMatch(/owner/);
    expect(s.change(id, { status: 'building' }, 'agent')).toMatch(/owner/);
    expect(s.change(id, { priority: 3 }, 'agent')).toMatch(/owner/);
    const other = s.add({ kind: 'bug', text: 'Already repaired', name: 'Ali', context: s.get(id)!.context });
    expect(s.change(other, { status: 'done' }, 'agent', true)).toBeNull();
    expect(s.history(other)[0]).toMatchObject({ who: 'agent', change: 'status: new -> done (allowed by the owner)' });
    expect(s.change(id, { feasible: 'easy', plan: 'One table, two seats.' }, 'agent')).toBeNull();
    expect(s.change(id, { status: 'approved', priority: 2 }, 'owner')).toBeNull();
    expect(s.change(id, { status: 'building' }, 'agent')).toBeNull();
    expect(s.change(id, { status: 'done' }, 'agent')).toBeNull();
    expect(s.get(id)).toMatchObject({ status: 'done', priority: 2, feasible: 'easy', plan: 'One table, two seats.' });
    expect(s.history(id).map(h => h.who)).toEqual(['agent', 'owner', 'agent', 'agent']);
  });
  it('counts who asked for the same thing', () => {
    const a = s.add(msg('a swimming pool')), b = s.add(msg('swimming!'));
    expect(s.change(b, { status: 'duplicate' }, 'agent')).toMatch(/number/);
    expect(s.change(b, { status: 'duplicate', duplicate_of: b }, 'agent')).toMatch(/number/);
    expect(s.change(b, { status: 'duplicate', duplicate_of: a }, 'agent')).toBeNull();
    expect(s.get(a)!.same).toBe(1);
  });
  it('refuses a wrong status or priority', () => {
    const id = s.add(msg('a bigger map'));
    expect(s.change(id, { status: 'free' as any }, 'owner')).toBeTruthy(); // any: wrong on purpose
    expect(s.change(id, { priority: 9 }, 'owner')).toBeTruthy();
    expect(s.get(id)).toMatchObject({ status: 'new', priority: 0 });
  });
});
