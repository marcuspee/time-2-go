import { useEffect, useState } from 'preact/hooks';
import { rows } from '../logic/contractions';
import { summaryText, toCsv } from '../logic/export';
import { fmtClock, fmtDate, fmtDurWords } from '../logic/format';
import type { Contraction } from '../types';

export function ShareSheet(p: { contractions: Contraction[]; now: number; onClose: () => void }) {
  const [msg, setMsg] = useState('');
  const text = summaryText(p.contractions, p.now);

  // The page scrolls, so hold it still while the sheet is over it.
  useEffect(() => {
    document.body.classList.add('sheet-open');
    return () => document.body.classList.remove('sheet-open');
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setMsg('Copied. Paste it into a message.');
    } catch {
      setMsg('Could not copy. Select the text below and copy it manually.');
    }
  };

  const shareText = async () => {
    if (!navigator.share) return copy();
    try {
      await navigator.share({ title: 'Contraction log', text });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') copy();
    }
  };

  const shareCsv = async () => {
    const name = `contractions-${fmtDate(p.now)}.csv`;
    const file = new File([toCsv(p.contractions)], name, { type: 'text/csv' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ title: 'Contraction log', files: [file] });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
    setMsg(`Saved ${name} to your downloads.`);
  };

  return (
    <div class="sheet-back" onClick={p.onClose}>
      <div class="sheet" onClick={(e) => e.stopPropagation()}>
        <div class="grabber" />
        <div class="row-head">
          <h2>Export contraction log</h2>
          <button class="link" onClick={p.onClose}>Close</button>
        </div>
        <button class="btn wide primary" onClick={shareText}>Send summary (message or email)</button>
        <div class="btn-row">
          <button class="btn" onClick={copy}>Copy text</button>
          <button class="btn" onClick={shareCsv}>CSV file</button>
          <button class="btn" onClick={() => window.print()}>Print / PDF</button>
        </div>
        {msg && <p class="note">{msg}</p>}
        <pre class="preview">{text}</pre>
      </div>
    </div>
  );
}

/** Hidden on screen; this is what "Print / PDF" prints. */
export function PrintLog({ contractions, now }: { contractions: Contraction[]; now: number }) {
  const all = rows(contractions);
  const summary = summaryText(contractions, now, 0).split('\n').slice(0, 10).join('\n');
  return (
    <div class="print-only">
      <pre>{summary}</pre>
      <table>
        <thead>
          <tr><th>Date</th><th>Start</th><th>End</th><th>Length</th><th>Since previous</th><th>Strength</th></tr>
        </thead>
        <tbody>
          {all.map((r) => (
            <tr key={r.c.id}>
              <td>{fmtDate(r.c.start)}</td>
              <td>{fmtClock(r.c.start)}</td>
              <td>{fmtClock(r.c.end)}</td>
              <td>{fmtDurWords(r.duration)}</td>
              <td>{r.interval == null ? '–' : fmtDurWords(r.interval)}</td>
              <td>{r.c.intensity ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
