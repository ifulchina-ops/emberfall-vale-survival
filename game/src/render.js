// Emberfall Vale — rendering. One job: draw the vale, its creatures and
// the HUD on the canvas, including the day-night light and the rain.

import { CONFIG } from './config.js';
import { insidePond } from './world.js';

const SKY = {
  dawn: '#e8a06b', day: '#9fc8e8', dusk: '#c96f4a', night: '#0c1424',
};

export function daylightFactor(timeOfDay) {
  // 1 at noon, 0 deep at night, smooth through dawn and dusk.
  const { nightStart, nightEnd } = CONFIG;
  if (timeOfDay < 0.06) return 0.25 + (timeOfDay / 0.06) * 0.65;
  if (timeOfDay < nightStart) return 1;
  if (timeOfDay < nightEnd) {
    const t = (timeOfDay - nightStart) / (nightEnd - nightStart);
    return 1 - t * 0.95;
  }
  return 0.05 + ((timeOfDay - nightEnd) / (1 - nightEnd)) * 0.2;
}

export function phaseName(timeOfDay) {
  if (timeOfDay < 0.06) return 'Dawn';
  if (timeOfDay < 0.45) return 'Morning';
  if (timeOfDay < CONFIG.nightStart) return 'Afternoon';
  if (timeOfDay < 0.78) return 'Dusk';
  if (timeOfDay < CONFIG.nightEnd) return 'Night';
  return 'Late night';
}

