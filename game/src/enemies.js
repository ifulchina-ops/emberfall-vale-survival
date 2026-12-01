// Emberfall Vale — the night threat. One job: shadewolves (spawn, hunt,
// bite, flee from firelight) and what they drop when felled.

import { CONFIG } from './config.js';
import { range } from './random.js';

export function createWolf(x, y, rng) {
  return {
    kind: 'wolf',
    x, y,
    hp: CONFIG.wolfHealth,
    speed: CONFIG.wolfSpeed * range(rng, 0.9, 1.15),
    attackTimer: 0,
    biteFlash: 0,
    phase: rng() * Math.PI * 2,
    state: 'hunt', // hunt | flee
  };
}

export function spawnNightWolves(world, day, rng) {
  const count = CONFIG.wolfSpawnNight + Math.max(0, day - 1);
  const wolves = [];
  for (let i = 0; i < count; i++) {
    const edge = Math.floor(rng() * 4);
    let x;
    let y;
    if (edge === 0) { x = range(rng, 0, world.w); y = 60; }
    else if (edge === 1) { x = range(rng, 0, world.w); y = world.h - 60; }
    else if (edge === 2) { x = 60; y = range(rng, 0, world.h); }
    else { x = world.w - 60; y = range(rng, 0, world.h); }
    wolves.push(createWolf(x, y, rng));
  }
  return wolves;
}

export function updateWolves(wolves, player, world, dt, rng) {
  const fires = world.structures.filter((s) => s.kind === 'campfire' || s.kind === 'torch');
  for (const wolf of wolves) {
    if (wolf.hp <= 0) continue;
    wolf.phase += dt * 6;
    if (wolf.attackTimer > 0) wolf.attackTimer -= dt;
    if (wolf.biteFlash > 0) wolf.biteFlash -= dt;

    // Firelight repels: a wolf inside a campfire's glow backs away.
    let fleeX = 0;
    let fleeY = 0;
    for (const fire of fires) {
      const radius = fire.kind === 'campfire' ? CONFIG.campfireLightRadius : CONFIG.torchLightRadius;
      const d = Math.hypot(wolf.x - fire.x, wolf.y - fire.y);
      if (d < radius * 0.8) {
        fleeX += (wolf.x - fire.x) / (d || 1);
        fleeY += (wolf.y - fire.y) / (d || 1);
      }
    }
    let dx;
    let dy;
    if (fleeX !== 0 || fleeY !== 0) {
      wolf.state = 'flee';
      dx = fleeX;
      dy = fleeY;
    } else {
      wolf.state = 'hunt';
      dx = player.x - wolf.x;
      dy = player.y - wolf.y;
    }
    const len = Math.hypot(dx, dy) || 1;
    const wobble = wolf.state === 'hunt' ? Math.sin(wolf.phase) * 0.35 : 0;
    const nx = dx / len + -dy / len * wobble;
    const ny = dy / len + dx / len * wobble;
    wolf.x += nx * wolf.speed * dt;
    wolf.y += ny * wolf.speed * dt;

    // Bite when close, once per attack cooldown.
    const dist = Math.hypot(player.x - wolf.x, player.y - wolf.y);
    if (dist < 34 && wolf.attackTimer <= 0 && player.health > 0) {
      wolf.attackTimer = CONFIG.wolfAttackSec;
      wolf.biteFlash = 0.3;
      return { bite: wolf }; // the caller applies the damage
    }
  }
  return null;
}

export function damageWolf(wolf, amount, fromX, fromY) {
  wolf.hp -= amount;
  // Knockback away from the blow.
  const dx = wolf.x - fromX;
  const dy = wolf.y - fromY;
  const len = Math.hypot(dx, dy) || 1;
  wolf.x += (dx / len) * 26;
  wolf.y += (dy / len) * 26;
  return wolf.hp <= 0;
}
