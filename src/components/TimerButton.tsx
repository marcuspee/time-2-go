import { fmtDur } from '../logic/format';
import { uid, update } from '../store';
import type { Contraction, Intensity } from '../types';

const buzz = (ms: number) => navigator.vibrate?.(ms);
export const INTENSITIES: Intensity[] = ['mild', 'moderate', 'strong'];

export function setIntensity(id: string, intensity: Intensity) {
  update((s) => ({
    ...s,
    contractions: s.contractions.map((c) =>
      c.id === id ? { ...c, intensity: c.intensity === intensity ? undefined : intensity } : c,
    ),
  }));
}

export function TimerButton({ activeStart, now, last }: { activeStart: number | null; now: number; last: Contraction | null }) {
  const active = activeStart != null;
  const toggle = () => {
    const t = Date.now();
    buzz(active ? 60 : 30);
    update((s) =>
      s.activeStart == null
        ? { ...s, activeStart: t }
        : {
            ...s,
            activeStart: null,
            contractions: [...s.contractions, { id: uid(), start: s.activeStart, end: t }],
          },
    );
  };
  const justEnded = !active && last && now - last.end < 120_000;

  return (
    <section class="timer">
      <button class={active ? 'big active' : 'big'} onClick={toggle}>
        {active ? (
          <>
            <span class="big-time">{fmtDur(now - activeStart)}</span>
            <span class="big-sub">Tap when it ends</span>
          </>
        ) : (
          <>
            <span class="big-main">Contraction started</span>
            <span class="big-sub">Tap when it begins</span>
          </>
        )}
      </button>
      {active && (
        <button class="link" onClick={() => update((s) => ({ ...s, activeStart: null }))}>
          Cancel (tapped by mistake)
        </button>
      )}
      {justEnded && (
        <div class="chips">
          <span class="muted">How strong?</span>
          {INTENSITIES.map((i) => (
            <button class={last.intensity === i ? 'chip on' : 'chip'} onClick={() => setIntensity(last.id, i)}>
              {i}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
