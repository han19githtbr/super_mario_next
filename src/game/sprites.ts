import { EnemyEntity, ItemKind, PowerState, TILE, TileId } from './types';

function rect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  grid: string[],
  palette: Record<string, string>,
  scale = 1
) {
  for (let r = 0; r < grid.length; r++) {
    const row = grid[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      const col = palette[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(x + c * scale), Math.round(y + r * scale), scale, scale);
    }
  }
}

// =========================================================================
// TILE RENDERER (rich 16x16 SNES-style beveled pixel tiles)
// =========================================================================
export function drawTile(
  ctx: CanvasRenderingContext2D,
  id: number,
  dx: number,
  dy: number,
  time: number,
  greenSwitch: boolean,
  variant = 0
): void {
  const x = Math.round(dx);
  const y = Math.round(dy);

  switch (id) {
    case TileId.GrassTop:
    case TileId.GrassLeft:
    case TileId.GrassRight: {
      // Rich earthy body
      rect(ctx, x, y + 4, 16, 12, '#a86432');
      rect(ctx, x + 2, y + 7, 4, 3, '#c88045');
      rect(ctx, x + 9, y + 10, 5, 3, '#c88045');
      rect(ctx, x + 1, y + 12, 3, 2, '#7d4420');
      rect(ctx, x + 12, y + 6, 3, 2, '#7d4420');
      // Lush emerald grass cap
      rect(ctx, x, y, 16, 6, '#1e8a38');
      rect(ctx, x, y + 1, 16, 4, '#36c94d');
      rect(ctx, x, y, 16, 2, '#80f074');
      // Scalloped hanging fringe
      for (let i = 0; i < 4; i++) {
        const fx = x + i * 4;
        const drop = (i + variant) % 2 === 0 ? 3 : 2;
        rect(ctx, fx, y + 5, 3, drop, '#1e8a38');
        rect(ctx, fx + 1, y + 5, 1, drop - 1, '#36c94d');
      }
      // Subtle top outline
      rect(ctx, x, y, 16, 1, '#164d24');
      if (id === TileId.GrassLeft) {
        rect(ctx, x, y, 1, 16, '#164d24');
        rect(ctx, x + 1, y + 6, 2, 10, '#7d4420');
      }
      if (id === TileId.GrassRight) {
        rect(ctx, x + 15, y, 1, 16, '#164d24');
        rect(ctx, x + 13, y + 6, 2, 10, '#7d4420');
      }
      break;
    }

    case TileId.Dirt: {
      rect(ctx, x, y, 16, 16, '#9c5b2b');
      // Warm mottled SNES soil pattern
      rect(ctx, x + 1, y + 1, 6, 5, '#b8713a');
      rect(ctx, x + 9, y + 2, 5, 4, '#b8713a');
      rect(ctx, x + 3, y + 8, 6, 5, '#b8713a');
      rect(ctx, x + 11, y + 9, 4, 5, '#82471f');
      rect(ctx, x, y + 6, 3, 2, '#733e1a');
      rect(ctx, x + 7, y + 13, 3, 2, '#733e1a');
      rect(ctx, x + 13, y + 1, 2, 2, '#d49055');
      rect(ctx, x + 5, y + 10, 2, 1, '#d49055');
      break;
    }

    case TileId.Stone: {
      rect(ctx, x, y, 16, 16, '#262b44');
      rect(ctx, x + 1, y + 1, 14, 14, '#8b9bb4');
      rect(ctx, x + 1, y + 1, 14, 2, '#c0cbdc');
      rect(ctx, x + 1, y + 1, 2, 14, '#c0cbdc');
      rect(ctx, x + 1, y + 13, 14, 2, '#5a6988');
      rect(ctx, x + 13, y + 1, 2, 14, '#5a6988');
      // Rivet corners
      rect(ctx, x + 3, y + 3, 2, 2, '#3a4466');
      rect(ctx, x + 11, y + 3, 2, 2, '#3a4466');
      rect(ctx, x + 3, y + 11, 2, 2, '#3a4466');
      rect(ctx, x + 11, y + 11, 2, 2, '#3a4466');
      break;
    }

    case TileId.Brick: {
      rect(ctx, x, y, 16, 16, '#2d1613');
      // Top bricks
      rect(ctx, x + 1, y + 1, 6, 6, '#c85a32');
      rect(ctx, x + 1, y + 1, 6, 2, '#ef8f57');
      rect(ctx, x + 8, y + 1, 7, 6, '#b84b28');
      rect(ctx, x + 8, y + 1, 7, 2, '#e37e47');
      // Bottom bricks
      rect(ctx, x + 1, y + 8, 3, 7, '#b84b28');
      rect(ctx, x + 5, y + 8, 7, 7, '#c85a32');
      rect(ctx, x + 5, y + 8, 7, 2, '#ef8f57');
      rect(ctx, x + 13, y + 8, 2, 7, '#963b21');
      break;
    }

    case TileId.YellowTurnBlock: {
      const wobble = Math.floor(time * 6) % 4 === 0 ? 1 : 0;
      rect(ctx, x, y, 16, 16, '#4a2b07');
      rect(ctx, x + 1, y + 1, 14, 14, '#f7c927');
      rect(ctx, x + 1, y + 1, 14, 2, '#fff5a5');
      rect(ctx, x + 1, y + 13, 14, 2, '#c88008');
      rect(ctx, x + 13, y + 1, 2, 14, '#c88008');
      // Cute SMW eyes
      rect(ctx, x + 4, y + 5 + wobble, 2, 5 - wobble, '#4a2b07');
      rect(ctx, x + 10, y + 5 + wobble, 2, 5 - wobble, '#4a2b07');
      break;
    }

    case TileId.QuestionCoin:
    case TileId.QuestionPower:
    case TileId.QuestionEgg:
    case TileId.QuestionOneUp:
    case TileId.QuestionStar: {
      const pulse = Math.sin(time * 6) * 0.5 + 0.5;
      const bodyCol = pulse > 0.65 ? '#ffe04d' : pulse > 0.3 ? '#f7b924' : '#e89611';
      rect(ctx, x, y, 16, 16, '#3e1f00');
      rect(ctx, x + 1, y + 1, 14, 14, bodyCol);
      rect(ctx, x + 1, y + 1, 14, 2, '#fff6b8');
      rect(ctx, x + 1, y + 1, 2, 14, '#fff099');
      rect(ctx, x + 1, y + 13, 14, 2, '#b05b00');
      rect(ctx, x + 13, y + 1, 2, 14, '#b05b00');
      // Corner rivets
      rect(ctx, x + 2, y + 2, 1, 1, '#5a2d00');
      rect(ctx, x + 13, y + 2, 1, 1, '#5a2d00');
      rect(ctx, x + 2, y + 13, 1, 1, '#5a2d00');
      rect(ctx, x + 13, y + 13, 1, 1, '#5a2d00');
      // Bold "?" mark with drop shadow
      const qColor = id === TileId.QuestionEgg ? '#28b546' : id === TileId.QuestionOneUp ? '#18a33a' : '#fff8e1';
      const drawQ = (ox: number, oy: number, col: string) => {
        rect(ctx, x + ox + 5, y + oy + 3, 6, 2, col);
        rect(ctx, x + ox + 4, y + oy + 4, 2, 2, col);
        rect(ctx, x + ox + 9, y + oy + 4, 2, 4, col);
        rect(ctx, x + ox + 7, y + oy + 7, 3, 2, col);
        rect(ctx, x + ox + 7, y + oy + 8, 2, 2, col);
        rect(ctx, x + ox + 7, y + oy + 11, 2, 2, col);
      };
      drawQ(1, 1, '#5a2d00');
      drawQ(0, 0, qColor);
      break;
    }

    case TileId.UsedBlock: {
      rect(ctx, x, y, 16, 16, '#2e1a0c');
      rect(ctx, x + 1, y + 1, 14, 14, '#8f5d32');
      rect(ctx, x + 1, y + 1, 14, 2, '#b8824e');
      rect(ctx, x + 1, y + 13, 14, 2, '#5f3a1c');
      rect(ctx, x + 13, y + 1, 2, 14, '#5f3a1c');
      rect(ctx, x + 3, y + 3, 1, 1, '#422510');
      rect(ctx, x + 12, y + 3, 1, 1, '#422510');
      rect(ctx, x + 3, y + 12, 1, 1, '#422510');
      rect(ctx, x + 12, y + 12, 1, 1, '#422510');
      break;
    }

    case TileId.GreenSwitchBlock: {
      if (greenSwitch) {
        rect(ctx, x, y, 16, 16, '#0d3d19');
        rect(ctx, x + 1, y + 1, 14, 14, '#2ed155');
        rect(ctx, x + 1, y + 1, 14, 2, '#9cf5ad');
        rect(ctx, x + 1, y + 13, 14, 2, '#148a34');
        rect(ctx, x + 7, y + 3, 2, 6, '#ffffff');
        rect(ctx, x + 7, y + 11, 2, 2, '#ffffff');
      } else {
        // Dashed outline ghost block
        ctx.fillStyle = 'rgba(46, 209, 85, 0.14)';
        ctx.fillRect(x + 2, y + 2, 12, 12);
        const col = '#4af070';
        rect(ctx, x + 1, y + 1, 4, 1, col);
        rect(ctx, x + 11, y + 1, 4, 1, col);
        rect(ctx, x + 1, y + 14, 4, 1, col);
        rect(ctx, x + 11, y + 14, 4, 1, col);
        rect(ctx, x + 1, y + 1, 1, 4, col);
        rect(ctx, x + 14, y + 1, 1, 4, col);
        rect(ctx, x + 1, y + 11, 1, 4, col);
        rect(ctx, x + 14, y + 11, 1, 4, col);
      }
      break;
    }

    case TileId.PipeTopL:
    case TileId.PipeTopR: {
      rect(ctx, x, y, 16, 16, '#0e3315');
      if (id === TileId.PipeTopL) {
        rect(ctx, x + 1, y + 1, 15, 14, '#1ea839');
        rect(ctx, x + 2, y + 1, 4, 14, '#5ef06c');
        rect(ctx, x + 8, y + 1, 4, 14, '#36c94d');
        rect(ctx, x + 1, y + 1, 15, 2, '#a7ff9e');
        rect(ctx, x + 1, y + 14, 15, 1, '#0e3315');
      } else {
        rect(ctx, x, y + 1, 15, 14, '#1ea839');
        rect(ctx, x, y + 1, 6, 14, '#15822a');
        rect(ctx, x + 8, y + 1, 6, 14, '#0f5c1e');
        rect(ctx, x + 11, y + 1, 2, 14, '#29b344');
        rect(ctx, x, y + 1, 15, 2, '#70eb78');
        rect(ctx, x, y + 14, 15, 1, '#0e3315');
      }
      break;
    }

    case TileId.PipeBodyL:
    case TileId.PipeBodyR: {
      if (id === TileId.PipeBodyL) {
        rect(ctx, x + 1, y, 1, 16, '#0e3315');
        rect(ctx, x + 2, y, 14, 16, '#1ea839');
        rect(ctx, x + 3, y, 4, 16, '#5ef06c');
        rect(ctx, x + 9, y, 4, 16, '#36c94d');
      } else {
        rect(ctx, x, y, 14, 16, '#15822a');
        rect(ctx, x + 6, y, 7, 16, '#0f5c1e');
        rect(ctx, x + 10, y, 2, 16, '#29b344');
        rect(ctx, x + 14, y, 1, 16, '#0e3315');
      }
      break;
    }

    case TileId.Platform: {
      rect(ctx, x, y, 16, 6, '#3d220a');
      rect(ctx, x, y + 1, 16, 4, '#c77f38');
      rect(ctx, x, y + 1, 16, 1, '#f2b86d');
      rect(ctx, x + 2, y + 3, 4, 1, '#8c521f');
      rect(ctx, x + 10, y + 3, 4, 1, '#8c521f');
      break;
    }

    case TileId.CloudTop: {
      rect(ctx, x, y + 1, 16, 8, '#a6d8ff');
      rect(ctx, x, y, 16, 5, '#ffffff');
      rect(ctx, x + 2, y + 5, 12, 2, '#e3f4ff');
      rect(ctx, x + 1, y + 8, 14, 1, '#6aaee8');
      break;
    }

    case TileId.WoodLog: {
      rect(ctx, x, y, 16, 16, '#3a1f0a');
      rect(ctx, x + 1, y, 14, 16, '#874c1f');
      rect(ctx, x + 2, y, 3, 16, '#b06d33');
      rect(ctx, x + 11, y, 3, 16, '#633412');
      rect(ctx, x + 5, y + 4, 2, 6, '#5c3010');
      break;
    }

    case TileId.CaveGround: {
      rect(ctx, x, y, 16, 16, '#181c36');
      rect(ctx, x, y, 16, 5, '#3b4f8c');
      rect(ctx, x, y, 16, 2, '#6f92e0');
      rect(ctx, x + 2, y + 7, 5, 4, '#2a3561');
      rect(ctx, x + 9, y + 10, 6, 4, '#2a3561');
      rect(ctx, x + 10, y + 2, 3, 1, '#9be7ff');
      break;
    }

    case TileId.CaveRock: {
      rect(ctx, x, y, 16, 16, '#1c2240');
      rect(ctx, x + 1, y + 1, 14, 14, '#2a3561');
      rect(ctx, x + 2, y + 2, 6, 5, '#3a4a82');
      rect(ctx, x + 10, y + 9, 4, 4, '#151a33');
      break;
    }

    case TileId.GhostFloor: {
      rect(ctx, x, y, 16, 16, '#1c112b');
      rect(ctx, x, y, 16, 6, '#5e3c78');
      rect(ctx, x, y, 16, 2, '#9a6fb8');
      rect(ctx, x + 1, y + 7, 6, 8, '#3f2752');
      rect(ctx, x + 9, y + 7, 6, 8, '#4a2e61');
      rect(ctx, x + 3, y + 3, 2, 1, '#d3a8f2');
      break;
    }

    case TileId.GhostWall: {
      rect(ctx, x, y, 16, 16, '#231636');
      rect(ctx, x + 1, y + 1, 14, 6, '#392654');
      rect(ctx, x + 1, y + 8, 6, 7, '#301f47');
      rect(ctx, x + 8, y + 8, 7, 7, '#3f295c');
      break;
    }

    case TileId.CastleBrick: {
      rect(ctx, x, y, 16, 16, '#1c1921');
      rect(ctx, x + 1, y + 1, 7, 6, '#5a5469');
      rect(ctx, x + 1, y + 1, 7, 1, '#847b99');
      rect(ctx, x + 9, y + 1, 6, 6, '#4d4759');
      rect(ctx, x + 9, y + 1, 6, 1, '#756d87');
      rect(ctx, x + 1, y + 8, 4, 7, '#4d4759');
      rect(ctx, x + 6, y + 8, 9, 7, '#5a5469');
      rect(ctx, x + 6, y + 8, 9, 1, '#847b99');
      break;
    }

    case TileId.BossBridge: {
      rect(ctx, x, y, 16, 8, '#26140f');
      rect(ctx, x, y + 1, 16, 6, '#8c3b27');
      rect(ctx, x, y + 1, 16, 2, '#cf6a42');
      rect(ctx, x + 2, y + 3, 2, 2, '#f7b924');
      rect(ctx, x + 12, y + 3, 2, 2, '#f7b924');
      break;
    }

    case TileId.LavaTop: {
      const wave = Math.sin(time * 5 + x * 0.12) * 1.5;
      rect(ctx, x, y + 4, 16, 12, '#ff4500');
      for (let i = 0; i < 4; i++) {
        const wy = y + 2 + Math.sin(time * 6 + (x + i * 4) * 0.18) * 2;
        rect(ctx, x + i * 4, wy, 4, 6, '#ff8800');
        rect(ctx, x + i * 4 + 1, wy, 2, 2, '#fff066');
      }
      rect(ctx, x + 3, y + 10 + wave * 0.3, 4, 2, '#ffcc00');
      break;
    }

    case TileId.LavaBody: {
      rect(ctx, x, y, 16, 16, '#d92600');
      rect(ctx, x + 2, y + 3, 6, 3, '#ff6200');
      rect(ctx, x + 9, y + 10, 5, 3, '#ff4500');
      if (Math.sin(time * 4 + x + y) > 0.6) {
        rect(ctx, x + 6, y + 6, 2, 2, '#ffd000');
      }
      break;
    }

    case TileId.Spike: {
      for (let i = 0; i < 2; i++) {
        const sx = x + i * 8;
        ctx.fillStyle = '#d7e3fc';
        ctx.beginPath();
        ctx.moveTo(sx + 1, y + 16);
        ctx.lineTo(sx + 4, y + 3);
        ctx.lineTo(sx + 7, y + 16);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#7d91b8';
        ctx.beginPath();
        ctx.moveTo(sx + 4, y + 3);
        ctx.lineTo(sx + 7, y + 16);
        ctx.lineTo(sx + 4, y + 16);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case TileId.SlopeUpRight: {
      ctx.fillStyle = '#9c5b2b';
      ctx.beginPath();
      ctx.moveTo(x, y + 16);
      ctx.lineTo(x + 16, y);
      ctx.lineTo(x + 16, y + 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#36c94d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, y + 15);
      ctx.lineTo(x + 16, y);
      ctx.stroke();
      ctx.strokeStyle = '#80f074';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y + 14);
      ctx.lineTo(x + 15, y);
      ctx.stroke();
      break;
    }

    case TileId.SlopeDownRight: {
      ctx.fillStyle = '#9c5b2b';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 16, y + 16);
      ctx.lineTo(x, y + 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#36c94d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 16, y + 15);
      ctx.stroke();
      ctx.strokeStyle = '#80f074';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 1, y);
      ctx.lineTo(x + 16, y + 14);
      ctx.stroke();
      break;
    }

    case TileId.CoinTile: {
      const spin = Math.abs(Math.cos(time * 5 + dx * 0.05));
      const w = Math.max(2, Math.round(spin * 10));
      const cx = x + 8 - Math.floor(w / 2);
      const bob = Math.sin(time * 4 + dx * 0.08) * 1.5;
      rect(ctx, cx - 1, y + 2 + bob, w + 2, 12, '#693c00');
      rect(ctx, cx, y + 3 + bob, w, 10, '#ffd924');
      if (w >= 4) {
        rect(ctx, cx + 1, y + 4 + bob, Math.max(1, w - 3), 8, '#fff5a0');
        rect(ctx, cx + Math.floor(w / 2), y + 5 + bob, 1, 6, '#e09100');
      }
      break;
    }

    case TileId.DragonCoinTile: {
      const spin = Math.abs(Math.cos(time * 4 + dx * 0.03));
      const w = Math.max(4, Math.round(spin * 14));
      const cx = x + 8 - Math.floor(w / 2);
      const bob = Math.sin(time * 3.5 + dx * 0.05) * 2.5;
      rect(ctx, cx - 1, y - 4 + bob, w + 2, 22, '#5c2d00');
      rect(ctx, cx, y - 3 + bob, w, 20, '#ffcb14');
      if (w >= 6) {
        rect(ctx, cx + 1, y - 1 + bob, w - 2, 16, '#ffe96b');
        rect(ctx, cx + 2, y + 2 + bob, w - 4, 10, '#ff9f1c');
        rect(ctx, cx + Math.floor(w / 2) - 1, y + 3 + bob, 2, 8, '#fff8d4');
      }
      // sparkle
      if (Math.sin(time * 8 + dx) > 0.7) {
        rect(ctx, x + 2, y - 2 + bob, 2, 2, '#ffffff');
      }
      break;
    }

    case TileId.Checkpoint: {
      rect(ctx, x + 2, y - 14, 3, 30, '#3a2210');
      rect(ctx, x + 11, y - 14, 3, 30, '#3a2210');
      rect(ctx, x + 5, y - 10, 6, 3, '#fff9d6');
      rect(ctx, x + 1, y - 16, 5, 3, '#e0a96d');
      rect(ctx, x + 10, y - 16, 5, 3, '#e0a96d');
      break;
    }

    case TileId.Spring: {
      rect(ctx, x + 1, y + 12, 14, 4, '#242736');
      rect(ctx, x + 3, y + 7, 10, 5, '#b0bec5');
      rect(ctx, x + 2, y + 8, 12, 2, '#ffffff');
      rect(ctx, x + 1, y + 2, 14, 5, '#ff3d3d');
      rect(ctx, x + 1, y + 2, 14, 2, '#ff8577');
      rect(ctx, x + 4, y + 2, 8, 2, '#fff5a0');
      break;
    }

    case TileId.SwitchPedestal: {
      const glow = Math.sin(time * 7) * 0.5 + 0.5;
      rect(ctx, x - 4, y + 10, 24, 6, '#3a3a4a');
      rect(ctx, x - 2, y + 11, 20, 4, '#77829c');
      if (!greenSwitch) {
        rect(ctx, x - 2, y - 4, 20, 14, '#0c3b16');
        rect(ctx, x - 1, y - 3, 18, 12, glow > 0.5 ? '#4cf271' : '#25ba47');
        rect(ctx, x - 1, y - 3, 18, 3, '#b8ffc6');
        rect(ctx, x + 7, y, 2, 5, '#ffffff');
        rect(ctx, x + 7, y + 6, 2, 2, '#ffffff');
      } else {
        rect(ctx, x - 2, y + 6, 20, 4, '#1b6b2b');
      }
      break;
    }

    case TileId.BushDecor: {
      rect(ctx, x - 2, y + 8, 20, 8, '#1b7a32');
      rect(ctx, x, y + 5, 16, 10, '#2bb84a');
      rect(ctx, x + 3, y + 3, 10, 6, '#62e873');
      rect(ctx, x + 4, y + 9, 2, 2, '#ffd924');
      rect(ctx, x + 11, y + 11, 2, 2, '#ff6b9d');
      break;
    }

    case TileId.FlowerDecor: {
      const sway = Math.round(Math.sin(time * 3 + dx) * 1);
      rect(ctx, x + 7, y + 9, 2, 7, '#28a842');
      rect(ctx, x + 5 + sway, y + 6, 6, 5, '#ffffff');
      rect(ctx, x + 7 + sway, y + 7, 2, 3, '#ffd924');
      break;
    }

    case TileId.TorchDecor: {
      const f = Math.sin(time * 14 + dx) * 1.5;
      rect(ctx, x + 6, y + 8, 4, 8, '#54433b');
      rect(ctx, x + 5, y + 7, 6, 2, '#2d2420');
      rect(ctx, x + 5, y + 2 + f * 0.4, 6, 6, '#ff6200');
      rect(ctx, x + 6, y + 1 + f * 0.7, 4, 5, '#ffd000');
      rect(ctx, x + 7, y + 3, 2, 3, '#fff9c4');
      break;
    }

    case TileId.WindowDecor: {
      rect(ctx, x + 2, y - 4, 12, 20, '#140c24');
      rect(ctx, x + 3, y - 2, 10, 16, '#5c3c94');
      rect(ctx, x + 4, y - 1, 8, 14, '#a282e8');
      rect(ctx, x + 7, y - 1, 2, 14, '#2b1a4a');
      rect(ctx, x + 3, y + 5, 10, 2, '#2b1a4a');
      break;
    }

    case TileId.CastleBanner: {
      rect(ctx, x + 2, y, 12, 16, '#8f1927');
      rect(ctx, x + 4, y, 8, 14, '#c72c3e');
      rect(ctx, x + 6, y + 3, 4, 5, '#ffd924');
      rect(ctx, x + 2, y + 14, 3, 2, '#ffd924');
      rect(ctx, x + 11, y + 14, 3, 2, '#ffd924');
      break;
    }

    case TileId.GoalPostBase: {
      rect(ctx, x + 2, y, 4, 16, '#e8e8e8');
      rect(ctx, x + 3, y, 2, 16, '#ffffff');
      rect(ctx, x, y + 12, 8, 4, '#5a6988');
      break;
    }

    default:
      break;
  }
}

// =========================================================================
// ITEMS (Mushroom, Fire Flower, Cape Feather, Star, 1UP, Dino Egg)
// =========================================================================
export function drawItem(
  ctx: CanvasRenderingContext2D,
  kind: ItemKind,
  dx: number,
  dy: number,
  time: number
): void {
  const x = Math.round(dx);
  const y = Math.round(dy);

  if (kind === 'mushroom' || kind === 'oneup') {
    const cap = kind === 'oneup' ? '#24cc4b' : '#ff333b';
    const shade = kind === 'oneup' ? '#12852d' : '#b81421';
    px(
      ctx,
      x,
      y,
      [
        '....kkkkkk......',
        '..kkcccccckk....',
        '.kccwwccwwcck...',
        'kcccwwccwwccck..',
        'kcccccccccccck..',
        'kccwwccccwwcck..',
        '.kssssssssssk...',
        '..kkkkkkkkkk....',
        '...kbbbbbbk.....',
        '...kbkbkbkk.....',
        '...kbbbbbbk.....',
        '...kbbbbbbk.....',
        '....kbbbbk......',
        '.....kkkk.......',
      ],
      { k: '#1c1218', c: cap, s: shade, w: '#ffffff', b: '#ffe7bf' }
    );
    return;
  }

  if (kind === 'flower') {
    const glow = Math.floor(time * 10) % 2 === 0;
    px(
      ctx,
      x,
      y,
      [
        '....kkkkkkkk....',
        '..kkrrrrrrrrkk..',
        '.krroooooooork..',
        'kroyyyyyyyyyork.',
        'kroyykyyykyyork.',
        'kroyyyyyyyyyork.',
        '.krroooooooork..',
        '..kkrrrrrrrrkk..',
        '......kggk......',
        '.kk...kggk...kk.',
        'kggk..kggk..kggk',
        'kgggk.kggk.kgggk',
        '.kggkkkggkkkggk.',
        '..kkkkkggkkkkk..',
      ],
      {
        k: '#1a1218',
        r: glow ? '#ff3d3d' : '#ff8c00',
        o: glow ? '#ff9f1c' : '#fff066',
        y: '#fffbe0',
        g: '#2dc948',
      }
    );
    return;
  }

  if (kind === 'feather') {
    const sway = Math.sin(time * 6) * 2;
    ctx.save();
    ctx.translate(x + 8, y + 8);
    ctx.rotate(sway * 0.08);
    px(
      ctx,
      -7,
      -7,
      [
        '........kkkkk...',
        '......kkfffffk..',
        '.....kffyyyyffk.',
        '....kffyywwyyfk.',
        '...kffyywwyyffk.',
        '..kffyywwyyffk..',
        '..kfyywwyyffk...',
        '.kffyywwyyfk....',
        '.kfyywyyyfk.....',
        '..kfyywyyk......',
        '...kkywkk.......',
        '....kwk.........',
        '...kwk..........',
      ],
      { k: '#361f00', f: '#ffae00', y: '#ffe64d', w: '#ffffff' }
    );
    ctx.restore();
    return;
  }

  if (kind === 'star') {
    const colors = ['#ffe033', '#52f7ff', '#ff70c8', '#78ff6e'];
    const c = colors[Math.floor(time * 12) % colors.length];
    px(
      ctx,
      x,
      y,
      [
        '......kk........',
        '.....kcck.......',
        '....kcccck......',
        'kkkkkcccckkkkk..',
        'kcccccccccccck..',
        '.kcckcccckcck...',
        '..kckcccckck....',
        '..kcccccccck....',
        '.kcccccccccck...',
        '.kccckkkkccck...',
        'kcckk....kkcck..',
        'kkk........kkk..',
      ],
      { k: '#2b1800', c }
    );
    return;
  }

  if (kind === 'egg') {
    const bob = Math.sin(time * 7) * 1.5;
    px(
      ctx,
      x,
      y + bob,
      [
        '.....kkkkk......',
        '...kkwwwwwkk....',
        '..kwwgggwwwwk...',
        '.kwwgggggwwwwk..',
        '.kwwwgggwwggwk..',
        'kwwwwwwwwggggwk.',
        'kggwwwwwwwggwwk.',
        'kgggwwwwwwwwwwk.',
        'kggwwwwwgggwwwk.',
        '.kwwwwwgggggwk..',
        '..kwwwwwgggwk...',
        '...kkwwwwwkk....',
        '.....kkkkk......',
      ],
      { k: '#142919', w: '#fffdf2', g: '#32cf4f' }
    );
  }
}

// =========================================================================
// PLAYER ("Marco") + FRIENDLY DINO ("Pip")
// =========================================================================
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
  // Blink during invulnerability
  if (opts.invulnTimer > 0 && !opts.dead && Math.floor(opts.invulnTimer * 20) % 2 === 0) {
    return;
  }

  const cx = Math.round(opts.x + opts.w / 2);
  const by = Math.round(opts.y + opts.h);

  const isStar = opts.starTimer > 0;
  const starPal = ['#ffd93d', '#ff59a1', '#54f0ff', '#6dff7c'][Math.floor(opts.animTime * 18) % 4];

  // Outfit palette by power state
  let capMain = '#f03030';
  let capDark = '#a81924';
  let suitMain = '#2864e8';
  let suitDark = '#173ca1';
  let shirt = '#f03030';

  if (opts.power === 'fire') {
    capMain = '#fffdf5';
    capDark = '#d1cab8';
    shirt = '#fffdf5';
    suitMain = '#e62e35';
    suitDark = '#991822';
  } else if (opts.power === 'cape') {
    capMain = '#f03030';
    shirt = '#ffcf24';
    suitMain = '#2864e8';
    suitDark = '#173ca1';
  }
  if (isStar) {
    capMain = starPal;
    shirt = '#ffffff';
    suitMain = starPal;
  }

  const pal: Record<string, string> = {
    k: '#1c1218',
    r: capMain,
    d: capDark,
    h: shirt,
    b: suitMain,
    n: suitDark,
    s: '#ffcca3',
    t: '#e3a276',
    w: '#ffffff',
    m: '#4a2914',
    y: '#ffd93d',
    g: '#32c948',
    e: '#19822d',
    l: '#88f57d',
    c: '#fff8db',
  };

  // Draw Dino tongue behind/front if active
  if (opts.ridingDino && opts.dinoTongueTimer > 0) {
    const prog = Math.sin((opts.dinoTongueTimer / 0.24) * Math.PI);
    const len = Math.round(prog * 44);
    const tx = cx + opts.dinoTongueDir * 8;
    const ty = by - 14;
    rect(ctx, opts.dinoTongueDir === 1 ? tx : tx - len, ty, len, 4, '#ff4579');
    rect(ctx, opts.dinoTongueDir === 1 ? tx : tx - len, ty, len, 1, '#ff9ec0');
    const tipX = tx + opts.dinoTongueDir * len;
    rect(ctx, tipX - 3, ty - 2, 6, 8, '#ff2667');
    rect(ctx, tipX - 1, ty, 3, 3, '#ffc2d6');
  }

  ctx.save();
  ctx.translate(cx, by);
  let flip = opts.facing;
  if (opts.spinJumping) {
    flip = Math.floor(opts.animTime * 22) % 2 === 0 ? 1 : -1;
  }
  ctx.scale(flip, 1);

  // Riding Dino offset: draw Pip below Marco!
  let heroOffsetY = 0;
  if (opts.ridingDino) {
    const dinoRun = opts.grounded && Math.abs(opts.vx) > 8 ? Math.floor(opts.animTime * 11) % 2 : 0;
    const dinoY = -22;
    const dinoCol = opts.dinoHasFire ? '#ff5138' : '#32c948';
    const dinoDark = opts.dinoHasFire ? '#b02418' : '#18822b';
    const dinoHi = opts.dinoHasFire ? '#ff9f85' : '#8bf781';
    const dinoPal = { ...pal, g: dinoCol, e: dinoDark, l: dinoHi };
    // Dino body & snout
    px(
      ctx,
      -13,
      dinoY,
      [
        '............kkkkkk....',
        '...........klgggglk...',
        '...........kgwkggwk...',
        '...........kggggggkk..',
        '..........kgggggggllk.',
        '.........kggggggggggk.',
        '..kk..kkkkggggggggggk.',
        '.kggkkrrrccggggggccck.',
        'kgggggrrccccccccccck..',
        '.kggggggcccccccccck...',
        '..kggggggggeggggggk...',
        '...kkggggggggeggkk....',
        '.....kgggkkgggkk......',
        dinoRun ? '....kwwkk..kwwk.......' : '.....kwwk...kwwk......',
        dinoRun ? '....kkkk....kkkk......' : '.....kkkk...kkkk......',
      ],
      dinoPal
    );
    heroOffsetY = -12;
  }

  // Flowing golden cape when wearing Cape Feather
  if (opts.power === 'cape' && !opts.dead) {
    const flap = Math.sin(opts.animTime * (opts.capeFlying || opts.capeGlide ? 26 : 12)) * 4;
    ctx.fillStyle = '#5c2d00';
    ctx.beginPath();
    ctx.moveTo(-4, heroOffsetY - 22);
    ctx.lineTo(-16 - (opts.capeFlying ? 4 : 0), heroOffsetY - 12 + flap);
    ctx.lineTo(-12, heroOffsetY - 4 + flap * 0.6);
    ctx.lineTo(-2, heroOffsetY - 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = isStar ? starPal : '#ffd426';
    ctx.beginPath();
    ctx.moveTo(-4, heroOffsetY - 20);
    ctx.lineTo(-14 - (opts.capeFlying ? 4 : 0), heroOffsetY - 12 + flap);
    ctx.lineTo(-10, heroOffsetY - 6 + flap * 0.6);
    ctx.lineTo(-2, heroOffsetY - 12);
    ctx.closePath();
    ctx.fill();
  }

  const runFrame = Math.floor(opts.animTime * (Math.abs(opts.vx) > 105 ? 16 : 10)) % 3;
  const isBig = opts.power !== 'small' && !opts.crouching;

  if (opts.dead) {
    px(
      ctx,
      -8,
      -20,
      [
        '....kkkkkk......',
        '..kkrrrrrrkk....',
        '.krrrwrrrrrrk...',
        '..kmmsskwkskk...',
        '..kmmsssssssk...',
        '...kssmmmmkk....',
        '.krrkhhhhkkrrk..',
        'krrkkbbbbykkrrk.',
        'kss.kbbbbbbk.ssk',
        'kk..kbbkkbbk..kk',
        '...kmmk..kmmk...',
        '..kkkk....kkkk..',
      ],
      pal
    );
    ctx.restore();
    return;
  }

  if (isBig) {
    // Tall 16x28 Super / Fire / Cape Hero!
    const jumpPose = !opts.grounded;
    const legRow1 = jumpPose ? '..kbbbkk..kbbbkk' : runFrame === 1 ? '..kbbbkkkkbbbk..' : '..kbbbbkkbbbbk..';
    const legRow2 = jumpPose ? '.kmmmk......kmmk' : runFrame === 1 ? '.kmmmk....kmmk..' : '..kmmk....kmmk..';
    px(
      ctx,
      -8,
      heroOffsetY - 26,
      [
        '.....kkkkkk.....',
        '...kkrrrrrrkk...',
        '..krrrwwrrrrrk..',
        '..krrwwwwrrrrk..',
        '..kdddrrrrrddd..',
        '..kmmssskwksk...',
        '.kmmsssskwkssk..',
        '.kmmsssssssmmk..',
        '..ksssmmmmmmmk..',
        '...kssssssssk...',
        '..kkhhhbbhhhkk..',
        '.khhhhhbbhhhhhk.',
        'khhkhhhbbhhhkhhk',
        'ksskhbbbbbhhkssk',
        '.kk.kbybbbybk.k.',
        '....kbbbbbbbk...',
        '....kbbbnbbbk...',
        '...kbbbn.nbbbk..',
        '...kbbbk.kbbbk..',
        legRow1,
        legRow2,
        jumpPose ? 'kkkkk......kkkkk' : '..kkkk....kkkk..',
      ],
      pal
    );
  } else {
    // Compact expressive 16x18 Small or Crouching Hero
    const crouchShift = opts.crouching ? 4 : 0;
    const jumpPose = !opts.grounded;
    px(
      ctx,
      -8,
      heroOffsetY - 17 + crouchShift,
      [
        '.....kkkkkk.....',
        '...kkrrrrrrkk...',
        '..krrrwwrrrrrk..',
        '..kdddrrrrdddk..',
        '..kmmssskwksk...',
        '.kmmssssssmmk...',
        '..ksssmmmmmmk...',
        '...khhbbbbhhk...',
        '..khhbybbybhhk..',
        '..ksskbbbbkssk..',
        '...kkbbbbbbkk...',
        jumpPose ? '..kbbbkk..kbbk..' : runFrame === 1 ? '..kbbk....kbbk..' : '...kbbk..kbbk...',
        jumpPose ? '.kmmmk....kmmk..' : '..kmmk....kmmk..',
        jumpPose ? '.kkkk......kkk..' : '..kkkk....kkkk..',
      ],
      pal
    );
  }

  ctx.restore();
}

// =========================================================================
// ENEMIES & MEGA BOSS ("King Ignis")
// =========================================================================
export function drawEnemy(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number
): void {
  const cx = Math.round(e.x + e.w / 2);
  const by = Math.round(e.y + e.h);
  const walk = Math.floor(time * 7 + e.id) % 2;

  ctx.save();
  ctx.translate(cx, by);
  ctx.scale(e.facing, 1);

  if (e.kind === 'shroom') {
    if (e.squished) {
      rect(ctx, -8, -6, 16, 6, '#361c14');
      rect(ctx, -7, -5, 14, 4, '#a65432');
      rect(ctx, -4, -4, 3, 2, '#ffffff');
      rect(ctx, 2, -4, 3, 2, '#ffffff');
    } else {
      px(
        ctx,
        -8,
        -15,
        [
          '.....kkkkkk.....',
          '...kkbbbbbbkk...',
          '..kbbllbbllbbk..',
          '.kbbbbbbbbbbbbk.',
          'kbbkwwkbbkwwkbbk',
          'kbbkwkkbbkwkkbbk',
          'kbbbbbbbbbbbbbbk',
          '.kksssssssssskk.',
          '...kssssssssk...',
          walk ? '..kmmk....kmmk..' : '...kmmk..kmmk...',
          walk ? '..kkkk....kkkk..' : '...kkkk..kkkk...',
        ],
        { k: '#241410', b: '#c46431', l: '#eb9050', w: '#fffdf2', s: '#ffdfbf', m: '#592e1a' }
      );
    }
  } else if (e.kind === 'turtle_green' || e.kind === 'turtle_red' || e.kind === 'flyer') {
    const shellMain = e.kind === 'turtle_red' ? '#f03a3a' : '#2bc94a';
    const shellDark = e.kind === 'turtle_red' ? '#a61c22' : '#147a2b';
    const shellHi = e.kind === 'turtle_red' ? '#ff998a' : '#96f783';
    const tPal = {
      k: '#1c1218',
      s: shellMain,
      d: shellDark,
      l: shellHi,
      y: '#ffd94a',
      w: '#ffffff',
      c: '#ffeec2',
    };
    if (e.shell) {
      const spin = e.shellMoving ? Math.floor(time * 20) % 2 : 0;
      px(
        ctx,
        -8,
        -13,
        [
          '...kkkkkkkkkk...',
          '.kkssllssllsskk.',
          'ksssssllllsssssk',
          spin ? 'kddkssddddsskddk' : 'kdssskddddksssdk',
          'kddssssssssssddk',
          'kcckkccwwcckkcck',
          '.kcccccccccccck.',
          '..kkkkkkkkkkkk..',
        ],
        tPal
      );
    } else {
      // Optional wing for flyer!
      if (e.kind === 'flyer') {
        const wingUp = Math.sin(time * 16 + e.id) > 0;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-10, wingUp ? -24 : -18, 6, 8);
        ctx.fillStyle = '#b6dcff';
        ctx.fillRect(-9, wingUp ? -22 : -16, 4, 4);
      }
      px(
        ctx,
        -8,
        -22,
        [
          '.........kkkk...',
          '........kyyyyk..',
          '.......kyywkyyk.',
          '.......kyywkyyk.',
          '.......kyyyyyyk.',
          '...kkkk.kyykkk..',
          '.kkssllkkcyk....',
          'kssllssskcck....',
          'kssssssskcck....',
          'kddssssskcck....',
          '.kddccddkck.....',
          '..kccyycyk......',
          walk ? '..kyyk..kyyk....' : '...kyyk.kyyk....',
          walk ? '..kkkk..kkkk....' : '...kkkk.kkkk....',
        ],
        tPal
      );
    }
  } else if (e.kind === 'spiky') {
    px(
      ctx,
      -8,
      -15,
      [
        '..k..k...k..k...',
        '.kwkkwk.kwkkwk..',
        '.krrrrrkrrrrrk..',
        'krrrrrrrrrrrrrk.',
        'krrkwwkrrkwwkrrk',
        'krrkwkkrrkwkkrrk',
        '.kddddddddddddk.',
        walk ? '..kddk....kddk..' : '...kddk..kddk...',
        walk ? '..kkkk....kkkk..' : '...kkkk..kkkk...',
      ],
      { k: '#241016', r: '#ff364a', d: '#9c1428', w: '#fff5e0' }
    );
  } else if (e.kind === 'piranha') {
    const chomp = Math.floor(time * 7) % 2;
    px(
      ctx,
      -8,
      -22,
      [
        '...kk......kk...',
        '.kkrrkk..kkrrkk.',
        'krrwwrrkkrrwwrrk',
        'krrrrrrwwrrrrrrk',
        chomp ? '.kkwwwrrrrwwwkk.' : 'krrwwwwwwwwwwrrk',
        chomp ? '...krrrrrrrrk...' : '.kkrrwwrrwwrrkk.',
        '....kkggggkk....',
        '.....kggggk.....',
        '.kkk.kggggk.kkk.',
        'kgggk.kggk.kgggk',
        '.kggkkggggkkggk.',
        '..kkkkggggkkkk..',
      ],
      { k: '#1c1218', r: '#ff2b3f', w: '#fffcf2', g: '#2bc94a' }
    );
  } else if (e.kind === 'boo') {
    const shy = e.state === 'shy';
    const bob = Math.sin(time * 4 + e.id) * 2;
    ctx.globalAlpha = shy ? 0.72 : 0.94;
    px(
      ctx,
      -9,
      -17 + bob,
      [
        '....kkkkkkkk....',
        '..kkwwwwwwwwkk..',
        '.kwwllllllllwwk.',
        'kwwwwwwwwwwwwwwk',
        shy ? 'kwwwkwwkkwwkwwwk' : 'kwwwkkwwwwkkwwwk',
        shy ? 'kwwkkwwwwkkwwwwk' : 'kwwwkkwwwwkkwwwk',
        shy ? 'kwwppwwwwwwppwwk' : 'kwwwwwwwwwwwwwwk',
        'kwwwwwwwwwwwwwwk',
        shy ? 'kwwwwwwwwwwwwwwk' : 'kwwwkkrrrrkkwwwk',
        '.kwwwwwwwwwwwwk.',
        '..kwwkwwwkwwwk..',
        '...kk..kk..kk...',
      ],
      { k: '#2f294d', w: '#f7f8ff', l: '#dce3ff', p: '#ff96c0', r: '#d92949' }
    );
    ctx.globalAlpha = 1;
  } else if (e.kind === 'thwomp') {
    const angry = e.state === 'fall' || e.state === 'wait';
    px(
      ctx,
      -14,
      -28,
      [
        'k.k..k..k..k..k.k',
        '.kkkkkkkkkkkkkkk.',
        'ksslllllllllllssk',
        'kslbbbbbbbbbbblsk',
        'kslbbbkkkkkbbblsk',
        angry ? 'kslbkrkbbkrrkblsk' : 'kslbkwkbbkwwkblsk',
        angry ? 'kslbkrrbbkrrkblsk' : 'kslbkwkbbkwwkblsk',
        'kslbbbkkkkkbbblsk',
        'kslbbbbbbbbbbblsk',
        'kslbbkkwwkkbbblsk',
        'kslbbkwwwwkbbblsk',
        'kslbbbbbbbbbbblsk',
        'kssdddddddddddssk',
        '.kkkkkkkkkkkkkkk.',
        'k.k..k..k..k..k.k',
      ],
      { k: '#161724', s: '#7d8ba8', l: '#b4c2de', b: '#525f7a', d: '#363e52', w: '#ffffff', r: '#ff3636' },
      2
    );
  } else if (e.kind === 'lava_bubble') {
    const flicker = Math.floor(time * 16) % 2;
    ctx.fillStyle = '#ff3d00';
    ctx.beginPath();
    ctx.arc(0, -7, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = flicker ? '#ffae00' : '#ffe64d';
    ctx.beginPath();
    ctx.arc(0, -6, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b0f05';
    ctx.fillRect(-3, -9, 2, 3);
    ctx.fillRect(1, -9, 2, 3);
  } else if (e.kind === 'boss_ignis') {
    // Imposing 16-bit Boss Dragon: King Ignis!
    const flash = e.invulnTimer > 0 && Math.floor(e.invulnTimer * 20) % 2 === 0;
    const bounce = Math.sin(time * 5) * 2;
    const bPal = {
      k: '#1c1018',
      g: flash ? '#ffffff' : '#2fb344',
      d: flash ? '#ffde8a' : '#166e26',
      l: flash ? '#ffffff' : '#7ef26d',
      s: flash ? '#ff8f8f' : '#e03636',
      o: '#ff9900',
      y: '#ffd93d',
      c: '#fff0c2',
      w: '#ffffff',
      r: '#ff2638',
    };
    px(
      ctx,
      -20,
      -40 + bounce,
      [
        '.......yy..yy..yy...',
        '.......yyyyyyyyyy...',
        '....kk.kkkkk..kkkk..',
        '...kcckgglggkgglggk.',
        '...kggkggkwwkggkwwk.',
        '..kggglggggggggggggk',
        '..kgggogggggggssgggk',
        '..kgggoooooooorrggkk',
        '.kkssggggggwwwwggggk',
        'ksssdssgggggccccgggk',
        'kssssdssggggcccccck.',
        'kssssdssgggccccccgk.',
        'kddssdssgggcccccck..',
        '.kddddddgggcccccgk..',
        '..kkkkkgggggggddk...',
        '...kgggk..kgggk.....',
        '..kggggk..kggggk....',
        '..kwwkkk..kwwkkk....',
        '..kkkkk...kkkkkk....',
        '....................',
      ],
      bPal,
      2
    );
  }

  ctx.restore();
}
