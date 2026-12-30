import { useState } from 'preact/hooks';
import type { DriveState } from '../hooks';
import { searchPlaces, type Place } from '../logic/eta';
import { DRIVE_ALLOWANCE_MIN } from '../logic/timeToGo';
import { resetAll, resetContractions, update } from '../store';
import type { Settings } from '../types';
import { DraftInput } from './DraftInput';

const set = (p: Partial<Settings>) => update((s) => ({ ...s, settings: { ...s.settings, ...p } }));

const PRESETS = [
  { name: '5-1-1', intervalMin: 5 },
  { name: '4-1-1', intervalMin: 4 },
  { name: '3-1-1', intervalMin: 3 },
];

function Num(p: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <label>
      {p.label}
      <DraftInput
        type="number"
        inputMode="numeric"
        min={p.min}
        max={p.max}
        value={String(p.value)}
        onCommit={(t) => {
          const n = Number(t);
          if (t.trim() && Number.isFinite(n) && n >= p.min && n <= p.max) p.onChange(n);
        }}
      />
    </label>
  );
}

function HospitalPicker({ settings }: { settings: Settings }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Place[] | null>(null);
  const [msg, setMsg] = useState('');
  const [coords, setCoords] = useState('');

  const search = async (e: Event) => {
    e.preventDefault();
    if (!q.trim()) return;
    setMsg('Searching…');
    setResults(null);
    try {
      const r = await searchPlaces(q.trim());
      setResults(r);
      setMsg(r.length ? '' : 'No matches. Try adding the suburb or city.');
    } catch {
      setMsg('Search failed. Check your connection, or enter coordinates below.');
    }
  };

  const useCoords = () => {
    const m = coords.split(/[,\s]+/).filter(Boolean).map(Number);
    if (m.length === 2 && Math.abs(m[0]) <= 90 && Math.abs(m[1]) <= 180 && m.every(Number.isFinite)) {
      set({ hospital: { name: 'Hospital', lat: m[0], lon: m[1] } });
      setCoords('');
      setMsg('');
    } else setMsg('Enter coordinates as: latitude, longitude');
  };

  return (
    <div class="card">
      <h3>Hospital</h3>
      {settings.hospital ? (
        <p>
          <strong>{settings.hospital.name}</strong>
          <br />
          <span class="muted">
            {settings.hospital.lat.toFixed(5)}, {settings.hospital.lon.toFixed(5)}
          </span>{' '}
          <button class="link" onClick={() => set({ hospital: null })}>Remove</button>
        </p>
      ) : (
        <p class="muted">Not set. Search for the hospital to see your drive time.</p>
      )}
      <form class="add" onSubmit={search}>
        <input placeholder="Hospital name or address" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
        <button class="btn" type="submit">Search</button>
      </form>
      {msg && <p class="note">{msg}</p>}
      {results?.map((r) => (
        <button
          class="result"
          onClick={() => {
            set({ hospital: { name: r.name.split(',').slice(0, 2).join(','), lat: r.lat, lon: r.lon } });
            setResults(null);
            setQ('');
          }}
        >
          {r.name}
        </button>
      ))}
      <details>
        <summary>Enter coordinates instead</summary>
        <div class="add">
          <input placeholder="-33.8688, 151.2093" value={coords} onInput={(e) => setCoords(e.currentTarget.value)} />
          <button class="btn" onClick={useCoords}>Use</button>
        </div>
      </details>
    </div>
  );
}

function keyStatus(settings: Settings, drive: DriveState) {
  if (!settings.tomtomKey) return null;
  if (!settings.hospital) return <p class="note">Key saved. Choose a hospital above to see the drive time.</p>;
  if (drive.loading) return <p class="note">Key saved. Checking it…</p>;
  if (drive.eta?.source === 'tomtom' && !drive.problem)
    return <p class="note good">Key saved and working: live traffic is on.</p>;
  if (drive.eta?.source === 'osrm' && !drive.problem)
    return (
      <p class="note bad">
        Key saved, but TomTom did not accept it. Check it was copied in full and that the Routing API is enabled for
        it. Showing the no-traffic estimate for now.
      </p>
    );
  return <p class="note">Key saved. Waiting for your location or a connection to check it.</p>;
}

