import { EnemyEntity, ItemKind, PowerState, SwitchColor, TileId } from './types';

// =========================================================================
// SHARED HD DRAWING HELPERS (Crisp Cel-Shaded Vector Pipeline)
// =========================================================================
const INK = '#1a0f22';

function rr(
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

function fillStroke(
  ctx: CanvasRenderingContext2D,
  fill: string | CanvasGradient,
  stroke = INK,
  lineWidth = 0.78
): void {
  ctx.fillStyle = fill;
  ctx.fill();
  if (lineWidth > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

function oval(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  fill: string | CanvasGradient,
  stroke?: string,
  lineWidth = 0
): void {
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke && lineWidth > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

/**
 * Crisp 2-tone cel-shaded shape: fills base, clips sharp lower-right shadow band
 * & upper-left rim highlight, then strokes clean ink outline.
 */
function celOval(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  base: string,
  shadow: string,
  highlight: string | null,
  lineWidth = 0.72,
  stroke = INK
): void {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  ctx.fillStyle = base;
  ctx.fill();
  ctx.clip();
  // Sharp lower-right shadow crescent
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.ellipse(cx + rx * 0.28, cy + ry * 0.32, rx * 1.05, ry * 1.05, 0, 0, Math.PI * 2);
  ctx.rect(cx - rx * 1.5, cy - ry * 1.5, rx * 3, ry * 3);
  ctx.fill('evenodd');
  // Subtle crisp top-left highlight crescent
  if (highlight) {
    ctx.fillStyle = highlight;
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.32, cy - ry * 0.42, rx * 0.58, ry * 0.36, -0.32, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (lineWidth > 0) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

/**
 * Bulletproof cel-shaded shape renderer:
 * fills base, clips cleanly for shadow/highlight detail, restores state,
 * then re-traces the exact outer path so strokes NEVER get clobbered by inner clips.
 */
function celDraw(
  ctx: CanvasRenderingContext2D,
  trace: () => void,
  base: string | CanvasGradient,
  detail: () => void,
  stroke = INK,
  lineWidth = 0.78
): void {
  ctx.save();
  trace();
  ctx.fillStyle = base;
  ctx.fill();
  ctx.clip();
  detail();
  ctx.restore();
  if (lineWidth > 0) {
    trace();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

function drawEye(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  irisCol: string,
  pupilX = 0.2,
  pupilY = 0
): void {
  // Crisp white sclera with refined ink outline
  oval(ctx, cx, cy, rx, ry, '#ffffff', INK, 0.55);
  // Subtle upper eyelid tint for depth
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.1, rx - 0.15), Math.max(0.1, ry - 0.15), 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(40, 55, 110, 0.14)';
  ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 0.65);
  // Colored iris
  const irx = rx * 0.6;
  const iry = ry * 0.68;
  const ix = cx + rx * pupilX;
  const iy = cy + ry * pupilY;
  oval(ctx, ix, iy, irx, iry, irisCol);
  // Lower iris bright crescent
  oval(ctx, ix, iy + iry * 0.35, irx * 0.72, iry * 0.42, 'rgba(255,255,255,0.28)');
  // Deep pupil
  oval(ctx, ix + rx * 0.05, iy - ry * 0.02, irx * 0.54, iry * 0.58, '#100c18');
  // Sharp double catchlight
  oval(ctx, ix - irx * 0.28, iy - iry * 0.38, Math.max(0.42, rx * 0.32), Math.max(0.42, ry * 0.25), '#ffffff');
  oval(ctx, ix + irx * 0.28, iy + iry * 0.34, Math.max(0.2, rx * 0.14), Math.max(0.2, ry * 0.11), '#ffffff');
  ctx.restore();
}

// =========================================================================
// TILE RENDERER (Crisp HD-beveled 16x16 tiles with zero seam artifacts)
// =========================================================================
export function drawTile(
  ctx: CanvasRenderingContext2D,
  id: number,
  dx: number,
  dy: number,
  time: number,
  greenSwitch: boolean,
  variant = 0,
  switches?: Record<SwitchColor, boolean>,
  pSwitchActive = false
): void {
  const sw = switches ?? { green: greenSwitch, yellow: false, blue: false, red: false };
  const x = dx;
  const y = dy;
  // Tiny 0.25px bleed prevents anti-aliased hairlines between adjacent solid tiles
  const b = 0.25;

  switch (id) {
    case TileId.GrassTop:
    case TileId.GrassLeft:
    case TileId.GrassRight: {
      // Earth body with warm vertical gradient
      const dirtGrad = ctx.createLinearGradient(0, y + 4, 0, y + 16);
      dirtGrad.addColorStop(0, '#b56e35');
      dirtGrad.addColorStop(1, '#8c4e22');
      ctx.fillStyle = dirtGrad;
      ctx.fillRect(x, y + 4, 16 + b, 12 + b);

      // Rounded soil pebbles
      oval(ctx, x + 4.2, y + 9.2, 2.2, 1.4, '#cb8548');
      oval(ctx, x + 11.4, y + 11.8, 2.6, 1.5, '#cb8548');
      oval(ctx, x + 2.4, y + 13.5, 1.6, 1.0, '#733e1b');
      oval(ctx, x + 12.6, y + 7.6, 1.7, 1.1, '#733e1b');
      oval(ctx, x + 7.8, y + 8.6, 1.1, 0.7, '#df9d60');

      // Grass shadow underside (scalloped)
      ctx.fillStyle = '#15692a';
      ctx.beginPath();
      ctx.moveTo(x, y + 4);
      for (let i = 0; i < 4; i++) {
        const sx = x + i * 4;
        const drop = (i + variant) % 2 === 0 ? 7.6 : 6.4;
        ctx.quadraticCurveTo(sx + 2, y + drop + 1.4, sx + 4, y + 5.6);
      }
      ctx.lineTo(x + 16 + b, y);
      ctx.lineTo(x, y);
      ctx.closePath();
      ctx.fill();

      // Main lush grass cap gradient
      const grassGrad = ctx.createLinearGradient(0, y, 0, y + 6.5);
      grassGrad.addColorStop(0, '#78f56c');
      grassGrad.addColorStop(0.45, '#34d14f');
      grassGrad.addColorStop(1, '#1fa63d');
      ctx.fillStyle = grassGrad;
      ctx.beginPath();
      ctx.moveTo(x, y + 3.8);
      for (let i = 0; i < 4; i++) {
        const sx = x + i * 4;
        const drop = (i + variant) % 2 === 0 ? 6.5 : 5.4;
        ctx.quadraticCurveTo(sx + 2, y + drop + 0.9, sx + 4, y + 4.4);
      }
      ctx.lineTo(x + 16 + b, y);
      ctx.lineTo(x, y);
      ctx.closePath();
      ctx.fill();

      // Crisp specular highlight rim & blades
      ctx.fillStyle = '#b4ff9e';
      ctx.fillRect(x, y + 0.6, 16 + b, 1.1);
      ctx.fillStyle = '#144d22';
      ctx.fillRect(x, y, 16 + b, 0.7);
      if (variant % 3 === 0) {
        ctx.fillStyle = '#e2ffd4';
        ctx.fillRect(x + 3, y + 1.5, 2.2, 0.8);
        ctx.fillRect(x + 11, y + 1.2, 1.6, 0.8);
      }

      if (id === TileId.GrassLeft) {
        ctx.fillStyle = '#144d22';
        ctx.fillRect(x, y, 1, 16 + b);
        ctx.fillStyle = '#6f3b19';
        ctx.fillRect(x + 1, y + 5, 1.4, 11 + b);
      }
      if (id === TileId.GrassRight) {
        ctx.fillStyle = '#144d22';
        ctx.fillRect(x + 15, y, 1.2, 16 + b);
        ctx.fillStyle = '#6f3b19';
        ctx.fillRect(x + 13.6, y + 5, 1.4, 11 + b);
      }
      break;
    }

    case TileId.Dirt: {
      const g = ctx.createLinearGradient(0, y, 0, y + 16);
      g.addColorStop(0, '#a35f2d');
      g.addColorStop(1, '#8c4e22');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, 16 + b, 16 + b);

      // Soft rounded soil patches
      oval(ctx, x + 4.2, y + 3.8, 3.1, 2.1, '#bb733b');
      oval(ctx, x + 11.8, y + 4.8, 2.6, 1.8, '#bb733b');
      oval(ctx, x + 6.4, y + 11.2, 3.3, 2.1, '#bb733b');
      oval(ctx, x + 12.6, y + 12.4, 2.2, 1.7, '#753e1a');
      oval(ctx, x + 2.0, y + 9.2, 1.8, 1.2, '#753e1a');
      oval(ctx, x + 13.5, y + 2.2, 1.2, 0.8, '#d9985c');
      oval(ctx, x + 4.6, y + 10.2, 1.2, 0.7, '#d9985c');
      break;
    }

    case TileId.Stone: {
      rr(ctx, x + 0.4, y + 0.4, 15.2, 15.2, 2.2);
      const sg = ctx.createLinearGradient(x, y, x, y + 16);
      sg.addColorStop(0, '#b9c6db');
      sg.addColorStop(0.5, '#8c9db8');
      sg.addColorStop(1, '#667694');
      fillStroke(ctx, sg, '#262d47', 0.9);
      // Inner bevel plate
      rr(ctx, x + 2.2, y + 2.2, 11.6, 11.6, 1.2);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      // Corner steel rivets
      for (const [rx, ry] of [
        [3.6, 3.6],
        [12.4, 3.6],
        [3.6, 12.4],
        [12.4, 12.4],
      ]) {
        oval(ctx, x + rx, y + ry, 1.1, 1.1, '#3b4668');
        oval(ctx, x + rx - 0.3, y + ry - 0.3, 0.45, 0.45, '#dce6f7');
      }
      break;
    }

    case TileId.Brick: {
      ctx.fillStyle = '#331712';
      ctx.fillRect(x, y, 16 + b, 16 + b);
      const drawBrick = (bx: number, by: number, bw: number, bh: number, hi: string, lo: string) => {
        const bg = ctx.createLinearGradient(0, by, 0, by + bh);
        bg.addColorStop(0, hi);
        bg.addColorStop(1, lo);
        rr(ctx, bx, by, bw, bh, 1.1);
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.fillStyle = 'rgba(255,220,180,0.4)';
        ctx.fillRect(bx + 0.8, by + 0.6, bw - 1.6, 1.1);
      };
      drawBrick(x + 0.8, y + 0.8, 6.8, 6.8, '#e37742', '#b04523');
      drawBrick(x + 8.4, y + 0.8, 6.8, 6.8, '#d46635', '#9c3a1c');
      drawBrick(x + 0.8, y + 8.4, 3.2, 6.8, '#d46635', '#9c3a1c');
      drawBrick(x + 4.8, y + 8.4, 6.8, 6.8, '#e37742', '#b04523');
      drawBrick(x + 12.4, y + 8.4, 2.8, 6.8, '#c2572d', '#8c3118');
      break;
    }

    case TileId.YellowTurnBlock: {
      const blink = Math.floor(time * 3.5) % 8 === 0;
      rr(ctx, x + 0.5, y + 0.5, 15, 15, 2.6);
      const yg = ctx.createLinearGradient(x, y, x, y + 16);
      yg.addColorStop(0, '#fff078');
      yg.addColorStop(0.5, '#f7c21b');
      yg.addColorStop(1, '#d18806');
      fillStroke(ctx, yg, '#4f2c06', 1);
      // Specular gleam
      oval(ctx, x + 4.2, y + 3.0, 2.5, 1.0, 'rgba(255,255,255,0.65)');
      // Cute SMW eyes
      if (blink) {
        ctx.strokeStyle = '#4f2c06';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x + 4.2, y + 8);
        ctx.lineTo(x + 6.4, y + 8);
        ctx.moveTo(x + 9.6, y + 8);
        ctx.lineTo(x + 11.8, y + 8);
        ctx.stroke();
      } else {
        rr(ctx, x + 4.4, y + 5, 2.1, 5.4, 1);
        ctx.fillStyle = '#4f2c06';
        ctx.fill();
        rr(ctx, x + 9.5, y + 5, 2.1, 5.4, 1);
        ctx.fill();
        oval(ctx, x + 5.1, y + 6.3, 0.55, 0.8, '#fff7cc');
        oval(ctx, x + 10.2, y + 6.3, 0.55, 0.8, '#fff7cc');
      }
      break;
    }

    case TileId.QuestionCoin:
    case TileId.QuestionPower:
    case TileId.QuestionEgg:
    case TileId.QuestionOneUp:
    case TileId.QuestionStar: {
      const pulse = Math.sin(time * 5.5) * 0.5 + 0.5;
      const g = ctx.createLinearGradient(x, y, x, y + 16);
      if (id === TileId.QuestionEgg) {
        g.addColorStop(0, '#c8ffba');
        g.addColorStop(0.45, '#ffe14d');
        g.addColorStop(1, '#d98f0b');
      } else if (id === TileId.QuestionOneUp) {
        g.addColorStop(0, '#a3ffbe');
        g.addColorStop(0.45, '#59e878');
        g.addColorStop(1, '#1fa63d');
      } else {
        g.addColorStop(0, pulse > 0.5 ? '#fff7b0' : '#ffea75');
        g.addColorStop(0.45, pulse > 0.5 ? '#ffd12b' : '#f5b018');
        g.addColorStop(1, '#c97604');
      }
      rr(ctx, x + 0.5, y + 0.5, 15, 15, 2.6);
      fillStroke(ctx, g, '#422000', 1);
      // Inner recessed frame highlight
      rr(ctx, x + 1.8, y + 1.8, 12.4, 12.4, 1.8);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 0.7;
      ctx.stroke();
      // Corner rivets
      for (const [rx, ry] of [
        [2.7, 2.7],
        [13.3, 2.7],
        [2.7, 13.3],
        [13.3, 13.3],
      ]) {
        oval(ctx, x + rx, y + ry, 0.75, 0.75, '#5a2c00');
      }
      // Crisp "?" glyph
      ctx.font = '900 11.5px "Trebuchet MS", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const bob = Math.sin(time * 5.5) * 0.45;
      ctx.fillStyle = '#5a2c00';
      ctx.fillText('?', x + 8.7, y + 9.2 + bob);
      ctx.fillStyle = id === TileId.QuestionEgg ? '#189e39' : '#fffdf0';
      ctx.fillText('?', x + 8.0, y + 8.5 + bob);
      ctx.textBaseline = 'alphabetic';
      break;
    }

    case TileId.UsedBlock: {
      rr(ctx, x + 0.5, y + 0.5, 15, 15, 2.4);
      const ug = ctx.createLinearGradient(x, y, x, y + 16);
      ug.addColorStop(0, '#b5804f');
      ug.addColorStop(0.5, '#8c5a30');
      ug.addColorStop(1, '#633c1d');
      fillStroke(ctx, ug, '#2e1a0c', 0.95);
      for (const [rx, ry] of [
        [3.1, 3.1],
        [12.9, 3.1],
        [3.1, 12.9],
        [12.9, 12.9],
      ]) {
        oval(ctx, x + rx, y + ry, 0.85, 0.85, '#3b210d');
      }
      break;
    }

    case TileId.GreenSwitchBlock:
    case TileId.YellowSwitchBlock:
    case TileId.BlueSwitchBlock:
    case TileId.RedSwitchBlock: {
      const cfg =
        id === TileId.GreenSwitchBlock
          ? { active: sw.green, hi: '#9cffad', mid: '#2ed155', lo: '#148a34', stroke: '#0b3816', dash: '#5cf57f', bg: 'rgba(46,209,85,0.14)' }
          : id === TileId.YellowSwitchBlock
          ? { active: sw.yellow, hi: '#fff4a3', mid: '#ffd93d', lo: '#c48a0a', stroke: '#4f3300', dash: '#ffe066', bg: 'rgba(255,217,61,0.14)' }
          : id === TileId.BlueSwitchBlock
          ? { active: sw.blue, hi: '#a8f0ff', mid: '#2ea8ff', lo: '#0d5ea8', stroke: '#08274d', dash: '#6bd1ff', bg: 'rgba(46,168,255,0.14)' }
          : { active: sw.red, hi: '#ffb0bd', mid: '#ff425c', lo: '#a6122b', stroke: '#4a0612', dash: '#ff7085', bg: 'rgba(255,66,92,0.14)' };
      if (cfg.active) {
        rr(ctx, x + 0.5, y + 0.5, 15, 15, 2.6);
        const sg = ctx.createLinearGradient(x, y, x, y + 16);
        sg.addColorStop(0, cfg.hi);
        sg.addColorStop(0.35, cfg.mid);
        sg.addColorStop(1, cfg.lo);
        fillStroke(ctx, sg, cfg.stroke, 1);
        ctx.font = '900 11px "Trebuchet MS", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = cfg.stroke;
        ctx.fillText('!', x + 8.6, y + 9.0);
        ctx.fillStyle = '#ffffff';
        ctx.fillText('!', x + 8.0, y + 8.4);
        ctx.textBaseline = 'alphabetic';
      } else {
        rr(ctx, x + 1.2, y + 1.2, 13.6, 13.6, 2.4);
        ctx.fillStyle = cfg.bg;
        ctx.fill();
        ctx.save();
        ctx.setLineDash([2.8, 2.2]);
        ctx.strokeStyle = cfg.dash;
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case TileId.PipeTopL:
    case TileId.PipeTopR: {
      if (id === TileId.PipeTopL) {
        const pg = ctx.createLinearGradient(x, 0, x + 32, 0);
        pg.addColorStop(0, '#0f5c1e');
        pg.addColorStop(0.18, '#5ef06c');
        pg.addColorStop(0.32, '#a7ff9e');
        pg.addColorStop(0.55, '#2bc947');
        pg.addColorStop(0.88, '#137828');
        pg.addColorStop(1, '#0d4f1a');
        ctx.fillStyle = pg;
        ctx.fillRect(x + 0.5, y + 0.8, 16.0, 14.4);
        ctx.fillStyle = 'rgba(255,255,255,0.42)';
        ctx.fillRect(x + 0.8, y + 1.4, 15.6, 2.2);
        ctx.strokeStyle = '#0c2e13';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 16.2, y + 0.5);
        ctx.lineTo(x + 0.5, y + 0.5);
        ctx.lineTo(x + 0.5, y + 15.2);
        ctx.lineTo(x + 16.2, y + 15.2);
        ctx.stroke();
      } else {
        const pg = ctx.createLinearGradient(x - 16, 0, x + 16, 0);
        pg.addColorStop(0, '#0f5c1e');
        pg.addColorStop(0.18, '#5ef06c');
        pg.addColorStop(0.32, '#a7ff9e');
        pg.addColorStop(0.55, '#2bc947');
        pg.addColorStop(0.88, '#137828');
        pg.addColorStop(1, '#0d4f1a');
        ctx.fillStyle = pg;
        ctx.fillRect(x - 0.5, y + 0.8, 16.0, 14.4);
        ctx.fillStyle = 'rgba(255,255,255,0.42)';
        ctx.fillRect(x - 0.2, y + 1.4, 15.4, 2.2);
        ctx.strokeStyle = '#0c2e13';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x - 0.2, y + 0.5);
        ctx.lineTo(x + 15.5, y + 0.5);
        ctx.lineTo(x + 15.5, y + 15.2);
        ctx.lineTo(x - 0.2, y + 15.2);
        ctx.stroke();
      }
      break;
    }

    case TileId.PipeBodyL:
    case TileId.PipeBodyR: {
      const startX = id === TileId.PipeBodyL ? x : x - 16;
      const pg = ctx.createLinearGradient(startX, 0, startX + 32, 0);
      pg.addColorStop(0, '#0f5c1e');
      pg.addColorStop(0.2, '#5ef06c');
      pg.addColorStop(0.34, '#a7ff9e');
      pg.addColorStop(0.58, '#28bd42');
      pg.addColorStop(0.88, '#137828');
      pg.addColorStop(1, '#0c4717');
      ctx.fillStyle = pg;
      if (id === TileId.PipeBodyL) {
        ctx.fillRect(x + 1.5, y, 15.0, 16 + b);
        ctx.fillStyle = '#0c2e13';
        ctx.fillRect(x + 1.2, y, 1, 16 + b);
      } else {
        ctx.fillRect(x - 0.5, y, 15.0, 16 + b);
        ctx.fillStyle = '#0c2e13';
        ctx.fillRect(x + 13.8, y, 1, 16 + b);
      }
      break;
    }

    case TileId.Platform: {
      rr(ctx, x + 0.2, y + 0.4, 15.6, 5.2, 1.4);
      const pg = ctx.createLinearGradient(0, y, 0, y + 6);
      pg.addColorStop(0, '#f5c278');
      pg.addColorStop(0.5, '#c77f38');
      pg.addColorStop(1, '#8c501a');
      fillStroke(ctx, pg, '#3d220a', 0.85);
      oval(ctx, x + 3, y + 3, 0.7, 0.7, '#ffeab0');
      oval(ctx, x + 13, y + 3, 0.7, 0.7, '#ffeab0');
      break;
    }

    case TileId.CloudTop: {
      const cg = ctx.createLinearGradient(0, y, 0, y + 9);
      cg.addColorStop(0, '#ffffff');
      cg.addColorStop(0.65, '#e6f6ff');
      cg.addColorStop(1, '#9fd5ff');
      ctx.fillStyle = cg;
      oval(ctx, x + 4.5, y + 4.2, 5.2, 3.8, cg);
      oval(ctx, x + 11.5, y + 4.2, 5.2, 3.8, cg);
      oval(ctx, x + 8, y + 3.2, 4.8, 3.6, '#ffffff');
      ctx.strokeStyle = 'rgba(72, 144, 212, 0.5)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x + 1, y + 7.4);
      ctx.lineTo(x + 15, y + 7.4);
      ctx.stroke();
      break;
    }

    case TileId.WoodLog: {
      const wg = ctx.createLinearGradient(x, 0, x + 16, 0);
      wg.addColorStop(0, '#592e0f');
      wg.addColorStop(0.28, '#ba7536');
      wg.addColorStop(0.6, '#8f5222');
      wg.addColorStop(1, '#4f280c');
      ctx.fillStyle = wg;
      ctx.fillRect(x + 0.8, y, 14.4, 16 + b);
      ctx.strokeStyle = '#331907';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(x + 0.8, y, 14.4, 16);
      // Bark striations
      ctx.strokeStyle = 'rgba(60,28,8,0.45)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(x + 5, y);
      ctx.lineTo(x + 5, y + 16);
      ctx.moveTo(x + 10.5, y + 3);
      ctx.lineTo(x + 10.5, y + 13);
      ctx.stroke();
      break;
    }

    case TileId.CaveGround: {
      ctx.fillStyle = '#20284c';
      ctx.fillRect(x, y, 16 + b, 16 + b);
      oval(ctx, x + 4.5, y + 9.5, 3.2, 2.0, '#2f3c6e');
      oval(ctx, x + 12, y + 12.2, 3.0, 2.1, '#2f3c6e');
      // Glowing cyan-tinted rocky top
      const cg = ctx.createLinearGradient(0, y, 0, y + 6);
      cg.addColorStop(0, '#88b3ff');
      cg.addColorStop(0.45, '#4661ad');
      cg.addColorStop(1, '#29386b');
      ctx.fillStyle = cg;
      ctx.fillRect(x, y, 16 + b, 5.2);
      ctx.fillStyle = '#c4eeff';
      ctx.fillRect(x + 1, y + 0.6, 14, 1.0);
      ctx.fillStyle = '#121830';
      ctx.fillRect(x, y, 16 + b, 0.7);
      break;
    }

    case TileId.CaveRock: {
      const rg = ctx.createLinearGradient(0, y, 0, y + 16);
      rg.addColorStop(0, '#2b3663');
      rg.addColorStop(1, '#1c2344');
      ctx.fillStyle = rg;
      ctx.fillRect(x, y, 16 + b, 16 + b);
      oval(ctx, x + 5.5, y + 5.2, 3.8, 2.8, '#38467d');
      oval(ctx, x + 12, y + 11.4, 2.8, 2.2, '#151b36');
      break;
    }

    case TileId.GhostFloor: {
      ctx.fillStyle = '#38214d';
      ctx.fillRect(x, y, 16 + b, 16 + b);
      ctx.fillStyle = '#4e3169';
      ctx.fillRect(x + 1, y + 7, 6.2, 8);
      ctx.fillRect(x + 8.6, y + 7, 6.4, 8);
      const gg = ctx.createLinearGradient(0, y, 0, y + 6);
      gg.addColorStop(0, '#c496e8');
      gg.addColorStop(0.5, '#734896');
      gg.addColorStop(1, '#45285c');
      ctx.fillStyle = gg;
      ctx.fillRect(x, y, 16 + b, 5.8);
      ctx.fillStyle = '#e8ccff';
      ctx.fillRect(x + 1, y + 0.8, 14, 0.9);
      break;
    }

    case TileId.GhostWall: {
      ctx.fillStyle = '#201433';
      ctx.fillRect(x, y, 16 + b, 16 + b);
      rr(ctx, x + 0.8, y + 0.8, 14.4, 6.2, 1);
      ctx.fillStyle = '#3b2657';
      ctx.fill();
      rr(ctx, x + 0.8, y + 8.2, 6.8, 7, 1);
      ctx.fillStyle = '#32204a';
      ctx.fill();
      rr(ctx, x + 8.4, y + 8.2, 6.8, 7, 1);
      ctx.fillStyle = '#432c61';
      ctx.fill();
      break;
    }

    case TileId.CastleBrick: {
      ctx.fillStyle = '#181521';
      ctx.fillRect(x, y, 16 + b, 16 + b);
      const drawCB = (bx: number, by: number, bw: number, bh: number) => {
        const g = ctx.createLinearGradient(0, by, 0, by + bh);
        g.addColorStop(0, '#857d9c');
        g.addColorStop(0.3, '#5f5870');
        g.addColorStop(1, '#454052');
        rr(ctx, bx, by, bw, bh, 0.9);
        ctx.fillStyle = g;
        ctx.fill();
      };
      drawCB(x + 0.7, y + 0.7, 7, 6.8);
      drawCB(x + 8.4, y + 0.7, 6.9, 6.8);
      drawCB(x + 0.7, y + 8.3, 4.2, 7);
      drawCB(x + 5.7, y + 8.3, 9.6, 7);
      break;
    }

    case TileId.BossBridge: {
      rr(ctx, x + 0.3, y + 0.5, 15.4, 7, 1.5);
      const bg = ctx.createLinearGradient(0, y, 0, y + 8);
      bg.addColorStop(0, '#e38052');
      bg.addColorStop(0.45, '#9e4028');
      bg.addColorStop(1, '#5c1f12');
      fillStroke(ctx, bg, '#26110b', 0.9);
      oval(ctx, x + 3, y + 4, 1.0, 1.0, '#ffd24d', '#5c2c00', 0.5);
      oval(ctx, x + 13, y + 4, 1.0, 1.0, '#ffd24d', '#5c2c00', 0.5);
      break;
    }

    case TileId.LavaTop: {
      const lg = ctx.createLinearGradient(0, y, 0, y + 16);
      lg.addColorStop(0, '#ffe64d');
      lg.addColorStop(0.3, '#ff6f00');
      lg.addColorStop(1, '#d91e00');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(x, y + 16 + b);
      for (let i = 0; i <= 4; i++) {
        const px = x + i * 4;
        const wy = y + 3.2 + Math.sin(time * 5.2 + px * 0.22) * 1.9;
        ctx.lineTo(px, wy);
      }
      ctx.lineTo(x + 16 + b, y + 16 + b);
      ctx.closePath();
      ctx.fill();
      // Glowing bright crust wave
      ctx.strokeStyle = '#fff59d';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) {
        const px = x + i * 4;
        const wy = y + 3.2 + Math.sin(time * 5.2 + px * 0.22) * 1.9;
        if (i === 0) ctx.moveTo(px, wy);
        else ctx.lineTo(px, wy);
      }
      ctx.stroke();
      break;
    }

    case TileId.LavaBody: {
      ctx.fillStyle = '#cf2000';
      ctx.fillRect(x, y, 16 + b, 16 + b);
      oval(ctx, x + 5, y + 5, 3.8, 1.8, '#ff5e00');
      oval(ctx, x + 11.5, y + 11.5, 3.4, 1.7, '#ff7b00');
      if (Math.sin(time * 4 + x + y) > 0.5) {
        oval(ctx, x + 7.5, y + 8, 1.4, 1.4, '#ffe066');
      }
      break;
    }

    case TileId.Spike: {
      for (let i = 0; i < 2; i++) {
        const sx = x + i * 8;
        ctx.beginPath();
        ctx.moveTo(sx + 0.6, y + 16);
        ctx.lineTo(sx + 4, y + 2.2);
        ctx.lineTo(sx + 7.4, y + 16);
        ctx.closePath();
        const sg = ctx.createLinearGradient(sx, y, sx + 8, y + 12);
        sg.addColorStop(0, '#ffffff');
        sg.addColorStop(0.5, '#cbd8f2');
        sg.addColorStop(1, '#637699');
        fillStroke(ctx, sg, '#232b40', 0.8);
      }
      break;
    }

    case TileId.SlopeUpRight: {
      ctx.beginPath();
      ctx.moveTo(x, y + 16 + b);
      ctx.lineTo(x + 16 + b, y);
      ctx.lineTo(x + 16 + b, y + 16 + b);
      ctx.closePath();
      ctx.fillStyle = '#9c5b2b';
      ctx.fill();
      ctx.strokeStyle = '#15692a';
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(x - 0.5, y + 16);
      ctx.lineTo(x + 16.5, y - 0.5);
      ctx.stroke();
      ctx.strokeStyle = '#34d14f';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(x - 0.5, y + 15.2);
      ctx.lineTo(x + 16.5, y - 1.2);
      ctx.stroke();
      ctx.strokeStyle = '#a6ff96';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x - 0.5, y + 14.3);
      ctx.lineTo(x + 16, y - 1.8);
      ctx.stroke();
      break;
    }

    case TileId.SlopeDownRight: {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 16 + b, y + 16 + b);
      ctx.lineTo(x, y + 16 + b);
      ctx.closePath();
      ctx.fillStyle = '#9c5b2b';
      ctx.fill();
      ctx.strokeStyle = '#15692a';
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(x - 0.5, y - 0.5);
      ctx.lineTo(x + 16.5, y + 16);
      ctx.stroke();
      ctx.strokeStyle = '#34d14f';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(x - 0.5, y - 1.2);
      ctx.lineTo(x + 16.5, y + 15.2);
      ctx.stroke();
      ctx.strokeStyle = '#a6ff96';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y - 1.8);
      ctx.lineTo(x + 16.5, y + 14.3);
      ctx.stroke();
      break;
    }

    case TileId.CoinTile: {
      const spin = Math.max(0.22, Math.abs(Math.cos(time * 4.5 + dx * 0.04)));
      const bob = Math.sin(time * 4 + dx * 0.07) * 1.4;
      const cx = x + 8;
      const cy = y + 8 + bob;
      const rx = 5.2 * spin;
      const cg = ctx.createLinearGradient(cx - rx, cy - 6, cx + rx, cy + 6);
      cg.addColorStop(0, '#fff9a8');
      cg.addColorStop(0.5, '#ffd014');
      cg.addColorStop(1, '#d48200');
      oval(ctx, cx, cy, rx, 6.2, cg, '#5e3400', 0.9);
      if (spin > 0.45) {
        oval(ctx, cx, cy, rx * 0.56, 3.8, 'rgba(255,245,160,0.4)', '#c47600', 0.7);
      }
      oval(ctx, cx - rx * 0.25, cy - 2.4, Math.max(0.5, rx * 0.25), 1.4, 'rgba(255,255,255,0.75)');
      break;
    }

    case TileId.DragonCoinTile: {
      const spin = Math.max(0.38, Math.abs(Math.cos(time * 3.8 + dx * 0.03)));
      const bob = Math.sin(time * 3.5 + dx * 0.05) * 2.2;
      const cx = x + 8;
      const cy = y + 6 + bob;
      const rx = 7.2 * spin;
      // Soft golden halo
      oval(ctx, cx, cy, rx + 3, 12.5, 'rgba(255, 224, 66, 0.22)');
      const cg = ctx.createLinearGradient(cx - rx, cy - 10, cx + rx, cy + 10);
      cg.addColorStop(0, '#fffcb8');
      cg.addColorStop(0.42, '#ffd014');
      cg.addColorStop(1, '#d97800');
      oval(ctx, cx, cy, rx, 10.6, cg, '#542900', 1.1);
      if (spin > 0.5) {
        oval(ctx, cx, cy, rx * 0.65, 7.6, 'rgba(255, 198, 28, 0.45)', '#b86200', 0.8);
        ctx.font = '900 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fff9d6';
        ctx.fillText('★', cx, cy + 0.5);
        ctx.textBaseline = 'alphabetic';
      }
      // Sparkle star
      const sp = Math.sin(time * 7 + dx);
      if (sp > 0.55) {
        const s = (sp - 0.55) * 6;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(x + 2, y - 2 + bob - s);
        ctx.lineTo(x + 2 + s * 0.35, y - 2 + bob - s * 0.35);
        ctx.lineTo(x + 2 + s, y - 2 + bob);
        ctx.lineTo(x + 2 + s * 0.35, y - 2 + bob + s * 0.35);
        ctx.lineTo(x + 2, y - 2 + bob + s);
        ctx.lineTo(x + 2 - s * 0.35, y - 2 + bob + s * 0.35);
        ctx.lineTo(x + 2 - s, y - 2 + bob);
        ctx.lineTo(x + 2 - s * 0.35, y - 2 + bob - s * 0.35);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case TileId.Checkpoint: {
      // Twin wooden posts with golden balls
      for (const px of [x + 2.2, x + 11.4]) {
        rr(ctx, px, y - 14, 2.6, 30, 1);
        fillStroke(ctx, '#e8eef7', '#2f384d', 0.7);
        oval(ctx, px + 1.3, y - 14.5, 2.6, 2.2, '#ffd93d', '#5c3300', 0.7);
      }
      // Crisp tape ribbon
      rr(ctx, x + 4.4, y - 9.5, 7.2, 3.2, 1);
      fillStroke(ctx, '#fffef2', '#333b4d', 0.7);
      break;
    }

    case TileId.Spring: {
      // Base
      rr(ctx, x + 1, y + 12, 14, 4, 1.5);
      fillStroke(ctx, '#38415c', '#181c2b', 0.85);
      // Coils
      ctx.strokeStyle = '#d7e3fc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 3.5, y + 11.5);
      ctx.lineTo(x + 12.5, y + 9.5);
      ctx.lineTo(x + 3.5, y + 7.5);
      ctx.lineTo(x + 12.5, y + 5.8);
      ctx.stroke();
      // Top bouncy cap
      rr(ctx, x + 1, y + 1.8, 14, 5.2, 2.2);
      const sg = ctx.createLinearGradient(0, y + 2, 0, y + 7);
      sg.addColorStop(0, '#ff8d80');
      sg.addColorStop(0.5, '#ff333b');
      sg.addColorStop(1, '#b51822');
      fillStroke(ctx, sg, INK, 0.9);
      oval(ctx, x + 8, y + 3.2, 4.2, 1.0, 'rgba(255,255,210,0.75)');
      break;
    }

    case TileId.SwitchPedestal: {
      const glow = Math.sin(time * 6) * 0.5 + 0.5;
      rr(ctx, x - 4.5, y + 10, 25, 6.2, 2);
      fillStroke(ctx, '#68738c', '#1f2536', 0.9);
      ctx.fillStyle = '#aeb9d4';
      ctx.fillRect(x - 2.5, y + 11.2, 21, 1.4);
      if (!greenSwitch) {
        oval(ctx, x + 8, y + 2, 13, 9, `rgba(76,242,113,${0.18 + glow * 0.14})`);
        rr(ctx, x - 2, y - 4, 20, 14, 4);
        const sg = ctx.createLinearGradient(0, y - 4, 0, y + 10);
        sg.addColorStop(0, '#a6ffb8');
        sg.addColorStop(0.4, glow > 0.5 ? '#48f56d' : '#26c94c');
        sg.addColorStop(1, '#12852d');
        fillStroke(ctx, sg, '#0b3816', 1);
        ctx.font = '900 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.fillText('!', x + 8, y + 3.2);
        ctx.textBaseline = 'alphabetic';
      } else {
        rr(ctx, x - 2, y + 6, 20, 4.2, 1.8);
        fillStroke(ctx, '#1b7a30', '#0b3816', 0.9);
      }
      break;
    }

    case TileId.BushDecor: {
      oval(ctx, x + 8, y + 11.5, 9.8, 5.2, '#1d8536', '#104a1e', 0.8);
      oval(ctx, x + 3.5, y + 10.5, 5.4, 4.6, '#27a844');
      oval(ctx, x + 12.5, y + 10.8, 5.2, 4.3, '#27a844');
      oval(ctx, x + 8, y + 7.5, 6.2, 5.2, '#3ad157');
      oval(ctx, x + 6.5, y + 5.6, 3.6, 2.2, '#88f781');
      // Berries / flowers
      oval(ctx, x + 4.5, y + 10.2, 1.2, 1.2, '#ffd93d');
      oval(ctx, x + 11.8, y + 11.2, 1.2, 1.2, '#ff6ba3');
      oval(ctx, x + 8.5, y + 9.2, 0.9, 0.9, '#ffffff');
      break;
    }

    case TileId.FlowerDecor: {
      const sway = Math.sin(time * 2.8 + dx * 0.1) * 1.1;
      ctx.strokeStyle = '#1f9e3a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 16);
      ctx.quadraticCurveTo(x + 8 + sway * 0.4, y + 11, x + 8 + sway, y + 7.5);
      ctx.stroke();
      const fx = x + 8 + sway;
      const fy = y + 7;
      for (let i = 0; i < 5; i++) {
        const ang = (i * Math.PI * 2) / 5 + time * 0.6;
        oval(ctx, fx + Math.cos(ang) * 2.4, fy + Math.sin(ang) * 2.2, 1.7, 1.7, '#ffffff');
      }
      oval(ctx, fx, fy, 1.7, 1.7, '#ffcf24', '#b86800', 0.4);
      break;
    }

    case TileId.TorchDecor: {
      const fl = Math.sin(time * 13 + dx) * 1.1;
      // Soft ambient glow halo
      const glowG = ctx.createRadialGradient(x + 8, y + 4, 1, x + 8, y + 4, 15);
      glowG.addColorStop(0, 'rgba(255, 196, 66, 0.48)');
      glowG.addColorStop(1, 'rgba(255, 110, 20, 0)');
      ctx.fillStyle = glowG;
      ctx.beginPath();
      ctx.arc(x + 8, y + 4, 15, 0, Math.PI * 2);
      ctx.fill();
      // Bracket
      rr(ctx, x + 6.4, y + 7.5, 3.2, 8.5, 1);
      fillStroke(ctx, '#6e5749', '#241c18', 0.7);
      rr(ctx, x + 4.8, y + 6.8, 6.4, 2.2, 0.8);
      fillStroke(ctx, '#42332c', '#1a1310', 0.7);
      // Flame teardrop
      ctx.beginPath();
      ctx.moveTo(x + 8 + fl * 0.8, y - 0.8);
      ctx.quadraticCurveTo(x + 12.2, y + 4.5, x + 8, y + 7.4);
      ctx.quadraticCurveTo(x + 3.8, y + 4.5, x + 8 + fl * 0.8, y - 0.8);
      ctx.closePath();
      ctx.fillStyle = '#ff6200';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + 8 + fl * 0.4, y + 1.4);
      ctx.quadraticCurveTo(x + 10.4, y + 4.8, x + 8, y + 6.8);
      ctx.quadraticCurveTo(x + 5.6, y + 4.8, x + 8 + fl * 0.4, y + 1.4);
      ctx.closePath();
      ctx.fillStyle = '#ffe14d';
      ctx.fill();
      break;
    }

    case TileId.WindowDecor: {
      rr(ctx, x + 2, y - 4, 12, 20, 5.5);
      const wg = ctx.createLinearGradient(0, y - 4, 0, y + 16);
      wg.addColorStop(0, '#c2a6ff');
      wg.addColorStop(1, '#583894');
      fillStroke(ctx, wg, '#140c24', 1.1);
      ctx.strokeStyle = '#2c1b4d';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + 8, y - 3.5);
      ctx.lineTo(x + 8, y + 15.5);
      ctx.moveTo(x + 2.5, y + 6);
      ctx.lineTo(x + 13.5, y + 6);
      ctx.stroke();
      break;
    }

    case TileId.CastleBanner: {
      const wave = Math.sin(time * 3.5 + dx * 0.1) * 0.8;
      ctx.beginPath();
      ctx.moveTo(x + 2, y);
      ctx.lineTo(x + 14, y);
      ctx.lineTo(x + 14 + wave, y + 15.5);
      ctx.lineTo(x + 8 + wave * 0.7, y + 12.2);
      ctx.lineTo(x + 2 + wave, y + 15.5);
      ctx.closePath();
      const bg = ctx.createLinearGradient(x + 2, y, x + 14, y + 16);
      bg.addColorStop(0, '#e33b4f');
      bg.addColorStop(1, '#8c1724');
      fillStroke(ctx, bg, '#26080c', 0.85);
      // Golden crest diamond
      ctx.fillStyle = '#ffd93d';
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 2.6);
      ctx.lineTo(x + 10.6, y + 6.2);
      ctx.lineTo(x + 8, y + 9.8);
      ctx.lineTo(x + 5.4, y + 6.2);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case TileId.GoalPostBase: {
      rr(ctx, x + 2.2, y, 3.6, 16, 1);
      fillStroke(ctx, '#f5f8ff', '#2b344a', 0.8);
      rr(ctx, x, y + 12, 8, 4, 1.2);
      fillStroke(ctx, '#697799', '#1e2436', 0.8);
      break;
    }

    case TileId.SwitchPedestalYellow:
    case TileId.SwitchPedestalBlue:
    case TileId.SwitchPedestalRed: {
      const col =
        id === TileId.SwitchPedestalYellow
          ? { hi: '#fff4a3', mid: '#ffd93d', lo: '#b57b00', dark: '#4a2d00' }
          : id === TileId.SwitchPedestalBlue
          ? { hi: '#a8f0ff', mid: '#2ea8ff', lo: '#0b5299', dark: '#082040' }
          : { hi: '#ffb0bd', mid: '#ff425c', lo: '#960e24', dark: '#400610' };
      const pulse = Math.sin(time * 6) * 0.8;
      rr(ctx, x - 4, y + 10, 24, 6, 2);
      fillStroke(ctx, '#475569', '#0f172a', 1);
      rr(ctx, x - 2, y + 1 + pulse, 20, 10, 4);
      const pg = ctx.createLinearGradient(x, y, x, y + 11);
      pg.addColorStop(0, col.hi);
      pg.addColorStop(0.5, col.mid);
      pg.addColorStop(1, col.lo);
      fillStroke(ctx, pg, col.dark, 1.05);
      ctx.font = '900 9.5px "Trebuchet MS", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('!', x + 8, y + 9 + pulse);
      break;
    }

    case TileId.PSwitch: {
      const bob = Math.sin(time * 5) * 0.5;
      rr(ctx, x + 1, y + 11, 14, 5, 1.5);
      fillStroke(ctx, '#64748b', '#0f172a', 0.9);
      rr(ctx, x + 2.5, y + 4 + bob, 11, 7.5, 2);
      const bg = ctx.createLinearGradient(x, y + 4, x, y + 12);
      bg.addColorStop(0, '#85dcff');
      bg.addColorStop(0.5, '#2589ff');
      bg.addColorStop(1, '#1246a6');
      fillStroke(ctx, bg, '#0a1f4d', 0.9);
      ctx.font = '900 7.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('P', x + 8, y + 10 + bob);
      break;
    }

    case TileId.BlueCoinTile: {
      const spin = Math.abs(Math.cos(time * 5 + dx * 0.2));
      if (!pSwitchActive) {
        ctx.save();
        ctx.globalAlpha = 0.22 + Math.sin(time * 3 + dx) * 0.08;
        ctx.strokeStyle = '#73dbff';
        ctx.lineWidth = 1.0;
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.ellipse(x + 8, y + 8, 4.5, 5.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(x + 8, y + 8);
        ctx.scale(Math.max(0.24, spin), 1);
        const cg = ctx.createLinearGradient(-4, -6, 4, 6);
        cg.addColorStop(0, '#d4f8ff');
        cg.addColorStop(0.5, '#29b6ff');
        cg.addColorStop(1, '#0b5ca8');
        ctx.fillStyle = cg;
        ctx.strokeStyle = '#072a4f';
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.2, 6.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(-1.2, -3.5, 2.2, 6.5);
        ctx.restore();
      }
      break;
    }

    case TileId.NoteBlock: {
      const bounce = Math.sin(time * 6 + dx) * 0.5;
      rr(ctx, x + 0.5, y + 0.5 + bounce, 15, 15, 3);
      const ng = ctx.createLinearGradient(x, y, x, y + 16);
      ng.addColorStop(0, '#fff9fb');
      ng.addColorStop(0.55, '#ffe0ee');
      ng.addColorStop(1, '#f5a9cc');
      fillStroke(ctx, ng, '#6b183d', 1.0);
      ctx.font = '900 10.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#c41e65';
      ctx.fillText('♪', x + 8, y + 11.8 + bounce);
      break;
    }

    case TileId.DonutLift: {
      rr(ctx, x + 0.5, y + 1, 15, 11, 4.5);
      const dg = ctx.createLinearGradient(x, y + 1, x, y + 12);
      dg.addColorStop(0, '#ffd480');
      dg.addColorStop(0.55, '#e8932c');
      dg.addColorStop(1, '#9c4e08');
      fillStroke(ctx, dg, '#3d1c03', 1.0);
      ctx.fillStyle = '#fff5d1';
      ctx.beginPath();
      ctx.ellipse(x + 8, y + 4.5, 5.2, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3d1c03';
      ctx.beginPath();
      ctx.ellipse(x + 8, y + 6.5, 2.2, 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case TileId.BillBlaster: {
      rr(ctx, x + 0.5, y + 0.5, 15, 15, 2);
      const bg = ctx.createLinearGradient(x, y, x + 16, y);
      bg.addColorStop(0, '#64748b');
      bg.addColorStop(0.3, '#334155');
      bg.addColorStop(0.75, '#0f172a');
      bg.addColorStop(1, '#1e293b');
      fillStroke(ctx, bg, '#020617', 1.05);
      rr(ctx, x - 0.5, y + 4, 3.2, 8, 1);
      fillStroke(ctx, '#0f172a', '#020617', 0.7);
      rr(ctx, x + 13.3, y + 4, 3.2, 8, 1);
      fillStroke(ctx, '#0f172a', '#020617', 0.7);
      oval(ctx, x + 8, y + 7.5, 3.2, 2.8, '#e2e8f0');
      oval(ctx, x + 6.9, y + 7.2, 0.85, 0.85, '#0f172a');
      oval(ctx, x + 9.1, y + 7.2, 0.85, 0.85, '#0f172a');
      break;
    }

    case TileId.Door:
    case TileId.CastleDoor: {
      rr(ctx, x + 0.5, y - 10, 15, 26, 7);
      const dg = ctx.createLinearGradient(x, y - 10, x, y + 16);
      dg.addColorStop(0, id === TileId.CastleDoor ? '#475569' : '#9c5c2e');
      dg.addColorStop(1, id === TileId.CastleDoor ? '#0f172a' : '#4a250d');
      fillStroke(ctx, dg, '#120804', 1.15);
      rr(ctx, x + 3, y - 7, 10, 21, 5);
      ctx.fillStyle = id === TileId.CastleDoor ? '#1a0c2e' : '#261105';
      ctx.fill();
      oval(ctx, x + 11.2, y + 4, 1.4, 1.4, '#ffd93d');
      break;
    }

    case TileId.WarpPipeTopL:
    case TileId.WarpPipeTopR: {
      if (id === TileId.WarpPipeTopL) {
        const pg = ctx.createLinearGradient(x, 0, x + 32, 0);
        pg.addColorStop(0, '#a37100');
        pg.addColorStop(0.22, '#ffd93d');
        pg.addColorStop(0.5, '#fff6a8');
        pg.addColorStop(0.82, '#e6a100');
        pg.addColorStop(1, '#7a5200');
        rr(ctx, x - 1, y + 0.5, 34, 11.5, 2);
        fillStroke(ctx, pg, '#332000', 1.1);
        rr(ctx, x + 2, y + 12, 28, 4.3, 0.5);
        fillStroke(ctx, pg, '#332000', 0.9);
        const arrowY = y - 6 + Math.sin(time * 6) * 1.8;
        ctx.fillStyle = '#ffe666';
        ctx.strokeStyle = '#331e00';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(x + 12, arrowY - 3);
        ctx.lineTo(x + 20, arrowY - 3);
        ctx.lineTo(x + 16, arrowY + 2.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case TileId.Keyhole: {
      const pulse = Math.sin(time * 6) * 0.6;
      oval(ctx, x + 8, y + 6, 7.2 + pulse * 0.4, 7.2 + pulse * 0.4, 'rgba(255, 230, 80, 0.25)');
      ctx.fillStyle = '#090910';
      ctx.strokeStyle = '#ffd93d';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(x + 8, y + 5, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + 5.8, y + 7);
      ctx.lineTo(x + 10.2, y + 7);
      ctx.lineTo(x + 11.5, y + 15);
      ctx.lineTo(x + 4.5, y + 15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case TileId.KeyTile: {
      const bob = Math.sin(time * 5 + dx) * 1.5;
      ctx.save();
      ctx.translate(x + 8, y + 8 + bob);
      oval(ctx, 0, 0, 7.5, 7.5, 'rgba(255, 235, 100, 0.28)');
      ctx.strokeStyle = '#4f2c00';
      ctx.lineWidth = 1.0;
      ctx.fillStyle = '#ffd93d';
      ctx.beginPath();
      ctx.arc(-2.5, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      rr(ctx, 0.8, -1.3, 6.4, 2.6, 0.8);
      fillStroke(ctx, '#ffd93d', '#4f2c00', 0.8);
      ctx.fillStyle = '#ffd93d';
      ctx.fillRect(4.2, 1.3, 1.8, 2.8);
      ctx.fillRect(6.2, 1.3, 1.4, 2.2);
      oval(ctx, -2.5, 0, 1.4, 1.4, '#4f2c00');
      ctx.restore();
      break;
    }

    case TileId.IceTop: {
      const ig = ctx.createLinearGradient(0, y, 0, y + 16);
      ig.addColorStop(0, '#f2fcff');
      ig.addColorStop(0.38, '#9ae4ff');
      ig.addColorStop(1, '#3699e0');
      ctx.fillStyle = ig;
      ctx.fillRect(x, y, 16 + b, 16 + b);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(x, y + 4.5);
      for (let i = 0; i < 4; i++) {
        const sx = x + i * 4;
        ctx.quadraticCurveTo(sx + 2, y + ((i + variant) % 2 === 0 ? 7.2 : 5.2), sx + 4, y + 4.5);
      }
      ctx.lineTo(x + 16 + b, y);
      ctx.lineTo(x, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.moveTo(x + 2, y + 14);
      ctx.lineTo(x + 7, y + 7);
      ctx.lineTo(x + 9, y + 7);
      ctx.lineTo(x + 4, y + 14);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case TileId.IceBody: {
      const ibg = ctx.createLinearGradient(0, y, 0, y + 16);
      ibg.addColorStop(0, '#3699e0');
      ibg.addColorStop(1, '#1d5da8');
      ctx.fillStyle = ibg;
      ctx.fillRect(x, y, 16 + b, 16 + b);
      ctx.fillStyle = 'rgba(180, 240, 255, 0.25)';
      ctx.fillRect(x + 2, y + 2, 12, 2);
      ctx.fillRect(x + 4, y + 9, 8, 2);
      break;
    }

    case TileId.StarRoadTile: {
      const hue = (time * 65 + x * 0.9 + y * 0.5) % 360;
      const sg = ctx.createLinearGradient(x, y, x + 16, y + 16);
      sg.addColorStop(0, `hsl(${hue}, 92%, 72%)`);
      sg.addColorStop(0.5, `hsl(${(hue + 60) % 360}, 92%, 62%)`);
      sg.addColorStop(1, `hsl(${(hue + 120) % 360}, 90%, 50%)`);
      rr(ctx, x + 0.3, y + 0.3, 15.4, 15.4, 2.5);
      fillStroke(ctx, sg, '#261447', 0.85);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = '900 8px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★', x + 8, y + 11);
      break;
    }

    case TileId.WaterSurface: {
      const wave = Math.sin(time * 4 + x * 0.14) * 2.2;
      ctx.fillStyle = 'rgba(160, 240, 255, 0.65)';
      ctx.beginPath();
      ctx.moveTo(x, y + 16);
      ctx.lineTo(x, y + 6 + wave);
      ctx.quadraticCurveTo(x + 8, y + 2 - wave, x + 16 + b, y + 6 + wave);
      ctx.lineTo(x + 16 + b, y + 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillRect(x, y + 4.5 + wave, 16 + b, 1.5);
      break;
    }

    case TileId.CoralDecor: {
      ctx.fillStyle = variant % 2 === 0 ? '#ff6b93' : '#ff9f43';
      ctx.strokeStyle = '#4f1227';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(x + 6, y + 16);
      ctx.quadraticCurveTo(x + 2, y + 8, x + 5, y + 3);
      ctx.quadraticCurveTo(x + 8, y + 8, x + 8, y + 10);
      ctx.quadraticCurveTo(x + 10, y + 2, x + 13, y + 5);
      ctx.quadraticCurveTo(x + 14, y + 10, x + 11, y + 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case TileId.SnowDecor: {
      celOval(ctx, x + 8, y + 12.2, 5.2, 4.2, '#f2fcff', '#b8e1f5', '#ffffff', 0.7, '#2f5d80');
      celOval(ctx, x + 8, y + 6.4, 3.6, 3.2, '#ffffff', '#c5e8fa', '#ffffff', 0.7, '#2f5d80');
      oval(ctx, x + 6.8, y + 5.8, 0.6, 0.6, '#1e293b');
      oval(ctx, x + 9.2, y + 5.8, 0.6, 0.6, '#1e293b');
      ctx.fillStyle = '#ff6b2b';
      ctx.fillRect(x + 7.6, y + 6.5, 2.2, 1.0);
      break;
    }

    default:
      break;
  }
}

// =========================================================================
// ITEMS (Razor-Sharp Glossy HD Cel-Shaded Pickups)
// =========================================================================
export function drawItem(
  ctx: CanvasRenderingContext2D,
  kind: ItemKind,
  dx: number,
  dy: number,
  time: number
): void {
  const cx = dx + 8;
  const cy = dy + 8;

  if (kind === 'mushroom' || kind === 'oneup') {
    const is1Up = kind === 'oneup';
    const bob = Math.sin(time * 5) * 0.4;
    ctx.save();
    ctx.translate(cx, cy + bob);

    // Stem with crisp cel shadow
    celDraw(
      ctx,
      () => rr(ctx, -4.5, 0.2, 9.0, 6.9, 3.2),
      '#fff5dc',
      () => {
        ctx.fillStyle = '#e6be8c';
        ctx.fillRect(0.6, 0, 5, 8);
      },
      INK,
      0.78
    );

    // Cute crisp vertical eyes
    oval(ctx, -1.7, 3.5, 0.85, 1.65, INK);
    oval(ctx, 1.7, 3.5, 0.85, 1.65, INK);
    oval(ctx, -1.9, 2.85, 0.36, 0.5, '#ffffff');
    oval(ctx, 1.5, 2.85, 0.36, 0.5, '#ffffff');

    // Glossy cel-shaded domed cap
    const capBase = is1Up ? '#24cf4b' : '#f02935';
    const capDark = is1Up ? '#11802c' : '#a3101d';
    const capHi = is1Up ? '#8dff9e' : '#ff858a';
    celDraw(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(-7.3, 1.4);
        ctx.bezierCurveTo(-7.6, -7.8, 7.6, -7.8, 7.3, 1.4);
        ctx.quadraticCurveTo(0, 3.2, -7.3, 1.4);
        ctx.closePath();
      },
      capBase,
      () => {
        ctx.fillStyle = capDark;
        ctx.beginPath();
        ctx.ellipse(2.6, 1.2, 8.2, 7.2, 0.2, 0, Math.PI * 2);
        ctx.rect(-10, -10, 20, 20);
        ctx.fill('evenodd');
        oval(ctx, 0, -2.5, 2.35, 2.0, '#fffdf5', 'rgba(0,0,0,0.12)', 0.35);
        oval(ctx, -4.8, -0.5, 1.65, 1.85, '#fffdf5');
        oval(ctx, 4.8, -0.5, 1.65, 1.85, '#fffdf5');
        oval(ctx, -2.7, -4.3, 2.1, 0.85, capHi);
      },
      INK,
      0.84
    );
    ctx.restore();
    return;
  }

  if (kind === 'flower') {
    const glow = Math.sin(time * 8) * 0.5 + 0.5;
    ctx.save();
    ctx.translate(cx, cy);

    rr(ctx, -1.25, 0.8, 2.5, 6.8, 1);
    fillStroke(ctx, '#28c443', '#0e471a', 0.72);
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, 5.2);
      ctx.quadraticCurveTo(dir * 5.2, 2.4, dir * 6.5, 5.0);
      ctx.quadraticCurveTo(dir * 3.8, 7.5, 0, 5.6);
      ctx.closePath();
      fillStroke(ctx, '#38db55', '#0e471a', 0.68);
      // Leaf vein
      ctx.strokeStyle = '#18852c';
      ctx.lineWidth = 0.45;
      ctx.beginPath();
      ctx.moveTo(dir * 0.6, 5.2);
      ctx.lineTo(dir * 4.5, 4.8);
      ctx.stroke();
    }

    // Crisp outer fiery ring
    celOval(ctx, 0, -2.5, 6.9, 4.7, glow > 0.5 ? '#ff7a14' : '#f02929', '#b5141a', '#ffd066', 0.8);
    // Mid golden petal ring
    celOval(ctx, 0, -2.5, 4.8, 3.2, '#ffe34d', '#d99100', '#fff9c4', 0.5);
    // Bright white center face
    oval(ctx, 0, -2.5, 2.9, 2.0, '#fffdf5');
    // Cute vertical eyes
    oval(ctx, -1.15, -2.5, 0.62, 1.3, INK);
    oval(ctx, 1.15, -2.5, 0.62, 1.3, INK);
    oval(ctx, -1.32, -2.9, 0.25, 0.35, '#ffffff');
    oval(ctx, 0.98, -2.9, 0.25, 0.35, '#ffffff');
    ctx.restore();
    return;
  }

  if (kind === 'feather') {
    const sway = Math.sin(time * 5.2) * 0.14;
    const bob = Math.sin(time * 4) * 1.1;
    ctx.save();
    ctx.translate(cx, cy + bob);
    ctx.rotate(sway);

    oval(ctx, 0, -0.5, 7.6, 7.6, 'rgba(255, 224, 66, 0.22)');

    // Sculpted feather vane with crisp cel band
    celDraw(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(-4.8, 5.2);
        ctx.bezierCurveTo(-5.8, -1.2, -0.6, -7.2, 5.8, -6.4);
        ctx.bezierCurveTo(6.8, -1.2, 2.2, 3.8, -3.8, 5.2);
        ctx.closePath();
      },
      '#ffd93d',
      () => {
        ctx.fillStyle = '#eb8d00';
        ctx.beginPath();
        ctx.moveTo(-5, 6);
        ctx.lineTo(7, -6);
        ctx.lineTo(9, 8);
        ctx.closePath();
        ctx.fill();
        oval(ctx, -1.4, -3.2, 3.4, 1.4, '#fff8b8');
      },
      '#4f2900',
      0.8
    );

    // Quill shaft
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.25;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-5.2, 6.8);
    ctx.quadraticCurveTo(0, 0.5, 4.8, -5.2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (kind === 'star') {
    const pulse = Math.sin(time * 9) * 0.5 + 0.5;
    const tilt = Math.sin(time * 6) * 0.08;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);

    oval(ctx, 0, 0, 8.8 + pulse * 1.3, 8.8 + pulse * 1.3, 'rgba(255, 240, 120, 0.28)');

    const starCols = ['#ffe347', '#66f7ff', '#ff77cc', '#82ff75'];
    const mid = starCols[Math.floor(time * 10) % starCols.length];
    celDraw(
      ctx,
      () => {
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? 7.6 : 3.5;
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      },
      mid,
      () => {
        oval(ctx, -2.5, -3.2, 4.6, 3.8, 'rgba(255,255,255,0.55)');
      },
      '#402100',
      0.84
    );

    oval(ctx, -1.55, -0.4, 0.68, 1.75, INK);
    oval(ctx, 1.55, -0.4, 0.68, 1.75, INK);
    oval(ctx, -1.75, -1.1, 0.28, 0.48, '#ffffff');
    oval(ctx, 1.35, -1.1, 0.28, 0.48, '#ffffff');
    ctx.restore();
    return;
  }

  if (kind === 'egg') {
    const bob = Math.sin(time * 6) * 1.1;
    const wobble = Math.sin(time * 8) * 0.08;
    ctx.save();
    ctx.translate(cx, cy + bob);
    ctx.rotate(wobble);

    celDraw(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(0, -7.2);
        ctx.bezierCurveTo(5.6, -7.2, 6.8, 0.8, 5.4, 4.6);
        ctx.bezierCurveTo(4.0, 7.6, -4.0, 7.6, -5.4, 4.6);
        ctx.bezierCurveTo(-6.8, 0.8, -5.6, -7.2, 0, -7.2);
        ctx.closePath();
      },
      '#f8fff5',
      () => {
        ctx.fillStyle = '#cce3c8';
        ctx.beginPath();
        ctx.ellipse(3.6, 2.2, 5.2, 7.8, 0.15, 0, Math.PI * 2);
        ctx.fill();
        celOval(ctx, -2.5, 1.8, 2.1, 2.4, '#2ed155', '#178c30', '#8ef781', 0.42, '#135c23');
        celOval(ctx, 2.8, -1.2, 1.8, 2.1, '#2ed155', '#178c30', '#8ef781', 0.42, '#135c23');
        oval(ctx, 2.2, 4.4, 1.4, 1.2, '#24b543');
        oval(ctx, -2.3, -3.5, 1.5, 0.8, 'rgba(255,255,255,0.95)');
      },
      '#16381c',
      0.84
    );
    ctx.restore();
    return;
  }

  if (kind === 'key') {
    const bob = Math.sin(time * 5) * 1.3;
    ctx.save();
    ctx.translate(cx, cy + bob);
    oval(ctx, 0, 0, 8, 8, 'rgba(255, 235, 100, 0.3)');
    ctx.strokeStyle = '#4f2c00';
    ctx.lineWidth = 1.0;
    ctx.fillStyle = '#ffd93d';
    ctx.beginPath();
    ctx.arc(-2.6, 0, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    rr(ctx, 0.8, -1.4, 6.6, 2.8, 0.9);
    fillStroke(ctx, '#ffd93d', '#4f2c00', 0.8);
    ctx.fillStyle = '#ffd93d';
    ctx.fillRect(4.3, 1.4, 1.8, 2.8);
    ctx.fillRect(6.2, 1.4, 1.5, 2.2);
    oval(ctx, -2.6, 0, 1.5, 1.5, '#4f2c00');
    ctx.restore();
  }
}

// =========================================================================
// PLAYER ("Marco") + FRIENDLY DINO ("Pip") — Razor-Sharp HD Cel-Shaded Art
// =========================================================================
function drawPipDino(
  ctx: CanvasRenderingContext2D,
  opts: {
    animTime: number;
    grounded: boolean;
    vx: number;
    dinoHasFire: boolean;
    dinoTongueTimer: number;
  }
): void {
  const moving = opts.grounded && Math.abs(opts.vx) > 8;
  const runCycle = moving ? opts.animTime * 15 : 0;
  const bob = moving ? Math.abs(Math.sin(runCycle)) * -1.3 : Math.sin(opts.animTime * 3.5) * 0.35;
  const legA = moving ? Math.sin(runCycle) * 3.6 : 0;
  const legB = moving ? -Math.sin(runCycle) * 3.6 : 0;
  const mouthOpen = opts.dinoTongueTimer > 0;

  const main = opts.dinoHasFire ? '#ff4a2e' : '#2fd44f';
  const hi = opts.dinoHasFire ? '#ff9d8a' : '#8ef77e';
  const dark = opts.dinoHasFire ? '#b52014' : '#16872d';
  const saddleCol = opts.dinoHasFire ? '#2b82ff' : '#ed2b3b';
  const saddleHi = opts.dinoHasFire ? '#7ab2ff' : '#ff7a82';
  const saddleDark = opts.dinoHasFire ? '#13479c' : '#9c1420';
  const bootMain = opts.dinoHasFire ? '#ffb324' : '#ff8c26';
  const bootDark = opts.dinoHasFire ? '#bd6800' : '#c44b00';

  // ---- Back foot (tucked slightly darker for depth) ----
  ctx.save();
  ctx.translate(-3.6 + legB, -3.0);
  rr(ctx, -3.6, -2.0, 7.2, 4.9, 2.2);
  fillStroke(ctx, bootDark, INK, 0.72);
  ctx.fillStyle = '#eadec4';
  rr(ctx, -2.9, 1.3, 5.8, 1.4, 0.7);
  ctx.fill();
  ctx.restore();

  // ---- Back thigh hip shadow ----
  oval(ctx, -4.6, -6.2 + bob, 3.6, 3.0, dark, INK, 0.7);

  // ---- Smooth sweeping tail ----
  const tailWag = Math.sin(opts.animTime * 6) * 0.9;
  celDraw(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(-6.2, -7.8 + bob);
      ctx.bezierCurveTo(-11.5, -7.2 + bob, -15.5, -9.8 + bob, -17.4, -13.6 + bob + tailWag);
      ctx.bezierCurveTo(-16.0, -7.2 + bob, -12.0, -3.4 + bob, -5.2, -4.0 + bob);
      ctx.closePath();
    },
    main,
    () => {
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.ellipse(-10.5, -4.2 + bob, 7.2, 3.2, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hi;
      ctx.beginPath();
      ctx.ellipse(-12.2, -9.4 + bob, 4.6, 1.2, 0.45, 0, Math.PI * 2);
      ctx.fill();
    },
    INK,
    0.78
  );

  // ---- Curved dorsal crest spines along neck ----
  for (let i = 0; i < 3; i++) {
    oval(ctx, -2.0 - i * 1.45, -16.8 + i * 2.5 + bob, 1.9, 1.45, '#ff4526', INK, 0.65);
    oval(ctx, -2.4 - i * 1.45, -17.2 + i * 2.5 + bob, 0.7, 0.45, '#ff9c8a');
  }

  // ---- Unified Dino Body + Neck + Cream Belly ----
  celDraw(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(-7.2, -6.2 + bob);
      ctx.bezierCurveTo(-8.8, -11.5 + bob, -4.5, -15.6 + bob, 0.4, -15.6 + bob);
      ctx.bezierCurveTo(3.2, -16.4 + bob, 5.2, -16.0 + bob, 6.4, -13.2 + bob);
      ctx.bezierCurveTo(8.2, -9.2 + bob, 7.0, -3.2 + bob, 1.4, -2.8 + bob);
      ctx.bezierCurveTo(-4.0, -2.4 + bob, -6.8, -3.8 + bob, -7.2, -6.2 + bob);
      ctx.closePath();
    },
    main,
    () => {
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.ellipse(-2.8, -2.2 + bob, 9.5, 4.2, 0.1, 0, Math.PI * 2);
      ctx.fill();
      oval(ctx, 3.6, -7.6 + bob, 4.6, 5.6, '#fffdf2', '#c8c4a8', 0.45);
    },
    INK,
    0.82
  );

  // ---- Sculpted curved riding saddle ----
  celDraw(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(-6.8, -10.8 + bob);
      ctx.quadraticCurveTo(-5.8, -15.4 + bob, -1.6, -15.4 + bob);
      ctx.quadraticCurveTo(2.4, -15.4 + bob, 3.2, -11.0 + bob);
      ctx.quadraticCurveTo(-1.8, -8.8 + bob, -6.8, -10.8 + bob);
      ctx.closePath();
    },
    saddleCol,
    () => {
      ctx.fillStyle = saddleDark;
      ctx.fillRect(-7, -11.2 + bob, 11, 3);
      oval(ctx, -2.5, -14.2 + bob, 3.4, 0.9, saddleHi);
    },
    INK,
    0.74
  );

  // ---- Cute tucked dino arm ----
  ctx.save();
  ctx.translate(4.8, -10.2 + bob);
  ctx.rotate(0.22);
  rr(ctx, -1.0, -1.0, 4.0, 2.3, 1.1);
  fillStroke(ctx, main, INK, 0.65);
  ctx.restore();

  // ---- Dino Head & Iconic Bulbous Snout (positioned cleanly ahead of Marco!) ----
  ctx.save();
  ctx.translate(6.6, -15.6 + bob);

  // Lower jaw when shooting tongue
  if (mouthOpen) {
    ctx.beginPath();
    ctx.ellipse(4.8, 3.0, 4.8, 2.0, 0.22, 0, Math.PI * 2);
    fillStroke(ctx, '#fffdf2', INK, 0.7);
    oval(ctx, 4.2, 2.2, 3.0, 1.1, '#a61c3c');
  }

  // Unified head + big friendly snout silhouette
  celDraw(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(-4.8, 2.6);
      ctx.bezierCurveTo(-5.8, -3.2, -1.8, -5.8, 2.6, -4.6);
      ctx.bezierCurveTo(6.6, -6.2, 11.4, -3.6, 11.2, 0.4);
      ctx.bezierCurveTo(11.0, 3.8, 6.2, 4.4, 1.2, 4.0);
      ctx.bezierCurveTo(-2.2, 4.8, -4.2, 4.2, -4.8, 2.6);
      ctx.closePath();
    },
    main,
    () => {
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.ellipse(3.5, 4.8, 9.0, 3.0, -0.05, 0, Math.PI * 2);
      ctx.fill();
      oval(ctx, 0.8, 2.8, 4.4, 2.6, '#fffdf2', '#c8c4a8', 0.35);
      oval(ctx, 6.2, -2.5, 3.0, 1.25, hi);
      oval(ctx, 5.4, -2.9, 1.5, 0.6, 'rgba(255,255,255,0.75)');
    },
    INK,
    0.82
  );

  // Rosy cheek accent
  oval(ctx, 1.0, 1.7, 1.35, 0.72, 'rgba(255, 100, 130, 0.5)');
  // Crisp nostril dots
  oval(ctx, 7.6, -1.6, 0.62, 0.42, dark);
  oval(ctx, 9.1, -1.2, 0.42, 0.32, dark);

  // Friendly smile curve
  if (!mouthOpen) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.62;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(3.4, 2.3);
    ctx.quadraticCurveTo(7.2, 3.4, 10.6, 1.4);
    ctx.stroke();
  }

  // Iconic tall crisp Dino eyes (cleanly raised above snout!)
  drawEye(ctx, 0.4, -4.6, 1.85, 2.85, '#1f2937', 0.28, 0.08);
  drawEye(ctx, 3.0, -4.3, 1.75, 2.7, '#1f2937', 0.28, 0.08);
  ctx.restore();

  // ---- Front leg & crisp rounded boot ----
  ctx.save();
  ctx.translate(1.8 + legA, -2.9);
  celOval(ctx, -0.6, -3.2, 3.4, 3.1, main, dark, hi, 0.7);
  celDraw(
    ctx,
    () => rr(ctx, -3.8, -1.8, 7.6, 4.9, 2.2),
    bootMain,
    () => {
      ctx.fillStyle = bootDark;
      ctx.fillRect(-4, 1.1, 8, 2.5);
      oval(ctx, 0.8, -0.8, 2.3, 0.7, 'rgba(255,245,210,0.65)');
    },
    INK,
    0.78
  );
  // Cream sole
  rr(ctx, -3.2, 1.7, 6.4, 1.35, 0.65);
  fillStroke(ctx, '#fff9eb', INK, 0.48);
  ctx.restore();
}

export function drawPlayer(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    w: number;
    h: number;
    facing: 1 | -1;
    power: PowerState;
    ridingDino: boolean;
    dinoTongueTimer: number;
    dinoTongueDir: 1 | -1;
    dinoHasFire: boolean;
    grounded: boolean;
    vx: number;
    vy: number;
    crouching: boolean;
    skidding: boolean;
    spinJumping: boolean;
    capeGlide: boolean;
    capeFlying: boolean;
    starTimer: number;
    invulnTimer: number;
    animTime: number;
    dead: boolean;
  }
): void {
  // Subtle blink during post-hit invulnerability
  if (opts.invulnTimer > 0 && !opts.dead && Math.floor(opts.invulnTimer * 18) % 2 === 0) {
    return;
  }

  const cx = opts.x + opts.w / 2;
  const by = opts.y + opts.h;

  const isStar = opts.starTimer > 0;
  const starCols = ['#ffd93d', '#ff59a1', '#54f0ff', '#6dff7c'];
  const starCol = starCols[Math.floor(opts.animTime * 16) % starCols.length];

  // Crisp, vibrant Nintendo-style palette with distinct shadow & highlight tones
  let capMain = '#ed2636';
  let capHi = '#ff7d82';
  let capDark = '#a31222';
  let shirtMain = '#ed2636';
  let shirtHi = '#ff7078';
  let shirtDark = '#a81322';
  let suitMain = '#2462e8';
  let suitHi = '#68a2ff';
  let suitDark = '#123899';

  if (opts.power === 'fire') {
    capMain = '#fffdf5';
    capHi = '#ffffff';
    capDark = '#d1c7b2';
    shirtMain = '#fffdf5';
    shirtHi = '#ffffff';
    shirtDark = '#ccc2ad';
    suitMain = '#e62636';
    suitHi = '#ff7878';
    suitDark = '#991120';
  } else if (opts.power === 'cape') {
    shirtMain = '#ffd01f';
    shirtHi = '#fff085';
    shirtDark = '#c98800';
  }
  if (isStar) {
    capMain = starCol;
    capHi = '#ffffff';
    shirtMain = '#fffdf5';
    shirtHi = '#ffffff';
    suitMain = starCol;
    suitHi = '#ffffff';
  }

  // Pip's sleek tapered pink tongue (drawn cleanly from mouth)
  if (opts.ridingDino && opts.dinoTongueTimer > 0) {
    const prog = Math.sin((opts.dinoTongueTimer / 0.24) * Math.PI);
    const len = prog * 40;
    const tx = cx + opts.dinoTongueDir * 12;
    const ty = by - 14.5;
    const endX = tx + opts.dinoTongueDir * len;
    const ctrlY = ty - 1.5;
    ctx.save();
    ctx.lineCap = 'round';
    // Outer crisp ink
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo((tx + endX) / 2, ctrlY, endX, ty);
    ctx.stroke();
    // Glossy rose fill
    ctx.strokeStyle = '#ff3d7b';
    ctx.lineWidth = 3.1;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo((tx + endX) / 2, ctrlY, endX, ty);
    ctx.stroke();
    // Sharp white specular stripe
    ctx.strokeStyle = '#ffc2d6';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(tx, ty - 0.8);
    ctx.quadraticCurveTo((tx + endX) / 2, ctrlY - 0.8, endX, ty - 0.8);
    ctx.stroke();
    // Rounded tongue tip
    celOval(ctx, endX, ty, 3.3, 2.7, '#ff2667', '#b80f42', '#ffb3cb', 0.72);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(cx, by);

  // Starman radial glow aura behind character
  if (isStar && !opts.dead) {
    const aura = ctx.createRadialGradient(0, -14, 2, 0, -14, 22);
    aura.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    aura.addColorStop(0.5, starCol + '66');
    aura.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -14, 22, 0, Math.PI * 2);
    ctx.fill();
  }

  let flip = opts.facing;
  if (opts.spinJumping) {
    flip = Math.floor(opts.animTime * 22) % 2 === 0 ? 1 : -1;
  }
  ctx.scale(flip, 1);

  const speedRatio = Math.min(1, Math.abs(opts.vx) / 145);
  let scaleX = 1;
  let scaleY = 1;
  let lean = 0;
  if (!opts.dead && !opts.crouching) {
    if (!opts.grounded && !opts.spinJumping) {
      scaleX = opts.vy < 0 ? 0.94 : 1.05;
      scaleY = opts.vy < 0 ? 1.06 : 0.95;
      lean = opts.vy < 0 ? 0.05 : -0.04;
    } else if (opts.skidding) {
      lean = -0.16;
    } else if (speedRatio > 0.15) {
      lean = speedRatio * 0.1;
    }
  }

  // Draw Pip Dino beneath Marco if riding
  let heroOffsetX = 0;
  let heroOffsetY = 0;
  let heroScale = 1;
  if (opts.ridingDino) {
    drawPipDino(ctx, opts);
    heroOffsetX = -2.2;
    heroOffsetY = -10.2;
    heroScale = 0.88; // crisp balanced rider-to-dino proportion!
  }

  // Dynamic flowing golden cape with layered folds
  if (opts.power === 'cape' && !opts.dead) {
    const flapSpeed = opts.capeFlying || opts.capeGlide ? 24 : 9 + speedRatio * 10;
    const flap = Math.sin(opts.animTime * flapSpeed) * (opts.capeFlying ? 4.4 : 2.2);
    const stretch = opts.capeFlying ? 9.5 : opts.capeGlide ? 7.5 : speedRatio * 5.2;
    const cy0 = heroOffsetY - 17.5 * heroScale;
    ctx.save();
    ctx.translate(heroOffsetX, 0);
    // Flowing billowing cloth path
    celDraw(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(-1.8, cy0);
        ctx.bezierCurveTo(
          -7.5 - stretch * 0.55,
          cy0 - 2.6 + flap * 0.35,
          -13.5 - stretch * 0.85,
          cy0 + 1.5 + flap * 0.7,
          -18.5 - stretch * 0.9,
          cy0 + 8.5 + flap
        );
        ctx.quadraticCurveTo(
          -13.8 - stretch * 0.65,
          cy0 + 7.2 + flap * 0.65,
          -12.0 - stretch * 0.55,
          cy0 + 11.2 + flap * 0.8
        );
        ctx.quadraticCurveTo(
          -7.5 - stretch * 0.3,
          cy0 + 9.0 + flap * 0.4,
          -1.5,
          cy0 + 8.2
        );
        ctx.closePath();
      },
      isStar ? starCol : '#ffce14',
      () => {
        ctx.fillStyle = '#d17b00';
        ctx.beginPath();
        ctx.moveTo(-2, cy0 + 4.5);
        ctx.quadraticCurveTo(-9 - stretch * 0.5, cy0 + 6 + flap * 0.5, -19 - stretch, cy0 + 12 + flap);
        ctx.lineTo(-20 - stretch, cy0 + 18 + flap);
        ctx.lineTo(0, cy0 + 15);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = isStar ? '#ffffff' : '#fff58f';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-2.5, cy0 + 0.8);
        ctx.bezierCurveTo(
          -8 - stretch * 0.5,
          cy0 - 1.5 + flap * 0.35,
          -13 - stretch * 0.8,
          cy0 + 2.2 + flap * 0.7,
          -17.5 - stretch * 0.85,
          cy0 + 8.2 + flap
        );
        ctx.stroke();
      },
      '#522800',
      0.8
    );
    // Little red/gold collar clasp
    oval(ctx, -2.0, cy0 + 0.8, 1.35, 1.2, '#e62636', INK, 0.55);
    ctx.restore();
  }

  // Crisp speed-blur arcs during spin jump
  if (opts.spinJumping && !opts.dead) {
    ctx.strokeStyle = 'rgba(255, 250, 196, 0.85)';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.ellipse(0, heroOffsetY - 12, 11.5, 4.2, 0, Math.PI * 0.1, Math.PI * 0.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, heroOffsetY - 7.5, 9.8, 3.4, 0, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(heroOffsetX, heroOffsetY);
  ctx.rotate(lean);
  ctx.scale(scaleX * heroScale, scaleY * heroScale);

  const isBig = opts.power !== 'small' && !opts.crouching;
  const moving = opts.grounded && Math.abs(opts.vx) > 6 && !opts.crouching && !opts.dead;
  const runT = opts.animTime * (Math.abs(opts.vx) > 105 ? 19 : 13);
  const stride = moving ? Math.sin(runT) : 0;
  const bob = moving ? Math.abs(Math.sin(runT)) * -1.35 : Math.sin(opts.animTime * 3.8) * 0.25;

  const torsoH = isBig ? 9.4 : 5.8;
  const legH = isBig ? 6.4 : 4.2;
  const headY = opts.crouching ? -12.8 : isBig ? -21.4 + bob : -14.8 + bob;
  const torsoY = headY + (opts.crouching ? 5.2 : 5.5);
  const legY = -legH + 0.3;
  const jumpPose = !opts.grounded && !opts.dead && !opts.ridingDino;

  if (opts.dead) {
    // Expressive cartoon KO pose!
    celOval(ctx, -3.6, -2.5, 3.4, 2.4, '#7d4420', '#4a230c', '#b57042', 0.75);
    celOval(ctx, 3.6, -2.5, 3.4, 2.4, '#7d4420', '#4a230c', '#b57042', 0.75);
    // Raised arms & gloved hands
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(dir * 5.8, -11.8);
      ctx.rotate(dir * 0.45);
      rr(ctx, -2.1, -6.2, 4.2, 6.8, 2.0);
      fillStroke(ctx, shirtMain, INK, 0.72);
      celOval(ctx, 0, -7.2, 2.6, 2.3, '#ffffff', '#cfd4e0', '#ffffff', 0.72);
      ctx.restore();
    }
    // Overalls torso
    rr(ctx, -5.8, -11.8, 11.6, 8.8, 3.8);
    fillStroke(ctx, suitMain, INK, 0.78);
    celOval(ctx, -2.3, -9.2, 1.25, 1.25, '#ffe04d', '#b87600', '#fff8b8', 0.5);
    celOval(ctx, 2.3, -9.2, 1.25, 1.25, '#ffe04d', '#b87600', '#fff8b8', 0.5);
    // Surprised face
    celOval(ctx, 0, -17.2, 6.0, 5.2, '#ffd0ab', '#e09a6e', '#ffe8d4', 0.78);
    oval(ctx, -2.2, -17.6, 1.65, 2.15, '#ffffff', INK, 0.6);
    oval(ctx, 2.2, -17.6, 1.65, 2.15, '#ffffff', INK, 0.6);
    oval(ctx, -2.0, -17.4, 0.68, 0.88, INK);
    oval(ctx, 2.4, -17.4, 0.68, 0.88, INK);
    // Mustache split slightly + open surprised O mouth
    oval(ctx, 0, -14.2, 1.65, 1.45, '#591628', INK, 0.6);
    // Iconic cap + emblem
    ctx.beginPath();
    ctx.moveTo(-6.4, -20.2);
    ctx.bezierCurveTo(-6.8, -26.8, 6.8, -26.8, 6.4, -20.2);
    ctx.closePath();
    fillStroke(ctx, capMain, INK, 0.8);
    rr(ctx, -6.4, -20.8, 12.8, 1.9, 0.95);
    fillStroke(ctx, capDark, INK, 0.65);
    oval(ctx, 0, -23.1, 2.2, 2.0, '#ffffff', INK, 0.55);
    ctx.font = '900 3.0px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = capMain;
    ctx.fillText('M', 0, -23.0);
    ctx.textBaseline = 'alphabetic';
    ctx.restore();
    ctx.restore();
    return;
  }

  // ---- Back Arm (swings dynamically opposite front arm) ----
  if (!opts.ridingDino) {
    const bArmAng = jumpPose ? 0.85 : -stride * 0.65;
    ctx.save();
    ctx.translate(-2.8, torsoY + 1.9);
    ctx.rotate(bArmAng);
    rr(ctx, -2.0, -0.4, 3.8, isBig ? 6.4 : 4.4, 1.8);
    fillStroke(ctx, shirtDark, INK, 0.68);
    celOval(ctx, -0.1, isBig ? 5.9 : 4.0, 2.35, 2.15, '#e6e8f0', '#b8bfd0', '#ffffff', 0.68);
    ctx.restore();
  }

  // ---- Back Leg & Leather Boot ----
  if (!opts.ridingDino) {
    ctx.save();
    ctx.translate(-1.8 - stride * 2.5, legY);
    rr(ctx, -2.3, -1.6, 4.6, legH, 1.8);
    fillStroke(ctx, suitDark, INK, 0.72);
    // Boot
    rr(ctx, -2.6, legH - 3.6, 6.4, 3.8, 1.85);
    fillStroke(ctx, '#4f260e', INK, 0.74);
    ctx.restore();

    // ---- Front Leg & Polished Leather Boot ----
    ctx.save();
    const frontJumpLift = jumpPose && opts.vy < 0 ? -2.3 : 0;
    ctx.translate(1.5 + stride * 2.5, legY + frontJumpLift);
    celDraw(
      ctx,
      () => rr(ctx, -2.3, -1.6, 4.6, legH, 1.8),
      suitMain,
      () => {
        ctx.fillStyle = suitHi;
        ctx.fillRect(-2.2, -1.4, 1.7, legH);
        ctx.fillStyle = suitDark;
        ctx.fillRect(0.8, -1.4, 1.8, legH);
      },
      INK,
      0.74
    );

    // Rounded leather boot with crisp specular glint
    celDraw(
      ctx,
      () => rr(ctx, -2.5, legH - 3.6, 6.9, 3.9, 1.9),
      '#7d411c',
      () => {
        ctx.fillStyle = '#4a210a';
        ctx.fillRect(-3, legH - 1.3, 8, 2.0);
        oval(ctx, 1.4, legH - 2.6, 2.1, 0.75, '#b87042');
      },
      INK,
      0.76
    );
    // Sole line
    ctx.strokeStyle = '#331505';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(-1.8, legH - 0.15);
    ctx.lineTo(3.6, legH - 0.15);
    ctx.stroke();
    ctx.restore();
  }

  // ---- Sculpted Torso (Shirt + Overalls + Crisp Straps & Brass Buttons) ----
  const torsoW = isBig ? 10.6 : 10.0;
  celDraw(
    ctx,
    () => rr(ctx, -torsoW / 2, torsoY, torsoW, torsoH, 3.4),
    shirtMain,
    () => {
      ctx.fillStyle = shirtDark;
      ctx.fillRect(-torsoW / 2, torsoY + torsoH * 0.5, torsoW, torsoH * 0.5);
      ctx.fillStyle = shirtHi;
      ctx.fillRect(-torsoW / 2, torsoY, torsoW * 0.45, torsoH * 0.45);
    },
    INK,
    0.76
  );

  // Overalls bib
  celDraw(
    ctx,
    () => rr(ctx, -torsoW / 2 + 0.5, torsoY + torsoH * 0.34, torsoW - 1.0, torsoH * 0.7, 2.7),
    suitMain,
    () => {
      ctx.fillStyle = suitDark;
      ctx.fillRect(0.8, torsoY + torsoH * 0.34, torsoW * 0.5, torsoH * 0.75);
      ctx.fillStyle = suitHi;
      ctx.fillRect(-torsoW / 2 + 0.6, torsoY + torsoH * 0.34, 2.2, torsoH * 0.48);
    },
    INK,
    0.74
  );

  // Straps
  rr(ctx, -3.1, torsoY + 0.3, 1.9, torsoH * 0.46, 0.55);
  fillStroke(ctx, suitMain, INK, 0.48);
  rr(ctx, 1.2, torsoY + 0.3, 1.9, torsoH * 0.46, 0.55);
  fillStroke(ctx, suitMain, INK, 0.48);
  // Crisp gleaming brass buttons
  celOval(ctx, -2.1, torsoY + torsoH * 0.46, 1.1, 1.1, '#ffe04d', '#bd7600', '#fff9c4', 0.45);
  celOval(ctx, 2.1, torsoY + torsoH * 0.46, 1.1, 1.1, '#ffe04d', '#bd7600', '#fff9c4', 0.45);

  // Bent riding leg + boot hugging Pip's saddle!
  if (opts.ridingDino) {
    rr(ctx, -2.4, torsoY + torsoH - 2.3, 6.2, 3.8, 1.7);
    fillStroke(ctx, suitMain, INK, 0.72);
    celOval(ctx, 4.4, torsoY + torsoH - 0.1, 3.0, 2.0, '#7d411c', '#4a210a', '#b87042', 0.72);
  }

  // ---- Front Arm + Sculpted White Glove (Heroic Forward Swing) ----
  const fArmAng = opts.ridingDino
    ? -0.58
    : jumpPose && opts.vy < 0
    ? -2.1
    : moving
    ? 0.25 + stride * 0.65
    : 0.42;
  ctx.save();
  ctx.translate(1.2, torsoY + 2.1);
  ctx.rotate(fArmAng);
  celDraw(
    ctx,
    () => rr(ctx, -1.75, -0.4, 3.6, isBig ? 6.0 : 4.1, 1.65),
    shirtMain,
    () => {
      ctx.fillStyle = shirtHi;
      ctx.fillRect(-1.7, -0.4, 1.4, 6.2);
    },
    INK,
    0.72
  );
  // Crisp white cuff + glove
  celOval(ctx, 0.1, isBig ? 5.9 : 4.1, 2.45, 2.25, '#ffffff', '#cfd4e0', '#ffffff', 0.72);
  // Subtle thumb bump
  oval(ctx, 1.7, isBig ? 5.4 : 3.6, 0.95, 0.8, '#ffffff', INK, 0.42);
  ctx.restore();

  // ---- Crisp Expressive Head ----
  ctx.save();
  ctx.translate(0.5, headY);

  // Back hair curl
  celOval(ctx, -4.6, 2.1, 2.5, 2.5, '#593016', '#331808', '#854e28', 0.7);

  // Face skin with clean 2-tone cel shading
  celOval(ctx, 0, 0.6, 5.7, 5.0, '#ffd2ad', '#e09a6e', '#ffe8d4', 0.76);

  // Rounded ear with inner hollow
  oval(ctx, -4.4, 0.6, 1.6, 2.0, '#ffd2ad', INK, 0.65);
  oval(ctx, -4.2, 0.7, 0.65, 0.95, '#d98f62');

  // Sculpted sideburn
  ctx.beginPath();
  ctx.moveTo(-4.0, -2.0);
  ctx.quadraticCurveTo(-1.9, -0.8, -2.3, 1.6);
  ctx.quadraticCurveTo(-4.1, 1.5, -4.4, -0.4);
  ctx.closePath();
  fillStroke(ctx, '#593016', INK, 0.52);

  // Rosy cheek accent
  oval(ctx, 0.8, 2.3, 1.45, 0.78, 'rgba(255, 102, 128, 0.38)');

  // Big bright expressive eye with double catchlight!
  drawEye(ctx, 1.9, -0.65, 1.65, 2.45, '#2574f2', 0.3, 0);

  // Crisp determined eyebrow
  ctx.strokeStyle = '#3b1e0c';
  ctx.lineWidth = 0.95;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0.4, -3.2);
  ctx.quadraticCurveTo(1.9, -3.8, 3.5, -2.9);
  ctx.stroke();

  // Prominent sculpted nose with glossy glint
  celOval(ctx, 5.0, 1.0, 2.75, 2.15, '#ffcaa1', '#d98a5b', '#ffe6d1', 0.72);
  oval(ctx, 4.3, 0.15, 0.95, 0.52, 'rgba(255,255,255,0.75)');

  // Thick scalloped iconic mustache
  ctx.beginPath();
  ctx.moveTo(0.2, 2.9);
  ctx.quadraticCurveTo(2.6, 1.75, 5.8, 2.7);
  ctx.quadraticCurveTo(5.7, 4.45, 4.2, 4.15);
  ctx.quadraticCurveTo(3.1, 4.9, 1.9, 4.2);
  ctx.quadraticCurveTo(0.4, 4.5, 0.2, 2.9);
  ctx.closePath();
  fillStroke(ctx, '#42200e', INK, 0.58);
  ctx.strokeStyle = 'rgba(130, 74, 38, 0.55)';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(1.0, 2.9);
  ctx.quadraticCurveTo(2.8, 2.2, 4.8, 2.8);
  ctx.stroke();

  // ---- Iconic Plump Cap + Curved Visor + Razor-Sharp "M" Emblem ----
  celDraw(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(-6.3, -1.6);
      ctx.bezierCurveTo(-6.8, -8.2, 5.6, -8.6, 6.2, -2.1);
      ctx.closePath();
    },
    capMain,
    () => {
      ctx.fillStyle = capDark;
      ctx.beginPath();
      ctx.ellipse(-5.6, -0.5, 5.8, 6.5, 0.25, 0, Math.PI * 2);
      ctx.fill();
      oval(ctx, -1.6, -5.8, 3.0, 1.35, capHi);
    },
    INK,
    0.8
  );

  // Curved visor brim with top specular rim
  ctx.beginPath();
  ctx.moveTo(0.2, -2.8);
  ctx.quadraticCurveTo(6.2, -3.5, 8.7, -1.1);
  ctx.quadraticCurveTo(5.8, -0.25, 0.4, -1.4);
  ctx.closePath();
  fillStroke(ctx, capDark, INK, 0.72);
  ctx.strokeStyle = capHi;
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(2.0, -2.5);
  ctx.quadraticCurveTo(5.4, -2.6, 7.6, -1.4);
  ctx.stroke();

  // Crisp white circular emblem + bold "M"
  oval(ctx, 2.1, -4.65, 2.25, 2.05, '#ffffff', INK, 0.5);
  ctx.font = '900 3.05px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = opts.power === 'fire' ? '#e62636' : capMain;
  ctx.fillText('M', 2.1, -4.5);
  ctx.textBaseline = 'alphabetic';

  ctx.restore(); // head
  ctx.restore(); // body transform
  ctx.restore(); // outer flip/translate
}

// =========================================================================
// ENEMIES & MEGA BOSS ("King Ignis") — Razor-Sharp HD Cel-Shaded Art
// =========================================================================
export function drawEnemy(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number
): void {
  const cx = e.x + e.w / 2;
  const by = e.y + e.h;
  const waddle = Math.sin(time * 9 + e.id * 1.7);

  ctx.save();
  ctx.translate(cx, by);
  ctx.scale(e.facing, 1);

  if (e.kind === 'shroom') {
    if (e.squished) {
      // Crisp squished mushroom with dizzy X eyes
      rr(ctx, -8.5, -5.6, 17, 5.6, 2.8);
      fillStroke(ctx, '#b85a2a', INK, 0.78);
      rr(ctx, -5.8, -2.4, 11.6, 2.4, 1.1);
      fillStroke(ctx, '#ffe2bf', INK, 0.5);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.78;
      ctx.lineCap = 'round';
      for (const ex of [-3, 3]) {
        ctx.beginPath();
        ctx.moveTo(ex - 1.2, -4.3);
        ctx.lineTo(ex + 1.2, -2.7);
        ctx.moveTo(ex + 1.2, -4.3);
        ctx.lineTo(ex - 1.2, -2.7);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    const bob = Math.abs(waddle) * -0.9;
    // Rounded waddling leather shoes
    celOval(ctx, -3.9 - waddle * 1.6, -2.2, 3.6, 2.25, '#66341a', '#3b1c0a', '#9e5d38', 0.72);
    celOval(ctx, 3.9 + waddle * 1.6, -2.2, 3.6, 2.25, '#66341a', '#3b1c0a', '#9e5d38', 0.72);
    // Cream stem body
    celDraw(
      ctx,
      () => rr(ctx, -5.1, -7.2 + bob, 10.2, 5.5, 2.6),
      '#ffe5c7',
      () => {
        ctx.fillStyle = '#e0b88f';
        ctx.fillRect(0.8, -7.2 + bob, 5, 6);
      },
      INK,
      0.74
    );

    // Sculpted mushroom cap head (cel-shaded)
    celDraw(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(-7.9, -5.5 + bob);
        ctx.bezierCurveTo(-9.4, -16.6 + bob, 9.4, -16.6 + bob, 7.9, -5.5 + bob);
        ctx.quadraticCurveTo(0, -3.6 + bob, -7.9, -5.5 + bob);
        ctx.closePath();
      },
      '#c45b28',
      () => {
        ctx.fillStyle = '#873612';
        ctx.beginPath();
        ctx.ellipse(3.6, -4.6 + bob, 9.2, 7.8, 0.25, 0, Math.PI * 2);
        ctx.rect(-12, -20 + bob, 24, 20);
        ctx.fill('evenodd');
        oval(ctx, -2.8, -12.6 + bob, 3.0, 1.35, '#f09c5e');
        oval(ctx, -3.6, -13.1 + bob, 1.4, 0.6, 'rgba(255,245,230,0.65)');
      },
      INK,
      0.82
    );

    // Angry expressive eyes + clean thick brow
    drawEye(ctx, -2.6, -8.3 + bob, 1.85, 2.45, '#1c1218', 0.2, 0.1);
    drawEye(ctx, 2.6, -8.3 + bob, 1.85, 2.45, '#1c1218', -0.2, 0.1);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.25;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-5.0, -11.4 + bob);
    ctx.quadraticCurveTo(-2.2, -10.6 + bob, -0.3, -9.5 + bob);
    ctx.moveTo(5.0, -11.4 + bob);
    ctx.quadraticCurveTo(2.2, -10.6 + bob, 0.3, -9.5 + bob);
    ctx.stroke();
    // Grumpy mouth with pointed crisp little tusks
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.72;
    ctx.beginPath();
    ctx.moveTo(-3.4, -5.2 + bob);
    ctx.quadraticCurveTo(0, -6.0 + bob, 3.4, -5.2 + bob);
    ctx.stroke();
    for (const tx of [-2.4, 2.4]) {
      ctx.beginPath();
      ctx.moveTo(tx - 0.9, -5.4 + bob);
      ctx.lineTo(tx, -7.2 + bob);
      ctx.lineTo(tx + 0.9, -5.4 + bob);
      ctx.closePath();
      fillStroke(ctx, '#ffffff', INK, 0.42);
    }
    ctx.restore();
    return;
  }

  if (e.kind === 'turtle_green' || e.kind === 'turtle_red' || e.kind === 'flyer') {
    const isRed = e.kind === 'turtle_red';
    const shellMain = isRed ? '#eb2c38' : '#2bc94a';
    const shellHi = isRed ? '#ff8f96' : '#96f783';
    const shellDark = isRed ? '#9e121f' : '#137528';
    const skinMain = '#ffe052';
    const skinHi = '#fff6b0';
    const skinDark = '#d9a416';

    if (e.shell) {
      const spinTilt = e.shellMoving ? Math.sin(time * 28) * 0.08 : 0;
      ctx.save();
      ctx.rotate(spinTilt);
      // Cream under-shell belly plate
      celOval(ctx, 0, -2.9, 8.0, 3.2, '#fff8de', '#ded0aa', null, 0.76);
      // Rounded dome shell with crisp cel shading & hexagonal scute seams!
      celDraw(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-7.8, -3.5);
          ctx.bezierCurveTo(-8.4, -14.6, 8.4, -14.6, 7.8, -3.5);
          ctx.closePath();
        },
        shellMain,
        () => {
          ctx.fillStyle = shellDark;
          ctx.beginPath();
          ctx.ellipse(3.0, -2.5, 9.0, 8.8, 0.2, 0, Math.PI * 2);
          ctx.rect(-12, -16, 24, 16);
          ctx.fill('evenodd');
          const shift = e.shellMoving ? ((time * 26) % 6) - 3 : 0;
          ctx.strokeStyle = 'rgba(255,255,255,0.75)';
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(-3.2 + shift * 0.5, -10.4);
          ctx.lineTo(3.2 + shift * 0.5, -10.4);
          ctx.lineTo(4.8 + shift * 0.5, -7.2);
          ctx.lineTo(3.2 + shift * 0.5, -4.4);
          ctx.lineTo(-3.2 + shift * 0.5, -4.4);
          ctx.lineTo(-4.8 + shift * 0.5, -7.2);
          ctx.closePath();
          ctx.stroke();
          oval(ctx, -2.6, -10.8, 2.8, 1.05, shellHi);
        },
        INK,
        0.82
      );
      // Thick white beveled rim lip
      rr(ctx, -8.3, -4.6, 16.6, 2.2, 1.1);
      fillStroke(ctx, '#fffef5', INK, 0.68);
      ctx.restore();
      ctx.restore();
      return;
    }

    const bob = Math.abs(waddle) * -0.9;

    // Layered feathered angel wing for flyer!
    if (e.kind === 'flyer') {
      const wingFlap = Math.sin(time * 16 + e.id) * 0.38;
      ctx.save();
      ctx.translate(-3.0, -13.2 + bob);
      ctx.rotate(-0.2 + wingFlap);
      // Outer wing
      celDraw(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(0, 0.2);
          ctx.bezierCurveTo(-4.5, -8.8, -11.8, -7.2, -12.6, -3.8);
          ctx.quadraticCurveTo(-10.2, -2.2, -11.6, -0.4);
          ctx.quadraticCurveTo(-8.8, 0.6, -9.2, 2.8);
          ctx.quadraticCurveTo(-5.0, 2.0, 0, 3.0);
          ctx.closePath();
        },
        '#ffffff',
        () => {
          ctx.fillStyle = '#c5deff';
          ctx.fillRect(-14, 0, 15, 5);
          ctx.strokeStyle = '#6f92bf';
          ctx.lineWidth = 0.55;
          ctx.beginPath();
          ctx.moveTo(-2.5, -0.5);
          ctx.lineTo(-9.5, -3.2);
          ctx.moveTo(-2.5, 1.2);
          ctx.lineTo(-8.2, 0.4);
          ctx.stroke();
        },
        '#2d4566',
        0.74
      );
      ctx.restore();
    }

    // Back boot
    celOval(ctx, -3.0 - waddle * 1.5, -2.1, 3.1, 2.15, isRed ? '#b51d2a' : '#1b8532', '#1a0f22', null, 0.72);
    // Cute little tail peek
    ctx.beginPath();
    ctx.moveTo(-5.8, -6.5 + bob);
    ctx.lineTo(-9.0, -5.2 + bob);
    ctx.lineTo(-6.2, -4.0 + bob);
    ctx.closePath();
    fillStroke(ctx, skinDark, INK, 0.62);

    // Sculpted angled shell on back with crisp hexagonal ridges
    ctx.save();
    ctx.translate(-2.4, -10.4 + bob);
    ctx.rotate(-0.34);
    // Cream lip wrapping shell front edge
    celOval(ctx, 2.2, 0, 3.3, 7.2, '#fffef5', '#dcd2b8', null, 0.72);
    // Main shell dome
    celOval(ctx, -0.9, 0, 5.2, 7.4, shellMain, shellDark, shellHi, 0.78);
    // Hexagonal scute markings
    ctx.strokeStyle = 'rgba(255,255,255,0.68)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.ellipse(-1.2, 0, 2.5, 3.8, 0, 0, Math.PI * 2);
    ctx.moveTo(-3.6, -2.2);
    ctx.lineTo(-6.0, -3.2);
    ctx.moveTo(-3.6, 2.2);
    ctx.lineTo(-6.0, 3.2);
    ctx.stroke();
    ctx.restore();

    // Plump cream chest/belly with subtle segment line
    celOval(ctx, 1.4, -8.8 + bob, 4.1, 5.4, '#fff7cf', '#e0cc89', '#ffffff', 0.72);
    ctx.strokeStyle = 'rgba(170,135,55,0.45)';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(-1.8, -8.8 + bob);
    ctx.quadraticCurveTo(1.8, -7.8 + bob, 5.0, -9.2 + bob);
    ctx.stroke();

    // Front boot
    celOval(ctx, 2.9 + waddle * 1.6, -2.1, 3.3, 2.2, isRed ? '#f0303b' : '#2bc94a', isRed ? '#9e121f' : '#137528', isRed ? '#ff8f96' : '#8ef77e', 0.74);

    // Smooth connected neck curving into head
    ctx.beginPath();
    ctx.moveTo(0.8, -12.8 + bob);
    ctx.quadraticCurveTo(1.0, -16.8 + bob, 2.0, -18.0 + bob);
    ctx.lineTo(5.0, -17.0 + bob);
    ctx.quadraticCurveTo(4.2, -14.2 + bob, 4.2, -12.4 + bob);
    ctx.closePath();
    fillStroke(ctx, skinMain, INK, 0.7);

    // Iconic friendly Koopa head & rounded snout
    ctx.save();
    ctx.translate(3.4, -17.6 + bob);
    celDraw(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(-3.6, 2.0);
        ctx.bezierCurveTo(-4.4, -3.2, -0.4, -5.0, 3.4, -3.0);
        ctx.bezierCurveTo(6.6, -3.2, 8.2, -0.2, 7.6, 1.8);
        ctx.bezierCurveTo(7.0, 3.6, 2.0, 3.8, -1.0, 3.4);
        ctx.closePath();
      },
      skinMain,
      () => {
        ctx.fillStyle = skinDark;
        ctx.beginPath();
        ctx.ellipse(2.6, 4.0, 6.2, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
        oval(ctx, 1.8, -2.5, 2.4, 1.0, skinHi);
        oval(ctx, 5.2, -1.2, 1.6, 0.65, skinHi);
      },
      INK,
      0.78
    );

    // Nostril, smile & big crisp eye
    oval(ctx, 5.9, -0.4, 0.45, 0.3, '#8c6200');
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.58;
    ctx.beginPath();
    ctx.moveTo(2.4, 2.1);
    ctx.quadraticCurveTo(5.2, 2.9, 7.2, 1.5);
    ctx.stroke();
    drawEye(ctx, 1.5, -1.7, 1.6, 2.35, '#1f2937', 0.28, 0.04);
    ctx.restore();

    ctx.restore();
    return;
  }

  if (e.kind === 'spiky') {
    const bob = Math.abs(waddle) * -0.8;
    // Little armored claws
    celOval(ctx, -3.6 - waddle * 1.4, -1.9, 2.9, 2.0, '#ffe394', '#c99738', '#ffffff', 0.68);
    celOval(ctx, 3.6 + waddle * 1.4, -1.9, 2.9, 2.0, '#ffe394', '#c99738', '#ffffff', 0.68);
    // Razor-sharp curved metallic spikes with cel facet
    for (const ang of [-1.02, -0.44, 0.1, 0.62]) {
      ctx.save();
      ctx.translate(0, -6.8 + bob);
      ctx.rotate(ang);
      celDraw(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-2.4, -4.4);
          ctx.lineTo(0, -11.2);
          ctx.lineTo(2.4, -4.4);
          ctx.closePath();
        },
        '#e8f0ff',
        () => {
          ctx.fillStyle = '#7388ad';
          ctx.beginPath();
          ctx.moveTo(0, -11.2);
          ctx.lineTo(3, -4);
          ctx.lineTo(0, -4);
          ctx.closePath();
          ctx.fill();
        },
        INK,
        0.7
      );
      ctx.restore();
    }
    // Red armored shell dome (cel-shaded)
    celDraw(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(-7.8, -3.0 + bob);
        ctx.bezierCurveTo(-8.4, -13.6 + bob, 8.4, -13.6 + bob, 7.8, -3.0 + bob);
        ctx.closePath();
      },
      '#db2538',
      () => {
        ctx.fillStyle = '#850e1c';
        ctx.beginPath();
        ctx.ellipse(2.8, -2.5 + bob, 8.8, 8.2, 0.2, 0, Math.PI * 2);
        ctx.rect(-12, -16 + bob, 24, 16);
        ctx.fill('evenodd');
        oval(ctx, -2.8, -9.2 + bob, 2.5, 1.0, '#ff858c');
      },
      INK,
      0.8
    );
    // White shell lip
    rr(ctx, -8.1, -3.9 + bob, 16.2, 1.6, 0.8);
    fillStroke(ctx, '#fffef5', INK, 0.52);
    // Dark recessed face visor with fierce glowing eyes
    rr(ctx, -4.6, -6.3 + bob, 9.2, 3.6, 1.5);
    fillStroke(ctx, '#1b0d17', INK, 0.62);
    oval(ctx, -1.8, -4.5 + bob, 1.25, 1.35, '#fff58f');
    oval(ctx, 2.0, -4.5 + bob, 1.25, 1.35, '#fff58f');
    oval(ctx, -1.35, -4.5 + bob, 0.52, 0.85, '#110a0f');
    oval(ctx, 2.45, -4.5 + bob, 0.52, 0.85, '#110a0f');
    ctx.restore();
    return;
  }

  if (e.kind === 'piranha') {
    const chomp = Math.sin(time * 8.5) * 0.5 + 0.5;
    const jawAngle = 0.26 + chomp * 0.36;
    // Veined stem & sculpted leaves
    rr(ctx, -1.7, -11.5, 3.4, 11.5, 1.4);
    fillStroke(ctx, '#26ba44', '#0e471a', 0.72);
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.quadraticCurveTo(dir * 7.4, -9.8, dir * 8.4, -4.5);
      ctx.quadraticCurveTo(dir * 5.2, -0.2, 0, -2.5);
      ctx.closePath();
      fillStroke(ctx, '#38db55', '#0e471a', 0.72);
      ctx.strokeStyle = '#18802b';
      ctx.lineWidth = 0.45;
      ctx.beginPath();
      ctx.moveTo(dir * 0.6, -3.5);
      ctx.lineTo(dir * 6.0, -4.5);
      ctx.stroke();
    }
    // Crisp spotted chomping head
    ctx.save();
    ctx.translate(0, -15.6);
    oval(ctx, 0, -0.5, 6.2, 5.2, '#4d0b18');
    // Upper jaw half
    ctx.save();
    ctx.rotate(-jawAngle);
    celDraw(
      ctx,
      () => {
        ctx.beginPath();
        ctx.arc(0, 0, 7.6, Math.PI, 0);
        ctx.closePath();
      },
      '#ed2435',
      () => {
        ctx.fillStyle = '#a30f1c';
        ctx.fillRect(1.5, -8, 8, 9);
        oval(ctx, -3.0, -4.2, 1.9, 1.5, '#fffdf5');
        oval(ctx, 2.2, -4.8, 1.6, 1.25, '#fffdf5');
        oval(ctx, -4.5, -2.0, 1.1, 0.9, '#fffdf5');
      },
      INK,
      0.8
    );
    // Curved white lip + pointed fangs
    rr(ctx, -8.1, -1.4, 16.2, 2.2, 1.1);
    fillStroke(ctx, '#fffef5', INK, 0.65);
    for (const tx of [-4.2, -0.5, 3.6]) {
      ctx.beginPath();
      ctx.moveTo(tx - 1.2, 0.7);
      ctx.lineTo(tx, 3.6);
      ctx.lineTo(tx + 1.2, 0.7);
      ctx.closePath();
      fillStroke(ctx, '#ffffff', INK, 0.4);
    }
    ctx.restore();
    // Lower jaw half
    ctx.save();
    ctx.rotate(jawAngle * 0.85);
    celDraw(
      ctx,
      () => {
        ctx.beginPath();
        ctx.arc(0, 0, 7.4, 0, Math.PI);
        ctx.closePath();
      },
      '#d91e2e',
      () => {
        oval(ctx, 2.8, 3.4, 1.6, 1.25, '#fffdf5');
        oval(ctx, -2.6, 4.1, 1.3, 1.0, '#fffdf5');
      },
      INK,
      0.8
    );
    rr(ctx, -7.9, -0.9, 15.8, 2.1, 1.05);
    fillStroke(ctx, '#fffef5', INK, 0.65);
    for (const tx of [-3.2, 1.6, 5.0]) {
      ctx.beginPath();
      ctx.moveTo(tx - 1.15, -0.8);
      ctx.lineTo(tx, -3.4);
      ctx.lineTo(tx + 1.15, -0.8);
      ctx.closePath();
      fillStroke(ctx, '#ffffff', INK, 0.4);
    }
    ctx.restore();
    ctx.restore();
    ctx.restore();
    return;
  }

  if (e.kind === 'boo') {
    const shy = e.state === 'shy';
    const bob = Math.sin(time * 4.2 + e.id) * 2.1;
    ctx.save();
    ctx.translate(0, -8.5 + bob);
    ctx.globalAlpha = shy ? 0.8 : 0.98;

    oval(ctx, 0, 0, 11.0, 9.8, 'rgba(220, 230, 255, 0.24)');

    // Crisp plump Boo silhouette with cel-shaded under-curve
    celDraw(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(-7.8, 2.5);
        ctx.bezierCurveTo(-8.8, -8.8, 8.8, -8.8, 7.8, 1.0);
        ctx.quadraticCurveTo(8.2, 6.2, 3.2, 6.8);
        ctx.quadraticCurveTo(-2.5, 8.4, -9.2, 5.2);
        ctx.quadraticCurveTo(-7.2, 4.0, -7.8, 2.5);
        ctx.closePath();
      },
      '#ffffff',
      () => {
        ctx.fillStyle = '#c8d2f0';
        ctx.beginPath();
        ctx.ellipse(-2.0, -1.8, 8.2, 7.6, -0.1, 0, Math.PI * 2);
        ctx.rect(-12, -12, 24, 24);
        ctx.fill('evenodd');
        oval(ctx, -3.0, -4.6, 2.8, 1.3, 'rgba(255,255,255,0.95)');
      },
      '#332959',
      0.8
    );

    if (shy) {
      celOval(ctx, -1.5, -1.6, 2.7, 2.1, '#ffffff', '#cfd8f2', null, 0.65, '#332959');
      celOval(ctx, 3.6, -1.6, 2.7, 2.1, '#ffffff', '#cfd8f2', null, 0.65, '#332959');
      oval(ctx, -3.8, 1.4, 1.8, 1.0, 'rgba(255, 115, 165, 0.58)');
      oval(ctx, 5.4, 1.4, 1.8, 1.0, 'rgba(255, 115, 165, 0.58)');
    } else {
      celOval(ctx, -5.8, 1.4, 2.5, 1.8, '#ffffff', '#cfd8f2', null, 0.65, '#332959');
      celOval(ctx, 6.6, 0.4, 2.6, 1.8, '#ffffff', '#cfd8f2', null, 0.65, '#332959');
      // Sharp mischievous eyes
      oval(ctx, -0.9, -2.5, 1.15, 2.05, INK);
      oval(ctx, 3.4, -2.5, 1.15, 2.05, INK);
      oval(ctx, -1.25, -3.25, 0.46, 0.62, '#ffffff');
      oval(ctx, 3.05, -3.25, 0.46, 0.62, '#ffffff');
      // Wide grinning mouth + crisp tongue + fangs
      ctx.beginPath();
      ctx.ellipse(1.6, 2.1, 3.9, 2.4, 0, 0, Math.PI);
      fillStroke(ctx, '#6e142e', INK, 0.65);
      celOval(ctx, 2.2, 4.1, 1.85, 1.5, '#ff4d88', '#bf1953', '#ffc2d6', 0.5);
      for (const fx of [-0.6, 3.8]) {
        ctx.beginPath();
        ctx.moveTo(fx - 0.8, 2.1);
        ctx.lineTo(fx, 3.5);
        ctx.lineTo(fx + 0.8, 2.1);
        ctx.closePath();
        fillStroke(ctx, '#ffffff', INK, 0.3);
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    ctx.restore();
    return;
  }

  if (e.kind === 'thwomp') {
    const angry = e.state === 'fall' || e.state === 'wait';
    ctx.save();
    ctx.translate(0, -14);

    // Chiseled steel spikes
    const spikePts: Array<[number, number, number]> = [
      [-10, -13, 0], [0, -13, 0], [10, -13, 0],
      [-10, 13, Math.PI], [0, 13, Math.PI], [10, 13, Math.PI],
      [-13, -7, -Math.PI / 2], [-13, 7, -Math.PI / 2],
      [13, -7, Math.PI / 2], [13, 7, Math.PI / 2],
    ];
    for (const [sx, sy, rot] of spikePts) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(rot);
      celDraw(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-2.8, 0.5);
          ctx.lineTo(0, -4.8);
          ctx.lineTo(2.8, 0.5);
          ctx.closePath();
        },
        '#e8f0ff',
        () => {
          ctx.fillStyle = '#7385ab';
          ctx.beginPath();
          ctx.moveTo(0, -4.8);
          ctx.lineTo(3, 0.6);
          ctx.lineTo(0, 0.6);
          ctx.closePath();
          ctx.fill();
        },
        '#181d2b',
        0.74
      );
      ctx.restore();
    }

    // Heavy beveled granite block
    celDraw(
      ctx,
      () => rr(ctx, -13.2, -13.2, 26.4, 26.4, 3.2),
      '#6c7c9c',
      () => {
        ctx.fillStyle = '#a3b3d1';
        ctx.beginPath();
        ctx.moveTo(-14, -14);
        ctx.lineTo(14, -14);
        ctx.lineTo(10, -10);
        ctx.lineTo(-10, -10);
        ctx.lineTo(-10, 10);
        ctx.lineTo(-14, 14);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#3b455e';
        ctx.beginPath();
        ctx.moveTo(14, -14);
        ctx.lineTo(14, 14);
        ctx.lineTo(-14, 14);
        ctx.lineTo(-10, 10);
        ctx.lineTo(10, 10);
        ctx.lineTo(10, -10);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(24, 28, 42, 0.45)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(-10, -8);
        ctx.lineTo(-7.2, -6.2);
        ctx.moveTo(8, 5);
        ctx.lineTo(10.5, 7.2);
        ctx.stroke();
      },
      '#161a26',
      0.95
    );

    // Inner recessed stone face
    rr(ctx, -9.8, -9.8, 19.6, 19.6, 1.8);
    ctx.strokeStyle = 'rgba(20,25,38,0.45)';
    ctx.lineWidth = 0.75;
    ctx.stroke();

    // Furious glowing eyes
    const eyeCol = angry ? '#ff3030' : '#ffe04d';
    const eyeHi = angry ? '#ff9999' : '#fff7b0';
    oval(ctx, -4.6, -2.5, 2.9, 3.1, '#151520', '#0a0b12', 0.65);
    oval(ctx, 4.6, -2.5, 2.9, 3.1, '#151520', '#0a0b12', 0.65);
    oval(ctx, -4.6, -2.5, 1.9, 2.15, eyeCol);
    oval(ctx, 4.6, -2.5, 1.9, 2.15, eyeCol);
    oval(ctx, -5.0, -3.2, 0.75, 0.65, eyeHi);
    oval(ctx, 4.2, -3.2, 0.75, 0.65, eyeHi);

    // Chiseled angry stone V brow
    ctx.strokeStyle = '#181c2b';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8.8, -6.8);
    ctx.lineTo(0, -3.0);
    ctx.lineTo(8.8, -6.8);
    ctx.stroke();

    // Clenched stone teeth grid
    rr(ctx, -7.2, 3.6, 14.4, 4.8, 1.2);
    fillStroke(ctx, '#eef3fc', '#181c2b', 0.85);
    ctx.strokeStyle = '#404b66';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(-7, 6.0);
    ctx.lineTo(7, 6.0);
    for (const tx of [-3.5, 0, 3.5]) {
      ctx.moveTo(tx, 3.8);
      ctx.lineTo(tx, 8.2);
    }
    ctx.stroke();
    ctx.restore();
    ctx.restore();
    return;
  }

  if (e.kind === 'lava_bubble') {
    const fl = Math.sin(time * 18) * 1.4;
    ctx.save();
    ctx.translate(0, -7);
    const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 14);
    halo.addColorStop(0, 'rgba(255, 220, 60, 0.62)');
    halo.addColorStop(1, 'rgba(255, 60, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();

    // Outer crimson licking flame silhouette
    ctx.beginPath();
    ctx.moveTo(fl * 0.7, -12.0);
    ctx.quadraticCurveTo(4.0, -7.5, 5.2, -5.2);
    ctx.quadraticCurveTo(7.4, -7.2, 6.8, -2.5);
    ctx.bezierCurveTo(8.8, 3.5, 5.4, 7.2, 0, 7.0);
    ctx.bezierCurveTo(-5.4, 7.2, -8.8, 3.5, -6.8, -2.5);
    ctx.quadraticCurveTo(-7.4, -7.2, -5.2, -5.2);
    ctx.quadraticCurveTo(-4.0, -7.5, fl * 0.7, -12.0);
    ctx.closePath();
    fillStroke(ctx, '#ff4d00', '#661100', 0.72);
    // Mid golden flame tongue
    ctx.beginPath();
    ctx.moveTo(fl * 0.4, -8.0);
    ctx.bezierCurveTo(5.6, -2.8, 5.8, 4.6, 0, 5.2);
    ctx.bezierCurveTo(-5.8, 4.6, -5.6, -2.8, fl * 0.4, -8.0);
    ctx.closePath();
    ctx.fillStyle = '#ffd11a';
    ctx.fill();
    // Bright white-hot core
    oval(ctx, 0, 1.5, 3.4, 3.0, '#fff9bd');
    // Fierce eyes
    oval(ctx, -2.1, 0.2, 1.05, 1.85, '#3b0c05');
    oval(ctx, 2.1, 0.2, 1.05, 1.85, '#3b0c05');
    oval(ctx, -2.3, -0.45, 0.45, 0.55, '#fff5a0');
    oval(ctx, 1.9, -0.45, 0.45, 0.55, '#fff5a0');
    ctx.restore();
    ctx.restore();
    return;
  }

  if (e.kind === 'bullet_bill') {
    celDraw(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(-8, -12.5);
        ctx.lineTo(2.5, -12.5);
        ctx.quadraticCurveTo(9, -12.5, 9, -6.5);
        ctx.quadraticCurveTo(9, -0.5, 2.5, -0.5);
        ctx.lineTo(-8, -0.5);
        ctx.closePath();
      },
      '#24293d',
      () => {
        ctx.fillStyle = '#0c0f1a';
        ctx.fillRect(-9, -4.5, 19, 5);
        oval(ctx, -1, -10.3, 5.2, 1.4, 'rgba(255,255,255,0.38)');
      },
      '#05070d',
      0.85
    );
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(2.8, -7.2, 2.2, 1.4, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff384d';
    ctx.beginPath();
    ctx.arc(3.4, -7.0, 0.75, 0, Math.PI * 2);
    ctx.fill();
    celOval(ctx, -1.6, -4.0, 2.4, 2.0, '#f1f5f9', '#cbd5e1', '#ffffff', 0.65);
    ctx.restore();
    return;
  }

  if (e.kind === 'cheep') {
    const fin = Math.sin(time * 12 + e.id) * 0.25;
    ctx.save();
    ctx.translate(-6, -7);
    ctx.rotate(fin);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-5, -4);
    ctx.lineTo(-5, 4);
    ctx.closePath();
    fillStroke(ctx, '#ffbe3d', '#5c2c00', 0.75);
    ctx.restore();
    celOval(ctx, 0, -7, 7.2, 5.6, '#ff4757', '#b81428', '#ff9ea6', 0.82);
    oval(ctx, 1.2, -4.0, 4.4, 2.0, '#fff5dc');
    drawEye(ctx, 2.8, -8.5, 2.0, 2.3, '#0f172a', 0.2, 0.05);
    celOval(ctx, 7.0, -5.8, 1.6, 1.4, '#ffd93d', '#c48600', '#fff7b0', 0.65);
    ctx.save();
    ctx.translate(-1, -5.5);
    ctx.rotate(-fin * 1.4);
    celOval(ctx, -1.5, 0, 2.6, 1.5, '#ffd93d', '#c48600', '#fff7b0', 0.6);
    ctx.restore();
    ctx.restore();
    return;
  }

  if (e.kind === 'dry_bones') {
    if (e.state === 'collapsed') {
      const shake = e.phaseTimer < 1.2 ? Math.sin(time * 42) * 1.4 : 0;
      ctx.save();
      ctx.translate(shake, 0);
      rr(ctx, -7, -4.2, 14, 3.2, 1.5);
      fillStroke(ctx, '#e2e8f0', '#1e293b', 0.7);
      celOval(ctx, -1.2, -6.2, 4.4, 3.6, '#f8fafc', '#cbd5e1', '#ffffff', 0.75, '#1e293b');
      oval(ctx, -2.5, -6.5, 1.0, 1.2, '#0f172a');
      oval(ctx, 0.3, -6.5, 1.0, 1.2, '#0f172a');
      ctx.restore();
      ctx.restore();
      return;
    }
    const bob = Math.abs(waddle) * -1.0;
    celOval(ctx, -3.5 - waddle * 1.5, -2.1, 3.2, 2.0, '#cbd5e1', '#94a3b8', '#f8fafc', 0.65);
    celOval(ctx, 3.5 + waddle * 1.5, -2.1, 3.2, 2.0, '#cbd5e1', '#94a3b8', '#f8fafc', 0.65);
    celOval(ctx, -1.5, -10 + bob, 6.2, 7.0, '#64748b', '#334155', '#94a3b8', 0.78);
    rr(ctx, -6, -11.5 + bob, 8.8, 2.4, 1);
    fillStroke(ctx, '#f1f5f9', '#1e293b', 0.65);
    celOval(ctx, 2.8, -15.8 + bob, 5.2, 4.4, '#f8fafc', '#cbd5e1', '#ffffff', 0.8);
    oval(ctx, 4.6, -16.2 + bob, 1.5, 1.9, '#0f172a');
    oval(ctx, 4.9, -16.2 + bob, 0.6, 0.6, '#ff5c77');
    ctx.restore();
    return;
  }

  if (e.kind === 'boss_ignis' || e.kind === 'boss_mago' || e.kind === 'boss_gelo') {
    const flash = e.invulnTimer > 0 && Math.floor(e.invulnTimer * 18) % 2 === 0;
    const bob = Math.sin(time * 5.2) * 1.4;
    const breathe = Math.sin(time * 3.8) * 0.025;
    const wag = Math.sin(time * 6) * 2.2;
    const isMago = e.kind === 'boss_mago';
    const isGelo = e.kind === 'boss_gelo';

    const scaleMain = flash ? '#ffffff' : isMago ? '#8b5cf6' : isGelo ? '#38bdf8' : '#2bbf46';
    const scaleHi = flash ? '#ffffff' : isMago ? '#d8b4fe' : isGelo ? '#bae6fd' : '#85f57a';
    const scaleDark = flash ? '#ffe89e' : isMago ? '#4c1d95' : isGelo ? '#0369a1' : '#146926';
    const shellMain = flash ? '#ff9999' : isMago ? '#ec4899' : isGelo ? '#1d4ed8' : '#d92638';
    const shellHi = flash ? '#ffffff' : isMago ? '#fbcfe8' : isGelo ? '#93c5fd' : '#ff7078';
    const shellDark = flash ? '#ffd166' : isMago ? '#831843' : isGelo ? '#1e3a8a' : '#780e1b';
    const belly = flash ? '#ffffff' : isMago ? '#fae8ff' : isGelo ? '#e0f2fe' : '#fff0bd';
    const bellyDark = flash ? '#ffe89e' : isMago ? '#c084fc' : isGelo ? '#7dd3fc' : '#d9b56c';

    ctx.save();
    ctx.translate(0, bob);
    ctx.scale(1 + breathe, 1 - breathe);

    // ---- Sweeping muscular tail with blazing flame tip ----
    celDraw(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(-10.5, -11.5);
        ctx.bezierCurveTo(-18, -11.5, -24, -14.5 + wag * 0.5, -26.8, -21 + wag);
        ctx.bezierCurveTo(-24, -10 + wag * 0.5, -18, -3.5, -9.5, -4.5);
        ctx.closePath();
      },
      scaleMain,
      () => {
        ctx.fillStyle = scaleDark;
        ctx.beginPath();
        ctx.moveTo(-10, -4);
        ctx.quadraticCurveTo(-22, -6 + wag * 0.4, -27, -21 + wag);
        ctx.lineTo(-27, -2);
        ctx.closePath();
        ctx.fill();
      },
      INK,
      0.88
    );

    // Layered flame tip on tail
    ctx.save();
    ctx.translate(-26.8, -21.5 + wag);
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.bezierCurveTo(4.5, -1.5, 4.2, 4.0, 0, 4.2);
    ctx.bezierCurveTo(-4.2, 4.0, -4.5, -1.5, 0, -6.5);
    ctx.closePath();
    fillStroke(ctx, '#ff5900', '#661400', 0.6);
    oval(ctx, 0, 0.2, 2.0, 2.6, '#ffe34d');
    oval(ctx, 0, 0.8, 1.0, 1.4, '#fffbd6');
    ctx.restore();

    // ---- Back leg & sharp ivory claws ----
    rr(ctx, -11.8, -10.5, 9.6, 10.6, 3.8);
    fillStroke(ctx, scaleDark, INK, 0.86);
    for (const cxOff of [-10.2, -7.2, -4.2]) {
      ctx.beginPath();
      ctx.moveTo(cxOff - 1.2, -0.5);
      ctx.lineTo(cxOff + 0.8, 1.0);
      ctx.lineTo(cxOff + 1.4, -1.6);
      ctx.closePath();
      fillStroke(ctx, '#fff7dc', INK, 0.52);
    }

    // ---- Spiky Crimson Dorsal Shell (cel-shaded) ----
    celDraw(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(-14.5, -14);
        ctx.bezierCurveTo(-18.5, -32.5, -2.5, -38.5, 4.5, -22.5);
        ctx.quadraticCurveTo(0, -10, -14.5, -14);
        ctx.closePath();
      },
      shellMain,
      () => {
        ctx.fillStyle = shellDark;
        ctx.beginPath();
        ctx.ellipse(-2, -14, 15, 11, -0.25, 0, Math.PI * 2);
        ctx.fill();
        oval(ctx, -9.8, -28, 4.2, 2.0, shellHi);
        ctx.strokeStyle = 'rgba(255,220,210,0.45)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.arc(-8, -22, 6, 2.2, 4.8);
        ctx.stroke();
      },
      INK,
      0.92
    );

    // Sculpted 3D ivory dorsal spikes
    for (const [sx, sy, rot] of [
      [-13.8, -24.2, -0.92],
      [-9.6, -31.8, -0.45],
      [-3.0, -32.2, 0.08],
    ]) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(rot);
      celDraw(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-2.9, 2.2);
          ctx.lineTo(0, -6.8);
          ctx.lineTo(2.9, 2.2);
          ctx.closePath();
        },
        '#fff9e6',
        () => {
          ctx.fillStyle = '#d4c398';
          ctx.beginPath();
          ctx.moveTo(0, -6.8);
          ctx.lineTo(3.2, 2.5);
          ctx.lineTo(0, 2.5);
          ctx.closePath();
          ctx.fill();
        },
        INK,
        0.74
      );
      ctx.restore();
    }

    // ---- Muscular Dragon Torso + Segmented Cream Belly ----
    celOval(ctx, -1.5, -16.2, 12.2, 11.4, scaleMain, scaleDark, scaleHi, 0.92);
    celDraw(
      ctx,
      () => {
        ctx.beginPath();
        ctx.ellipse(4.8, -14.8, 6.8, 9.0, -0.15, 0, Math.PI * 2);
      },
      belly,
      () => {
        ctx.fillStyle = bellyDark;
        ctx.fillRect(-3, -9.5, 16, 6);
        ctx.strokeStyle = '#997438';
        ctx.lineWidth = 0.72;
        for (const py of [-19.5, -15.5, -11.5]) {
          ctx.beginPath();
          ctx.moveTo(-0.5, py);
          ctx.quadraticCurveTo(5.2, py + 1.8, 11.0, py - 0.5);
          ctx.stroke();
        }
      },
      '#855f2a',
      0.7
    );

    // ---- Heroic Clawed Forearm + Spiked Steel Bracer ----
    ctx.save();
    ctx.translate(7.8, -20.2);
    ctx.rotate(Math.sin(time * 5) * 0.14);
    rr(ctx, -2.5, -2.4, 11.4, 6.0, 2.8);
    fillStroke(ctx, scaleMain, INK, 0.82);
    // Steel spiked cuff
    rr(ctx, 4.4, -3.0, 3.6, 7.2, 1.0);
    fillStroke(ctx, '#31364f', INK, 0.72);
    ctx.beginPath();
    ctx.moveTo(5.4, -3.0);
    ctx.lineTo(6.2, -5.2);
    ctx.lineTo(7.0, -3.0);
    ctx.closePath();
    fillStroke(ctx, '#e8f0ff', INK, 0.45);
    // Fist & 3 sharp claws
    celOval(ctx, 9.8, 0.6, 2.9, 2.6, scaleMain, scaleDark, scaleHi, 0.78);
    for (const cyOff of [-1.2, 0.6, 2.2]) {
      ctx.beginPath();
      ctx.moveTo(11.6, cyOff - 0.65);
      ctx.lineTo(14.6, cyOff);
      ctx.lineTo(11.6, cyOff + 0.75);
      ctx.closePath();
      fillStroke(ctx, '#fff9e6', INK, 0.48);
    }
    ctx.restore();

    // ---- Strong Front Leg & Ivory Claws ----
    celDraw(
      ctx,
      () => rr(ctx, 0.2, -10.4, 10.2, 10.4, 3.9),
      scaleMain,
      () => {
        ctx.fillStyle = scaleDark;
        ctx.fillRect(5.2, -10.4, 6, 11);
        oval(ctx, 2.8, -7.8, 2.2, 1.3, scaleHi);
      },
      INK,
      0.88
    );
    for (const cxOff of [3.2, 6.4, 9.6]) {
      ctx.beginPath();
      ctx.moveTo(cxOff - 1.2, -0.5);
      ctx.lineTo(cxOff + 0.8, 1.2);
      ctx.lineTo(cxOff + 1.4, -1.6);
      ctx.closePath();
      fillStroke(ctx, '#fff9e6', INK, 0.52);
    }

    // ---- Fierce Sculpted Dragon Head ----
    ctx.save();
    ctx.translate(4.8, -30.5);

    // Back curved horn
    ctx.beginPath();
    ctx.moveTo(-5.8, -4.0);
    ctx.quadraticCurveTo(-13.2, -11.0, -7.5, -15.6);
    ctx.quadraticCurveTo(-4.0, -9.2, -2.5, -5.0);
    ctx.closePath();
    fillStroke(ctx, '#fff7dc', INK, 0.75);

    // Open roaring lower jaw + crimson throat
    ctx.beginPath();
    ctx.ellipse(6.2, 4.4, 8.8, 3.9, 0.1, 0, Math.PI * 2);
    fillStroke(ctx, belly, INK, 0.85);
    oval(ctx, 7.2, 1.7, 6.6, 2.9, '#5c0e1c');
    // Sharp lower fangs
    for (const fx of [5.8, 9.8]) {
      ctx.beginPath();
      ctx.moveTo(fx - 1.2, 4.2);
      ctx.lineTo(fx, 1.4);
      ctx.lineTo(fx + 1.2, 4.2);
      ctx.closePath();
      fillStroke(ctx, '#ffffff', INK, 0.42);
    }

    // Unified fierce dragon skull + flared snout
    celDraw(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(-8.8, 1.5);
        ctx.bezierCurveTo(-9.2, -7.5, -0.2, -9.8, 5.2, -5.2);
        ctx.bezierCurveTo(10.8, -6.5, 15.6, -3.2, 15.2, 0.8);
        ctx.bezierCurveTo(14.8, 3.8, 8.0, 3.8, 2.0, 3.4);
        ctx.bezierCurveTo(-3.2, 5.8, -8.2, 4.6, -8.8, 1.5);
        ctx.closePath();
      },
      scaleMain,
      () => {
        ctx.fillStyle = scaleDark;
        ctx.beginPath();
        ctx.ellipse(-2.5, 5.2, 9.5, 4.2, -0.1, 0, Math.PI * 2);
        ctx.fill();
        oval(ctx, 1.2, -5.0, 3.4, 1.5, scaleHi);
        oval(ctx, 10.6, -3.0, 2.6, 1.1, scaleHi);
      },
      INK,
      0.92
    );

    // Gleaming upper fangs
    for (const fx of [4.2, 8.2, 12.0]) {
      ctx.beginPath();
      ctx.moveTo(fx - 1.35, 2.2);
      ctx.lineTo(fx, 5.6);
      ctx.lineTo(fx + 1.35, 2.2);
      ctx.closePath();
      fillStroke(ctx, '#ffffff', INK, 0.46);
    }

    // Nostril flare & glowing ember puff
    oval(ctx, 12.0, -1.6, 1.05, 0.8, '#0f3617');
    if (Math.sin(time * 7) > 0.15) {
      oval(ctx, 14.8, -1.2, 2.0, 1.2, 'rgba(255, 140, 20, 0.72)');
      oval(ctx, 14.2, -1.4, 1.0, 0.6, 'rgba(255, 240, 140, 0.85)');
    }

    // Fierce glowing amber eye + double catchlight
    drawEye(ctx, 1.9, -3.4, 2.65, 2.95, '#ff9900', 0.3, 0.05);
    // Thick fierce dragon brow ridge
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.65;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-2.4, -6.5);
    ctx.quadraticCurveTo(1.2, -5.8, 4.8, -4.6);
    ctx.stroke();

    // Seated Golden Jeweled Crown (follows brow curvature cleanly!)
    celDraw(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(-5.6, -6.4);
        ctx.lineTo(-7.0, -13.8);
        ctx.lineTo(-2.0, -9.8);
        ctx.lineTo(0.4, -15.6);
        ctx.lineTo(3.0, -9.8);
        ctx.lineTo(6.8, -13.2);
        ctx.lineTo(4.6, -6.4);
        ctx.quadraticCurveTo(-0.5, -5.4, -5.6, -6.4);
        ctx.closePath();
      },
      '#ffd014',
      () => {
        ctx.fillStyle = '#c47200';
        ctx.fillRect(0.5, -16, 8, 12);
        oval(ctx, -2.5, -10.5, 2.6, 1.5, '#fff8a8');
      },
      '#4f2900',
      0.8
    );
    // Glowing ruby crown gem
    celOval(ctx, 0.2, -8.8, 1.4, 1.4, '#ff2647', '#99081e', '#ffa3b2', 0.45, '#4f0815');

    ctx.restore(); // head
    ctx.restore(); // boss body
  }

  ctx.restore();
}
