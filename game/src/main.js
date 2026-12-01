// Emberfall Vale — the game loop. One job: wire input, the day-night
// clock, weather, wolves and the camera together, and run the frames.

import { CONFIG } from './config.js';
import { createWorld } from './world.js';
import { createPlayer, updatePlayer, hurtPlayer, eatBerry, eatMeal } from './player.js';
import { spawnNightWolves, updateWolves, damageWolf } from './enemies.js';
import {
  createInventory, gatherSwing, buildStructure, cookMeal, pickupDrops,
} from './crafting.js';
import { render, daylightFactor } from './render.js';
import { ensureAudio, sfx } from './audio.js';
import { applyShotPreset } from './shots.js';
import { mulberry32, range } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = 20261130;

const state = {
  world: createWorld(seed),
  player: null,
  inventory: createInventory(),
  wolves: [],
  day: 1,
  timeOfDay: 0.08, // just after dawn
  weather: { raining: false, drops: [], nextChange: 25 },
  camera: { x: 0, y: 0 },
  mode: 'title', // title | play | dead
  log: ['Welcome to Emberfall Vale. Gather wood and stone before dark.'],
  score: 0,
  selectedSlot: 0,
  nightSpawned: false,
  rng: mulberry32(seed + 7),
};
state.player = createPlayer(state.world);

const input = { up: false, down: false, left: false, right: false };
let mouse = { x: 0, y: 0, down: false };

function logLine(text) {
  state.log.push(text);
  if (state.log.length > 6) state.log.shift();
}

function startGame() {
  if (state.mode !== 'title') return;
  ensureAudio();
  state.mode = 'play';
  logLine('Day 1 — gather wood, stone and berries before night falls.');
}

// --- input ---
const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

window.addEventListener('keydown', (e) => {
  if (KEYMAP[e.code] !== undefined) {
    input[KEYMAP[e.code]] = true;
    e.preventDefault();
  }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') state.player.sprinting = true;
  if (e.repeat) return;
  if (state.mode === 'title' && (e.code === 'Enter' || e.code === 'Space')) startGame();
  if (state.mode === 'dead' && e.code === 'KeyR') location.reload();
  if (state.mode !== 'play') return;
  if (e.code === 'KeyE') doGather();
  if (e.code === 'KeyH') {
    if (eatBerry(state.player, state.inventory)) { logLine('Ate a berry (+26 hunger).'); sfx.eat(); }
    else if (eatMeal(state.player, state.inventory)) { logLine('Ate a cooked meal (+55 hunger).'); sfx.eat(); }
    else logLine('Nothing to eat — gather berries first.');
  }
  if (e.code === 'KeyC') logLine(cookMeal(state.world, state.player, state.inventory));
  if (e.code === 'Digit1') state.selectedSlot = 0;
  if (e.code === 'Digit2') tryBuild('torch');
  if (e.code === 'Digit3') tryBuild('campfire');
  if (e.code === 'Digit4') tryBuild('wall');
  if (e.code === 'Space') doAttack();
});

window.addEventListener('keyup', (e) => {
  if (KEYMAP[e.code] !== undefined) input[KEYMAP[e.code]] = false;
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') state.player.sprinting = false;
});

canvas.addEventListener('mousedown', (e) => {
  if (state.mode === 'title') { startGame(); return; }
  if (state.mode !== 'play') return;
  const rect = canvas.getBoundingClientRect();
  mouse = { x: e.clientX - rect.left, y: e.clientY - rect.top, down: true };
  doAttack();
});

canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = e.clientX - rect.left;
  mouse.y = e.clientY - rect.top;
});

function doGather() {
  const msg = gatherSwing(state.world, state.player, state.inventory);
  if (msg) {
    state.score += 1;
    logLine(msg);
    sfx.chop();
  } else {
    state.player.swingTimer = CONFIG.axeSwingSec;
    sfx.chop();
  }
}

