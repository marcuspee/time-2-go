import { describe, expect, it } from 'vitest';
import type { ChecklistItem, Contraction, Settings } from '../types';
import { stats, rows } from './contractions';
import { sustainNeeded, timeToGo } from './timeToGo';
import { fetchEta } from './eta';
import { summaryText, toCsv } from './export';
import { freeGroupName, groupsOf, moveGroup, moveItem, renameGroup, renameItem } from './checklist';

const MIN = 60_000;
const T0 = new Date(2026, 0, 1, 12, 0, 0).getTime();
const S: Settings = {
  intervalMin: 5, durationSec: 60, sustainMin: 60, bufferMin: 0,
  hospital: null, tomtomKey: '', keepAwake: false,
};

/** `n` contractions, `gapMin` apart, each `durSec` long, the first starting at T0. */
function series(n: number, gapMin: number, durSec: number, from = T0): Contraction[] {
  return Array.from({ length: n }, (_, i) => {
    const start = from + i * gapMin * MIN;
    return { id: String(start), start, end: start + durSec * 1000 };
  });
}
const lastStart = (cs: Contraction[]) => cs[cs.length - 1].start;

describe('stats', () => {
  it('is empty with no contractions', () => {
    const s = stats([], T0);
    expect(s.count).toBe(0);
    expect(s.nextAt).toBeNull();
    expect(s.confidence).toBe('none');
  });

  it('computes averages, time since last and prediction', () => {
    const cs = series(6, 4, 50);
    const now = lastStart(cs) + 2 * MIN;
    const s = stats(cs, now);
    expect(s.avgInterval).toBe(4 * MIN);
    expect(s.avgDuration).toBe(50_000);
    expect(s.lastDuration).toBe(50_000);
    expect(s.sinceLastStart).toBe(2 * MIN);
    expect(s.sinceLastEnd).toBe(2 * MIN - 50_000);
    expect(s.nextAt).toBe(lastStart(cs) + 4 * MIN);
    expect(s.confidence).toBe('ok');
  });

  it('sorts out-of-order entries and flags low confidence', () => {
    const cs = series(2, 7, 40).reverse();
    expect(rows(cs)[1].interval).toBe(7 * MIN);
    expect(stats(cs, T0 + 10 * MIN).confidence).toBe('low');
  });

  it('ignores a long break when averaging', () => {
    const cs = [...series(3, 10, 40), ...series(3, 5, 40, T0 + 300 * MIN)];
    expect(stats(cs, lastStart(cs)).avgInterval).toBe((10 * 2 + 5 * 2) / 4 * MIN);
  });

  it('detects contractions getting closer', () => {
    const cs = [...series(4, 10, 40), ...series(4, 4, 40, T0 + 34 * MIN)];
    expect(stats(cs, lastStart(cs)).trend).toBe('closer');
  });
});

describe('timeToGo', () => {
  it('is zero with nothing recorded', () => {
    expect(timeToGo([], T0, S).percent).toBe(0);
  });

  it('says go once 5-1-1 has held for an hour', () => {
    const cs = series(13, 5, 60); // spans exactly 60 min
    const r = timeToGo(cs, lastStart(cs) + MIN, S);
    expect(r.go).toBe(true);
    expect(r.percent).toBe(100);
  });

  it('is not go just before the hour, and never shows 100', () => {
    const cs = series(12, 5, 60); // spans 55 min
    const r = timeToGo(cs, lastStart(cs) + MIN, S);
    expect(r.go).toBe(false);
    expect(r.percent).toBeLessThan(100);
    expect(r.percent).toBeGreaterThan(90);
  });

  it('stays low when contractions are far apart and short', () => {
    const cs = series(6, 15, 30);
    const r = timeToGo(cs, lastStart(cs) + MIN, S);
    expect(r.go).toBe(false);
    expect(r.percent).toBeLessThan(40);
  });

  it('does not say go when close together but too short', () => {
    const cs = series(13, 5, 30);
    const r = timeToGo(cs, lastStart(cs) + MIN, S);
    expect(r.go).toBe(false);
    expect(r.sustain).toBe(0);
  });

  it('respects a custom 3-1-1 rule', () => {
    const cs = series(13, 5, 60);
    const r = timeToGo(cs, lastStart(cs) + MIN, { ...S, intervalMin: 3 });
    expect(r.go).toBe(false);
  });

  it('fills sooner with a long drive or a buffer', () => {
    expect(sustainNeeded(S, 10)).toBe(60);
    expect(sustainNeeded(S, 45)).toBe(30);
    expect(sustainNeeded({ ...S, bufferMin: 10 }, 45)).toBe(20);
    expect(sustainNeeded({ ...S, bufferMin: 60 }, 90)).toBe(15);
    const cs = series(7, 5, 60); // spans 30 min
    const now = lastStart(cs) + MIN;
    expect(timeToGo(cs, now, S, 10).go).toBe(false);
    expect(timeToGo(cs, now, S, 45).go).toBe(true);
  });

  it('decays if contractions stop', () => {
    const cs = series(13, 5, 60);
    const r = timeToGo(cs, lastStart(cs) + 40 * MIN, S);
    expect(r.go).toBe(false);
    expect(r.percent).toBeLessThan(50);
  });
});