export function SettingsView({ settings, drive }: { settings: Settings; drive: DriveState }) {
  return (
    <section class="settings">
      <h2>Settings</h2>

      <HospitalPicker settings={settings} />

      <div class="card">
        <h3>Live traffic</h3>
        <p class="muted">
          Paste a free TomTom API key to get drive times that include live traffic. Without one, the app shows an
          estimate with no traffic. The key is stored only on this phone.
        </p>
        <label>
          TomTom API key
          <DraftInput
            type="text"
            autocomplete="off"
            autocapitalize="off"
            spellcheck={false}
            placeholder="Paste key here"
            value={settings.tomtomKey}
            onCommit={(t) => set({ tomtomKey: t.trim() })}
          />
        </label>
        {keyStatus(settings, drive)}
        <p class="muted">
          Get one at <a href="https://developer.tomtom.com/" target="_blank" rel="noreferrer">developer.tomtom.com</a>{' '}
          (register, then copy the key from "API &amp; SDK Keys").
        </p>
      </div>

      <div class="card">
        <h3>When to go</h3>
        <p class="muted">
          Go when contractions are this close together, this long, for this long. Use what your midwife or hospital
          told you.
        </p>
        <div class="chips">
          {PRESETS.map((p) => (
            <button
              class={
                settings.intervalMin === p.intervalMin && settings.durationSec === 60 && settings.sustainMin === 60
                  ? 'chip on' : 'chip'
              }
              onClick={() => set({ intervalMin: p.intervalMin, durationSec: 60, sustainMin: 60 })}
            >
              {p.name}
            </button>
          ))}
        </div>
        <div class="grid3">
          <Num label="Minutes apart" value={settings.intervalMin} min={1} max={20} onChange={(n) => set({ intervalMin: n })} />
          <Num label="Seconds long" value={settings.durationSec} min={15} max={180} onChange={(n) => set({ durationSec: n })} />
          <Num label="For minutes" value={settings.sustainMin} min={15} max={180} onChange={(n) => set({ sustainMin: n })} />
        </div>
        <Num label="Extra head start (minutes)" value={settings.bufferMin} min={0} max={60} onChange={(n) => set({ bufferMin: n })} />
        <p class="muted">
          If the drive is longer than {DRIVE_ALLOWANCE_MIN} minutes, the extra drive time and your head start are
          taken off the "for minutes" wait, so the bar fills sooner.
        </p>
      </div>

      <div class="card">
        <label class="item">
          <input type="checkbox" checked={settings.keepAwake} onChange={() => set({ keepAwake: !settings.keepAwake })} />
          <span>Keep the screen on while the app is open</span>
        </label>
        <p class="muted">The screen always stays on while a contraction is being timed.</p>
      </div>

      <div class="card warn">
        <h3>Important</h3>
        <p>
          This app is a timing aid, not medical advice. Always follow your midwife's or doctor's instructions. Call
          your hospital straight away, whatever the bar says, if your waters break, there is bleeding, the baby is
          moving less, the pain is constant, or you are worried.
        </p>
      </div>

      <div class="card">
        <h3>Start a fresh log</h3>
        <p class="muted">
          Clears every timed contraction and leaves your hospital, API key, "when to go" rule and checklist as they
          are. Useful after a practice run or a false alarm.
        </p>
        <button
          class="btn wide danger"
          onClick={() =>
            confirm('Delete all timed contractions? Your hospital, key, rule and checklist are kept.') &&
            resetContractions()
          }
        >
          Clear contraction log
        </button>
      </div>

      <button
        class="btn wide danger"
        onClick={() => confirm('Delete all contractions, the checklist and settings from this phone?') && resetAll()}
      >
        Delete all data
      </button>
    </section>
  );
}