export function render(ctx, state) {
  const { world, player, wolves, timeOfDay, day, weather, camera, log, selectedSlot } = state;
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const light = daylightFactor(timeOfDay);

  // --- ground ---
  ctx.fillStyle = '#5d8a4a';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  drawGround(ctx, world, light);
  drawStructures(ctx, world, light);
  drawDrops(ctx, world);
  drawGatherables(ctx, world, light);
  drawWolves(ctx, wolves);
  drawPlayer(ctx, player);
  drawRain(ctx, weather, camera, W, H);
  ctx.restore();

  // --- night darkness + firelight ---
  if (light < 0.85) drawDarkness(ctx, state, W, H, light);

  // --- HUD (screen space) ---
  drawHud(ctx, state, W, H, light);
  drawLog(ctx, log, W, H);
  if (state.mode === 'title') drawTitle(ctx, W, H);
  if (state.mode === 'dead') drawGameOver(ctx, state, W, H);
  if (player.hurtTimer > 0) {
    ctx.fillStyle = `rgba(200,30,20,${player.hurtTimer * 0.5})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function drawGround(ctx, world, light) {
  // Water border around the island.
  ctx.fillStyle = '#2e6f8e';
  ctx.fillRect(-80, -80, world.w + 160, world.h + 160);
  // Sand beach, then grass.
  ctx.fillStyle = '#d9c48a';
  roundRect(ctx, 0, 0, world.w, world.h, 60);
  ctx.fill();
  ctx.fillStyle = shade('#6fa055', light);
  roundRect(ctx, 26, 26, world.w - 52, world.h - 52, 48);
  ctx.fill();
  // Terrain patches.
  for (const p of world.patches) {
    ctx.fillStyle = shade(
      p.kind === 'dry' ? '#8aa860' : p.kind === 'moss' ? '#4f7d44' : p.kind === 'flowers' ? '#7fae62' : '#79a95e',
      light,
    );
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.r, p.r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Pond.
  ctx.fillStyle = shade('#3f7fa3', light);
  ctx.beginPath();
  ctx.ellipse(world.pond.x, world.pond.y, world.pond.r, world.pond.r * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = shade('#5a9cc0', light);
  ctx.beginPath();
  ctx.ellipse(world.pond.x - 18, world.pond.y - 10, world.pond.r * 0.7, world.pond.r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  // Flowers and stumps.
  for (const f of world.flowers) {
    ctx.fillStyle = shade(f.color, light);
    ctx.beginPath();
    ctx.arc(f.x, f.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of world.stumps) {
    ctx.fillStyle = shade('#8a6a42', light);
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, 12, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGatherables(ctx, world, light) {
  for (const t of world.trees) {
    if (t.hp <= 0) continue;
    const sway = Math.sin(performance.now() / 900 + t.sway) * 2;
    ctx.fillStyle = shade('#6b4a2b', light);
    ctx.fillRect(t.x - 4, t.y - 6, 8, 22);
    if (t.variant === 'pine') {
      ctx.fillStyle = shade('#2f6b34', light);
      triangle(ctx, t.x + sway, t.y - 52, 30, 34);
      triangle(ctx, t.x + sway, t.y - 34, 38, 34);
      triangle(ctx, t.x + sway, t.y - 16, 46, 30);
    } else {
      ctx.fillStyle = shade('#4d8a3d', light);
      ctx.beginPath();
      ctx.arc(t.x + sway, t.y - 34, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = shade('#7fae4e', light);
      ctx.beginPath();
      ctx.arc(t.x + sway - 12, t.y - 42, 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const r of world.rocks) {
    if (r.hp <= 0) continue;
    ctx.fillStyle = shade('#8d8d94', light);
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 20 * r.size, 14 * r.size, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shade('#b5b5bc', light);
    ctx.beginPath();
    ctx.ellipse(r.x - 5 * r.size, r.y - 5 * r.size, 9 * r.size, 6 * r.size, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const b of world.bushes) {
    if (b.hp <= 0) continue;
    ctx.fillStyle = shade('#3d7a35', light);
    ctx.beginPath();
    ctx.arc(b.x, b.y - 8, 18, 0, Math.PI * 2);
    ctx.fill();
    if (b.berries > 0) {
      ctx.fillStyle = shade('#d94f6a', light);
      for (let i = 0; i < b.berries; i++) {
        ctx.beginPath();
        ctx.arc(b.x - 8 + i * 8, b.y - 12 - (i % 2) * 6, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawStructures(ctx, world, light) {
  for (const s of world.structures) {
    if (s.kind === 'campfire') {
      ctx.fillStyle = shade('#7a7a80', light);
      ctx.beginPath();
      ctx.ellipse(s.x, s.y + 8, 22, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = shade('#6b4a2b', light);
      ctx.fillRect(s.x - 14, s.y + 2, 28, 5);
      ctx.fillRect(s.x - 14, s.y + 2, 5, 28);
      const flick = 1 + Math.sin(performance.now() / 130 + s.flicker) * 0.18;
      ctx.fillStyle = '#ff9a2e';
      triangle(ctx, s.x, s.y - 26 * flick, 16 * flick, 26 * flick);
      ctx.fillStyle = '#ffd23e';
      triangle(ctx, s.x, s.y - 14 * flick, 9 * flick, 14 * flick);
    } else if (s.kind === 'torch') {
      ctx.fillStyle = shade('#6b4a2b', light);
      ctx.fillRect(s.x - 3, s.y - 14, 6, 26);
      ctx.fillStyle = '#ff9a2e';
      ctx.beginPath();
      ctx.arc(s.x, s.y - 18, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (s.kind === 'wall') {
      ctx.fillStyle = shade('#8a6a42', light);
      ctx.fillRect(s.x - 22, s.y - 20, 44, 12);
      ctx.fillStyle = shade('#a08050', light);
      ctx.fillRect(s.x - 22, s.y - 32, 44, 12);
    }
  }
}

function drawDrops(ctx, world) {
  for (const d of world.drops) {
    if (d.taken) continue;
    ctx.fillStyle = '#c65a4a';
    ctx.beginPath();
    ctx.arc(d.x, d.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(d.item === 'meat' ? 'MEAT' : d.item.toUpperCase(), d.x, d.y - 12);
  }
}

function drawWolves(ctx, wolves) {
  for (const wolf of wolves) {
    if (wolf.hp <= 0) continue;
    const bob = Math.sin(wolf.phase) * 2;
    // Pale grey-blue body: a shadewolf must read against dark ground.
    ctx.fillStyle = '#8b93a8';
    ctx.beginPath();
    ctx.ellipse(wolf.x, wolf.y + bob, 26, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(wolf.x + 21, wolf.y - 9 + bob, 12, 0, Math.PI * 2);
    ctx.fill();
    triangle(ctx, wolf.x + 14, wolf.y - 24 + bob, 9, 12);
    triangle(ctx, wolf.x + 26, wolf.y - 24 + bob, 9, 12);
    // Glowing eyes — the first thing you see at night.
    ctx.save();
    ctx.shadowColor = '#ff2e1f';
    ctx.shadowBlur = 10;
    ctx.fillStyle = wolf.state === 'flee' ? '#ffd23e' : '#ff2e1f';
    ctx.beginPath();
    ctx.arc(wolf.x + 24, wolf.y - 11 + bob, 4, 0, Math.PI * 2);
    ctx.arc(wolf.x + 17, wolf.y - 11 + bob, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Health pips above a hurt wolf.
    if (wolf.hp < CONFIG.wolfHealth) {
      ctx.fillStyle = '#222';
      ctx.fillRect(wolf.x - 16, wolf.y - 36 + bob, 32, 5);
      ctx.fillStyle = '#e84a3d';
      ctx.fillRect(wolf.x - 16, wolf.y - 36 + bob, 32 * (wolf.hp / CONFIG.wolfHealth), 5);
    }
  }
}

function drawPlayer(ctx, player) {
  const bob = player.moving ? Math.sin(player.walkPhase) * 3 : 0;
  ctx.save();
  ctx.translate(player.x, player.y + bob * 0.4);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 16, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: green tunic, skin head, brown boots.
  ctx.fillStyle = '#3f7a3a';
  roundRect(ctx, -11, -6, 22, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#e8b88a';
  ctx.beginPath();
  ctx.arc(0, -16, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a4a21';
  ctx.beginPath();
  ctx.arc(0, -19, 10, Math.PI, Math.PI * 2);
  ctx.fill();
  // Axe, raised while swinging.
  const swing = player.swingTimer > 0 ? (player.swingTimer / CONFIG.axeSwingSec) * -1.4 : -0.4;
  ctx.save();
  ctx.translate(player.facing * 12, -2);
  ctx.rotate(player.facing * swing);
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(-2, -14, 4, 22);
  ctx.fillStyle = '#b9bec6';
  ctx.beginPath();
  ctx.arc(0, -14, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawRain(ctx, weather, camera, W, H) {
  if (!weather.raining) return;
  ctx.strokeStyle = 'rgba(180,200,230,0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const drop of weather.drops) {
    const x = ((drop.x - camera.x) % (W + 40) + W + 40) % (W + 40) - 20;
    const y = ((drop.y - camera.y + drop.fall) % (H + 40) + H + 40) % (H + 40) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y + 12);
  }
  ctx.stroke();
}

let lightmap = null;

function drawDarkness(ctx, state, W, H, light) {
  const alpha = Math.min(0.82, (0.85 - light) * 1.1);
  // The darkness lives on its own canvas: cutting holes in it with
  // destination-out must not erase the world drawn underneath, so the
  // holes are cut on the lightmap and the lightmap is drawn over the game.
  if (!lightmap || lightmap.width !== W || lightmap.height !== H) {
    lightmap = document.createElement('canvas');
    lightmap.width = W;
    lightmap.height = H;
  }
  const lm = lightmap.getContext('2d');
  lm.clearRect(0, 0, W, H);
  lm.globalCompositeOperation = 'source-over';
  lm.fillStyle = `rgba(8,12,28,${alpha})`;
  lm.fillRect(0, 0, W, H);
  lm.globalCompositeOperation = 'destination-out';
  const holes = [];
  for (const s of state.world.structures) {
    if (s.kind === 'campfire') holes.push([s.x - state.camera.x, s.y - state.camera.y, CONFIG.campfireLightRadius]);
    if (s.kind === 'torch') holes.push([s.x - state.camera.x, s.y - state.camera.y, CONFIG.torchLightRadius]);
  }
  holes.push([state.player.x - state.camera.x, state.player.y - state.camera.y, 130]);
  for (const [x, y, r] of holes) {
    const g = lm.createRadialGradient(x, y, r * 0.15, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lm.fillStyle = g;
    lm.beginPath();
    lm.arc(x, y, r, 0, Math.PI * 2);
    lm.fill();
  }
  lm.globalCompositeOperation = 'source-over';
  ctx.drawImage(lightmap, 0, 0);
  // Warm tint over the lit areas.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of state.world.structures) {
    if (s.kind !== 'campfire' && s.kind !== 'torch') continue;
    const r = s.kind === 'campfire' ? CONFIG.campfireLightRadius : CONFIG.torchLightRadius;
    const x = s.x - state.camera.x;
    const y = s.y - state.camera.y;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, 'rgba(255,150,40,0.20)');
    g.addColorStop(1, 'rgba(255,150,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHud(ctx, state, W, H, light) {
  const { player, inventory, day, timeOfDay, weather } = state;
  // Top-left panel: health, hunger, stamina.
  ctx.fillStyle = 'rgba(12,18,12,0.72)';
  roundRect(ctx, 14, 12, 250, 96, 10);
  ctx.fill();
  bar(ctx, 26, 26, 226, 14, player.health / CONFIG.maxHealth, '#e84a3d', 'HEALTH');
  bar(ctx, 26, 52, 226, 14, player.hunger / CONFIG.maxHunger, '#f2a93b', 'HUNGER');
  bar(ctx, 26, 78, 226, 10, player.stamina / CONFIG.maxStamina, '#5aa9e6', 'STAMINA');
  // Top-center: day, phase, clock.
  ctx.fillStyle = 'rgba(12,18,12,0.72)';
  roundRect(ctx, W / 2 - 130, 12, 260, 44, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`DAY ${day}  ·  ${phaseName(timeOfDay)}${weather.raining ? '  ·  RAIN' : ''}`, W / 2, 30);
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(W / 2 - 110, 40, 220 * timeOfDay, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(W / 2 - 110 + 220 * timeOfDay, 40, 220 * (1 - timeOfDay), 5);
  // Hotbar (bottom centre): axe, torch, campfire, wall + counts.
  const slots = [
    { key: '1', label: 'AXE', count: null, icon: '🪓' },
    { key: '2', label: 'TORCH', count: inventory.wood >= 2 && inventory.fiber >= 1 ? '✓' : `${inventory.wood}w ${inventory.fiber}f`, icon: '🔥' },
    { key: '3', label: 'CAMPFIRE', count: `${inventory.wood}w ${inventory.stone}s`, icon: '⛺' },
    { key: '4', label: 'WALL', count: `${inventory.wood}w`, icon: '🧱' },
  ];
  const bw = 118;
  const bx = W / 2 - (slots.length * bw + (slots.length - 1) * 8) / 2;
  const by = H - 64;
  slots.forEach((s, i) => {
    const x = bx + i * (bw + 8);
    ctx.fillStyle = state.selectedSlot === i ? 'rgba(255,210,62,0.9)' : 'rgba(12,18,12,0.78)';
    roundRect(ctx, x, by, bw, 50, 8);
    ctx.fill();
    ctx.fillStyle = state.selectedSlot === i ? '#1a1a1a' : '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${s.key} ${s.label}`, x + 10, by + 20);
    ctx.font = '12px sans-serif';
    ctx.fillStyle = state.selectedSlot === i ? '#333' : '#cfe3c0';
    ctx.fillText(s.count ?? 'ready', x + 10, by + 38);
  });
  // Inventory counts (bottom left).
  ctx.fillStyle = 'rgba(12,18,12,0.72)';
  roundRect(ctx, 14, H - 64, 210, 50, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`🌲 Wood ${inventory.wood}   🪨 Stone ${inventory.stone}`, 26, H - 44);
  ctx.fillText(`🌿 Fiber ${inventory.fiber}   🫐 Berry ${inventory.berry}   🍖 Meat ${inventory.meat}`, 26, H - 24);
  // Hint line (bottom right).
  ctx.fillStyle = 'rgba(12,18,12,0.6)';
  roundRect(ctx, W - 316, H - 34, 302, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#dfe9d4';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WASD move · E gather · Click attack · H eat · C cook', W - 165, H - 19);
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x, y, Math.max(4, w * Math.max(0, Math.min(1, frac))), h, 4);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 4, y + h - 3);
}

