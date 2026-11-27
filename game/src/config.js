// Gobble Dash — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  width: 64,
  height: 56,
  speed: 340,
  dashSpeed: 760,
  dashTime: 0.18,
  dashCooldown: 1.1,
  invulnerable: 1.5,
};

export const LIVES = 3;

/** One stage per stop on the run to freedom. Each needs corn before its gate opens. */
export const STAGES = [
  { name: 'Farmyard', need: 3, knifeInterval: 0.95, knifeSpeed: 230, farmerSpeed: 148, sight: 420, ovens: 0, hay: 3 },
  { name: 'Barn', need: 4, knifeInterval: 0.72, knifeSpeed: 285, farmerSpeed: 172, sight: 460, ovens: 1, hay: 2 },
  { name: 'Kitchen', need: 5, knifeInterval: 0.52, knifeSpeed: 335, farmerSpeed: 198, sight: 520, ovens: 2, hay: 1 },
];

export const KNIFE = { width: 34, height: 64, dodgePoints: 2 };
export const CORN = { size: 26, points: 10 };
export const FEATHER = { size: 20, points: 5, speedBoost: 1.35, boostTime: 3 };
export const GATE = { x: 1184, y: 288, width: 72, height: 332 };
export const FARMER = { width: 58, height: 84 };

/** How many falling things can exist at once; the pool is allocated once, at boot. */
export const POOL_SIZE = 48;

/** Distance in metres the turkey covers per stage, for the HUD escape meter. */
export const STAGE_METRES = 120;

export const PALETTE = {
  backdrop: '#1a120b',
  sky: '#f2a65a',
  skyTop: '#e07840',
  grass: '#7a9a3d',
  grassDark: '#5d7a2e',
  dirt: '#b07a3e',
  barnWood: '#6e4526',
  barnDark: '#4a2c17',
  kitchenWall: '#e8d9b8',
  kitchenFloor: '#c98f5f',
  tile: '#d9c49a',
  player: '#8a5230',
  tail: ['#a0522d', '#d2691e', '#e8a33c'],
  head: '#e8e0d0',
  wattle: '#e5534b',
  beak: '#f2a93b',
  knife: '#d7dce3',
  handle: '#5a3a22',
  corn: '#f2c94c',
  feather: '#f5efe0',
  farmerShirt: '#3e6fb0',
  farmerOveralls: '#2f4d7d',
  farmerSkin: '#e8b98a',
  farmerHat: '#d9c06a',
  hay: '#e0b64f',
  hayDark: '#b98f2e',
  oven: '#3a3a42',
  ovenGlow: '#ff7a2a',
  gate: '#7a4a26',
  gateLight: '#ffe9a8',
  panel: '#241a10',
  text: '#fff3d6',
  muted: '#d8b98a',
  danger: '#ff5a3c',
  ok: '#9be15d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-dash.best';
