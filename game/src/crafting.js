// Emberfall Vale — gathering and crafting. One job: the inventory, what
// an axe swing harvests, and what the player can build from it.

import { CONFIG } from './config.js';
import { nearestGatherable, nearestStructure } from './world.js';

export function createInventory() {
  return { wood: 0, stone: 0, fiber: 0, berry: 0, meal: 0, meat: 0 };
}

export function canAfford(inventory, recipe) {
  return Object.entries(recipe).every(([item, cost]) => (inventory[item] ?? 0) >= cost);
}

export function pay(inventory, recipe) {
  for (const [item, cost] of Object.entries(recipe)) inventory[item] -= cost;
}

// One axe swing at whatever gatherable is in reach. Returns a short
// message for the event log, or null when nothing is in reach.
export function gatherSwing(world, player, inventory) {
  const target = nearestGatherable(world, player.x, player.y, CONFIG.playerReach);
  if (!target) return null;
  player.swingTarget = target;
  player.swingTimer = CONFIG.axeSwingSec;
  target.hp -= 1;
  if (target.hp > 0) return null;
  const yields = CONFIG.yields[target.kind];
  for (const [item, amount] of Object.entries(yields)) {
    inventory[item] = (inventory[item] ?? 0) + amount;
  }
  const names = { tree: 'Felled a tree', rock: 'Broke a boulder', bush: 'Stripped a berry bush' };
  return `${names[target.kind]} (+${Object.entries(yields).map(([i, a]) => `${a} ${i}`).join(', ')})`;
}

// Build a structure at the player's feet. Returns its kind, or null.
export function buildStructure(world, player, inventory, kind) {
  const recipe = CONFIG.recipes[kind];
  if (!recipe || !canAfford(inventory, recipe)) return null;
  // Campfires and torches need a little clear ground around them.
  if (kind !== 'wall' && nearestStructure(world, player.x, player.y, 60, kind)) return null;
  pay(inventory, recipe);
  const structure = {
    kind,
    x: player.x + player.facing * 44,
    y: player.y + 26,
    lit: true,
    flicker: Math.random() * Math.PI * 2,
  };
  world.structures.push(structure);
  return structure;
}

// Cook berries into a filling meal at a nearby campfire.
export function cookMeal(world, player, inventory) {
  const fire = nearestStructure(world, player.x, player.y, 110, 'campfire');
  if (!fire) return 'No campfire near enough to cook at.';
  if (!canAfford(inventory, CONFIG.recipes.meal)) return 'Need 2 berries to cook a meal.';
  pay(inventory, CONFIG.recipes.meal);
  inventory.meal += 1;
  return 'Cooked a hearty meal (+55 hunger).';
}

export function pickupDrops(world, player, inventory) {
  let picked = null;
  for (const drop of world.drops) {
    if (drop.taken) continue;
    if (Math.hypot(drop.x - player.x, drop.y - player.y) < 36) {
      drop.taken = true;
      inventory[drop.item] = (inventory[drop.item] ?? 0) + drop.amount;
      picked = `Picked up ${drop.amount} ${drop.item}.`;
    }
  }
  return picked;
}
