// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Flat autumn shapes (a turkey, Farmer Hank, carving
// knives, corn, haystacks, ovens, the gate out), canvas text for the HUD and
// the panels. Text that holds a number is rebuilt only when the number changes,
// so a frame allocates nothing.

import { FIELD, FONT, GATE, LIVES, PALETTE, STAGES, STAGE_METRES } from './config.js';
import { KIND_CORN, KIND_FEATHER } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_ESCAPED = 'escaped';

/** The panel's width; its height grows with its lines: room for the title, the lines and the prompt. */
const PANEL = { width: 640, top: 150, line: 32, bottom: 72 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, ratio: 1 };
  const scoreLabel = cachedLabel('Score ');
  const distLabel = cachedLabel('');
  const finalLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
    view.ratio = ratio;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawFence(y) {
    context.fillStyle = PALETTE.barnWood;
    context.fillRect(0, y, FIELD.width, 8);
    context.fillRect(0, y + 34, FIELD.width, 8);
    for (let x = 30; x < FIELD.width; x += 120) {
      context.fillRect(x, y - 12, 14, 62);
    }
  }

  function drawFarmyard(state) {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(1, PALETTE.sky);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    context.fillStyle = '#fff2b0';
    context.beginPath();
    context.arc(1120, 110, 52, 0, Math.PI * 2);
    context.fill();
    // Barn silhouette on the horizon.
    context.fillStyle = PALETTE.barnDark;
    context.fillRect(60, 300, 220, 180);
    context.beginPath();
    context.moveTo(40, 300);
    context.lineTo(170, 220);
    context.lineTo(300, 300);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, FIELD.groundY - 140, FIELD.width, 140);
    context.fillStyle = PALETTE.grassDark;
    for (let x = 0; x < FIELD.width; x += 90) {
      context.fillRect(x, FIELD.groundY - 140 + ((x * 7) % 40), 46, 10);
    }
    drawFence(FIELD.groundY - 150);
    context.fillStyle = PALETTE.dirt;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    // Pumpkins.
    context.fillStyle = '#e07830';
    for (const px of [420, 900, 1060]) {
      context.beginPath();
      context.ellipse(px, FIELD.groundY - 18, 26, 20, 0, 0, Math.PI * 2);
      context.fill();
    }
    void state;
  }

  function drawBarn() {
    context.fillStyle = PALETTE.barnWood;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.barnDark;
    for (let y = 0; y < FIELD.height; y += 86) context.fillRect(0, y, FIELD.width, 10);
    for (let x = 0; x < FIELD.width; x += 160) context.fillRect(x, 0, 12, FIELD.height);
    context.fillStyle = '#3a2412';
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = '#ffe9a8';
    context.beginPath();
    context.arc(640, 120, 26, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.hay;
    context.beginPath();
    context.arc(120, FIELD.groundY - 30, 60, Math.PI, 0);
    context.fill();
    context.beginPath();
    context.arc(1160, FIELD.groundY - 24, 46, Math.PI, 0);
    context.fill();
  }

  function drawKitchen() {
    context.fillStyle = PALETTE.kitchenWall;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    context.fillStyle = PALETTE.tile;
    for (let y = 0; y < FIELD.groundY; y += 64) {
      for (let x = (y / 64) % 2 === 0 ? 0 : 32; x < FIELD.width; x += 64) {
        context.fillRect(x, y, 60, 60);
      }
    }
    // Counter with a roast pan and the carving board.
    context.fillStyle = '#8a5a34';
    context.fillRect(0, 150, FIELD.width, 26);
    context.fillStyle = '#5a3a22';
    context.fillRect(180, 120, 150, 30);
    context.fillStyle = PALETTE.kitchenFloor;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = '#a87a4e';
    for (let x = 0; x < FIELD.width; x += 128) context.fillRect(x, FIELD.groundY, 4, FIELD.height - FIELD.groundY);
  }

  /** A falling carving knife, point down: a flat blade over a brown handle. */
  function drawKnife(item) {
    const handle = item.height * 0.35;
    context.fillStyle = PALETTE.handle;
    context.fillRect(item.x + item.width * 0.4, item.y, item.width * 0.2, handle);
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(item.x, item.y + handle);
    context.lineTo(item.x + item.width, item.y + handle);
    context.lineTo(item.x + item.width / 2, item.y + item.height);
    context.closePath();
    context.fill();
  }

  /** The turkey: a fan of three tail colours, a brown body, a head, beak and wattle, running legs. */
  function drawTurkey(player, elapsed) {
    const cx = player.x + player.width / 2;
    const base = player.y + player.height;
    const run = Math.sin(elapsed * 14) * 6;
    const dir = player.face >= 0 ? 1 : -1;
    // Dash streak.
    if (player.dashTime > 0) {
      context.fillStyle = 'rgba(255,233,168,0.35)';
      context.fillRect(player.x - dir * 46, player.y + 8, 46, player.height - 12);
    }
    for (let index = 0; index < 3; index += 1) {
      context.fillStyle = PALETTE.tail[index];
      context.beginPath();
      context.arc(cx - dir * 8, base - 12, player.width * (0.62 - index * 0.12), Math.PI, 0);
      context.fill();
    }
    context.fillStyle = PALETTE.player;
    context.beginPath();
    context.ellipse(cx, base - 14, player.width * 0.34, player.height * 0.72, 0, 0, Math.PI * 2);
    context.fill();
    // Legs.
    context.fillStyle = '#f2a93b';
    context.fillRect(cx - 12 + run, base - 8, 5, 10);
    context.fillRect(cx + 7 - run, base - 8, 5, 10);
    // Head, beak, wattle on the facing side.
    const hx = cx + dir * 16;
    context.fillStyle = PALETTE.head;
    context.beginPath();
    context.arc(hx, base - 52, 13, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.beak;
    context.beginPath();
    context.moveTo(hx + dir * 10, base - 54);
    context.lineTo(hx + dir * 24, base - 49);
    context.lineTo(hx + dir * 10, base - 45);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wattle;
    context.fillRect(hx - 2, base - 42, 7, 12);
    context.fillStyle = '#222';
    context.beginPath();
    context.arc(hx + dir * 5, base - 55, 2.5, 0, Math.PI * 2);
    context.fill();
  }

  /** Farmer Hank: straw hat, red-checked shirt, blue overalls, angry eyebrows. */
  function drawFarmer(farmer, alert) {
    const cx = farmer.x + farmer.width / 2;
    const base = farmer.y + farmer.height;
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(farmer.x + 8, base - 52, farmer.width - 16, 52);
    context.fillStyle = '#c94f3d';
    context.fillRect(farmer.x + 4, base - 66, farmer.width - 8, 18);
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(cx, base - 76, 15, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.farmerHat;
    context.fillRect(cx - 20, base - 92, 40, 8);
    context.fillRect(cx - 12, base - 106, 24, 16);
    // Arms reaching toward the turkey.
    context.fillStyle = PALETTE.farmerSkin;
    context.fillRect(farmer.x + (farmer.face >= 0 ? farmer.width - 6 : -4), base - 60, 12, 26);
    if (alert > 0.5) {
      text('!', cx, base - 116, 34, PALETTE.danger, 'center');
    }
  }

  function drawHaystack(hay) {
    context.fillStyle = PALETTE.hay;
    context.beginPath();
    context.arc(hay.x + hay.width / 2, hay.y + hay.height, hay.width / 2, Math.PI, 0);
    context.fill();
    context.fillStyle = PALETTE.hayDark;
    for (let i = 0; i < 5; i += 1) {
      context.fillRect(hay.x + 14 + i * 18, hay.y + hay.height - 34 - (i % 2) * 12, 4, 26);
    }
  }

  function drawOven(oven, elapsed) {
    context.fillStyle = PALETTE.oven;
    context.fillRect(oven.x, oven.y, oven.width, oven.height);
    const flicker = 0.6 + Math.sin(elapsed * 9 + oven.x) * 0.4;
    context.fillStyle = `rgba(255,122,42,${0.55 + flicker * 0.45})`;
    context.fillRect(oven.x + 16, oven.y + 14, oven.width - 32, oven.height - 28);
    context.fillStyle = '#222';
    context.fillRect(oven.x + 16, oven.y + oven.height - 14, oven.width - 32, 6);
    text('HOT!', oven.x + oven.width / 2, oven.y - 8, 20, PALETTE.ovenGlow, 'center');
  }

  function drawGate(gate, open, elapsed) {
    context.fillStyle = PALETTE.gate;
    context.fillRect(gate.x, gate.y, gate.width, gate.height);
    const glow = open ? 0.65 + Math.sin(elapsed * 5) * 0.35 : 0.12;
    context.fillStyle = `rgba(255,233,168,${glow})`;
    context.fillRect(gate.x + 10, gate.y + 12, gate.width - 20, gate.height - 24);
    context.fillStyle = PALETTE.panel;
    context.fillRect(gate.x + gate.width / 2 - 4, gate.y + gate.height / 2 - 4, 8, 8);
    text(open ? 'ESCAPE!' : 'LOCKED', gate.x + gate.width / 2, gate.y - 10, 20, open ? PALETTE.ok : PALETTE.danger, 'center');
  }

  function drawField(state) {
    if (state.stage === 0) drawFarmyard(state);
    else if (state.stage === 1) drawBarn();
    else drawKitchen();
    for (const hay of state.haystacks) drawHaystack(hay);
    for (const oven of state.ovens) drawOven(oven, state.elapsed);
    drawGate(GATE, state.gateOpen, state.elapsed);
    for (const item of state.items) {
      if (!item.active) continue;
      if (item.kind === KIND_CORN) {
        context.fillStyle = PALETTE.corn;
        context.beginPath();
        context.ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width / 3, item.height / 2, 0, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#7a9a3d';
        context.fillRect(item.x + item.width / 2 - 2, item.y - 6, 4, 8);
      } else if (item.kind === KIND_FEATHER) {
        context.fillStyle = PALETTE.feather;
        context.beginPath();
        context.ellipse(item.x + item.width / 2, item.y + item.height / 2, 6, 12, 0.5, 0, Math.PI * 2);
        context.fill();
      } else {
        drawKnife(item);
      }
    }
    const player = state.player;
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) {
      drawTurkey(player, state.elapsed);
    }
    drawFarmer(state.farmer, state.farmer.alert);
    if (state.hidden) text('HIDDEN in the hay!', player.x + player.width / 2, player.y - 12, 20, PALETTE.ok, 'center');
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    context.fillStyle = 'rgba(20,12,6,0.55)';
    context.fillRect(0, 0, FIELD.width, 64);
    text(scoreLabel(state.score), 24, 18, 28, PALETTE.text, 'left');
    const totalMetres = STAGES.length * STAGE_METRES;
    // distance already carries the completed stages' metres (see world.js).
    const metres = Math.floor(Math.min(totalMetres, state.distance));
    text(distLabel(metres) + 'm to freedom', FIELD.width / 2, 18, 28, PALETTE.text, 'center');
    // Escape progress bar under the distance.
    context.fillStyle = '#4a3418';
    context.fillRect(FIELD.width / 2 - 130, 52, 260, 8);
    context.fillStyle = PALETTE.ok;
    context.fillRect(FIELD.width / 2 - 130, 52, 260 * (metres / totalMetres), 8);
    const stage = STAGES[state.stage];
    text(`${stage.name}  Corn ${state.stageCorn}/${stage.need}`, FIELD.width - 24, 18, 24, PALETTE.text, 'right');
    // Lives as hearts.
    for (let life = 0; life < LIVES; life += 1) {
      context.fillStyle = life < state.lives ? PALETTE.wattle : '#5a4632';
      const hx = 24 + life * 34;
      context.beginPath();
      context.arc(hx + 8, 52, 8, 0, Math.PI * 2);
      context.arc(hx + 22, 52, 8, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.moveTo(hx, 56);
      context.lineTo(hx + 30, 56);
      context.lineTo(hx + 15, 72);
      context.closePath();
      context.fill();
    }
    // Dash cooldown.
    const dashReady = state.player.dashCooldown <= 0;
    context.fillStyle = '#4a3418';
    context.fillRect(130, 52, 110, 8);
    context.fillStyle = dashReady ? PALETTE.corn : '#8a7a5a';
    context.fillRect(130, 52, 110 * (dashReady ? 1 : 1 - state.player.dashCooldown / 1.1), 8);
    text(dashReady ? 'DASH READY' : 'dash...', 246, 46, 16, PALETTE.muted, 'left');
    if (state.farmer.alert > 0.5) {
      text('SPOTTED! RUN!', FIELD.width / 2, 84, 30, PALETTE.danger, 'center');
    }
    if (state.player.boostTime > 0) {
      text('FEATHER RUSH!', 24, 84, 22, PALETTE.corn, 'left');
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(20,12,6,0.82)';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.corn;
    context.lineWidth = 3;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.corn, 'center');
  }

  const TITLE_LINES = [
    'Thanksgiving is coming — and you are the dinner.',
    'Outrun Farmer Hank: farmyard, barn, kitchen.',
    'Dodge the carving knives. Avoid the hot ovens.',
    'Eat corn to open each gate. Hide in haystacks.',
    'Move: WASD / arrows / click. Dash: Space. Pause: P.',
    '',
  ];
  const PAUSED_LINES = ['Hank is waiting. The knives are waiting.'];
  const OVER_LINES = ['Farmer Hank caught you. The oven was already warm.', ''];
  const ESCAPED_LINES = ['You made it past the kitchen and into the wild!', 'Thanksgiving is cancelled — for you, at least.', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[5] = bestLabel(best);
      drawPanel('GOBBLE DASH', TITLE_LINES, 'Press Enter or click to start');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[1] = `${finalLabel(state.score)}   ${bestLabel(best)}`;
      drawPanel('CAUGHT FOR DINNER!', OVER_LINES, 'Press Enter or click to play again');
    } else if (screen === SCREEN_ESCAPED) {
      ESCAPED_LINES[2] = `${finalLabel(state.score)}   ${bestLabel(best)}`;
      drawPanel('ESCAPED!', ESCAPED_LINES, 'Press Enter or click to run again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view };
}
