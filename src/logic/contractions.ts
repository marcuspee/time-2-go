import type { Contraction } from '../types';

const MIN = 60_000;
/** A gap longer than this is treated as a break in labour, not an interval. */
export const BREAK_MS = 90 * MIN;

export function sorted(cs: Contraction[]): Contraction[] {
  return [...cs].sort((a, b) => a.start - b.start);
}

export interface Row {
  c: Contraction;
  duration: number;
  /** ms from the previous contraction's start to this one's start. */
  interval: number | null;
}

/** Chronological rows with duration and start-to-start interval. */
export function rows(cs: Contraction[]): Row[] {
  const s = sorted(cs);
  return s.map((c, i) => ({
    c,
    duration: c.end - c.start,
    interval: i > 0 ? c.start - s[i - 1].start : null,
  }));
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export type Trend = 'closer' | 'steady' | 'further';

export interface Stats {
  count: number;
  last: Contraction | null;
  lastDuration: number | null;
  /** Average start-to-start interval over the most recent `n` contractions. */
  avgInterval: number | null;
  avgDuration: number | null;
  sinceLastStart: number | null;
  sinceLastEnd: number | null;
  /** Best guess at the next contraction's start time. */
  nextAt: number | null;
  /** 'low' until there are enough intervals to trust the prediction. */
  confidence: 'none' | 'low' | 'ok';
  trend: Trend | null;
}

export function stats(cs: Contraction[], now: number, n = 6): Stats {
  const all = rows(cs);
  const recent = all.slice(-n);
  const last = recent.length ? recent[recent.length - 1].c : null;
  const intervals = recent
    .slice(1) // an interval needs both ends inside the window
    .map((r) => r.interval)
    .filter((x): x is number => x != null && x <= BREAK_MS);
  const avgInterval = avg(intervals);
  const avgDuration = avg(recent.map((r) => r.duration));

  const allIntervals = all
    .map((r) => r.interval)
    .filter((x): x is number => x != null && x <= BREAK_MS);
  let trend: Trend | null = null;
  if (allIntervals.length >= 6) {
    const a = avg(allIntervals.slice(-6, -3))!;
    const b = avg(allIntervals.slice(-3))!;
    trend = b < a * 0.9 ? 'closer' : b > a * 1.1 ? 'further' : 'steady';
  }

  return {
    count: all.length,
    last,
    lastDuration: last ? last.end - last.start : null,
    avgInterval,
    avgDuration,
    sinceLastStart: last ? now - last.start : null,
    sinceLastEnd: last ? now - last.end : null,
    nextAt: last && avgInterval != null ? last.start + avgInterval : null,
    confidence: intervals.length === 0 ? 'none' : intervals.length < 3 ? 'low' : 'ok',
    trend,
  };
}

/** Averages over contractions that started within `windowMs` of now. */
export function windowStats(cs: Contraction[], now: number, windowMs: number) {
  const all = rows(cs).filter((r) => r.c.start >= now - windowMs);
  const intervals = all
    .slice(1)
    .map((r) => r.interval)
    .filter((x): x is number => x != null && x <= BREAK_MS);
  return {
    count: all.length,
    avgInterval: avg(intervals),
    avgDuration: avg(all.map((r) => r.duration)),
  };
}
