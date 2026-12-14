import { useEffect, useRef, useState } from 'preact/hooks';
import { fetchEta, type Eta, type LatLon } from './logic/eta';
import type { Hospital } from './types';

/** Current time, ticking once a second. */
export function useNow(): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** Keeps the screen on while `on` is true (where the browser supports it). */
export function useWakeLock(on: boolean): void {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const acquire = () =>
      navigator.wakeLock
        .request('screen')
        .then((l) => (cancelled ? void l.release() : (lock = l)))
        .catch(() => {});
    const onVisible = () => document.visibilityState === 'visible' && acquire();
    acquire();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      lock?.release().catch(() => {});
    };
  }, [on]);
}

const ETA_KEY = 'time2go:eta';
const REFRESH_MS = 120_000;

export interface DriveState {
  eta: Eta | null;
  /** Why there is no fresh number, if there isn't one. */
  problem: 'no-hospital' | 'no-location' | 'location-denied' | 'offline' | null;
  loading: boolean;
}

function cachedEta(): Eta | null {
  try {
    return JSON.parse(localStorage.getItem(ETA_KEY) || 'null');
  } catch {
    return null;
  }
}

/** Watches the phone's position and refreshes the drive time to the hospital every 2 minutes. */
export function useDriveTime(hospital: Hospital | null, tomtomKey: string): DriveState {
  const [st, setSt] = useState<DriveState>(() => ({
    eta: hospital ? cachedEta() : null,
    problem: hospital ? null : 'no-hospital',
    loading: !!hospital,
  }));
  const pos = useRef<LatLon | null>(null);

  useEffect(() => {
    if (!hospital) {
      setSt({ eta: null, problem: 'no-hospital', loading: false });
      return;
    }
    if (!('geolocation' in navigator)) {
      setSt((s) => ({ ...s, problem: 'no-location', loading: false }));
      return;
    }
    let alive = true;
    let busy = false;
    setSt((s) => ({ ...s, loading: true }));
    const refresh = async () => {
      if (!pos.current || busy || document.visibilityState !== 'visible') return;
      busy = true;
      try {
        const eta = await fetchEta(pos.current, hospital, tomtomKey);
        localStorage.setItem(ETA_KEY, JSON.stringify(eta));
        if (alive) setSt({ eta, problem: null, loading: false });
      } catch {
        if (alive) setSt((s) => ({ eta: s.eta, problem: 'offline', loading: false }));
      } finally {
        busy = false;
      }
    };
    const watch = navigator.geolocation.watchPosition(
      (p) => {
        const first = !pos.current;
        pos.current = { lat: p.coords.latitude, lon: p.coords.longitude };
        if (first) refresh();
      },
      (e) => {
        if (alive)
          setSt((s) => ({
            ...s,
            problem: e.code === e.PERMISSION_DENIED ? 'location-denied' : 'no-location',
            loading: false,
          }));
      },
      { enableHighAccuracy: false, maximumAge: 60_000, timeout: 30_000 },
    );
    const id = setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      alive = false;
      pos.current = null;
      navigator.geolocation.clearWatch(watch);
      clearInterval(id);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [hospital?.lat, hospital?.lon, tomtomKey]);

  return st;
}