describe('fetchEta', () => {
  const A = { lat: -33.87, lon: 151.21 };
  const B = { lat: -33.9, lon: 151.18 };
  const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
  const tomtomBody = { routes: [{ summary: { travelTimeInSeconds: 1320, trafficDelayInSeconds: 240 } }] };
  const osrmBody = { routes: [{ duration: 1000 }] };

  it('uses TomTom with traffic when a key is set', async () => {
    const urls: string[] = [];
    const eta = await fetchEta(A, B, 'KEY', async (u) => (urls.push(u), ok(tomtomBody)), T0);
    expect(eta).toEqual({ seconds: 1320, trafficDelay: 240, source: 'tomtom', at: T0 });
    expect(urls).toHaveLength(1);
    expect(urls[0]).toContain('api.tomtom.com');
    expect(urls[0]).toContain('traffic=true');
    expect(urls[0]).toContain('-33.87,151.21:-33.9,151.18');
  });

  it('uses OSRM without a key (lon,lat order)', async () => {
    const urls: string[] = [];
    const eta = await fetchEta(A, B, '', async (u) => (urls.push(u), ok(osrmBody)), T0);
    expect(eta.source).toBe('osrm');
    expect(eta.trafficDelay).toBeNull();
    expect(urls[0]).toContain('151.21,-33.87;151.18,-33.9');
  });

  it('falls back to OSRM when TomTom fails', async () => {
    const eta = await fetchEta(A, B, 'BAD', async (u) =>
      u.includes('tomtom') ? { ok: false, status: 403, json: async () => ({}) } : ok(osrmBody), T0);
    expect(eta.source).toBe('osrm');
    expect(eta.seconds).toBe(1000);
  });

  it('throws when every source fails', async () => {
    await expect(
      fetchEta(A, B, 'K', async () => { throw new Error('offline'); }, T0),
    ).rejects.toThrow();
  });
});

describe('export', () => {
  it('handles an empty log', () => {
    expect(summaryText([], T0)).toMatch(/No contractions/);
    expect(toCsv([])).toBe('start,end,duration_seconds,interval_seconds,intensity\n');
  });

  it('summarises and lists newest first', () => {
    const cs = series(4, 5, 60);
    cs[3].intensity = 'strong';
    const text = summaryText(cs, lastStart(cs) + MIN);
    expect(text).toContain('Total recorded: 4');
    expect(text).toContain('avg 5m 00s apart, avg 1m 00s long');
    const table = text.split('\n').slice(-4);
    expect(table[0]).toMatch(/^12:15 .*strong$/);
    expect(table[3]).toMatch(/^12:00/);
  });

  it('writes one CSV row per contraction, oldest first', () => {
    const lines = toCsv(series(3, 5, 45)).trim().split('\n');
    expect(lines).toHaveLength(4);
    expect(lines[1]).toBe('2026-01-01 12:00:00,2026-01-01 12:00:45,45,,');
    expect(lines[2]).toBe('2026-01-01 12:05:00,2026-01-01 12:05:45,45,300,');
  });
});

