import { WORLD_NODES } from './levels';
import { drawEnemy, drawItem, drawPlayer, drawTile } from './sprites';
import {
  Biome,
  EnemyEntity,
  FloatingText,
  ItemEntity,
  LevelData,
  MovingPlatform,
  Particle,
  PlayerState,
  ProjectileEntity,
  SaveData,
  TILE,
  VIEW_H,
  VIEW_W,
} from './types';

function drawParallaxBg(
  ctx: CanvasRenderingContext2D,
  biome: Biome,
  camX: number,
  time: number
): void {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);

  if (biome === 'plains') {
    grad.addColorStop(0, '#1e78f0');
    grad.addColorStop(0.55, '#59baff');
    grad.addColorStop(1, '#c6f1ff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Sun gleam
    ctx.fillStyle = 'rgba(255, 250, 196, 0.35)';
    ctx.beginPath();
    ctx.arc(390, 52, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff5b0';
    ctx.beginPath();
    ctx.arc(390, 52, 22, 0, Math.PI * 2);
    ctx.fill();

    // Far fluffy clouds (parallax 0.1)
    for (let i = 0; i < 6; i++) {
      const cx = (((i * 110 - camX * 0.1 + time * 5) % (VIEW_W + 120)) + (VIEW_W + 120)) % (VIEW_W + 120) - 60;
      const cy = 32 + (i % 3) * 26;
      ctx.fillStyle = '#d9f2ff';
      ctx.fillRect(Math.round(cx), cy + 6, 46, 12);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(cx + 4), cy + 2, 38, 12);
      ctx.fillRect(Math.round(cx + 12), cy - 4, 22, 10);
      // Cute SMW cloud eyes
      ctx.fillStyle = '#6aa7db';
      ctx.fillRect(Math.round(cx + 19), cy + 4, 2, 4);
      ctx.fillRect(Math.round(cx + 26), cy + 4, 2, 4);
    }

    // Distant turquoise rounded mountains (parallax 0.18)
    for (let i = -1; i < 6; i++) {
      const mx = Math.round(i * 120 - ((camX * 0.18) % 120));
      ctx.fillStyle = '#2fa8a8';
      ctx.beginPath();
      ctx.ellipse(mx + 60, VIEW_H - 18, 66, 118, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#4ad1bf';
      ctx.beginPath();
      ctx.ellipse(mx + 50, VIEW_H - 22, 44, 102, 0, Math.PI, 0);
      ctx.fill();
      // White cloud-snow glint
      ctx.fillStyle = '#e0fff9';
      ctx.fillRect(mx + 44, VIEW_H - 120, 12, 8);
      ctx.fillRect(mx + 38, VIEW_H - 112, 24, 6);
    }

    // Mid rolling emerald hills with spots (parallax 0.35)
    for (let i = -1; i < 7; i++) {
      const hx = Math.round(i * 96 - ((camX * 0.35) % 96));
      const hh = 64 + (Math.abs(i) % 2) * 18;
      ctx.fillStyle = '#1d9941';
      ctx.beginPath();
      ctx.ellipse(hx + 48, VIEW_H, 58, hh, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#38d157';
      ctx.beginPath();
      ctx.ellipse(hx + 42, VIEW_H - 4, 42, hh - 8, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#8ef582';
      ctx.fillRect(hx + 34, VIEW_H - hh + 8, 12, 4);
      // Decorative oval spots
      ctx.fillStyle = '#1a8539';
      ctx.fillRect(hx + 24, VIEW_H - 28, 6, 8);
      ctx.fillRect(hx + 58, VIEW_H - 36, 5, 7);
    }
    return;
  }

  if (biome === 'underground') {
    grad.addColorStop(0, '#090d24');
    grad.addColorStop(0.6, '#141d47');
    grad.addColorStop(1, '#1e2c63');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Distant glowing crystals & rock arches
    for (let i = -1; i < 8; i++) {
      const px = Math.round(i * 80 - ((camX * 0.2) % 80));
      ctx.fillStyle = '#1f2b5e';
      ctx.fillRect(px + 20, 0, 18, 90);
      ctx.beginPath();
      ctx.moveTo(px + 10, 0);
      ctx.lineTo(px + 29, 72);
      ctx.lineTo(px + 48, 0);
      ctx.closePath();
      ctx.fill();
      // Glowing cyan crystal
      const glow = 0.55 + Math.sin(time * 3 + i * 2) * 0.25;
      ctx.fillStyle = `rgba(92, 232, 255, ${glow})`;
      ctx.beginPath();
      ctx.moveTo(px + 54, VIEW_H - 26);
      ctx.lineTo(px + 60, VIEW_H - 64);
      ctx.lineTo(px + 68, VIEW_H - 26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d1faff';
      ctx.fillRect(px + 59, VIEW_H - 54, 2, 16);
    }

    // Floating cave dust motes
    for (let i = 0; i < 20; i++) {
      const mx = (((i * 37 - camX * 0.3 + time * 12) % VIEW_W) + VIEW_W) % VIEW_W;
      const my = (i * 53 + Math.sin(time * 2 + i) * 14) % VIEW_H;
      ctx.fillStyle = 'rgba(130, 230, 255, 0.45)';
      ctx.fillRect(Math.round(mx), Math.round(my), 2, 2);
    }
    return;
  }

  if (biome === 'forest') {
    grad.addColorStop(0, '#ff8e3c');
    grad.addColorStop(0.45, '#ffc954');
    grad.addColorStop(1, '#fff0ad');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Setting golden sun
    ctx.fillStyle = 'rgba(255, 255, 224, 0.45)';
    ctx.beginPath();
    ctx.arc(160, 110, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff9d1';
    ctx.beginPath();
    ctx.arc(160, 110, 32, 0, Math.PI * 2);
    ctx.fill();

    // Far silhouettes of giant redwoods
    for (let i = -1; i < 10; i++) {
      const tx = Math.round(i * 64 - ((camX * 0.16) % 64));
      ctx.fillStyle = '#a3562a';
      ctx.fillRect(tx + 24, 40, 14, VIEW_H);
      ctx.fillStyle = '#6b3e1f';
      ctx.fillRect(tx + 34, 40, 4, VIEW_H);
      ctx.fillStyle = '#2d7a36';
      ctx.beginPath();
      ctx.ellipse(tx + 31, 68 + (i % 2) * 18, 36, 44, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4cb847';
      ctx.beginPath();
      ctx.ellipse(tx + 24, 56 + (i % 2) * 18, 22, 26, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Drifting golden leaves
    for (let i = 0; i < 14; i++) {
      const lx = (((i * 49 - camX * 0.4 + time * 18) % VIEW_W) + VIEW_W) % VIEW_W;
      const ly = (((i * 31 + time * 14) % VIEW_H) + VIEW_H) % VIEW_H;
      ctx.fillStyle = i % 2 === 0 ? '#ffe066' : '#ff7b3b';
      ctx.fillRect(Math.round(lx), Math.round(ly), 3, 2);
    }
    return;
  }

  if (biome === 'ghost') {
    grad.addColorStop(0, '#120821');
    grad.addColorStop(0.55, '#2b164d');
    grad.addColorStop(1, '#482878');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Big crescent moon glow
    ctx.fillStyle = 'rgba(218, 194, 255, 0.2)';
    ctx.beginPath();
    ctx.arc(360, 60, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2e8ff';
    ctx.beginPath();
    ctx.arc(360, 60, 22, 0, Math.PI * 2);
    ctx.fill();

    // Haunted arched pillars
    for (let i = -1; i < 7; i++) {
      const px = Math.round(i * 90 - ((camX * 0.22) % 90));
      ctx.fillStyle = '#201038';
      ctx.fillRect(px + 10, 0, 14, VIEW_H);
      ctx.fillStyle = '#3b2461';
      ctx.fillRect(px + 12, 0, 3, VIEW_H);
    }

    // Eerie fog wisps
    for (let i = 0; i < 5; i++) {
      const fx = (((i * 120 + time * 14 - camX * 0.35) % (VIEW_W + 140)) + (VIEW_W + 140)) % (VIEW_W + 140) - 70;
      ctx.fillStyle = 'rgba(189, 158, 255, 0.12)';
      ctx.beginPath();
      ctx.ellipse(fx, VIEW_H - 36 - (i % 2) * 18, 60, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (biome === 'volcano' || biome === 'castle') {
    grad.addColorStop(0, biome === 'volcano' ? '#240b14' : '#14111c');
    grad.addColorStop(0.5, biome === 'volcano' ? '#631b1c' : '#2c2238');
    grad.addColorStop(1, biome === 'volcano' ? '#cc4218' : '#7a251c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Jagged volcanic peaks / fortress silhouettes
    for (let i = -1; i < 7; i++) {
      const vx = Math.round(i * 96 - ((camX * 0.18) % 96));
      ctx.fillStyle = biome === 'volcano' ? '#3d1216' : '#1f1a29';
      ctx.beginPath();
      ctx.moveTo(vx, VIEW_H);
      ctx.lineTo(vx + 48, 86 + (i % 2) * 26);
      ctx.lineTo(vx + 96, VIEW_H);
      ctx.closePath();
      ctx.fill();
    }

    // Rising glowing embers
    for (let i = 0; i < 18; i++) {
      const ex = (((i * 31 + Math.sin(time * 2 + i) * 16 - camX * 0.3) % VIEW_W) + VIEW_W) % VIEW_W;
      const ey = (((VIEW_H - ((time * 28 + i * 23) % VIEW_H)) + VIEW_H) % VIEW_H);
      ctx.fillStyle = i % 2 === 0 ? '#ffd033' : '#ff5e1a';
      ctx.fillRect(Math.round(ex), Math.round(ey), 2, 2);
    }
    return;
  }

  // Palace (Switch Palace!)
  grad.addColorStop(0, '#0f5c30');
  grad.addColorStop(0.55, '#1ea850');
  grad.addColorStop(1, '#a8ffbf');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (let i = -1; i < 8; i++) {
    const px = Math.round(i * 72 - ((camX * 0.25) % 72));
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(px + 18, 0, 14, VIEW_H);
    ctx.fillRect(px + 42, 0, 6, VIEW_H);
  }
}

function drawGoalGate(
  ctx: CanvasRenderingContext2D,
  xTile: number,
  topY: number,
  bottomY: number,
  time: number,
  secret = false
): void {
  const gx = Math.round(xTile * TILE);
  const ty = Math.round(topY * TILE);
  const by = Math.round((bottomY + 1) * TILE);

  // Twin tall white poles (SMW iconic goal!)
  ctx.fillStyle = '#333b4d';
  ctx.fillRect(gx - 20, ty, 5, by - ty);
  ctx.fillRect(gx + 16, ty, 5, by - ty);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(gx - 19, ty, 3, by - ty);
  ctx.fillRect(gx + 17, ty, 3, by - ty);
  ctx.fillStyle = secret ? '#ff4d6d' : '#ffd93d';
  ctx.fillRect(gx - 22, ty - 5, 9, 6);
  ctx.fillRect(gx + 14, ty - 5, 9, 6);

  // Rising & falling bonus Goal Tape!
  const range = Math.max(16, by - ty - 28);
  const tapeY = ty + 8 + ((Math.sin(time * 2.1) * 0.5 + 0.5) * range);
  ctx.fillStyle = '#1c1218';
  ctx.fillRect(gx - 17, Math.round(tapeY) - 1, 35, 6);
  ctx.fillStyle = secret ? '#ff4d7d' : '#fffdf0';
  ctx.fillRect(gx - 16, Math.round(tapeY), 33, 4);
  if (secret) {
    ctx.fillStyle = '#fff599';
    ctx.fillRect(gx - 4, Math.round(tapeY) - 10, 8, 8);
  }
}

export function drawLevelFrame(
  ctx: CanvasRenderingContext2D,
  level: LevelData,
  camX: number,
  camY: number,
  shakeX: number,
  shakeY: number,
  time: number,
  player: PlayerState,
  enemies: EnemyEntity[],
  items: ItemEntity[],
  platforms: MovingPlatform[],
  projectiles: ProjectileEntity[],
  particles: Particle[],
  popups: FloatingText[],
  greenSwitch: boolean,
  irisRadius: number | null
): void {
  ctx.imageSmoothingEnabled = false;
  drawParallaxBg(ctx, level.biome, camX, time);

  ctx.save();
  ctx.translate(Math.round(-camX + shakeX), Math.round(-camY + shakeY));

  const startX = Math.max(0, Math.floor(camX / TILE) - 1);
  const endX = Math.min(level.width - 1, Math.ceil((camX + VIEW_W) / TILE) + 1);
  const startY = Math.max(0, Math.floor(camY / TILE) - 1);
  const endY = Math.min(level.height - 1, Math.ceil((camY + VIEW_H) / TILE) + 1);

  // Draw tiles
  for (let y = startY; y <= endY; y++) {
    for (let x = startX; x <= endX; x++) {
      const id = level.tiles[y * level.width + x];
      if (id === 0) continue;
      drawTile(ctx, id, x * TILE, y * TILE, time, greenSwitch, x + y);
    }
  }

  // Draw Goal Tape(s)
  if (level.goal) {
    drawGoalGate(ctx, level.goal.x, level.goal.topY, level.goal.bottomY, time, false);
  }
  if (level.secretGoal) {
    drawGoalGate(ctx, level.secretGoal.x, level.secretGoal.topY, level.secretGoal.bottomY, time, true);
  }

  // Draw moving platforms
  for (const p of platforms) {
    const px = Math.round(p.x);
    const py = Math.round(p.y);
    ctx.fillStyle = '#2b180a';
    ctx.fillRect(px, py, p.w, p.h);
    ctx.fillStyle = '#f2b838';
    ctx.fillRect(px + 1, py + 1, p.w - 2, p.h - 2);
    ctx.fillStyle = '#fff3a0';
    ctx.fillRect(px + 1, py + 1, p.w - 2, 2);
    ctx.fillStyle = '#a8670a';
    ctx.fillRect(px + 1, py + p.h - 3, p.w - 2, 2);
  }

  // Draw items
  for (const it of items) {
    if (it.removed) continue;
    drawItem(ctx, it.kind, it.x, it.y, time);
  }

  // Draw enemies
  for (const e of enemies) {
    if (e.removed) continue;
    drawEnemy(ctx, e, time);
  }

  // Draw Player
  drawPlayer(ctx, player);

  // Draw Projectiles
  for (const pr of projectiles) {
    if (pr.removed) continue;
    const cx = Math.round(pr.x + pr.w / 2);
    const cy = Math.round(pr.y + pr.h / 2);
    const r = pr.kind === 'boss_fire' ? 6 : 4;
    ctx.fillStyle = pr.kind === 'boss_fire' ? '#ff3300' : '#ff6a00';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff066';
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(2, r - 2), 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw Particles
  for (const pt of particles) {
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    const sx = Math.round(pt.x);
    const sy = Math.round(pt.y);
    if (pt.shape === 'circle' || pt.shape === 'smoke') {
      ctx.beginPath();
      ctx.arc(sx, sy, pt.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.shape === 'ring') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, pt.size * (1.8 - alpha), 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillRect(sx, sy, pt.size, pt.size);
    }
  }
  ctx.globalAlpha = 1;

  // Floating popups (+100, +200, 1UP, SEGREDO!, etc.)
  ctx.font = 'bold 8px monospace';
  ctx.textAlign = 'center';
  for (const pop of popups) {
    const alpha = Math.max(0, pop.life / pop.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#181020';
    ctx.fillText(pop.text, Math.round(pop.x) + 1, Math.round(pop.y) + 1);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, Math.round(pop.x), Math.round(pop.y));
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  // Boss HP bar if inside boss fight
  const boss = enemies.find((e) => e.kind === 'boss_ignis' && !e.removed && e.alive);
  if (boss && Math.abs(player.x - boss.x) < 380) {
    const barW = 140;
    const bx = Math.round((VIEW_W - barW) / 2);
    const by = 14;
    ctx.fillStyle = 'rgba(18, 12, 26, 0.85)';
    ctx.fillRect(bx - 4, by - 4, barW + 8, 18);
    ctx.strokeStyle = '#ff9f1c';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx - 4, by - 4, barW + 8, 18);
    ctx.fillStyle = '#3d1414';
    ctx.fillRect(bx, by + 4, barW, 6);
    const ratio = Math.max(0, boss.hp / boss.maxHp);
    ctx.fillStyle = ratio > 0.4 ? '#ff5133' : '#ffd93d';
    ctx.fillRect(bx, by + 4, Math.round(barW * ratio), 6);
    ctx.fillStyle = '#fff5d1';
    ctx.font = 'bold 6px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('REI IGNIS', VIEW_W / 2, by + 2);
  }

  // Iris wipe transition (classic SMW circle close/open!)
  if (irisRadius !== null) {
    ctx.save();
    ctx.fillStyle = '#080b18';
    ctx.beginPath();
    ctx.rect(0, 0, VIEW_W, VIEW_H);
    const cx = Math.max(0, Math.min(VIEW_W, player.x + player.w / 2 - camX));
    const cy = Math.max(0, Math.min(VIEW_H, player.y + player.h / 2 - camY));
    ctx.arc(cx, cy, Math.max(0, irisRadius), 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    ctx.restore();
  }
}

// =========================================================================
// SMW-STYLE ANIMATED ISLAND OVERWORLD RENDERER
// =========================================================================
export function drawOverworld(
  ctx: CanvasRenderingContext2D,
  save: SaveData,
  time: number,
  cursorX: number,
  cursorY: number,
  currentNodeId: string
): void {
  ctx.imageSmoothingEnabled = false;

  // Shimmering turquoise ocean
  const sea = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sea.addColorStop(0, '#0f5bd4');
  sea.addColorStop(0.5, '#1982e8');
  sea.addColorStop(1, '#1264c4');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Wave glints
  for (let i = 0; i < 36; i++) {
    const wx = ((i * 53 + Math.sin(time * 1.4 + i) * 14) % VIEW_W + VIEW_W) % VIEW_W;
    const wy = (i * 29 + 16) % VIEW_H;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(186, 240, 255, 0.55)' : 'rgba(104, 195, 255, 0.35)';
    ctx.fillRect(Math.round(wx), Math.round(wy), 12, 2);
  }

  // Sandy shore silhouette
  const drawIsland = (fill: string, ox: number, oy: number, pad: number) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(246 + ox, 152 + oy, 195 + pad, 76 + pad * 0.7, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(152 + ox, 108 + oy, 64 + pad * 0.7, 36 + pad * 0.6, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(402 + ox, 148 + oy, 48 + pad * 0.6, 44 + pad * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  drawIsland('#74e0ff', 0, 0, 9);
  drawIsland('#f5dfa1', 0, 0, 4);
  drawIsland('#22993f', 0, 2, 0);
  drawIsland('#3ed15c', 0, -2, -2);

  // Volcano biome tint on east peak
  ctx.fillStyle = '#5e2329';
  ctx.beginPath();
  ctx.ellipse(394, 150, 56, 44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#87332e';
  ctx.beginPath();
  ctx.ellipse(394, 146, 44, 34, 0, 0, Math.PI * 2);
  ctx.fill();

  // Scenic mountain peaks & trees
  const trees = [
    [108, 156], [122, 194], [190, 154], [202, 200], [268, 148],
    [282, 104], [296, 178], [218, 92], [116, 128], [180, 126],
  ];
  for (const [tx, ty] of trees) {
    const sway = Math.sin(time * 2.5 + tx) * 0.8;
    ctx.fillStyle = '#14692b';
    ctx.fillRect(tx - 4, ty, 8, 6);
    ctx.fillStyle = '#25a846';
    ctx.fillRect(tx - 6 + sway * 0.5, ty - 7, 12, 8);
    ctx.fillStyle = '#6cf274';
    ctx.fillRect(tx - 3 + sway, ty - 11, 6, 5);
  }

  // Draw winding paths between unlocked nodes
  const isNodeUnlocked = (nodeId: string): boolean => {
    if (nodeId === '1-1') return true;
    if (nodeId === '1-2') return !!save.cleared['1-1'];
    if (nodeId === 'p-1') return !!save.secretCleared['1-2'];
    if (nodeId === '1-3') return !!save.cleared['1-2'];
    if (nodeId === '1-4') return !!save.cleared['1-3'];
    if (nodeId === '1-5') return !!save.cleared['1-4'];
    if (nodeId === '1-6') return !!save.cleared['1-5'];
    if (nodeId === '1-7') return !!save.cleared['1-6'];
    return false;
  };

  for (const node of WORLD_NODES) {
    for (const edge of node.neighbors) {
      const target = WORLD_NODES.find((n) => n.id === edge.targetId);
      if (!target) continue;
      if (node.id > target.id) continue; // draw once
      const unlocked = isNodeUnlocked(node.id) && isNodeUnlocked(target.id);
      ctx.strokeStyle = unlocked ? '#ffe794' : 'rgba(20, 68, 30, 0.45)';
      ctx.lineWidth = unlocked ? 6 : 3;
      ctx.setLineDash(unlocked ? [] : [4, 4]);
      ctx.beginPath();
      ctx.moveTo(node.x, node.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // Draw nodes
  for (const node of WORLD_NODES) {
    const unlocked = isNodeUnlocked(node.id);
    const cleared = !!save.cleared[node.id];
    const isCurrent = node.id === currentNodeId;
    const pulse = isCurrent ? Math.sin(time * 8) * 1.6 : 0;

    if (node.type === 'castle') {
      // Dramatic Fortress Castle icon
      ctx.fillStyle = '#241b2e';
      ctx.fillRect(node.x - 16, node.y - 26, 32, 28);
      ctx.fillStyle = '#6c647d';
      ctx.fillRect(node.x - 14, node.y - 24, 28, 24);
      ctx.fillStyle = '#9990ad';
      ctx.fillRect(node.x - 14, node.y - 24, 28, 3);
      // Battlements
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = '#524b61';
        ctx.fillRect(node.x - 15 + i * 9, node.y - 31, 6, 6);
      }
      ctx.fillStyle = cleared ? '#36d956' : '#ff4d2e';
      ctx.fillRect(node.x - 5, node.y - 12, 10, 12);
      ctx.fillStyle = '#ffd93d';
      ctx.fillRect(node.x - 2, node.y - 38, 4, 8);
      ctx.fillStyle = '#ff364a';
      ctx.fillRect(node.x + 2, node.y - 38, 8, 5);
    } else if (node.type === 'palace') {
      ctx.fillStyle = '#0c3b16';
      ctx.fillRect(node.x - 12, node.y - 16, 24, 18);
      ctx.fillStyle = unlocked ? '#2ee05a' : '#4d6653';
      ctx.fillRect(node.x - 10, node.y - 14, 20, 14);
      ctx.fillStyle = '#fff5d1';
      ctx.fillRect(node.x - 2, node.y - 11, 4, 6);
      ctx.fillRect(node.x - 2, node.y - 4, 4, 2);
    } else if (node.type === 'ghost') {
      ctx.fillStyle = '#1d1030';
      ctx.fillRect(node.x - 12, node.y - 16, 24, 18);
      ctx.fillStyle = unlocked ? '#6e45a8' : '#3a2d4d';
      ctx.fillRect(node.x - 10, node.y - 14, 20, 14);
      ctx.fillStyle = '#ffd966';
      ctx.fillRect(node.x - 6, node.y - 9, 4, 4);
      ctx.fillRect(node.x + 2, node.y - 9, 4, 4);
    }

    // Standard SMW circle dot below icon
    const r = (isCurrent ? 9 : 7) + pulse * 0.5;
    ctx.fillStyle = '#1c1218';
    ctx.beginPath();
    ctx.arc(node.x, node.y, r + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = !unlocked
      ? '#6b7280'
      : cleared
      ? '#ffd93d'
      : node.levelId === '1-2' && !save.secretCleared['1-2']
      ? '#ff4757'
      : '#ff5238';
    ctx.beginPath();
    ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(node.x - 3, node.y - 4, 3, 2);

    // Stage badge below node
    if (unlocked) {
      ctx.font = 'bold 6px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#12101a';
      ctx.fillText(node.code, node.x + 1, node.y + 17);
      ctx.fillStyle = '#fff9d6';
      ctx.fillText(node.code, node.x, node.y + 16);
    }
  }

  // Soft drifting map clouds
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 150 + time * 8) % (VIEW_W + 90)) - 45;
    const cy = 22 + (i % 2) * 212;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 28, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Animated Mini-Marco on Overworld!
  drawPlayer(ctx, {
    x: cursorX - 7,
    y: cursorY - 22,
    w: 14,
    h: 18,
    facing: 1,
    power: save.power,
    ridingDino: save.ridingDino,
    dinoTongueTimer: 0,
    dinoTongueDir: 1,
    dinoHasFire: false,
    grounded: true,
    vx: 16,
    vy: 0,
    crouching: false,
    skidding: false,
    spinJumping: false,
    capeGlide: false,
    capeFlying: false,
    starTimer: 0,
    invulnTimer: 0,
    animTime: time,
    dead: false,
  });
}
