import type { DriveState } from '../hooks';
import type { Stats } from '../logic/contractions';
import { fmtClock, fmtDur, fmtDurWords } from '../logic/format';
import type { Hospital } from '../types';

function Tile(p: { label: string; value: string; sub?: string; tone?: string; onClick?: () => void }) {
  return (
    <div class={`tile ${p.tone ?? ''} ${p.onClick ? 'tap' : ''}`} onClick={p.onClick}>
      <div class="tile-label">{p.label}</div>
      <div class="tile-value">{p.value}</div>
      <div class="tile-sub">{p.sub ?? ' '}</div>
    </div>
  );
}

function driveTile(drive: DriveState, hospital: Hospital | null, onSetup: () => void) {
  if (!hospital)
    return <Tile label="Drive to hospital" value="Set up" sub="Tap to choose hospital" onClick={onSetup} />;
  const openMaps = () =>
    window.open(
      `https://www.google.com/maps/dir/?api=1&destination=${hospital.lat},${hospital.lon}&travelmode=driving`,
      '_blank',
    );
  const { eta, problem } = drive;
  if (!eta) {
    const sub =
      problem === 'location-denied' ? 'Allow location access'
      : problem === 'no-location' ? 'Location unavailable'
      : problem === 'offline' ? 'No connection'
      : 'Finding you…';
    return <Tile label="Drive to hospital" value="–" sub={sub} onClick={openMaps} />;
  }
  const mins = Math.round(eta.seconds / 60);
  let sub: string;
  if (problem) sub = `Last known, as of ${fmtClock(eta.at)}`;
  else if (eta.trafficDelay == null) sub = 'Estimate, no traffic data';
  else {
    const delay = Math.round(eta.trafficDelay / 60);
    sub = delay > 0 ? `Live traffic, +${delay} min delay` : 'Live traffic, clear';
  }
  return <Tile label="Drive to hospital" value={`${mins} min`} sub={sub} tone={problem ? 'stale' : ''} onClick={openMaps} />;
}

export function StatTiles(p: {
  st: Stats;
  now: number;
  drive: DriveState;
  hospital: Hospital | null;
  active: boolean;
  onSetup: () => void;
}) {
  const { st, now } = p;
  let next = '–';
  let nextSub = 'Need 2 or more';
  if (p.active) {
    next = 'Now';
    nextSub = 'Contraction in progress';
  } else if (st.nextAt != null) {
    const d = st.nextAt - now;
    next = d > 0 ? `in ${fmtDur(d)}` : 'Due now';
    nextSub = `around ${fmtClock(st.nextAt)}${st.confidence === 'low' ? ' · rough guess' : ''}`;
  }
  const trend =
    st.trend === 'closer' ? ' · getting closer' : st.trend === 'further' ? ' · spacing out' : '';

  return (
    <section class="tiles">
      <Tile
        label="Since last started"
        value={st.sinceLastStart == null ? '–' : fmtDur(st.sinceLastStart)}
        sub={st.sinceLastEnd == null ? 'No contractions yet' : `${fmtDur(Math.max(0, st.sinceLastEnd))} since it ended`}
      />
      <Tile
        label="Last one lasted"
        value={st.lastDuration == null ? '–' : fmtDurWords(st.lastDuration)}
        sub={st.avgDuration == null ? undefined : `avg ${fmtDurWords(st.avgDuration)}`}
      />
      <Tile
        label="Average apart"
        value={st.avgInterval == null ? '–' : fmtDurWords(st.avgInterval)}
        sub={st.avgInterval == null ? 'Need 2 or more' : `last ${Math.min(6, st.count)}${trend}`}
      />
      <Tile label="Next expected" value={next} sub={nextSub} />
      <div class="span2">{driveTile(p.drive, p.hospital, p.onSetup)}</div>
    </section>
  );
}
