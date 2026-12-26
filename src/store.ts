import { useEffect, useState } from 'preact/hooks';
import type { AppState, ChecklistItem, Settings } from './types';

const KEY = 'time2go:v1';

export const DEFAULT_SETTINGS: Settings = {
  intervalMin: 5,
  durationSec: 60,
  sustainMin: 60,
  bufferMin: 0,
  hospital: null,
  tomtomKey: '',
  keepAwake: false,
};

const SEED: Record<string, string[]> = {
  'Hospital bag': [
    'Maternity notes / birth plan',
    'ID and insurance / Medicare card',
    'Comfortable clothes and nightwear',
    'Toiletries',
    'Maternity pads and nursing bras',
    'Phone charger (long cable)',
    'Snacks and water bottle',
  ],
  Baby: ['Car seat installed', 'Nappies and wipes', 'Onesies, hat and socks', 'Blanket / swaddle'],
  Partner: ['Change of clothes', 'Snacks and drinks', 'Coins / card for parking', 'Headphones and power bank'],
  'Before leaving': [
    'Call the hospital / midwife',
    'Fuel in the car',
    'Pets / childcare arranged',
    'Lock up, lights and heating off',
  ],
};

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export function defaultChecklist(): ChecklistItem[] {
  return Object.entries(SEED).flatMap(([group, items]) =>
    items.map((text) => ({ id: uid(), group, text, done: false })),
  );
}

function initial(): AppState {
  return { v: 1, contractions: [], activeStart: null, settings: DEFAULT_SETTINGS, checklist: defaultChecklist() };
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as AppState;
      if (p && p.v === 1) return { ...initial(), ...p, settings: { ...DEFAULT_SETTINGS, ...p.settings } };
    }
  } catch {
    // corrupt or unavailable storage: start fresh
  }
  return initial();
}

let state = load();
const listeners = new Set<() => void>();

export function getState(): AppState {
  return state;
}

export function update(fn: (s: AppState) => AppState): void {
  state = fn(state);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // storage full or blocked: keep working in memory
  }
  listeners.forEach((l) => l());
}

export function resetAll(): void {
  update(() => initial());
}

/** Clear the contraction log only, keeping settings and the checklist. */
export function resetContractions(): void {
  update((s) => ({ ...s, contractions: [], activeStart: null }));
}

export function useStore(): AppState {
  const [, tick] = useState(0);
  useEffect(() => {
    const l = () => tick((n) => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  return state;
}
