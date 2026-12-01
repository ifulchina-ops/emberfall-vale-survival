// Emberfall Vale — world generation. One job: grow the vale (terrain,
// trees, rocks, berry bushes) from a seed, and answer "what is near here".

import { CONFIG } from './config.js';
import { mulberry32, pick, range, rangeInt } from './random.js';

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const w = CONFIG.worldWidth;
  const h = CONFIG.worldHeight;
  const margin = 90;

  const scatter = (count, make) => {
    const out = [];
    for (let i = 0; i < count; i++) {
      out.push(make(range(rng, margin, w - margin), range(rng, margin, h - margin)));
    }
    return out;
  };

  // Gentle terrain patches so the grass is not one flat green.
  const patches = scatter(70, (x, y) => ({
    x, y,
    r: range(rng, 60, 170),
    kind: pick(rng, ['meadow', 'meadow', 'dry', 'moss', 'flowers']),
  }));

  const trees = scatter(CONFIG.counts.trees, (x, y) => ({
    kind: 'tree', x, y,
    hp: 3,
    variant: pick(rng, ['pine', 'pine', 'oak']),
    sway: rng() * Math.PI * 2,
  }));
  const rocks = scatter(CONFIG.counts.rocks, (x, y) => ({
    kind: 'rock', x, y, hp: 3, size: range(rng, 0.8, 1.4),
  }));
  const bushes = scatter(CONFIG.counts.bushes, (x, y) => ({
    kind: 'bush', x, y, hp: 2, berries: rangeInt(rng, 2, 4),
  }));
  const flowers = scatter(CONFIG.counts.flowers, (x, y) => ({
    kind: 'flower', x, y, color: pick(rng, ['#e8b4d8', '#f2d06b', '#ffffff', '#c9a7f5']),
  }));
  const stumps = scatter(CONFIG.counts.stumps, (x, y) => ({ kind: 'stump', x, y }));

  // A pond in the south-west, a clearing near the middle: landmarks the
  // player can navigate by.
  const pond = { x: w * 0.24, y: h * 0.72, r: 150 };
  const clearing = { x: w * 0.5, y: h * 0.46, r: 130 };

  return {
    seed, w, h, patches, trees, rocks, bushes, flowers, stumps, pond, clearing,
    structures: [], // campfires, torches, walls the player builds
    drops: [], // meat and fibre left behind by wolves and gathering
  };
}

export function nearestGatherable(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  const consider = (list) => {
    for (const e of list) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bestD) { bestD = d; best = e; }
    }
  };
  consider(world.trees);
  consider(world.rocks);
  consider(world.bushes);
  return best;
}

export function nearestStructure(world, x, y, maxDist, kind) {
  let best = null;
  let bestD = maxDist;
  for (const s of world.structures) {
    if (kind && s.kind !== kind) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

export function insidePond(world, x, y) {
  return Math.hypot(x - world.pond.x, y - world.pond.y) < world.pond.r;
}
