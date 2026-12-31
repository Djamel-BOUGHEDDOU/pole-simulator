import { describe, expect, it } from 'vitest';
import { CIRCLE, HEAR, MAX_VOICES, UNHEAR, hearing, loudness, parseVoice } from '../../packages/shared/src/index.ts';

const at = (id: number, x: number) => ({ id, x, z: 0 });

describe('who hears whom', () => {
  it('connects at 100 m, lets go at 110 m, and is the same both ways', () => {
    let m = hearing([at(1, 0), at(2, HEAR + 0.1)], new Map());
    expect(m.get(1)!.size).toBe(0);
    m = hearing([at(1, 0), at(2, HEAR - 0.1)], m);
    expect([m.get(1)!.has(2), m.get(2)!.has(1)]).toEqual([true, true]);
    m = hearing([at(1, 0), at(2, UNHEAR - 0.1)], m);
    expect(m.get(1)!.has(2)).toBe(true);
    m = hearing([at(1, 0), at(2, UNHEAR + 0.1)], m);
    expect(m.get(2)!.size).toBe(0);
  });
  it('keeps the nearest voices in a crowd', () => {
    const m = hearing(Array.from({ length: 15 }, (_, i) => at(i + 1, i * 0.5)), new Map());
    for (const s of m.values()) expect(s.size).toBeLessThanOrEqual(MAX_VOICES);
    expect(m.get(1)!.has(2)).toBe(true);
    for (const [a, s] of m) for (const b of s) expect(m.get(b)!.has(a)).toBe(true);
  });
  it('forgets who left', () => {
    const m = hearing([at(1, 0), at(2, 1)], new Map());
    expect(hearing([at(1, 0)], m).get(1)!.size).toBe(0);
  });
  it('fades with distance', () => {
    expect(loudness(0)).toBe(1);
    expect(loudness(UNHEAR)).toBe(0);
    expect(loudness(8)).toBeGreaterThan(loudness(15));
  });
  it('is clear across the Loup-Garou circle', () => {
    expect(CIRCLE.r * 2).toBeLessThan(HEAR);
    expect(loudness(CIRCLE.r * 2)).toBeGreaterThan(0.6);
  });
});

describe('voice messages from a phone', () => {
  it('lets the right ones through', () => {
    for (const m of [['on', 1], ['on', 0], ['report', 4], ['sig', 3, { type: 'offer', sdp: 'v=0' }], ['sig', 3, { ice: 'candidate:1', mid: '0' }]]) expect(parseVoice(m)).toEqual(m);
  });
  it('stops everything else', () => {
    for (const m of [null, 'on', ['on', 2], ['on'], ['report', -1], ['report', '1'], ['sig', 3], ['sig', 3, null], ['sig', 0, { ice: 'a', mid: '0' }], ['sig', 3, { type: 'rollback', sdp: '' }], ['sig', 3, { type: 'offer', sdp: 'x'.repeat(12000) }], ['sig', 3, { ice: 'x'.repeat(1000), mid: '0' }]]) expect(parseVoice(m)).toBeNull();
    expect(parseVoice(['sig', 3, { ice: 'a', mid: '0', more: 1 }])).toEqual(['sig', 3, { ice: 'a', mid: '0' }]);
  });
});
