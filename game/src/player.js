// Emberfall Vale — the survivor. One job: the player's body (position,
// health, hunger, stamina) and how it moves, tires and heals.

import { CONFIG } from './config.js';

export function createPlayer(world) {
  return {
    x: world.clearing.x,
    y: world.clearing.y,
    vx: 0,
    vy: 0,
    facing: 1, // 1 right, -1 left
    health: CONFIG.maxHealth,
    hunger: CONFIG.maxHunger,
    stamina: CONFIG.maxStamina,
    sprinting: false,
    swingTimer: 0, // axe swing animation, seconds left
    swingTarget: null,
    hurtTimer: 0, // red flash after a wolf bite
    walkPhase: 0,
    moving: false,
    daysSurvived: 1,
  };
}

export function updatePlayer(player, input, dt, world) {
  const speed = CONFIG.playerSpeed * (player.sprinting && player.stamina > 1 ? 1.45 : 1);
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(mx, my);
  if (len > 0) {
    mx /= len;
    my /= len;
    player.moving = true;
    player.walkPhase += dt * 9;
    if (mx !== 0) player.facing = mx > 0 ? 1 : -1;
  } else {
    player.moving = false;
  }

  player.x = clamp(player.x + mx * speed * dt, 40, world.w - 40);
  player.y = clamp(player.y + my * speed * dt, 40, world.h - 40);

  if (player.sprinting && player.moving && player.stamina > 0) {
    player.stamina = Math.max(0, player.stamina - CONFIG.staminaDrainPerSec * dt);
  } else {
    player.stamina = Math.min(CONFIG.maxStamina, player.stamina + CONFIG.staminaRegenPerSec * dt);
  }

  // Hunger always drains; an empty belly eats health instead.
  player.hunger = Math.max(0, player.hunger - CONFIG.hungerDrainPerSec * dt);
  if (player.hunger <= 0) {
    player.health = Math.max(0, player.health - CONFIG.hungerStarvePerSec * dt);
  } else if (player.hunger > 60 && player.health > 0) {
    player.health = Math.min(CONFIG.maxHealth, player.health + CONFIG.healthRegenPerSec * dt);
  }

  if (player.swingTimer > 0) player.swingTimer -= dt;
  if (player.hurtTimer > 0) player.hurtTimer -= dt;
}

export function hurtPlayer(player, amount) {
  player.health = Math.max(0, player.health - amount);
  player.hurtTimer = 0.45;
}

export function eatBerry(player, inventory) {
  if (inventory.berry <= 0) return false;
  inventory.berry -= 1;
  player.hunger = Math.min(CONFIG.maxHunger, player.hunger + 26);
  player.health = Math.min(CONFIG.maxHealth, player.health + 4);
  return true;
}

export function eatMeal(player, inventory) {
  if (inventory.meal <= 0) return false;
  inventory.meal -= 1;
  player.hunger = Math.min(CONFIG.maxHunger, player.hunger + 55);
  player.health = Math.min(CONFIG.maxHealth, player.health + 12);
  return true;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
