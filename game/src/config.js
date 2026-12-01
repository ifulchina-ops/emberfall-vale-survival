// Emberfall Vale — tuning constants. One job: every number the game
// balances on, so a balance change touches this file and nothing else.

export const CONFIG = {
  worldWidth: 2400,
  worldHeight: 1800,
  tile: 48,
  // A full day lasts two minutes; night is the dangerous third of it.
  dayLengthSec: 120,
  nightStart: 0.62, // fraction of the day when dusk begins
  nightEnd: 0.95, // fraction when dawn breaks
  playerSpeed: 205,
  playerRadius: 16,
  playerReach: 74,
  axeDamage: 34,
  axeSwingSec: 0.38,
  maxHealth: 100,
  maxHunger: 100,
  maxStamina: 100,
  hungerDrainPerSec: 0.55,
  hungerStarvePerSec: 2.2,
  staminaDrainPerSec: 26,
  staminaRegenPerSec: 18,
  healthRegenPerSec: 1.6, // only while well fed
  wolfHealth: 55,
  wolfSpeed: 132,
  wolfDamage: 9,
  wolfAttackSec: 0.9,
  wolfSpawnNight: 3, // wolves per night, +1 each later night
  campfireLightRadius: 260,
  torchLightRadius: 150,
  campfireWarmRadius: 200,
  // Recipes: what a build costs out of the inventory.
  recipes: {
    campfire: { wood: 5, stone: 3 },
    torch: { wood: 2, fiber: 1 },
    wall: { wood: 4 },
    meal: { berry: 2 }, // cooked at a campfire, restores hunger
  },
  // Gathering yields.
  yields: { tree: { wood: 3 }, rock: { stone: 3 }, bush: { berry: 2, fiber: 1 } },
  counts: { trees: 46, rocks: 26, bushes: 24, flowers: 90, stumps: 12 },
};
