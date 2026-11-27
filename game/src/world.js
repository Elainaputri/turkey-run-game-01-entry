// Gobble Dash rules and state, with no drawing and no browser in it: the
// turkey, Farmer Hank, falling carving knives, hot ovens, haystacks to hide in,
// corn and feathers, the three stages from farmyard to kitchen, and the gate
// out. step() advances one fixed step and returns what happened as bit flags,
// so the caller can react without the world knowing about screens or sound.
// Nothing here allocates after createWorld returns.

import { CORN, FEATHER, FIELD, FARMER, GATE, KNIFE, LIVES, PLAYER, POOL_SIZE, STAGES, STAGE_METRES } from './config.js';
import { createFarmer } from './farmer.js';

export const KIND_KNIFE = 0;
export const KIND_CORN = 1;
export const KIND_FEATHER = 2;

export const EVENT_CORN = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_STAGE = 8;
export const EVENT_ESCAPED = 16;
export const EVENT_SPOTTED = 32;
export const EVENT_FEATHER = 64;
export const EVENT_GATELOCKED = 128;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const player = {
    x: 0, y: 0, width: PLAYER.width, height: PLAYER.height,
    invulnerable: 0, dashTime: 0, dashCooldown: 0, boostTime: 0, face: 1,
  };
  const items = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    items.push({ active: false, kind: KIND_KNIFE, x: 0, y: 0, width: 0, height: 0, speed: 0 });
  }
  const farmerBox = createFarmer(random);
  const state = {
    player, farmer: farmerBox.farmer, items,
    ovens: [], haystacks: [],
    score: 0, lives: LIVES, stage: 0, stageCorn: 0, distance: 0,
    elapsed: 0, stageElapsed: 0, knifeTimer: 0, cornTimer: 0, featherTimer: 0,
    hidden: false, gateOpen: false, over: false, escaped: false,
  };

  function stageCfg() {
    return STAGES[state.stage];
  }

  function placeStageProps() {
    const cfg = stageCfg();
    state.ovens = [];
    state.haystacks = [];
    for (let i = 0; i < cfg.ovens; i += 1) {
      state.ovens.push({
        x: 420 + random() * 560, y: FIELD.groundY - 70, width: 120, height: 70,
      });
    }
    for (let i = 0; i < cfg.hay; i += 1) {
      state.haystacks.push({
        x: 120 + random() * 900, y: FIELD.groundY - 86, width: 110, height: 86,
      });
    }
  }

  function reset() {
    player.x = 90;
    player.y = FIELD.groundY - player.height - 4;
    player.invulnerable = 0;
    player.dashTime = 0;
    player.dashCooldown = 0;
    player.boostTime = 0;
    player.face = 1;
    for (const item of items) item.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.stage = 0;
    state.stageCorn = 0;
    state.distance = 0;
    state.elapsed = 0;
    state.stageElapsed = 0;
    state.knifeTimer = 0.8;
    state.cornTimer = 0.5;
    state.featherTimer = 6;
    state.hidden = false;
    state.gateOpen = false;
    state.over = false;
    state.escaped = false;
    farmerBox.reset(0);
    placeStageProps();
  }

  function freeItem() {
    for (let index = 0; index < items.length; index += 1) {
      if (!items[index].active) return items[index];
    }
    return null;
  }

  function spawnKnife() {
    const item = freeItem();
    if (item === null) return;
    const cfg = stageCfg();
    item.active = true;
    item.kind = KIND_KNIFE;
    item.width = KNIFE.width;
    item.height = KNIFE.height;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = cfg.knifeSpeed + random() * 70;
  }

  function spawnCorn() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_CORN;
    item.width = CORN.size;
    item.height = CORN.size;
    item.x = 60 + random() * (FIELD.width - 220);
    item.y = -item.height;
    item.speed = 150 + random() * 60;
  }

  function spawnFeather() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_FEATHER;
    item.width = FEATHER.size;
    item.height = FEATHER.size;
    item.x = 60 + random() * (FIELD.width - 220);
    item.y = -item.height;
    item.speed = 170;
  }

  function hurt(events) {
    state.lives -= 1;
    player.invulnerable = PLAYER.invulnerable;
    events |= EVENT_HIT;
    if (state.lives <= 0) {
      state.over = true;
      events |= EVENT_OVER;
    }
    return events;
  }

  function advanceStage(events) {
    if (state.stage >= STAGES.length - 1) {
      state.escaped = true;
      state.score += 200;
      return events | EVENT_ESCAPED;
    }
    state.stage += 1;
    state.stageCorn = 0;
    state.stageElapsed = 0;
    state.gateOpen = false;
    state.distance = state.stage * STAGE_METRES;
    player.x = 90;
    player.y = FIELD.groundY - player.height - 4;
    for (const item of items) item.active = false;
    farmerBox.reset(state.stage);
    placeStageProps();
    return events | EVENT_STAGE;
  }

  /**
   * One fixed step. `move` is a steering vector {x, y} (length 0..1), or a
   * click target {click: true, x, y} in field units. With `harmless` set (the
   * title screen's backdrop) things fall but nothing touches the player and
   * nothing scores.
   */
  function step(dt, move, dashPressed, harmless) {
    let events = 0;
    if (state.over || state.escaped) return events;
    const cfg = stageCfg();
    state.elapsed += dt;
    state.stageElapsed += dt;

    // Steering: keys give a direction; a click target steers toward the point.
    let mx = 0;
    let my = 0;
    if (move && move.click) {
      const dx = move.x - (player.x + player.width / 2);
      const dy = move.y - (player.y + player.height / 2);
      const len = Math.hypot(dx, dy);
      if (len > 14) {
        mx = dx / len;
        my = dy / len;
      }
    } else if (move) {
      mx = move.x;
      my = move.y;
    }
    if (mx !== 0) player.face = mx > 0 ? 1 : -1;

    if (dashPressed && player.dashCooldown <= 0 && (mx !== 0 || my !== 0)) {
      player.dashTime = PLAYER.dashTime;
      player.dashCooldown = PLAYER.dashCooldown;
      player.invulnerable = Math.max(player.invulnerable, PLAYER.dashTime + 0.08);
    }
    if (player.dashCooldown > 0) player.dashCooldown -= dt;
    if (player.dashTime > 0) player.dashTime -= dt;
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.boostTime > 0) player.boostTime -= dt;

    const speed = (player.dashTime > 0 ? PLAYER.dashSpeed : PLAYER.speed)
      * (player.boostTime > 0 ? FEATHER.speedBoost : 1);
    const ox = player.x;
    const oy = player.y;
    player.x = Math.min(FIELD.width - player.width, Math.max(0, player.x + mx * speed * dt));
    player.y = Math.min(FIELD.groundY - player.height, Math.max(140, player.y + my * speed * dt));
    state.distance += (Math.abs(player.x - ox) + Math.abs(player.y - oy)) / 120;

    // Hiding: inside a haystack Hank cannot see the turkey.
    state.hidden = false;
    for (const hay of state.haystacks) {
      if (overlaps(player, hay)) {
        state.hidden = true;
        break;
      }
    }

    if (farmerBox.update(dt, player, state.hidden, GATE, cfg)) events |= EVENT_SPOTTED;

    state.knifeTimer -= dt;
    if (state.knifeTimer <= 0) {
      spawnKnife();
      state.knifeTimer += Math.max(0.22, cfg.knifeInterval * (0.85 + random() * 0.3));
    }
    state.cornTimer -= dt;
    if (state.cornTimer <= 0) {
      spawnCorn();
      state.cornTimer += 1.1 + random() * 0.9;
    }
    state.featherTimer -= dt;
    if (state.featherTimer <= 0) {
      spawnFeather();
      state.featherTimer += 9 + random() * 6;
    }

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      item.y += item.speed * dt;
      if (item.y > FIELD.groundY) {
        item.active = false;
        if (item.kind === KIND_KNIFE && !harmless) state.score += KNIFE.dodgePoints;
        continue;
      }
      if (harmless || !overlaps(item, player)) continue;
      if (item.kind === KIND_CORN) {
        item.active = false;
        state.score += CORN.points;
        state.stageCorn += 1;
        events |= EVENT_CORN;
        if (state.stageCorn >= cfg.need) state.gateOpen = true;
      } else if (item.kind === KIND_FEATHER) {
        item.active = false;
        state.score += FEATHER.points;
        player.boostTime = FEATHER.boostTime;
        events |= EVENT_FEATHER;
      } else if (player.invulnerable === 0) {
        item.active = false;
        events = hurt(events);
        if (state.over) return events;
      }
    }

    if (!harmless) {
      for (const oven of state.ovens) {
        if (overlaps(player, oven) && player.invulnerable === 0) {
          events = hurt(events);
          player.y = Math.min(player.y, oven.y - player.height - 2);
          if (state.over) return events;
          break;
        }
      }
      if (overlaps(player, farmerBox.farmer) && player.invulnerable === 0) {
        events = hurt(events);
        const away = player.x < farmerBox.farmer.x ? -1 : 1;
        player.x = Math.min(FIELD.width - player.width, Math.max(0, player.x + away * 90));
        if (state.over) return events;
      }
      if (overlaps(player, GATE)) {
        if (state.gateOpen) {
          events = advanceStage(events);
          if (state.escaped) return events;
        } else {
          events |= EVENT_GATELOCKED;
        }
      }
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
