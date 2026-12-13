import type { Contraction, Settings } from '../types';
import { rows, stats } from './contractions';

const MIN = 60_000;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Drive time up to this is assumed to be already allowed for by the rule. */
export const DRIVE_ALLOWANCE_MIN = 15;
/** Never shorten the sustained window below this. */
export const MIN_SUSTAIN_MIN = 15;
/** Slack when judging whether a single contraction fits the pattern. */
const TOLERANCE = 1.15;

export interface TimeToGo {
  /** 0–100. Exactly 100 only when `go` is true. */
  percent: number;
  go: boolean;
  /** Each 0–1: spacing, length, and how long the pattern has held. */
  interval: number;
  duration: number;
  sustain: number;
  /** Minutes the pattern has to hold, after the drive-time adjustment. */
  sustainNeededMin: number;
  /** Minutes the pattern has held so far. */
  sustainedMin: number;
  label: string;
}

/**
 * How long the qualifying pattern must hold. A long drive (or a user buffer)
 * shortens it so the bar fills sooner.
 */
export function sustainNeeded(s: Settings, driveMin: number | null): number {
  const extraDrive = Math.max(0, (driveMin ?? 0) - DRIVE_ALLOWANCE_MIN);
  return Math.max(MIN_SUSTAIN_MIN, s.sustainMin - extraDrive - s.bufferMin);
}

export function timeToGo(
  cs: Contraction[],
  now: number,
  s: Settings,
  driveMin: number | null = null,
): TimeToGo {
  const needIntervalMs = s.intervalMin * MIN;
  const needDurationMs = s.durationSec * 1000;
  const sustainNeededMin = sustainNeeded(s, driveMin);
  const st = stats(cs, now);
  const empty: TimeToGo = {
    percent: 0, go: false, interval: 0, duration: 0, sustain: 0,
    sustainNeededMin, sustainedMin: 0, label: 'Start timing contractions',
  };
  if (!st.last) return empty;

  // If it has gone quiet, the current gap counts as the interval, so the bar decays.
  const gap = now - st.last.start;
  const effInterval = st.avgInterval == null ? null : Math.max(st.avgInterval, gap);
  const interval = effInterval == null ? 0 : clamp01(needIntervalMs / effInterval);
  const duration = st.avgDuration == null ? 0 : clamp01(st.avgDuration / needDurationMs);

  // Walk back from the latest contraction while each one fits the pattern.
  const all = rows(cs);
  let first = all.length - 1;
  const fits = (i: number) =>
    all[i].duration * TOLERANCE >= needDurationMs &&
    all[i].interval != null &&
    all[i].interval! <= needIntervalMs * TOLERANCE;
  let sustainedMs = 0;
  if (gap <= needIntervalMs * 2 && all[first].duration * TOLERANCE >= needDurationMs) {
    while (first > 0 && fits(first)) first--;
    sustainedMs = all[all.length - 1].c.start - all[first].c.start;
  }
  const sustainedMin = sustainedMs / MIN;
  const sustain = clamp01(sustainedMin / sustainNeededMin);

  const go = interval >= 1 && duration >= 1 && sustain >= 1;
  const raw = 100 * (0.35 * interval + 0.25 * duration + 0.4 * sustain);
  const percent = go ? 100 : Math.min(99, Math.round(raw));

  let label: string;
  if (go) label = 'Time to go — call the hospital and head in';
  else if (st.count < 3) label = 'Keep timing — need a few more';
  else if (interval < 1) label = 'Early — still far apart';
  else if (duration < 1) label = 'Close together, but short';
  else label = `Pattern holding ${Math.round(sustainedMin)} of ${Math.round(sustainNeededMin)} min`;

  return { percent, go, interval, duration, sustain, sustainNeededMin, sustainedMin, label };
}
