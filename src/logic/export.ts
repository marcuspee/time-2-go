import type { Contraction } from '../types';
import { rows, stats, windowStats } from './contractions';
import { fmtClock, fmtDate, fmtDurWords } from './format';

const dash = (ms: number | null) => (ms == null ? '–' : fmtDurWords(ms));

/** Plain-text summary that reads well pasted into a message. */
export function summaryText(cs: Contraction[], now: number, recentCount = 12): string {
  const all = rows(cs);
  if (!all.length) return 'No contractions recorded yet.';
  const st = stats(cs, now);
  const hour = windowStats(cs, now, 3_600_000);
  const trend =
    st.trend === 'closer' ? 'getting closer together'
    : st.trend === 'further' ? 'spacing out'
    : st.trend === 'steady' ? 'steady' : 'not enough data yet';

  const lines = [
    `Contraction log — ${fmtDate(now)} ${fmtClock(now)}`,
    '',
    `Timing since: ${fmtDate(all[0].c.start)} ${fmtClock(all[0].c.start)}`,
    `Total recorded: ${all.length}`,
    `Last hour: ${hour.count} contractions`,
    `  avg ${dash(hour.avgInterval)} apart, avg ${dash(hour.avgDuration)} long`,
    `Last ${Math.min(6, all.length)} contractions`,
    `  avg ${dash(st.avgInterval)} apart, avg ${dash(st.avgDuration)} long`,
    `Trend: ${trend}`,
    `Most recent: started ${fmtClock(st.last!.start)}, lasted ${dash(st.lastDuration)}`,
    '',
    `Latest ${Math.min(recentCount, all.length)} (newest first):`,
    'Start  | Length  | Since previous | Strength',
  ];
  for (const r of all.slice(-recentCount).reverse()) {
    lines.push(
      `${fmtClock(r.c.start)}  | ${dash(r.duration).padEnd(7)} | ${dash(r.interval).padEnd(14)} | ${r.c.intensity ?? '–'}`,
    );
  }
  return lines.join('\n');
}

/** Full history as CSV, oldest first. */
export function toCsv(cs: Contraction[]): string {
  const iso = (ts: number) => `${fmtDate(ts)} ${new Date(ts).toTimeString().slice(0, 8)}`;
  const out = ['start,end,duration_seconds,interval_seconds,intensity'];
  for (const r of rows(cs)) {
    out.push(
      [
        iso(r.c.start),
        iso(r.c.end),
        Math.round(r.duration / 1000),
        r.interval == null ? '' : Math.round(r.interval / 1000),
        r.c.intensity ?? '',
      ].join(','),
    );
  }
  return out.join('\n') + '\n';
}
