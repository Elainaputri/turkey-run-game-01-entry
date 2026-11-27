// The screenshot scenes behind ?shot=start|play|kitchen|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by
// a simple autopilot (head for the lowest corn, then the gate, while keeping
// clear of knives, ovens and Hank), so the frame is what a short game really
// looks like and the same seed always gives the same frame.
import { FIELD, GATE, STEP } from './config.js';
import { EVENT_OVER, EVENT_ESCAPED, KIND_KNIFE } from './world.js';
import { SCREEN_ESCAPED, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 22;
const KITCHEN_SECONDS = 75;
const END_LIMIT_SECONDS = 120;
const SAMPLE = 1 / 30;
/** How far ahead, in seconds, the autopilot checks a move: the play scenes look far ahead; the end scene barely looks, so it gets caught like a hurried player. */
const HORIZON_PLAY = 0.8;
const HORIZON_END = 0.22;
const MARGIN = 14;

/** Seconds until moving in `dir` runs the turkey into a knife; Infinity when it never does. */
function timeToKnife(state, dir, horizon) {
  const player = state.player;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(FIELD.width - player.width, Math.max(0, player.x + dir.x * 340 * t));
    const y = Math.min(620 - player.height, Math.max(140, player.y + dir.y * 340 * t));
    for (const item of state.items) {
      if (!item.active || item.kind !== KIND_KNIFE) continue;
      const iy = item.y + item.speed * t;
      if (iy + item.height > y && iy < y + player.height && item.x < x + player.width + MARGIN && item.x + item.width > x - MARGIN) return t;
    }
  }
  return Infinity;
}

/** Score one steering choice: knife-free time, distance from Hank after the move, and progress toward the target. */
function candidateScore(state, cand, horizon, tx, ty) {
  const player = state.player;
  const t = timeToKnife(state, cand, horizon);
  const nx = Math.min(FIELD.width - player.width, Math.max(0, player.x + cand.x * 340 * 0.5));
  const ny = Math.min(620 - player.height, Math.max(140, player.y + cand.y * 340 * 0.5));
  const fdx = nx + player.width / 2 - (state.farmer.x + 29);
  const fdy = ny + player.height / 2 - (state.farmer.y + 42);
  const fd = Math.hypot(fdx, fdy);
  const gx = tx - (player.x + player.width / 2);
  const gy = ty - (player.y + player.height / 2);
  const glen = Math.hypot(gx, gy) || 1;
  const toward = (cand.x * gx + cand.y * gy) / glen;
  return { t, fd, toward };
}

/** Steer toward the target while dodging knives and keeping clear of Hank; dash when Hank is close. */
function autopilot(state, horizon) {
  const player = state.player;
  let target = null;
  if (state.gateOpen) {
    target = { x: GATE.x + GATE.width / 2, y: GATE.y + GATE.height / 2 };
  } else {
    let corn = null;
    for (const item of state.items) {
      if (item.active && item.kind !== KIND_KNIFE && (corn === null || item.y > corn.y)) corn = item;
    }
    if (corn !== null) target = { x: corn.x + corn.width / 2, y: corn.y + corn.height / 2 };
  }
  if (target === null) target = { x: FIELD.width / 2, y: 500 };
  // Hank is close: the target becomes away from him, not the corn.
  const fdx = player.x + player.width / 2 - (state.farmer.x + 29);
  const fdy = player.y + player.height / 2 - (state.farmer.y + 42);
  const fdist = Math.hypot(fdx, fdy);
  if (fdist < 220) {
    target = {
      x: player.x + player.width / 2 + (fdx / (fdist || 1)) * 300,
      y: player.y + player.height / 2 + (fdy / (fdist || 1)) * 300,
    };
  }
  const D = 1 / Math.SQRT2;
  const candidates = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: -1 },
    { x: 0, y: 1 },
    { x: D, y: D },
    { x: D, y: -D },
    { x: -D, y: D },
    { x: -D, y: -D },
    { x: 0, y: 0 },
  ];
  let best = candidates[0];
  let bestKey = null;
  for (const cand of candidates) {
    const s = candidateScore(state, cand, horizon, target.x, target.y);
    // Safety first (stay 180px clear of Hank), then knife-free time, then progress.
    const key = [s.fd >= 180 ? 1 : 0, Math.min(s.t, horizon), s.toward];
    if (bestKey === null || key[0] > bestKey[0]
      || (key[0] === bestKey[0] && key[1] > bestKey[1] + 0.1)
      || (key[0] === bestKey[0] && Math.abs(key[1] - bestKey[1]) <= 0.1 && key[2] > bestKey[2])) {
      bestKey = key;
      best = cand;
    }
  }
  const dash = fdist < 140 && player.dashCooldown <= 0;
  return { move: best, dash };
}

/**
 * Set `world` to the named scene (start, play, kitchen or end; any other name
 * is start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'kitchen' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, { x: 0, y: 0 }, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const horizon = name === 'end' ? HORIZON_END : HORIZON_PLAY;
  const limit = name === 'play' ? PLAY_SECONDS : name === 'kitchen' ? KITCHEN_SECONDS : END_LIMIT_SECONDS;
  let escaped = false;
  for (let index = 0; index < limit / STEP; index += 1) {
    const { move, dash } = autopilot(world.state, horizon);
    const events = world.step(STEP, move, dash, false);
    if (events & EVENT_ESCAPED) {
      escaped = true;
      break;
    }
    if (events & EVENT_OVER) break;
    if (name === 'kitchen' && world.state.stage === 2 && world.state.stageElapsed > 6) break;
  }
  if (escaped) return { screen: SCREEN_ESCAPED, best: world.state.score };
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
