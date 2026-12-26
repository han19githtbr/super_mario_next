import { getWorldMap, isNodeUnlockedGlobal } from './levels';
import { drawEnemy, drawItem, drawPlayer, drawTile } from './sprites';
import {
  Biome,
  DonutPlatformState,
  EnemyEntity,
  FloatingText,
  ItemEntity,
  LevelData,
  MovingPlatform,
  Particle,
  PlayerState,
  ProjectileEntity,
  SaveData,
  SwitchColor,
  TILE,
  TileId,
  VIEW_H,
  VIEW_W,
  WorldId,
} from './types';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawFluffyCloud(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  withEyes = true
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Soft underside shadow puff
  ctx.fillStyle = '#cbeeff';
  ctx.beginPath();
  ctx.ellipse(0, 7, 25, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bright layered cloud puffs (separate paths prevent self-intersection notches)
  const cg = ctx.createLinearGradient(0, -10, 0, 10);
  cg.addColorStop(0, '#ffffff');
  cg.addColorStop(1, '#e3f5ff');
  ctx.fillStyle = cg;
  const puffs: Array<[number, number, number, number]> = [
    [-13, 3, 12, 8.5],
    [13, 3, 12, 8.5],
    [-4, -2, 12, 10],
    [6, -1, 10.5, 9],
  ];
  for (const [px, py, rx, ry] of puffs) {
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cute SMW cloud eyes
  if (withEyes) {
    ctx.fillStyle = '#5c9ad1';
    ctx.beginPath();
    ctx.ellipse(-3, 2, 1.4, 2.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(4, 2, 1.4, 2.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-3.3, 1.0, 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(3.7, 1.0, 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawParallaxBg(
  ctx: CanvasRenderingContext2D,
  biome: Biome,
  camX: number,
  time: number
): void {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);

  if (biome === 'plains') {
    grad.addColorStop(0, '#1870f0');
    grad.addColorStop(0.5, '#59beff');
    grad.addColorStop(1, '#cdf4ff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Warm radiant sun halo
    const sunHalo = ctx.createRadialGradient(392, 52, 8, 392, 52, 68);
    sunHalo.addColorStop(0, 'rgba(255, 252, 210, 0.92)');
    sunHalo.addColorStop(0.32, 'rgba(255, 245, 168, 0.45)');
    sunHalo.addColorStop(1, 'rgba(255, 245, 168, 0)');
    ctx.fillStyle = sunHalo;
    ctx.beginPath();
    ctx.arc(392, 52, 68, 0, Math.PI * 2);
    ctx.fill();

    // Far smooth fluffy clouds (parallax 0.09)
    for (let i = 0; i < 6; i++) {
      const cx =
        (((i * 108 - camX * 0.09 + time * 4.5) % (VIEW_W + 130)) + (VIEW_W + 130)) % (VIEW_W + 130) - 65;
      const cy = 36 + (i % 3) * 24;
      drawFluffyCloud(ctx, cx, cy, 0.8 + (i % 2) * 0.25, i % 2 === 0);
    }

    // Distant turquoise rounded mountains (parallax 0.16)
    for (let i = -1; i < 6; i++) {
      const mx = i * 124 - ((camX * 0.16) % 124);
      const mg = ctx.createLinearGradient(0, VIEW_H - 138, 0, VIEW_H);
      mg.addColorStop(0, '#5be3cc');
      mg.addColorStop(0.6, '#2bb0ab');
      mg.addColorStop(1, '#1d828a');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.ellipse(mx + 62, VIEW_H - 16, 68, 122, 0, Math.PI, 0);
      ctx.fill();

      // Sunlit side highlight & smooth peak glint
      ctx.fillStyle = 'rgba(220, 255, 248, 0.28)';
      ctx.beginPath();
      ctx.ellipse(mx + 48, VIEW_H - 22, 34, 108, 0, Math.PI, 0);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.beginPath();
      ctx.ellipse(mx + 56, VIEW_H - 126, 18, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mid rolling emerald hills with sunlit crest & oval spots (parallax 0.32)
    for (let i = -1; i < 7; i++) {
      const hx = i * 98 - ((camX * 0.32) % 98);
      const hh = 66 + (Math.abs(i) % 2) * 20;
      const hg = ctx.createLinearGradient(0, VIEW_H - hh, 0, VIEW_H);
      hg.addColorStop(0, '#5ef06c');
      hg.addColorStop(0.45, '#2ec94e');
      hg.addColorStop(1, '#167a32');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.ellipse(hx + 49, VIEW_H, 60, hh, 0, Math.PI, 0);
      ctx.fill();

      ctx.strokeStyle = 'rgba(182, 255, 168, 0.5)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(hx + 49, VIEW_H + 1, 58, hh - 1.5, 0, Math.PI * 1.15, Math.PI * 1.72);
      ctx.stroke();

      // Decorative SMW hill spots
      ctx.fillStyle = 'rgba(22, 115, 48, 0.55)';
      ctx.beginPath();
      ctx.ellipse(hx + 27, VIEW_H - 26, 4.2, 6.2, 0.15, 0, Math.PI * 2);
      ctx.ellipse(hx + 63, VIEW_H - 34, 3.8, 5.4, -0.15, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (biome === 'underground') {
    grad.addColorStop(0, '#070b1f');
    grad.addColorStop(0.55, '#131d47');
    grad.addColorStop(1, '#1d2d66');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Distant stalactites & glowing cyan crystals
    for (let i = -1; i < 8; i++) {
      const px = i * 82 - ((camX * 0.18) % 82);
      ctx.fillStyle = '#1b2657';
      ctx.beginPath();
      ctx.moveTo(px + 8, 0);
      ctx.lineTo(px + 29, 76 + (i % 2) * 18);
      ctx.lineTo(px + 50, 0);
      ctx.closePath();
      ctx.fill();

      // Faceted glowing crystal cluster
      const glow = 0.5 + Math.sin(time * 2.8 + i * 2) * 0.2;
      const cg = ctx.createRadialGradient(px + 60, VIEW_H - 44, 2, px + 60, VIEW_H - 44, 28);
      cg.addColorStop(0, `rgba(110, 240, 255, ${glow * 0.45})`);
      cg.addColorStop(1, 'rgba(70, 200, 255, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(px + 60, VIEW_H - 44, 28, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(92, 232, 255, ${glow + 0.2})`;
      ctx.beginPath();
      ctx.moveTo(px + 53, VIEW_H - 22);
      ctx.lineTo(px + 60, VIEW_H - 66);
      ctx.lineTo(px + 68, VIEW_H - 22);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#d9fcff';
      ctx.beginPath();
      ctx.moveTo(px + 58, VIEW_H - 26);
      ctx.lineTo(px + 60, VIEW_H - 60);
      ctx.lineTo(px + 62.5, VIEW_H - 26);
      ctx.closePath();
      ctx.fill();
    }

    // Floating cave dust motes
    for (let i = 0; i < 22; i++) {
      const mx = (((i * 37 - camX * 0.28 + time * 11) % VIEW_W) + VIEW_W) % VIEW_W;
      const my = (i * 53 + Math.sin(time * 2 + i) * 14) % VIEW_H;
      ctx.fillStyle = 'rgba(150, 238, 255, 0.52)';
      ctx.beginPath();
      ctx.arc(mx, my, 1.3 + (i % 2) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (biome === 'forest') {
    grad.addColorStop(0, '#ff8533');
    grad.addColorStop(0.45, '#ffc954');
    grad.addColorStop(1, '#fff2b5');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Golden sun halo
    const sunG = ctx.createRadialGradient(160, 108, 12, 160, 108, 86);
    sunG.addColorStop(0, 'rgba(255, 252, 224, 0.95)');
    sunG.addColorStop(0.4, 'rgba(255, 236, 150, 0.42)');
    sunG.addColorStop(1, 'rgba(255, 220, 100, 0)');
    ctx.fillStyle = sunG;
    ctx.beginPath();
    ctx.arc(160, 108, 86, 0, Math.PI * 2);
    ctx.fill();

    // Giant shaded redwood silhouettes
    for (let i = -1; i < 10; i++) {
      const tx = i * 64 - ((camX * 0.16) % 64);
      const tg = ctx.createLinearGradient(tx + 22, 0, tx + 40, 0);
      tg.addColorStop(0, '#ba6330');
      tg.addColorStop(0.7, '#874420');
      tg.addColorStop(1, '#542912');
      ctx.fillStyle = tg;
      ctx.fillRect(tx + 23, 38, 16, VIEW_H);

      const lg = ctx.createRadialGradient(tx + 24, 58 + (i % 2) * 18, 6, tx + 31, 70 + (i % 2) * 18, 42);
      lg.addColorStop(0, '#62d955');
      lg.addColorStop(0.6, '#2b8236');
      lg.addColorStop(1, '#1a5724');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.ellipse(tx + 31, 68 + (i % 2) * 18, 38, 45, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Drifting golden leaves
    for (let i = 0; i < 16; i++) {
      const lx = (((i * 49 - camX * 0.38 + time * 17) % VIEW_W) + VIEW_W) % VIEW_W;
      const ly = (((i * 31 + time * 13) % VIEW_H) + VIEW_H) % VIEW_H;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(time * 2 + i);
      ctx.fillStyle = i % 2 === 0 ? '#ffe066' : '#ff7b3b';
      ctx.beginPath();
      ctx.ellipse(0, 0, 2.4, 1.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    return;
  }

  if (biome === 'ghost') {
    grad.addColorStop(0, '#10071f');
    grad.addColorStop(0.55, '#2b164d');
    grad.addColorStop(1, '#4b297d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Big moon halo
    const moonG = ctx.createRadialGradient(360, 58, 12, 360, 58, 66);
    moonG.addColorStop(0, 'rgba(246, 238, 255, 0.95)');
    moonG.addColorStop(0.35, 'rgba(205, 178, 255, 0.32)');
    moonG.addColorStop(1, 'rgba(180, 140, 255, 0)');
    ctx.fillStyle = moonG;
    ctx.beginPath();
    ctx.arc(360, 58, 66, 0, Math.PI * 2);
    ctx.fill();

    // Haunted arched pillars
    for (let i = -1; i < 7; i++) {
      const px = i * 90 - ((camX * 0.22) % 90);
      const pg = ctx.createLinearGradient(px + 10, 0, px + 26, 0);
      pg.addColorStop(0, '#462c70');
      pg.addColorStop(0.4, '#241240');
      pg.addColorStop(1, '#160b29');
      ctx.fillStyle = pg;
      ctx.fillRect(px + 10, 0, 16, VIEW_H);
    }

    // Eerie fog wisps
    for (let i = 0; i < 5; i++) {
      const fx =
        (((i * 120 + time * 14 - camX * 0.35) % (VIEW_W + 140)) + (VIEW_W + 140)) % (VIEW_W + 140) - 70;
      ctx.fillStyle = 'rgba(198, 170, 255, 0.14)';
      ctx.beginPath();
      ctx.ellipse(fx, VIEW_H - 36 - (i % 2) * 18, 64, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (biome === 'volcano' || biome === 'castle') {
    grad.addColorStop(0, biome === 'volcano' ? '#240b14' : '#13101c');
    grad.addColorStop(0.5, biome === 'volcano' ? '#6b1d1d' : '#2e223d');
    grad.addColorStop(1, biome === 'volcano' ? '#d44819' : '#85281c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Jagged volcanic peaks / fortress silhouettes
    for (let i = -1; i < 7; i++) {
      const vx = i * 96 - ((camX * 0.18) % 96);
      const peakY = 82 + (i % 2) * 26;
      const vg = ctx.createLinearGradient(0, peakY, 0, VIEW_H);
      vg.addColorStop(0, biome === 'volcano' ? '#5e1a1f' : '#2b2238');
      vg.addColorStop(1, biome === 'volcano' ? '#2b0b0e' : '#15111c');
      ctx.fillStyle = vg;
      ctx.beginPath();
      ctx.moveTo(vx, VIEW_H);
      ctx.lineTo(vx + 48, peakY);
      ctx.lineTo(vx + 96, VIEW_H);
      ctx.closePath();
      ctx.fill();
      if (biome === 'volcano') {
        ctx.fillStyle = 'rgba(255, 110, 30, 0.35)';
        ctx.beginPath();
        ctx.moveTo(vx + 48, peakY);
        ctx.lineTo(vx + 60, peakY + 26);
        ctx.lineTo(vx + 44, peakY + 18);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Rising glowing embers
    for (let i = 0; i < 20; i++) {
      const ex = (((i * 31 + Math.sin(time * 2 + i) * 16 - camX * 0.3) % VIEW_W) + VIEW_W) % VIEW_W;
      const ey = ((VIEW_H - ((time * 28 + i * 23) % VIEW_H)) + VIEW_H) % VIEW_H;
      ctx.fillStyle = i % 2 === 0 ? '#ffe04d' : '#ff621a';
      ctx.beginPath();
      ctx.arc(ex, ey, 1.3 + (i % 2) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (biome === 'water') {
    grad.addColorStop(0, '#0a6fb8');
    grad.addColorStop(0.5, '#0b4d94');
    grad.addColorStop(1, '#072a61');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Sun rays filtering down through ocean
    for (let i = 0; i < 6; i++) {
      const rx = (((i * 96 - camX * 0.14 + Math.sin(time * 0.8 + i) * 14) % (VIEW_W + 80)) + VIEW_W + 80) % (VIEW_W + 80) - 40;
      const rayG = ctx.createLinearGradient(rx, 0, rx + 26, VIEW_H);
      rayG.addColorStop(0, 'rgba(155, 240, 255, 0.25)');
      rayG.addColorStop(1, 'rgba(155, 240, 255, 0)');
      ctx.fillStyle = rayG;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx + 28, 0);
      ctx.lineTo(rx + 64, VIEW_H);
      ctx.lineTo(rx + 18, VIEW_H);
      ctx.closePath();
      ctx.fill();
    }

    // Distant kelp fronds
    for (let i = -1; i < 12; i++) {
      const kx = i * 52 - ((camX * 0.22) % 52);
      const sway = Math.sin(time * 2 + i) * 6;
      ctx.strokeStyle = 'rgba(20, 165, 110, 0.45)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(kx + 20, VIEW_H);
      ctx.quadraticCurveTo(kx + 20 + sway, VIEW_H - 55, kx + 18 - sway * 0.6, VIEW_H - 95 - (i % 2) * 20);
      ctx.stroke();
    }

    // Rising bubbles
    for (let i = 0; i < 20; i++) {
      const bx = (((i * 39 + Math.sin(time * 2 + i) * 10 - camX * 0.25) % VIEW_W) + VIEW_W) % VIEW_W;
      const by = ((VIEW_H - ((time * 26 + i * 31) % VIEW_H)) + VIEW_H) % VIEW_H;
      ctx.strokeStyle = 'rgba(210, 250, 255, 0.62)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(bx, by, 1.8 + (i % 3) * 0.9, 0, Math.PI * 2);
      ctx.stroke();
    }
    return;
  }

  if (biome === 'snow') {
    grad.addColorStop(0, '#4f8fd9');
    grad.addColorStop(0.55, '#a8dbff');
    grad.addColorStop(1, '#f0f9ff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Distant snow-capped peaks
    for (let i = -1; i < 7; i++) {
      const mx = i * 96 - ((camX * 0.16) % 96);
      ctx.fillStyle = '#7eb2db';
      ctx.beginPath();
      ctx.moveTo(mx, VIEW_H);
      ctx.lineTo(mx + 48, 76 + (i % 2) * 22);
      ctx.lineTo(mx + 96, VIEW_H);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(mx + 48, 76 + (i % 2) * 22);
      ctx.lineTo(mx + 30, 114 + (i % 2) * 16);
      ctx.lineTo(mx + 48, 108 + (i % 2) * 16);
      ctx.lineTo(mx + 64, 116 + (i % 2) * 16);
      ctx.closePath();
      ctx.fill();
    }

    // Soft falling snowflakes
    for (let i = 0; i < 28; i++) {
      const sx = (((i * 41 - camX * 0.35 + Math.sin(time * 1.4 + i) * 16) % VIEW_W) + VIEW_W) % VIEW_W;
      const sy = (((i * 29 + time * (20 + (i % 3) * 8)) % VIEW_H) + VIEW_H) % VIEW_H;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(sx, sy, 1.2 + (i % 2) * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (biome === 'sky') {
    grad.addColorStop(0, '#0f56c4');
    grad.addColorStop(0.45, '#42b8ff');
    grad.addColorStop(1, '#dcf7ff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Huge sea of clouds below
    for (let i = 0; i < 9; i++) {
      const cx = (((i * 78 - camX * 0.14 + time * 7) % (VIEW_W + 120)) + VIEW_W + 120) % (VIEW_W + 120) - 60;
      const cy = i < 4 ? 46 + (i % 2) * 28 : VIEW_H - 22 - (i % 2) * 16;
      drawFluffyCloud(ctx, cx, cy, i < 4 ? 0.9 : 1.45, i === 1);
    }
    return;
  }

  if (biome === 'star_road') {
    grad.addColorStop(0, '#0a0724');
    grad.addColorStop(0.55, '#1e104d');
    grad.addColorStop(1, '#3b156b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Rainbow aurora ribbon
    ctx.save();
    ctx.globalAlpha = 0.28;
    const aur = ctx.createLinearGradient(0, 40, VIEW_W, 180);
    aur.addColorStop(0, '#ff4d94');
    aur.addColorStop(0.35, '#ffd93d');
    aur.addColorStop(0.7, '#34f5c5');
    aur.addColorStop(1, '#5c9eff');
    ctx.fillStyle = aur;
    ctx.beginPath();
    ctx.moveTo(0, 120);
    ctx.bezierCurveTo(160, 40 + Math.sin(time) * 20, 320, 180 + Math.cos(time) * 20, VIEW_W, 90);
    ctx.lineTo(VIEW_W, 145);
    ctx.bezierCurveTo(320, 220 + Math.cos(time) * 20, 160, 90 + Math.sin(time) * 20, 0, 175);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Twinkling cosmos stars
    for (let i = 0; i < 42; i++) {
      const sx = (((i * 61 - camX * 0.12) % VIEW_W) + VIEW_W) % VIEW_W;
      const sy = (i * 37) % VIEW_H;
      const tw = 0.45 + Math.sin(time * 4 + i * 2) * 0.45;
      ctx.fillStyle = `rgba(255, 250, 200, ${tw})`;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 5 === 0 ? 2.1 : 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  // Palace (Switch Palace!)
  grad.addColorStop(0, '#0c5c2e');
  grad.addColorStop(0.55, '#1fb856');
  grad.addColorStop(1, '#b0ffc7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (let i = -1; i < 8; i++) {
    const px = i * 72 - ((camX * 0.25) % 72);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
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
  const gx = xTile * TILE;
  const ty = topY * TILE;
  const by = (bottomY + 1) * TILE;

  // Twin gleaming white poles
  for (const px of [gx - 19, gx + 17]) {
    const pg = ctx.createLinearGradient(px - 2, 0, px + 3, 0);
    pg.addColorStop(0, '#8d99b3');
    pg.addColorStop(0.4, '#ffffff');
    pg.addColorStop(1, '#a9b5cf');
    drawRoundedRect(ctx, px - 2, ty, 4.4, by - ty, 1.5);
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.strokeStyle = '#242b3d';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Golden finial orb
    ctx.beginPath();
    ctx.arc(px + 0.2, ty - 2, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = secret ? '#ff4d6d' : '#ffd93d';
    ctx.fill();
    ctx.strokeStyle = '#4f2900';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px - 1.0, ty - 3.2, 1.3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fill();
  }

  // Rising & falling bonus Goal Tape
  const range = Math.max(16, by - ty - 28);
  const tapeY = ty + 8 + (Math.sin(time * 2.1) * 0.5 + 0.5) * range;
  drawRoundedRect(ctx, gx - 16.5, tapeY - 0.5, 34, 5.2, 1.5);
  ctx.fillStyle = secret ? '#ff4d7d' : '#fffdf2';
  ctx.fill();
  ctx.strokeStyle = '#1c1218';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  if (secret) {
    ctx.font = '900 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff599';
    ctx.strokeStyle = '#5c1229';
    ctx.lineWidth = 1.6;
    ctx.strokeText('★', gx + 0.5, tapeY - 3);
    ctx.fillText('★', gx + 0.5, tapeY - 3);
  }
}

function drawContactShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  footY: number,
  rx: number,
  alpha = 0.28
): void {
  ctx.save();
  ctx.fillStyle = `rgba(12, 10, 24, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(cx, footY + 0.4, rx, Math.max(1.5, rx * 0.24), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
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
  donuts: DonutPlatformState[],
  projectiles: ProjectileEntity[],
  particles: Particle[],
  popups: FloatingText[],
  greenSwitch: boolean,
  switches: Record<SwitchColor, boolean>,
  pSwitchActive: boolean,
  irisRadius: number | null
): void {
  drawParallaxBg(ctx, level.biome, camX, time);

  ctx.save();
  ctx.translate(-camX + shakeX, -camY + shakeY);

  const startX = Math.max(0, Math.floor(camX / TILE) - 1);
  const endX = Math.min(level.width - 1, Math.ceil((camX + VIEW_W) / TILE) + 1);
  const startY = Math.max(0, Math.floor(camY / TILE) - 1);
  const endY = Math.min(level.height - 1, Math.ceil((camY + VIEW_H) / TILE) + 1);

  // Draw tiles
  for (let y = startY; y <= endY; y++) {
    for (let x = startX; x <= endX; x++) {
      const id = level.tiles[y * level.width + x];
      if (id === 0 || id === TileId.DonutLift) continue;
      // When P-Switch is active, Brick tiles shimmer like coins (visually drawn as CoinTile if engine toggled)
      drawTile(ctx, id, x * TILE, y * TILE, time, greenSwitch, x + y, switches, pSwitchActive);
    }
  }

  // Draw active Donut Lifts (shake, fall, respawn!)
  for (const d of donuts) {
    if (d.state === 'respawn') continue;
    const jx = d.state === 'shake' ? Math.sin(time * 55) * 1.4 : 0;
    drawTile(ctx, TileId.DonutLift, d.x + jx, d.y, time, greenSwitch, 0, switches, pSwitchActive);
  }

  // Contextual SMW interaction prompts for nearby Doors / Warp Pipes / Keyholes
  ctx.font = '900 7px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const door of level.doors) {
    const dx = door.x * TILE + 8;
    const dy = door.y * TILE - 18;
    if (Math.hypot(player.x + player.w / 2 - dx, player.y + player.h / 2 - (door.y * TILE + 4)) < 38) {
      drawRoundedRect(ctx, dx - 22, dy - 6, 44, 10, 4);
      ctx.fillStyle = 'rgba(12, 16, 36, 0.85)';
      ctx.fill();
      ctx.strokeStyle = '#ffd93d';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.fillStyle = '#fff5c2';
      ctx.fillText(`↑ ${door.label ?? 'ENTRAR'}`, dx, dy + 1.5);
    }
  }
  for (const pipe of level.pipes ?? []) {
    const px = pipe.x * TILE + 16;
    const py = pipe.y * TILE - 16;
    if (Math.abs(player.x + player.w / 2 - px) < 28 && Math.abs(player.y + player.h - pipe.y * TILE) < 26) {
      drawRoundedRect(ctx, px - 20, py - 6, 40, 10, 4);
      ctx.fillStyle = 'rgba(12, 16, 36, 0.85)';
      ctx.fill();
      ctx.strokeStyle = '#ffd93d';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.fillStyle = '#fff5c2';
      ctx.fillText(`↓ ${pipe.label ?? 'CANO'}`, px, py + 1.5);
    }
  }

  // Draw Goal Tape(s)
  if (level.goal) {
    drawGoalGate(ctx, level.goal.x, level.goal.topY, level.goal.bottomY, time, false);
  }
  if (level.secretGoal) {
    drawGoalGate(ctx, level.secretGoal.x, level.secretGoal.topY, level.secretGoal.bottomY, time, true);
  }

  // Draw moving platforms (polished beveled golden-wood deck)
  for (const p of platforms) {
    drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 2.2);
    const pg = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
    pg.addColorStop(0, '#fff099');
    pg.addColorStop(0.35, '#f2b838');
    pg.addColorStop(1, '#a8670a');
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.strokeStyle = '#2b180a';
    ctx.lineWidth = 0.95;
    ctx.stroke();
    // Rivets
    ctx.fillStyle = '#5c3300';
    ctx.beginPath();
    ctx.arc(p.x + 4, p.y + p.h / 2, 0.9, 0, Math.PI * 2);
    ctx.arc(p.x + p.w - 4, p.y + p.h / 2, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw items
  for (const it of items) {
    if (it.removed) continue;
    drawItem(ctx, it.kind, it.x, it.y, time);
  }

  // Draw contact shadows under grounded enemies & player for crisp grounding
  for (const e of enemies) {
    if (e.removed || e.kind === 'boo' || e.kind === 'piranha' || e.kind === 'lava_bubble' || e.kind === 'thwomp') {
      continue;
    }
    drawContactShadow(ctx, e.x + e.w / 2, e.y + e.h, e.kind === 'boss_ignis' ? 16 : 6.8, 0.25);
  }
  if (player.grounded && !player.dead) {
    drawContactShadow(ctx, player.x + player.w / 2, player.y + player.h, player.ridingDino ? 10.5 : 6.8, 0.3);
  }

  // Draw enemies
  for (const e of enemies) {
    if (e.removed) continue;
    drawEnemy(ctx, e, time);
  }

  // Draw Player
  drawPlayer(ctx, player);

  // Draw Projectiles (layered blazing fireballs)
  for (const pr of projectiles) {
    if (pr.removed) continue;
    const cx = pr.x + pr.w / 2;
    const cy = pr.y + pr.h / 2;
    const r = pr.kind === 'boss_fire' ? 6.5 : 4.2;
    const glow = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.9);
    glow.addColorStop(0, 'rgba(255, 238, 120, 0.95)');
    glow.addColorStop(0.55, 'rgba(255, 90, 0, 0.5)');
    glow.addColorStop(1, 'rgba(255, 40, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pr.kind === 'boss_fire' ? '#ff2a00' : '#ff6a00';
    ctx.strokeStyle = '#661100';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fff599';
    ctx.beginPath();
    ctx.arc(cx - r * 0.15, cy - r * 0.15, Math.max(1.8, r * 0.55), 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw Particles
  for (const pt of particles) {
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    if (pt.shape === 'circle' || pt.shape === 'smoke') {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.shape === 'ring') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (1.8 - alpha), 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
    }
  }
  ctx.globalAlpha = 1;

  // Floating popups — crisp HD outlined typography
  ctx.font = '900 8.5px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  for (const pop of popups) {
    const alpha = Math.max(0, Math.min(1, (pop.life / pop.maxLife) * 1.4));
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#181020';
    ctx.lineWidth = 2.4;
    ctx.strokeText(pop.text, pop.x, pop.y);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  // Boss HP bar if inside boss fight
  const boss = enemies.find(
    (e) =>
      (e.kind === 'boss_ignis' || e.kind === 'boss_mago' || e.kind === 'boss_gelo') &&
      !e.removed &&
      e.alive
  );
  if (boss && Math.abs(player.x - boss.x) < 380) {
    const bossTitle =
      boss.kind === 'boss_mago'
        ? '✨ MAGO SOMBRAS'
        : boss.kind === 'boss_gelo'
        ? '❄ REI GELADO'
        : level.id === '4-4'
        ? '👑 REI IGNIS SUPREMO'
        : '👑 REI IGNIS';
    const barW = 152;
    const bx = (VIEW_W - barW) / 2;
    const by = 16;
    drawRoundedRect(ctx, bx - 6, by - 5, barW + 12, 22, 6);
    ctx.fillStyle = 'rgba(16, 12, 28, 0.86)';
    ctx.fill();
    ctx.strokeStyle = '#ffd04d';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.font = '900 7px "Trebuchet MS", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff5d1';
    ctx.fillText(bossTitle, VIEW_W / 2, by + 3.5);

    drawRoundedRect(ctx, bx, by + 6.5, barW, 7, 3.5);
    ctx.fillStyle = '#3d1418';
    ctx.fill();
    const ratio = Math.max(0, boss.hp / boss.maxHp);
    if (ratio > 0) {
      drawRoundedRect(ctx, bx, by + 6.5, Math.max(7, barW * ratio), 7, 3.5);
      const hpG = ctx.createLinearGradient(0, by + 6.5, 0, by + 13.5);
      if (ratio > 0.4) {
        hpG.addColorStop(0, '#ff8866');
        hpG.addColorStop(1, '#e62e2e');
      } else {
        hpG.addColorStop(0, '#fff080');
        hpG.addColorStop(1, '#ff8c00');
      }
      ctx.fillStyle = hpG;
      ctx.fill();
    }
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
// SMW-STYLE 4-WORLD OVERWORLD RENDERER (Crisp HD Edition)
// =========================================================================
export function drawOverworld(
  ctx: CanvasRenderingContext2D,
  save: SaveData,
  time: number,
  cursorX: number,
  cursorY: number,
  currentNodeId: string,
  worldId: WorldId = 1
): void {
  const world = getWorldMap(worldId);
  const nodes = world.nodes;

  // 1) World-specific atmospheric backdrop & continent shape
  if (world.theme === 'donut') {
    const sea = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    sea.addColorStop(0, '#0a6fa8');
    sea.addColorStop(0.5, '#1ca6d6');
    sea.addColorStop(1, '#0e5891');
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Sparkling ocean ripples
    for (let i = 0; i < 30; i++) {
      const wx = ((i * 59 + Math.sin(time * 1.5 + i) * 14) % VIEW_W + VIEW_W) % VIEW_W;
      const wy = (i * 31 + 12) % VIEW_H;
      ctx.strokeStyle = 'rgba(210, 248, 255, 0.44)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 6, wy - 1.5, wx + 12, wy);
      ctx.stroke();
    }

    // Golden-green Donut ring continent with central sparkling lake!
    ctx.fillStyle = 'rgba(180, 250, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(244, 146, 198, 92, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5dea0';
    ctx.beginPath();
    ctx.ellipse(244, 146, 188, 84, 0, 0, Math.PI * 2);
    ctx.fill();
    const land = ctx.createLinearGradient(0, 66, 0, 226);
    land.addColorStop(0, '#78f06a');
    land.addColorStop(1, '#d9b541');
    ctx.fillStyle = land;
    ctx.beginPath();
    ctx.ellipse(244, 144, 180, 78, 0, 0, Math.PI * 2);
    ctx.fill();

    // Central Donut Lake!
    const lakeG = ctx.createRadialGradient(236, 146, 10, 236, 146, 68);
    lakeG.addColorStop(0, '#62f2ff');
    lakeG.addColorStop(1, '#1071cf');
    ctx.fillStyle = lakeG;
    ctx.beginPath();
    ctx.ellipse(236, 148, 70, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f5dea0';
    ctx.lineWidth = 3.2;
    ctx.stroke();
  } else if (world.theme === 'sky') {
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, '#1053bd');
    sky.addColorStop(0.5, '#5cc7ff');
    sky.addColorStop(1, '#dff7ff');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Floating snow & cloud continents!
    drawFluffyCloud(ctx, 130, 170, 3.1, false);
    drawFluffyCloud(ctx, 290, 130, 2.7, false);
    drawFluffyCloud(ctx, 392, 152, 2.2, false);

    // Snow-capped peaks on west side
    ctx.fillStyle = '#5c98cf';
    ctx.beginPath();
    ctx.ellipse(128, 170, 96, 62, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2fbff';
    ctx.beginPath();
    ctx.ellipse(128, 166, 88, 54, -0.05, 0, Math.PI * 2);
    ctx.fill();

    // Rainbow arch bridging to Cloud Citadel
    ctx.save();
    ctx.lineWidth = 3.5;
    ctx.globalAlpha = 0.5;
    ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#9b5de5'].forEach((c, idx) => {
      ctx.strokeStyle = c;
      ctx.beginPath();
      ctx.arc(285, 195, 92 - idx * 3.5, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    });
    ctx.restore();

    // Drifting snowfall
    for (let i = 0; i < 24; i++) {
      const sx = ((i * 47 + Math.sin(time * 1.4 + i) * 14) % VIEW_W + VIEW_W) % VIEW_W;
      const sy = ((i * 29 + time * 18) % VIEW_H + VIEW_H) % VIEW_H;
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.beginPath();
      ctx.arc(sx, sy, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (world.theme === 'dark_star') {
    const sky = ctx.createLinearGradient(0, 0, VIEW_W, VIEW_H);
    sky.addColorStop(0, '#240b18');
    sky.addColorStop(0.5, '#1b0f3f');
    sky.addColorStop(1, '#090720');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Twinkling cosmos stars
    for (let i = 0; i < 48; i++) {
      const sx = (i * 53 + 17) % VIEW_W;
      const sy = (i * 37 + 11) % VIEW_H;
      const tw = 0.35 + Math.sin(time * 3.8 + i) * 0.45;
      ctx.fillStyle = `rgba(255, 245, 190, ${tw})`;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 5 === 0 ? 2.0 : 1.0, 0, Math.PI * 2);
      ctx.fill();
    }

    // West dark volcanic plateau
    const volc = ctx.createRadialGradient(132, 165, 15, 132, 165, 125);
    volc.addColorStop(0, '#7a252d');
    volc.addColorStop(1, '#2b0d17');
    ctx.fillStyle = volc;
    ctx.beginPath();
    ctx.ellipse(132, 162, 118, 72, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ff6b2b';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // East glowing cosmic Star Road!
    const starG = ctx.createRadialGradient(328, 138, 12, 328, 138, 110);
    starG.addColorStop(0, 'rgba(255, 112, 200, 0.55)');
    starG.addColorStop(0.5, 'rgba(82, 199, 255, 0.32)');
    starG.addColorStop(1, 'rgba(15, 12, 48, 0)');
    ctx.fillStyle = starG;
    ctx.beginPath();
    ctx.ellipse(328, 138, 118, 86, 0, 0, Math.PI * 2);
    ctx.fill();

    // Giant rainbow star emblem beneath 4-3
    ctx.save();
    ctx.translate(288, 122);
    ctx.rotate(time * 0.4);
    ctx.fillStyle = 'rgba(255, 224, 102, 0.25)';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 34 : 16;
      const a = (i * Math.PI) / 5;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else {
    // Classic World 1: Ilha dos Dinos
    const sea = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    sea.addColorStop(0, '#0d56cf');
    sea.addColorStop(0.5, '#1b88f0');
    sea.addColorStop(1, '#1160bf');
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    for (let i = 0; i < 32; i++) {
      const wx = ((i * 53 + Math.sin(time * 1.4 + i) * 14) % VIEW_W + VIEW_W) % VIEW_W;
      const wy = (i * 29 + 16) % VIEW_H;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(204, 245, 255, 0.52)' : 'rgba(110, 200, 255, 0.32)';
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 6, wy - 1.5, wx + 12, wy);
      ctx.stroke();
    }

    const drawIsland = (fill: string | CanvasGradient, ox: number, oy: number, pad: number) => {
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

    drawIsland('rgba(155, 242, 255, 0.75)', 0, 0, 10 + Math.sin(time * 2) * 1.2);
    drawIsland('#f5dfa1', 0, 1, 4.5);
    drawIsland('#1e8a38', 0, 3, 0);
    const landG = ctx.createLinearGradient(0, 72, 0, 232);
    landG.addColorStop(0, '#5ef06c');
    landG.addColorStop(1, '#29b84a');
    drawIsland(landG, 0, -1, -2);

    ctx.fillStyle = '#5e2329';
    ctx.beginPath();
    ctx.ellipse(394, 150, 56, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    const volcG = ctx.createRadialGradient(394, 140, 6, 394, 148, 46);
    volcG.addColorStop(0, '#b84232');
    volcG.addColorStop(1, '#6e2321');
    ctx.fillStyle = volcG;
    ctx.beginPath();
    ctx.ellipse(394, 146, 44, 34, 0, 0, Math.PI * 2);
    ctx.fill();

    const trees = [
      [108, 156], [122, 194], [190, 154], [202, 200], [268, 148],
      [282, 104], [296, 178], [218, 92], [116, 128], [180, 126],
    ];
    for (const [tx, ty] of trees) {
      const sway = Math.sin(time * 2.5 + tx) * 0.9;
      drawContactShadow(ctx, tx, ty + 4, 5.5, 0.22);
      drawRoundedRect(ctx, tx - 2, ty - 1, 4, 5.5, 1);
      ctx.fillStyle = '#75411c';
      ctx.fill();
      ctx.fillStyle = '#188032';
      ctx.beginPath();
      ctx.arc(tx + sway * 0.4, ty - 5, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38d157';
      ctx.beginPath();
      ctx.arc(tx - 1 + sway * 0.7, ty - 6.5, 5.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8ef781';
      ctx.beginPath();
      ctx.arc(tx - 2 + sway, ty - 8.2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Draw winding paths between nodes of this world
  for (const node of nodes) {
    for (const edge of node.neighbors) {
      const target = nodes.find((n) => n.id === edge.targetId);
      if (!target) continue;
      if (node.id > target.id) continue;
      const unlocked = isNodeUnlockedGlobal(node.id, save) && isNodeUnlockedGlobal(target.id, save);
      ctx.lineCap = 'round';
      if (unlocked) {
        ctx.strokeStyle = '#754e0a';
        ctx.lineWidth = 7.4;
        ctx.beginPath();
        ctx.moveTo(node.x, node.y);
        ctx.lineTo(target.x, target.y);
        ctx.stroke();
      }
      ctx.strokeStyle = unlocked ? '#ffe899' : 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = unlocked ? 5.0 : 2.6;
      ctx.setLineDash(unlocked ? [] : [4, 4]);
      ctx.beginPath();
      ctx.moveTo(node.x, node.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // Draw nodes
  for (const node of nodes) {
    const unlocked = isNodeUnlockedGlobal(node.id, save);
    const cleared = !!save.cleared[node.id];
    const hasSecretExit = ['1-2', '2-1', '3-2', '4-2'].includes(node.id);
    const isCurrent = node.id === currentNodeId;
    const pulse = isCurrent ? Math.sin(time * 7) * 1.6 : 0;

    if (node.type === 'castle') {
      drawRoundedRect(ctx, node.x - 15, node.y - 25, 30, 26, 2);
      ctx.fillStyle = '#706882';
      ctx.fill();
      ctx.strokeStyle = '#1f1829';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        drawRoundedRect(ctx, node.x - 15 + i * 8.2, node.y - 30, 5.6, 6, 1);
        ctx.fillStyle = '#5c546e';
        ctx.fill();
        ctx.stroke();
      }
      drawRoundedRect(ctx, node.x - 5, node.y - 12, 10, 12, 4);
      ctx.fillStyle = cleared ? '#36d956' : '#ff4d2e';
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ffd93d';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(node.x, node.y - 30);
      ctx.lineTo(node.x, node.y - 39);
      ctx.stroke();
      ctx.fillStyle = cleared ? '#36d956' : '#ff364a';
      ctx.beginPath();
      ctx.moveTo(node.x, node.y - 39);
      ctx.lineTo(node.x + 10, node.y - 36 + Math.sin(time * 6) * 1);
      ctx.lineTo(node.x, node.y - 33);
      ctx.closePath();
      ctx.fill();
    } else if (node.type === 'palace') {
      const pcol =
        node.palaceColor === 'yellow'
          ? { on: '#ffd93d', off: '#706233', edge: '#4f3500' }
          : node.palaceColor === 'blue'
          ? { on: '#33b5ff', off: '#33536b', edge: '#082542' }
          : node.palaceColor === 'red'
          ? { on: '#ff4757', off: '#6b3338', edge: '#42060e' }
          : { on: '#2ee05a', off: '#4d6653', edge: '#0c3b16' };
      drawRoundedRect(ctx, node.x - 11, node.y - 16, 22, 17, 4);
      ctx.fillStyle = unlocked ? pcol.on : pcol.off;
      ctx.fill();
      ctx.strokeStyle = pcol.edge;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.font = '900 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff9d6';
      ctx.fillText('!', node.x, node.y - 4);
    } else if (node.type === 'ghost') {
      drawRoundedRect(ctx, node.x - 11, node.y - 16, 22, 17, 3);
      ctx.fillStyle = unlocked ? '#7045ab' : '#3a2d4d';
      ctx.fill();
      ctx.strokeStyle = '#1d1030';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.fillStyle = '#ffd966';
      ctx.fillRect(node.x - 6, node.y - 10, 4, 4);
      ctx.fillRect(node.x + 2, node.y - 10, 4, 4);
    } else if (node.type === 'star') {
      ctx.font = '900 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe066';
      ctx.fillText('★', node.x, node.y - 8);
    }

    if (isCurrent) {
      ctx.fillStyle = 'rgba(255, 240, 120, 0.38)';
      ctx.beginPath();
      ctx.arc(node.x, node.y, 13 + pulse, 0, Math.PI * 2);
      ctx.fill();
    }

    const r = (isCurrent ? 8.5 : 6.8) + pulse * 0.4;
    ctx.beginPath();
    ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
    ctx.fillStyle = !unlocked
      ? '#6b7280'
      : cleared && (!hasSecretExit || save.secretCleared[node.id])
      ? '#ffd93d'
      : hasSecretExit && !save.secretCleared[node.id]
      ? '#ff3d68'
      : '#ff5238';
    ctx.fill();
    ctx.strokeStyle = '#1c1218';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.beginPath();
    ctx.ellipse(node.x - 2, node.y - 2.6, 2.4, 1.3, -0.4, 0, Math.PI * 2);
    ctx.fill();

    if (unlocked) {
      ctx.font = '900 7.2px "Trebuchet MS", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#12101a';
      ctx.lineWidth = 2.2;
      ctx.strokeText(node.code, node.x, node.y + 16.5);
      ctx.fillStyle = '#fff9d6';
      ctx.fillText(node.code, node.x, node.y + 16.5);
    }
  }

  // Soft drifting map clouds
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 150 + time * 8) % (VIEW_W + 90)) - 45;
    const cy = 22 + (i % 2) * 212;
    ctx.save();
    ctx.globalAlpha = world.theme === 'dark_star' ? 0.2 : 0.45;
    drawFluffyCloud(ctx, cx, cy, 0.85, false);
    ctx.restore();
  }

  // Contact shadow & animated HD Mini-Marco on Overworld
  drawContactShadow(ctx, cursorX, cursorY - 2, 7.5, 0.28);
  drawPlayer(ctx, {
    x: cursorX - 7,
    y: cursorY - 21,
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