describe('checklist editing', () => {
  const list = (...spec: [string, string][]): ChecklistItem[] =>
    spec.map(([group, text], n) => ({ id: `i${n}`, group, text, done: false }));

  const shape = (items: ChecklistItem[]) => items.map((i) => `${i.group}/${i.text}`);

  const sample = () =>
    list(['Bag', 'notes'], ['Bag', 'charger'], ['Bag', 'snacks'], ['Baby', 'car seat'], ['Baby', 'nappies']);

  it('lists groups in the order they first appear', () => {
    expect(groupsOf(sample())).toEqual(['Bag', 'Baby']);
  });

  it('moves an item down within its group', () => {
    expect(shape(moveItem(sample(), 'i0', 1))).toEqual([
      'Bag/charger', 'Bag/notes', 'Bag/snacks', 'Baby/car seat', 'Baby/nappies',
    ]);
  });

  it('moves an item up within its group', () => {
    expect(shape(moveItem(sample(), 'i2', -1))).toEqual([
      'Bag/notes', 'Bag/snacks', 'Bag/charger', 'Baby/car seat', 'Baby/nappies',
    ]);
  });

  it('does not move an item past the ends of its group', () => {
    expect(shape(moveItem(sample(), 'i0', -1))).toEqual(shape(sample()));
    expect(shape(moveItem(sample(), 'i2', 1))).toEqual(shape(sample()));
    expect(shape(moveItem(sample(), 'i3', -1))).toEqual(shape(sample()));
    expect(shape(moveItem(sample(), 'i4', 1))).toEqual(shape(sample()));
  });

  it('leaves the list alone when the item is unknown', () => {
    expect(moveItem(sample(), 'nope', 1)).toEqual(sample());
  });

  it('moves an item within a group whose items are not contiguous', () => {
    const mixed = list(['Bag', 'notes'], ['Baby', 'car seat'], ['Bag', 'charger']);
    expect(shape(moveItem(mixed, 'i2', -1))).toEqual(['Bag/charger', 'Baby/car seat', 'Bag/notes']);
  });

  it('moves a whole group and keeps its items in order', () => {
    expect(shape(moveGroup(sample(), 'Baby', -1))).toEqual([
      'Baby/car seat', 'Baby/nappies', 'Bag/notes', 'Bag/charger', 'Bag/snacks',
    ]);
  });

  it('does not move a group past the ends, or an unknown group', () => {
    expect(shape(moveGroup(sample(), 'Bag', -1))).toEqual(shape(sample()));
    expect(shape(moveGroup(sample(), 'Baby', 1))).toEqual(shape(sample()));
    expect(shape(moveGroup(sample(), 'nope', 1))).toEqual(shape(sample()));
  });

  it('renames a group across every item in it', () => {
    expect(shape(renameGroup(sample(), 'Bag', 'Hospital bag'))).toEqual([
      'Hospital bag/notes', 'Hospital bag/charger', 'Hospital bag/snacks', 'Baby/car seat', 'Baby/nappies',
    ]);
  });

  it('ignores a blank or unchanged group rename', () => {
    expect(renameGroup(sample(), 'Bag', '   ')).toEqual(sample());
    expect(renameGroup(sample(), 'Bag', 'Bag')).toEqual(sample());
  });

  it('renames an item, and ignores blank text', () => {
    expect(shape(renameItem(sample(), 'i0', 'birth plan'))[0]).toBe('Bag/birth plan');
    expect(renameItem(sample(), 'i0', '  ')).toEqual(sample());
  });

  it('picks a group name that is not already taken', () => {
    expect(freeGroupName(sample())).toBe('New group');
    const taken = [...sample(), ...list(['New group', 'x'])];
    expect(freeGroupName(taken)).toBe('New group 2');
    expect(freeGroupName([...taken, ...list(['New group 2', 'y'])])).toBe('New group 3');
  });
});
