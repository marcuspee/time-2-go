import type { TimeToGo } from '../logic/timeToGo';
import type { Settings } from '../types';

export function ProgressBar({ ttg, settings }: { ttg: TimeToGo; settings: Settings }) {
  // green (140) -> amber -> red (0) as the bar fills
  const hue = Math.round(140 - 1.4 * ttg.percent);
  const rule = `Go at: ${settings.intervalMin} min apart, ${settings.durationSec}s long, for ${Math.round(ttg.sustainNeededMin)} min`;
  return (
    <header class={ttg.go ? 'ttg go' : 'ttg'} style={{ '--bar': `hsl(${hue} 75% 50%)` }}>
      <div class="ttg-top">
        <span class="ttg-title">{ttg.go ? 'GO NOW' : 'Time to go'}</span>
        <span class="ttg-pct">{ttg.percent}%</span>
      </div>
      <div class="track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={ttg.percent}>
        <div class="fill" style={{ width: `${ttg.percent}%` }} />
      </div>
      <div class="ttg-label">{ttg.label}</div>
      <div class="ttg-rule muted">{rule}</div>
    </header>
  );
}
