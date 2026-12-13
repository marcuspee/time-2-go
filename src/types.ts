export type Intensity = 'mild' | 'moderate' | 'strong';

export interface Contraction {
  id: string;
  start: number; // epoch ms
  end: number; // epoch ms
  intensity?: Intensity;
}

export interface Hospital {
  name: string;
  lat: number;
  lon: number;
}

export interface Settings {
  /** "Go" rule: contractions this many minutes apart or less… */
  intervalMin: number;
  /** …each lasting at least this many seconds… */
  durationSec: number;
  /** …for this many minutes. */
  sustainMin: number;
  /** Extra minutes of head start the user wants. */
  bufferMin: number;
  hospital: Hospital | null;
  tomtomKey: string;
  keepAwake: boolean;
}

export interface ChecklistItem {
  id: string;
  group: string;
  text: string;
  done: boolean;
}

export interface AppState {
  v: 1;
  contractions: Contraction[];
  activeStart: number | null;
  settings: Settings;
  checklist: ChecklistItem[];
}