function drawLog(ctx, log, W, H) {
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  log.slice(-4).forEach((line, i) => {
    ctx.fillStyle = 'rgba(12,18,12,0.6)';
    const w = ctx.measureText(line).width + 16;
    roundRect(ctx, 14, H - 118 + i * 20, w, 17, 5);
    ctx.fill();
    ctx.fillStyle = '#e8f0dc';
    ctx.fillText(line, 22, H - 106 + i * 20);
  });
}

function drawTitle(ctx, W, H) {
  ctx.fillStyle = 'rgba(8,14,8,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBERFALL VALE', W / 2, H / 2 - 90);
  ctx.fillStyle = '#fff';
  ctx.font = '20px Georgia, serif';
  ctx.fillText('A survival game — gather by day, build by dusk, survive the night.', W / 2, H / 2 - 50);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#cfe3c0';
  ctx.fillText('WASD move · Shift run · E gather & chop · 2 torch · 3 campfire · 4 wall · Click attack · H eat · C cook at fire', W / 2, H / 2 + 10);
  ctx.fillText('Wolves hunt at night. Firelight keeps them back. Eat, or hunger will eat you.', W / 2, H / 2 + 38);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('— Click to begin —', W / 2, H / 2 + 92);
}

function drawGameOver(ctx, state, W, H) {
  ctx.fillStyle = 'rgba(20,4,4,0.78)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ff6a5e';
  ctx.font = 'bold 56px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE VALE CLAIMS YOU', W / 2, H / 2 - 40);
  ctx.fillStyle = '#fff';
  ctx.font = '20px sans-serif';
  ctx.fillText(`You survived ${state.day - 1} day${state.day - 1 === 1 ? '' : 's'} and gathered ${state.score} resources.`, W / 2, H / 2 + 6);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Press R to try again', W / 2, H / 2 + 48);
}

// --- helpers ---
function shade(hex, light) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * (0.35 + 0.65 * light));
  const g = Math.round(((n >> 8) & 255) * (0.35 + 0.65 * light));
  const b = Math.round((n & 255) * (0.35 + 0.65 * light));
  return `rgb(${r},${g},${b})`;
}

function triangle(ctx, cx, topY, halfW, height) {
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx - halfW, topY + height);
  ctx.lineTo(cx + halfW, topY + height);
  ctx.closePath();
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
