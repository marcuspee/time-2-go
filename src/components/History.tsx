import { useState } from 'preact/hooks';
import { rows, type Row } from '../logic/contractions';
import { fmtClock, fmtDurWords, toLocalInput } from '../logic/format';
import { uid, update } from '../store';
import type { Contraction } from '../types';
import { DraftInput } from './DraftInput';
import { INTENSITIES, setIntensity } from './TimerButton';

function patch(id: string, p: Partial<Contraction>) {
  update((s) => ({ ...s, contractions: s.contractions.map((c) => (c.id === id ? { ...c, ...p } : c)) }));
}

function Editor({ r }: { r: Row }) {
  const { c } = r;
  const secs = Math.round(r.duration / 1000);
  return (
    <div class="editor">
      <label>
        Started
        <DraftInput
          type="datetime-local"
          step="1"
          value={toLocalInput(c.start)}
          onCommit={(v) => {
            const t = new Date(v).getTime();
            if (!Number.isNaN(t)) patch(c.id, { start: t, end: t + r.duration });
          }}
        />
      </label>
      <label>
        Length (seconds)
        <DraftInput
          type="number"
          min="1"
          inputMode="numeric"
          value={String(secs)}
          onCommit={(v) => {
            const n = Number(v);
            if (n > 0) patch(c.id, { end: c.start + n * 1000 });
          }}
        />
      </label>
      <div class="chips">
        {INTENSITIES.map((i) => (
          <button class={c.intensity === i ? 'chip on' : 'chip'} onClick={() => setIntensity(c.id, i)}>
            {i}
          </button>
        ))}
        <button
          class="chip danger"
          onClick={() => update((s) => ({ ...s, contractions: s.contractions.filter((x) => x.id !== c.id) }))}
        >
          Delete
        </button>
      </div>
    </div>
  );
}

export function History({ contractions }: { contractions: Contraction[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const list = rows(contractions).reverse();

  const addPast = () => {
    const id = uid();
    const start = Date.now() - 10 * 60_000;
    update((s) => ({ ...s, contractions: [...s.contractions, { id, start, end: start + 60_000 }] }));
    setOpen(id);
  };

  return (
    <section class="history">
      <div class="row-head">
        <h2>History{list.length > 0 && <span class="muted"> · {list.length}</span>}</h2>
        <button class="link" onClick={addPast}>+ Add a missed one</button>
      </div>
      {list.length === 0 && <p class="muted">Nothing yet. Tap the big button when a contraction starts.</p>}
      {list.length > 0 && (
        <div class="hlist">
          <div class="hrow hhead">
            <span>Start</span><span>Length</span><span>Apart</span><span />
          </div>
          {list.map((r) => (
            <div key={r.c.id}>
              <button class="hrow" onClick={() => setOpen(open === r.c.id ? null : r.c.id)}>
                <span>{fmtClock(r.c.start)}</span>
                <span>{fmtDurWords(r.duration)}</span>
                <span>{r.interval == null ? '–' : fmtDurWords(r.interval)}</span>
                <span>{r.c.intensity && <span class={`pill ${r.c.intensity}`}>{r.c.intensity}</span>}</span>
              </button>
              {open === r.c.id && <Editor r={r} />}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
