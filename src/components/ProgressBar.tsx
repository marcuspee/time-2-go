import type { TimeToGo } from '../logic/timeToGo';
import type { Settings } from '../types';

type Rgb = [number, number, number];

/** Warm ramp: sage -> honey -> clay -> rose, as the bar fills. */
const STOPS: [number, Rgb][] = [
  [0, [143, 163, 131]],
  [45, [201, 166, 107]],
  [75, [192, 113, 79]],
  [100, [176, 74, 96]],
];

function ramp(percent: number): Rgb {
  const p = Math.max(0, Math.min(100, percent));
  for (let i = 1; i < STOPS.length; i++) {
    const [at, to] = STOPS[i];
    if (p <= at) {
      const [from0, from] = STOPS[i - 1];
      const t = (p - from0) / (at - from0);
      return from.map((c, j) => Math.round(c + (to[j] - c) * t)) as Rgb;
    }
  }
  return STOPS[STOPS.length - 1][1];
}

const rgb = ([r, g, b]: Rgb) => `rgb(${r} ${g} ${b})`;

export function ProgressBar({
  ttg,
  settings,
  compact,
}: {
  ttg: TimeToGo;
  settings: Settings;
  compact?: boolean;
}) {
  const head = ramp(ttg.percent);
  const tail = ramp(Math.max(0, ttg.percent - 42));
  const rule = `Go at: ${settings.intervalMin} min apart · ${settings.durationSec}s long · for ${Math.round(ttg.sustainNeededMin)} min`;
  const cls = ['ttg', ttg.go ? 'go' : '', compact && !ttg.go ? 'compact' : ''].filter(Boolean).join(' ');

  return (
    <header
      class={cls}
      style={{ '--bar': `linear-gradient(90deg, ${rgb(tail)}, ${rgb(head)})`, '--bar-glow': `${rgb(head)}` }}
    >
      <div class="ttg-top">
        <span class="ttg-title">{ttg.go ? 'GO NOW' : 'Time to go'}</span>
        <span class="ttg-pct">{ttg.percent}%</span>
      </div>
      <div class="track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={ttg.percent} aria-label="Time to go">
        <div class="fill" style={{ width: `${ttg.percent}%` }} />
      </div>
      <div class="ttg-label">{ttg.label}</div>
      <div class="ttg-rule muted">{rule}</div>
    </header>
  );
}