function doAttack() {
  const p = state.player;
  p.swingTimer = CONFIG.axeSwingSec;
  // Swing toward the mouse: hit the nearest wolf in reach in that direction.
  const wx = mouse.x + state.camera.x;
  const wy = mouse.y + state.camera.y;
  let best = null;
  let bestD = CONFIG.playerReach + 30;
  for (const wolf of state.wolves) {
    if (wolf.hp <= 0) continue;
    const d = Math.hypot(wolf.x - p.x, wolf.y - p.y);
    if (d < bestD) { bestD = d; best = wolf; }
  }
  if (best) {
    const died = damageWolf(best, CONFIG.axeDamage, p.x, p.y);
    sfx.chop();
    if (died) {
      state.world.drops.push({ item: 'meat', amount: 2, x: best.x, y: best.y, taken: false });
      logLine('Felled a shadewolf — it dropped meat.');
      sfx.wolfDie();
    } else {
      logLine('Your axe bites the shadewolf.');
    }
  }
}

function tryBuild(kind) {
  const built = buildStructure(state.world, state.player, state.inventory, kind);
  if (built) {
    const names = { campfire: 'Built a campfire — its light holds the night back.', torch: 'Planted a torch.', wall: 'Raised a wooden wall.' };
    logLine(names[kind]);
    sfx.build();
  } else {
    const need = Object.entries(CONFIG.recipes[kind]).map(([i, c]) => `${c} ${i}`).join(' + ');
    logLine(`Cannot build ${kind} — need ${need}.`);
  }
}

// --- weather ---
function updateWeather(dt) {
  const w = state.weather;
  w.nextChange -= dt;
  if (w.nextChange <= 0) {
    w.nextChange = range(state.rng, 18, 40);
    w.raining = state.rng() < 0.3;
    if (w.raining) {
      w.drops = Array.from({ length: 90 }, () => ({
        x: state.rng() * 1400, y: state.rng() * 800, fall: 0,
      }));
    }
  }
  if (w.raining) {
    for (const d of w.drops) d.fall += dt * 620;
  }
}

// --- main loop ---
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.mode === 'play') update(dt);
  // Camera follows the player, clamped to the world.
  const W = canvas.width;
  const H = canvas.height;
  state.camera.x = clamp(state.player.x - W / 2, -40, state.world.w - W + 40);
  state.camera.y = clamp(state.player.y - H / 2, -40, state.world.h - H + 40);
  render(ctx, state);
  requestAnimationFrame(frame);
}

function update(dt) {
  const p = state.player;
  updatePlayer(p, input, dt, state.world);

  // The clock: a day is CONFIG.dayLengthSec seconds.
  state.timeOfDay += dt / CONFIG.dayLengthSec;
  if (state.timeOfDay >= 1) {
    state.timeOfDay -= 1;
    state.day += 1;
    p.daysSurvived = state.day;
    state.nightSpawned = false;
    logLine(`Day ${state.day} dawns. The vale is quiet — for now.`);
  }
  const isNight = state.timeOfDay >= CONFIG.nightStart && state.timeOfDay < CONFIG.nightEnd;
  if (isNight && !state.nightSpawned) {
    state.nightSpawned = true;
    state.wolves = spawnNightWolves(state.world, state.day, state.rng);
    logLine(`Night ${state.day} — shadewolves hunt. Stay near firelight!`);
    sfx.night();
  }
  if (!isNight) state.wolves = state.wolves.filter((w) => w.hp > 0);

  const bite = updateWolves(state.wolves, p, state.world, dt, state.rng);
  if (bite) {
    hurtPlayer(p, CONFIG.wolfDamage);
    logLine('A shadewolf bites you!');
    sfx.hurt();
  }
  const picked = pickupDrops(state.world, p, state.inventory);
  if (picked) { logLine(picked); sfx.pickup(); }

  updateWeather(dt);
  // Warmth: standing near a campfire at night slowly restores health.
  if (isNight) {
    const fire = state.world.structures.find((s) => s.kind === 'campfire'
      && Math.hypot(s.x - p.x, s.y - p.y) < CONFIG.campfireWarmRadius);
    if (fire) p.health = Math.min(CONFIG.maxHealth, p.health + 1.2 * dt);
  }
  if (p.health <= 0 && state.mode === 'play') {
    state.mode = 'dead';
    logLine('You did not survive the vale.');
  }
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// Screenshot presets start the game immediately in a staged state.
if (shotName) {
  applyShotPreset(state, shotName);
  state.weather.raining = shotName === 'night';
  if (state.weather.raining) {
    state.weather.drops = Array.from({ length: 90 }, () => ({
      x: state.rng() * 1400, y: state.rng() * 800, fall: 0,
    }));
  }
}

// Debug hook: the live state, for play-testing from a console.
window.__emberfall = state;

requestAnimationFrame(frame);
