'use client';
import { useSyncExternalStore } from 'react';

export type View = 'overview' | 'desk' | 'monitor' | 'phone' | 'shelf' | 'printer' | 'coffee' | 'mail';
export type DayMode = 'auto' | 'day' | 'night';

export type RoomState = {
  view: View;
  arrived: boolean; // camera has reached the current view
  lampOn: boolean;
  lampFlips: number; // bumps on every switch, for the switch-on effect
  catAwake: boolean;
  hello: number; // bumps when Dagim is poked
  robot: number; // bumps when the robot is poked
  train: number; // bumps when the train is poked
  search: number; // bumps when the keyboard is clicked: types a search on the monitor
  project: string | null; // project to show when the monitor opens
  hovered: string | null;
  book: string | null; // skill group pulled from the shelf
  printing: number; // bumps when the printer runs
  dayMode: DayMode;
  reduced: boolean;
  asleep: boolean; // Dagim is in bed under the blanket
};

let state: RoomState = {
  view: 'overview',
  arrived: true,
  lampOn: true,
  lampFlips: 0,
  catAwake: false,
  hello: 0,
  robot: 0,
  train: 0,
  search: 0,
  project: null,
  hovered: null,
  book: null,
  printing: 0,
  dayMode: 'auto',
  reduced: false,
  asleep: false,
};

const listeners = new Set<() => void>();

export const room = {
  get: () => state,
  set(patch: Partial<RoomState> | ((s: RoomState) => Partial<RoomState>)) {
    const next = typeof patch === 'function' ? patch(state) : patch;
    state = { ...state, ...next };
    listeners.forEach((l) => l());
  },
  go(view: View) {
    if (state.view === view) return;
    state = { ...state, view, arrived: false, book: view === 'shelf' ? state.book : null };
    listeners.forEach((l) => l());
  },
  open(projectId: string) {
    state = { ...state, project: projectId };
    if (state.view === 'monitor') listeners.forEach((l) => l());
    else room.go('monitor');
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export function useRoom<T>(pick: (s: RoomState) => T): T {
  return useSyncExternalStore(room.subscribe, () => pick(state), () => pick(state));
}

export const VIEW_LABEL: Record<View, string> = {
  overview: 'Room',
  desk: 'Search',
  monitor: 'Projects',
  phone: 'Apps',
  shelf: 'Skills',
  printer: 'CV',
  coffee: 'About',
  mail: 'Contact',
};

/* Daylight, 0 = night and 1 = midday. Written every frame by the sky, read by anything that changes with it. */
export const sky = { t: 0.5, target: 0.5 };
