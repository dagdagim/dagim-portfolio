// Where everything sits, in metres. Camera views are built from the same numbers so they always line up.
export type V3 = [number, number, number];

export const DESK_TOP = 0.76;

// inside faces of the closed room
export const ROOM = { x0: -4.5, x1: 4.7, z0: -3.2, z1: 3.6, h: 3.3 };

export const L = {
  backWall: -3.2,
  leftWall: -4.5,
  desk: { center: [0, DESK_TOP, -2.55] as V3, w: 2.7, d: 1.0 },
  screen: { center: [-0.1, 1.29, -2.86] as V3, w: 1.04, h: 0.62 },
  keyboard: [-0.1, DESK_TOP, -2.3] as V3,
  mouse: [0.45, DESK_TOP, -2.28] as V3,
  phone: [0.78, DESK_TOP, -2.25] as V3,
  phoneUp: [0.78, 1.13, -2.12] as V3,
  phoneScreen: { w: 0.072, h: 0.152 },
  coffee: [-1.95, 0.42, -1.72] as V3,
  lamp: [-1.18, DESK_TOP, -2.88] as V3,
  plant: [1.18, DESK_TOP, -2.86] as V3,
  mail: [1.0, DESK_TOP, -2.3] as V3,
  tower: [1.72, 0, -2.62] as V3,
  cabinet: [2.75, 0, -2.75] as V3,
  printer: [2.75, 0.66, -2.75] as V3,
  shelf: [-2.55, 0, -3.02] as V3,
  rack: [-3.85, 0, -2.55] as V3,
  window: [-4.47, 1.75, -0.9] as V3,
  clock: [1.05, 2.4, -3.18] as V3,
  neon: [-0.1, 2.42, -3.17] as V3,
  diploma: [-1.55, 1.95, -3.18] as V3,
  rug: [0.2, 0.004, -1.45] as V3,
  chair: [-0.05, 0, -1.7] as V3,
  cat: [-1.55, 0.004, -0.95] as V3,
  train: [2.4, 0.004, -1.3] as V3, // centre of the round track
  trainR: 0.62,
  gallery: [2.12, 2.0, -3.17] as V3, // centre of the framed screenshots
  floorPlant: [3.8, 0, -2.75] as V3,
  pendant: [-0.1, 2.42, -0.2] as V3, // rim of the ceiling lamp
  mug: [-0.72, DESK_TOP, -2.22] as V3,
  bed: [-3.445, 0, -0.92] as V3, // under the window, the head end against the left wall
};

// `clear` keeps the object between these screen edges, in pixels, so the buttons at the bottom never cover it
type CamView = { pos: V3; target: V3; fit?: { w: number; h: number; margin: number; clear?: { top: number; bottom: number } } };

export const VIEWS: Record<string, CamView> = {
  intro: { pos: [8.5, 6.5, 9.5], target: [-0.2, 1.0, -2.0] },
  overview: { pos: [3.7, 2.55, 3.4], target: [-0.35, 1.05, -2.05] },
  desk: { pos: [0.55, 1.95, -0.95], target: [-0.1, 1.25, -2.86] }, // over his shoulder while the keyboard types
  monitor: { pos: [-0.1, 1.29, -1.8], target: L.screen.center, fit: { w: 1.04, h: 0.62, margin: 0.8 } },
  phone: { pos: [0.78, 1.13, -1.7], target: L.phoneUp, fit: { w: 0.08, h: 0.162, margin: 1, clear: { top: 16, bottom: 102 } } },
  shelf: { pos: [-1.6, 1.35, -0.75], target: [-2.55, 1.05, -3.0] },
  printer: { pos: [2.15, 1.45, -1.55], target: [2.75, 0.75, -2.75] },
  coffee: { pos: [-0.75, 1.25, -0.55], target: [-2.15, 0.5, -1.95] },
  mail: { pos: [1.35, 1.3, -1.45], target: [1.0, 0.82, -2.3] },
};
