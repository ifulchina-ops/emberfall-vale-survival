// Emberfall Vale — screenshot presets. One job: stage a real game state
// for each screenshot (?shot=day|night|build|gather), so the maker's
// screenshots are renders of the game's own code, mid-play.
//
// Each preset moves the player, sets the clock, stocks the inventory and
// places structures and wolves — then the normal loop takes over.

import { CONFIG } from './config.js';
import { createWolf } from './enemies.js';
import { mulberry32, range } from './random.js';

export function applyShotPreset(state, name) {
  const { world, player, inventory } = state;
  const rng = mulberry32(20261130 + name.length * 7919);
  state.mode = 'play';
  if (name === 'day') {
    state.timeOfDay = 0.3; // late morning, full light
    state.day = 1;
    inventory.wood = 6;
    inventory.stone = 4;
    inventory.fiber = 3;
    inventory.berry = 5;
    moveNear(player, world, 'tree');
  } else if (name === 'gather') {
    state.timeOfDay = 0.42; // afternoon
    state.day = 1;
    inventory.wood = 9;
    inventory.stone = 2;
    inventory.berry = 3;
    moveNear(player, world, 'tree');
    // Staged mid-swing pose: the axe stays raised for the screenshot.
    player.swingTimer = 60;
    const tree = nearestOf(world.trees, player);
    player.swingTarget = tree;
    if (tree) tree.hp = 1;
  } else if (name === 'build') {
    state.timeOfDay = 0.58; // golden dusk
    state.day = 1;
    inventory.wood = 14;
    inventory.stone = 8;
    inventory.fiber = 5;
    inventory.berry = 6;
    placeBuiltCamp(state, rng);
  } else if (name === 'night') {
    state.timeOfDay = 0.82; // deep night
    state.day = 2;
    inventory.wood = 11;
    inventory.stone = 6;
    inventory.fiber = 2;
    inventory.berry = 4;
    inventory.meat = 1;
    player.health = 82;
    player.hunger = 64;
    placeBuiltCamp(state, rng);
    // Wolves closing in at the edge of the firelight — close enough to
    // read clearly in the lit circle, red eyes and all. Mark the night as
    // already spawned, or the loop would replace these with edge spawns.
    state.nightSpawned = true;
    state.wolves = [];
    const fire = world.structures.find((s) => s.kind === 'campfire');
    const cx = fire ? fire.x : player.x;
    const cy = fire ? fire.y : player.y;
    for (let i = 0; i < 3; i++) {
      const angle = range(rng, 0, Math.PI * 2);
      const d = CONFIG.campfireLightRadius - range(rng, 50, 90);
      state.wolves.push(createWolf(cx + Math.cos(angle) * d, cy + Math.sin(angle) * d * 0.7, rng));
    }
  }
  state.log.push(shotCaption(name));
  return state;
}

function shotCaption(name) {
  return {
    day: 'Day 1 — the vale in morning light. Gather before dusk.',
    gather: 'Chopping pine for the night\'s campfire.',
    build: 'Camp built: fire, torch and a wall before dark.',
    night: 'Night 2 — the shadewolves circle the firelight.',
  }[name] || 'Emberfall Vale';
}

function moveNear(player, world, kind) {
  const list = kind === 'tree' ? world.trees : world.rocks;
  const target = list.find((e) => e.hp > 0);
  if (!target) return;
  player.x = target.x - 52;
  player.y = target.y + 30;
  player.facing = 1;
}

function nearestOf(list, player) {
  let best = null;
  let bestD = Infinity;
  for (const e of list) {
    if (e.hp <= 0) continue;
    const d = Math.hypot(e.x - player.x, e.y - player.y);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

function placeBuiltCamp(state, rng) {
  const { world, player } = state;
  player.x = world.clearing.x;
  player.y = world.clearing.y;
  world.structures.push(
    { kind: 'campfire', x: player.x - 120, y: player.y + 10, lit: true, flicker: 0.4 },
    { kind: 'torch', x: player.x + 70, y: player.y - 30, lit: true, flicker: 1.7 },
    { kind: 'wall', x: player.x - 70, y: player.y + 58, lit: true, flicker: 0 },
    { kind: 'wall', x: player.x - 26, y: player.y + 58, lit: true, flicker: 0 },
    { kind: 'wall', x: player.x + 18, y: player.y + 58, lit: true, flicker: 0 },
  );
}
