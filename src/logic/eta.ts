export interface LatLon {
  lat: number;
  lon: number;
}

export interface Eta {
  seconds: number;
  /** Seconds of delay caused by traffic; null when the source has no traffic data. */
  trafficDelay: number | null;
  source: 'tomtom' | 'osrm';
  at: number;
}

type FetchFn = (url: string) => Promise<{ ok: boolean; status: number; json(): Promise<any> }>;

export async function tomtomEta(from: LatLon, to: LatLon, key: string, f: FetchFn, now: number): Promise<Eta> {
  const url =
    `https://api.tomtom.com/routing/1/calculateRoute/${from.lat},${from.lon}:${to.lat},${to.lon}/json` +
    `?traffic=true&travelMode=car&routeType=fastest&key=${encodeURIComponent(key)}`;
  const r = await f(url);
  if (!r.ok) throw new Error(`TomTom ${r.status}`);
  const sum = (await r.json())?.routes?.[0]?.summary;
  if (typeof sum?.travelTimeInSeconds !== 'number') throw new Error('TomTom: no route');
  return {
    seconds: sum.travelTimeInSeconds,
    trafficDelay: sum.trafficDelayInSeconds ?? 0,
    source: 'tomtom',
    at: now,
  };
}

export async function osrmEta(from: LatLon, to: LatLon, f: FetchFn, now: number): Promise<Eta> {
  const url =
    `https://router.project-osrm.org/route/v1/driving/${from.lon},${from.lat};${to.lon},${to.lat}?overview=false`;
  const r = await f(url);
  if (!r.ok) throw new Error(`OSRM ${r.status}`);
  const d = (await r.json())?.routes?.[0]?.duration;
  if (typeof d !== 'number') throw new Error('OSRM: no route');
  return { seconds: d, trafficDelay: null, source: 'osrm', at: now };
}

/** Live-traffic time from TomTom when a key is set; otherwise (or on failure) OSRM without traffic. */
export async function fetchEta(
  from: LatLon,
  to: LatLon,
  tomtomKey: string,
  f: FetchFn = fetch as unknown as FetchFn,
  now: number = Date.now(),
): Promise<Eta> {
  if (tomtomKey.trim()) {
    try {
      return await tomtomEta(from, to, tomtomKey.trim(), f, now);
    } catch {
      // fall through to the no-traffic estimate
    }
  }
  return osrmEta(from, to, f, now);
}

export interface Place extends LatLon {
  name: string;
}

/** Address search via OpenStreetMap Nominatim. */
export async function searchPlaces(q: string, f: FetchFn = fetch as unknown as FetchFn): Promise<Place[]> {
  const r = await f(
    `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(q)}`,
  );
  if (!r.ok) throw new Error(`Search failed (${r.status})`);
  const list = (await r.json()) as any[];
  return list.map((p) => ({ name: String(p.display_name), lat: Number(p.lat), lon: Number(p.lon) }));
}
