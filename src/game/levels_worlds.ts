import { Biome, DoorLink, EnemySpawn, LevelData, LevelGoal, TileId, WarpPipeLink } from './types';

export function createLevelBuilder(width: number, height: number) {
  const tiles = new Uint8Array(width * height);
  const enemies: EnemySpawn[] = [];
  const platforms: LevelData['platforms'] = [];
  const doors: DoorLink[] = [];
  const pipes: WarpPipeLink[] = [];

  const set = (x: number, y: number, id: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    if (xi < 0 || xi >= width || yi < 0 || yi >= height) return;
    tiles[yi * width + xi] = id;
  };

  const get = (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    if (xi < 0 || xi >= width || yi < 0 || yi >= height) return 0;
    return tiles[yi * width + xi];
  };

  const fillRect = (x: number, y: number, w: number, h: number, id: number) => {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        set(x + dx, y + dy, id);
      }
    }
  };

  const ground = (x1: number, x2: number, topY: number, biome: Biome) => {
    const top =
      biome === 'underground'
        ? TileId.CaveGround
        : biome === 'ghost'
        ? TileId.GhostFloor
        : biome === 'castle' || biome === 'volcano'
        ? TileId.CastleBrick
        : biome === 'palace'
        ? TileId.Stone
        : biome === 'snow'
        ? TileId.IceTop
        : biome === 'sky'
        ? TileId.CloudTop
        : biome === 'star_road'
        ? TileId.StarRoadTile
        : biome === 'water'
        ? TileId.Stone
        : TileId.GrassTop;
    const body =
      biome === 'underground'
        ? TileId.CaveRock
        : biome === 'ghost'
        ? TileId.GhostWall
        : biome === 'castle' || biome === 'volcano'
        ? TileId.CastleBrick
        : biome === 'palace' || biome === 'water'
        ? TileId.Stone
        : biome === 'snow'
        ? TileId.IceBody
        : biome === 'sky'
        ? TileId.CloudTop
        : biome === 'star_road'
        ? TileId.StarRoadTile
        : TileId.Dirt;
    for (let x = x1; x <= x2; x++) {
      set(x, topY, top);
      for (let y = topY + 1; y < height; y++) {
        set(x, y, body);
      }
    }
  };

  const pipe = (x: number, topY: number, bottomY: number, piranha = false, warp = false) => {
    set(x, topY, warp ? TileId.WarpPipeTopL : TileId.PipeTopL);
    set(x + 1, topY, warp ? TileId.WarpPipeTopR : TileId.PipeTopR);
    for (let y = topY + 1; y <= bottomY; y++) {
      set(x, y, TileId.PipeBodyL);
      set(x + 1, y, TileId.PipeBodyR);
    }
    if (piranha) {
      enemies.push({ kind: 'piranha', x: x + 0.5, y: topY - 1 });
    }
  };

  const coinArc = (x1: number, x2: number, baseY: number, peakH = 2) => {
    const span = Math.max(1, x2 - x1);
    for (let x = x1; x <= x2; x++) {
      const t = (x - x1) / span;
      const y = Math.round(baseY - Math.sin(t * Math.PI) * peakH);
      set(x, y, TileId.CoinTile);
    }
  };

  const coinRow = (x1: number, x2: number, y: number) => {
    for (let x = x1; x <= x2; x++) set(x, y, TileId.CoinTile);
  };

  const blueCoinRow = (x1: number, x2: number, y: number) => {
    for (let x = x1; x <= x2; x++) set(x, y, TileId.BlueCoinTile);
  };

  const stair = (x: number, baseY: number, h: number, dir: 1 | -1, id = TileId.Stone) => {
    for (let i = 0; i < h; i++) {
      for (let j = 0; j <= i; j++) {
        set(x + i * dir, baseY - j, id);
      }
    }
  };

  const lavaPit = (x1: number, x2: number, surfaceY: number) => {
    for (let x = x1; x <= x2; x++) {
      set(x, surfaceY, TileId.LavaTop);
      for (let y = surfaceY + 1; y < height; y++) {
        set(x, y, TileId.LavaBody);
      }
    }
  };

  const decor = (x: number, y: number, id: number) => {
    if (get(x, y) === TileId.Empty) set(x, y, id);
  };

  return {
    tiles,
    enemies,
    platforms,
    doors,
    pipes,
    set,
    get,
    fillRect,
    ground,
    pipe,
    coinArc,
    coinRow,
    blueCoinRow,
    stair,
    lavaPit,
    decor,
    addEnemy: (e: EnemySpawn) => enemies.push(e),
    addPlatform: (p: LevelData['platforms'][number]) => platforms.push(p),
    addDoor: (d: DoorLink) => doors.push(d),
    addPipe: (p: WarpPipeLink) => pipes.push(p),
  };
}

// Helper: generic Switch Palace builder for P-2 (yellow), P-3 (blue), P-4 (red)
function buildSwitchPalace(
  id: string,
  worldId: 2 | 3 | 4,
  code: string,
  name: string,
  color: 'yellow' | 'blue' | 'red'
): LevelData {
  const W = 72;
  const H = 17;
  const b = createLevelBuilder(W, H);

  b.ground(0, 22, 14, 'palace');
  b.ground(26, 48, 14, 'palace');
  b.ground(51, W - 1, 14, 'palace');

  [5, 11, 17, 32, 42, 58].forEach((x) => {
    b.set(x, 6, TileId.CastleBanner);
    b.set(x, 5, TileId.Stone);
  });

  b.set(8, 10, TileId.QuestionPower);
  b.coinRow(10, 19, 12);
  b.coinRow(10, 19, 10);
  b.coinRow(10, 19, 8);
  b.fillRect(10, 11, 9, 1, TileId.Platform);
  b.set(14, 6, TileId.DragonCoinTile);
  b.set(18, 6, TileId.DragonCoinTile);

  // Bonus P-Switch coin fiesta inside the palace!
  b.set(28, 13, TileId.PSwitch);
  b.fillRect(30, 10, 12, 1, TileId.Brick);
  b.blueCoinRow(30, 41, 8);
  b.set(35, 6, TileId.DragonCoinTile);
  b.set(40, 6, TileId.DragonCoinTile);
  b.set(44, 10, TileId.QuestionOneUp);
  b.addPlatform({ x: 22.5, y: 12, w: 3, endX: 24.5, endY: 10, speed: 1.6 });

  // Switch pedestal
  const pedId =
    color === 'yellow'
      ? TileId.SwitchPedestalYellow
      : color === 'blue'
      ? TileId.SwitchPedestalBlue
      : TileId.SwitchPedestalRed;
  b.set(57, 13, pedId);
  b.coinArc(53, 61, 9, 3);
  b.set(57, 6, TileId.DragonCoinTile);

  const label = color === 'yellow' ? 'amarelo' : color === 'blue' ? 'azul' : 'vermelho';
  return {
    id,
    worldId,
    code,
    name,
    biome: 'palace',
    music: 'palace',
    width: W,
    height: H,
    timeLimit: 180,
    spawnX: 3,
    spawnY: 12,
    tiles: b.tiles,
    enemies: b.enemies,
    platforms: b.platforms,
    doors: b.doors,
    pipes: b.pipes,
    hasSwitch: { x: 57, y: 13, color },
    goal: { x: 66, topY: 7, bottomY: 13 },
    hint: `Pule no botão ${label} ! para solidificar os blocos ${label}s em todos os 4 mundos!`,
  };
}

// =========================================================================
// WORLD 2: PLANÍCIE DONUT & LAGOA
// =========================================================================
function buildStage2_1(): LevelData {
  const W = 148;
  const H = 17;
  const b = createLevelBuilder(W, H);

  b.ground(0, 36, 14, 'plains');
  b.ground(40, 74, 14, 'plains');
  b.ground(78, 114, 13, 'plains');
  b.ground(118, W - 1, 14, 'plains');

  [5, 16, 28, 48, 63, 86, 102, 126].forEach((x) => b.decor(x, 13, TileId.BushDecor));
  [9, 22, 44, 58, 92, 108, 122].forEach((x) => b.decor(x, 13, TileId.FlowerDecor));

  b.set(8, 10, TileId.QuestionEgg);
  b.set(11, 10, TileId.QuestionPower);
  b.set(12, 10, TileId.NoteBlock);
  b.set(13, 10, TileId.NoteBlock);
  b.coinArc(10, 16, 7, 2);
  b.set(13, 5, TileId.DragonCoinTile); // #1

  b.addEnemy({ kind: 'turtle_green', x: 18, y: 12 });
  b.addEnemy({ kind: 'shroom', x: 24, y: 13 });
  b.set(29, 12, TileId.BillBlaster);
  b.set(29, 13, TileId.Stone);

  // Bonus enterable Warp Pipe to underground sky-vault (far right isolated? No, above!)
  b.pipe(33, 11, 13, false, true);
  b.fillRect(31, 2, 12, 1, TileId.CloudTop);
  b.fillRect(31, 6, 12, 1, TileId.CloudTop);
  b.coinRow(32, 41, 5);
  b.set(37, 4, TileId.DragonCoinTile); // #2
  b.pipe(41, 4, 5, false, true);
  b.addPipe({ x: 33, y: 11, targetX: 33.5, targetY: 4, dir: 'down', label: 'BÔNUS' });
  b.addPipe({ x: 41, y: 4, targetX: 43, targetY: 12, dir: 'down', label: 'SAIR' });

  // Gap with Donut Lifts!
  b.set(37, 13, TileId.DonutLift);
  b.set(38, 13, TileId.DonutLift);
  b.set(39, 13, TileId.DonutLift);
  b.coinArc(36, 40, 10, 2);

  // P-Switch + Secret Key!
  b.set(47, 13, TileId.PSwitch);
  b.blueCoinRow(49, 56, 11);
  b.fillRect(49, 9, 8, 1, TileId.Brick);
  b.addEnemy({ kind: 'turtle_red', x: 54, y: 12 });
  b.set(59, 10, TileId.NoteBlock);
  b.set(60, 10, TileId.NoteBlock);

  // Secret upper deck with Yellow Switch Blocks + Key & Keyhole Secret Exit to P-2!
  b.set(64, 13, TileId.Spring);
  b.fillRect(62, 5, 16, 1, TileId.CloudTop);
  b.set(65, 4, TileId.KeyTile);
  b.set(69, 4, TileId.DragonCoinTile); // #3
  b.set(74, 4, TileId.Keyhole);
  b.set(74, 3, TileId.CastleBanner);
  const secretGoal: LevelGoal = { x: 74, topY: 1, bottomY: 4, secret: true };

  // Lower main road
  b.set(71, 13, TileId.Checkpoint);
  b.addEnemy({ kind: 'flyer', x: 82, y: 9 });
  b.set(84, 9, TileId.GreenSwitchBlock);
  b.set(85, 9, TileId.GreenSwitchBlock);
  b.set(88, 9, TileId.QuestionPower);
  b.set(91, 6, TileId.DragonCoinTile); // #4
  b.set(95, 11, TileId.BillBlaster);
  b.set(95, 12, TileId.Stone);
  b.addEnemy({ kind: 'spiky', x: 103, y: 12 });
  b.set(107, 9, TileId.QuestionStar);
  b.set(112, 7, TileId.DragonCoinTile); // #5

  b.addPlatform({ x: 114.5, y: 12, w: 3, endX: 116.5, endY: 12, speed: 1.6 });
  b.stair(124, 13, 4, 1, TileId.Stone);
  b.set(137, 13, TileId.GoalPostBase);
  b.set(141, 13, TileId.GoalPostBase);

  return {
    id: '2-1',
    worldId: 2,
    code: '2-1',
    name: 'Prado Donut',
    biome: 'plains',
    music: 'plains',
    width: W,
    height: H,
    timeLimit: 320,
    spawnX: 3,
    spawnY: 12,
    tiles: b.tiles,
    enemies: b.enemies,
    platforms: b.platforms,
    doors: b.doors,
    pipes: b.pipes,
    goal: { x: 139, topY: 7, bottomY: 13 },
    secretGoal,
    hint: 'Desça no cano dourado (↓) ou suba pela mola em x=64 para a Saída Secreta!',
  };
}

function buildStage2_2(): LevelData {
  const W = 136;
  const H = 17;
  const b = createLevelBuilder(W, H);

  // Water surface top line
  for (let x = 0; x < W; x++) b.set(x, 1, TileId.WaterSurface);

  // Sandy lagoon floor with sunken arches
  b.ground(0, 124, 14, 'water');
  b.ground(122, W - 1, 12, 'plains');

  // Coral decorations
  [6, 15, 24, 38, 49, 63, 74, 88, 97, 112].forEach((x) => b.decor(x, 13, TileId.CoralDecor));

  b.set(9, 10, TileId.QuestionPower);
  b.set(12, 10, TileId.QuestionCoin);
  b.coinArc(16, 26, 9, 3);
  b.addEnemy({ kind: 'cheep', x: 22, y: 8 });
  b.addEnemy({ kind: 'cheep', x: 32, y: 6 });
  b.set(28, 5, TileId.DragonCoinTile); // #1

  // Reef pillars
  b.fillRect(36, 9, 4, 5, TileId.Stone);
  b.fillRect(46, 3, 4, 6, TileId.Stone);
  b.addEnemy({ kind: 'cheep', x: 42, y: 11 });
  b.set(48, 11, TileId.DragonCoinTile); // #2
  b.coinRow(44, 54, 12);

  b.set(58, 9, TileId.QuestionStar);
  b.addEnemy({ kind: 'cheep', x: 64, y: 7 });
  b.addEnemy({ kind: 'cheep', x: 70, y: 10 });
  b.set(66, 13, TileId.Checkpoint);

  // Sunken treasure hall with Blue Coins & P-Switch
  b.set(74, 13, TileId.PSwitch);
  b.blueCoinRow(76, 86, 6);
  b.set(81, 4, TileId.DragonCoinTile); // #3
  b.fillRect(79, 10, 6, 4, TileId.Stone);
  b.addEnemy({ kind: 'cheep', x: 88, y: 9 });
  b.addEnemy({ kind: 'cheep', x: 96, y: 6 });
  b.set(93, 9, TileId.QuestionPower);
  b.set(98, 5, TileId.DragonCoinTile); // #4

  // Final trench
  b.fillRect(104, 4, 3, 5, TileId.Stone);
  b.fillRect(110, 10, 3, 4, TileId.Stone);
  b.addEnemy({ kind: 'cheep', x: 108, y: 7 });
  b.set(114, 7, TileId.DragonCoinTile); // #5
  b.set(117, 6, TileId.QuestionOneUp);

  // Exit shore!
  b.set(126, 11, TileId.GoalPostBase);
  b.set(130, 11, TileId.GoalPostBase);

  return {
    id: '2-2',
    worldId: 2,
    code: '2-2',
    name: 'Lagoa Cristal',
    biome: 'water',
    music: 'water',
    width: W,
    height: H,
    timeLimit: 320,
    spawnX: 3,
    spawnY: 11,
    tiles: b.tiles,
    enemies: b.enemies,
    platforms: b.platforms,
    doors: b.doors,
    pipes: b.pipes,
    goal: { x: 128, topY: 5, bottomY: 11 },
    hint: 'Fase subaquática! Aperte Pulo várias vezes para nadar e desviar dos peixes!',
  };
}

function buildStage2_3(): LevelData {
  const W = 138;
  const H = 17;
  const b = createLevelBuilder(W, H);

  b.fillRect(0, 0, W, 2, TileId.GhostWall);
  for (let x = 5; x < W - 4; x += 9) {
    b.set(x, 5, TileId.WindowDecor);
    b.set(x + 4, 11, TileId.TorchDecor);
  }

  // Room 1 (x: 0..44)
  b.ground(0, 44, 14, 'ghost');
  b.fillRect(43, 2, 2, 12, TileId.GhostWall);
  b.set(7, 10, TileId.QuestionPower);
  b.addEnemy({ kind: 'boo', x: 18, y: 9 });
  b.addEnemy({ kind: 'dry_bones', x: 24, y: 12 });
  b.set(20, 7, TileId.DragonCoinTile); // #1
  b.set(34, 13, TileId.Door);
  b.addDoor({ x: 34, y: 13, targetX: 50, targetY: 12, label: 'SALA 2' });
  b.fillRect(26, 10, 6, 1, TileId.Platform);
  b.coinRow(26, 31, 9);

  // Room 2 (x: 46..92) — has upper loft with Door to Finale
  b.ground(46, 92, 14, 'ghost');
  b.fillRect(45, 2, 2, 12, TileId.GhostWall);
  b.fillRect(91, 2, 2, 12, TileId.GhostWall);
  b.set(50, 13, TileId.Door);
  b.addDoor({ x: 50, y: 13, targetX: 34, targetY: 12, label: 'VOLTAR' });
  b.addEnemy({ kind: 'boo', x: 59, y: 8 });
  b.addEnemy({ kind: 'dry_bones', x: 66, y: 12 });
  b.addEnemy({ kind: 'boo', x: 75, y: 6 });
  b.set(62, 13, TileId.Spring);
  b.fillRect(58, 9, 26, 1, TileId.GhostFloor);
  b.set(70, 6, TileId.DragonCoinTile); // #2
  b.set(76, 8, TileId.PSwitch);
  b.blueCoinRow(60, 68, 7);
  b.set(64, 5, TileId.DragonCoinTile); // #3
  b.set(82, 8, TileId.Door);
  b.addDoor({ x: 82, y: 8, targetX: 98, targetY: 12, label: 'SAÍDA' });
  b.set(86, 13, TileId.QuestionPower);

  // Room 3 (x: 94..137) — final stretch & goal!
  b.ground(94, W - 1, 14, 'ghost');
  b.fillRect(93, 2, 2, 12, TileId.GhostWall);
  b.set(98, 13, TileId.Door);
  b.addDoor({ x: 98, y: 13, targetX: 82, targetY: 7, label: 'VOLTAR' });
  b.set(104, 13, TileId.Checkpoint);
  b.addEnemy({ kind: 'dry_bones', x: 112, y: 12 });
  b.addEnemy({ kind: 'boo', x: 118, y: 8 });
  b.set(110, 8, TileId.DragonCoinTile); // #4
  b.set(118, 6, TileId.DragonCoinTile); // #5
  b.set(114, 10, TileId.QuestionOneUp);
  b.set(126, 13, TileId.GoalPostBase);
  b.set(130, 13, TileId.GoalPostBase);

  return {
    id: '2-3',
    worldId: 2,
    code: '2-3',
    name: 'Mansão Donut',
    biome: 'ghost',
    music: 'ghost',
    width: W,
    height: H,
    timeLimit: 340,
    spawnX: 3,
    spawnY: 12,
    tiles: b.tiles,
    enemies: b.enemies,
    platforms: b.platforms,
    doors: b.doors,
    pipes: b.pipes,
    goal: { x: 128, topY: 7, bottomY: 13 },
    hint: 'Aperte ↑ (W) diante das portas para atravessar as salas! Dry Bones se remonta sozinho.',
  };
}

function buildStage2_4(): LevelData {
  const W = 144;
  const H = 17;
  const b = createLevelBuilder(W, H);

  b.ground(0, 18, 13, 'sky');
  b.ground(122, W - 1, 13, 'sky');

  b.set(7, 9, TileId.QuestionEgg);
  b.set(11, 9, TileId.QuestionPower);
  b.set(14, 9, TileId.NoteBlock);
  b.set(15, 9, TileId.NoteBlock);

  // High sky bridges with Donut Lifts & Bill Blasters!
  b.fillRect(21, 12, 8, 1, TileId.BossBridge);
  b.addEnemy({ kind: 'flyer', x: 25, y: 8 });
  b.set(25, 6, TileId.DragonCoinTile); // #1

  b.fillRect(32, 11, 4, 1, TileId.DonutLift);
  b.fillRect(39, 10, 8, 1, TileId.CloudTop);
  b.set(42, 9, TileId.BillBlaster);
  b.set(42, 10, TileId.Stone);
  b.coinArc(31, 40, 8, 2);

  b.addPlatform({ x: 49, y: 11, w: 3, endX: 55, endY: 9, speed: 1.5 });
  b.set(52, 6, TileId.DragonCoinTile); // #2
  b.fillRect(58, 11, 9, 1, TileId.BossBridge);
  b.set(62, 10, TileId.Checkpoint);
  b.set(65, 7, TileId.QuestionPower);

  b.fillRect(70, 12, 3, 1, TileId.DonutLift);
  b.fillRect(76, 11, 3, 1, TileId.DonutLift);
  b.fillRect(82, 10, 10, 1, TileId.CloudTop);
  b.set(85, 6, TileId.YellowSwitchBlock);
  b.set(86, 6, TileId.YellowSwitchBlock);
  b.set(87, 4, TileId.DragonCoinTile); // #3
  b.addEnemy({ kind: 'turtle_red', x: 88, y: 8 });
  b.set(90, 8, TileId.NoteBlock);

  b.fillRect(96, 8, 5, 1, TileId.CloudTop);
  b.set(98, 5, TileId.QuestionStar);
  b.set(100, 5, TileId.DragonCoinTile); // #4
  b.addPlatform({ x: 103, y: 11, w: 3, endX: 110, endY: 10, speed: 1.8 });
  b.set(106, 7, TileId.DragonCoinTile); // #5
  b.fillRect(113, 12, 6, 1, TileId.BossBridge);
  b.set(115, 11, TileId.BillBlaster);
  b.set(115, 12, TileId.Stone);
  b.set(117, 8, TileId.QuestionOneUp);

  b.set(130, 12, TileId.GoalPostBase);
  b.set(134, 12, TileId.GoalPostBase);

  return {
    id: '2-4',
    worldId: 2,
    code: '2-4',
    name: 'Ponte Celeste',
    biome: 'sky',
    music: 'sky',
    width: W,
    height: H,
    timeLimit: 320,
    spawnX: 3,
    spawnY: 11,
    tiles: b.tiles,
    enemies: b.enemies,
    platforms: b.platforms,
    doors: b.doors,
    pipes: b.pipes,
    goal: { x: 132, topY: 6, bottomY: 12 },
    hint: 'Plataformas de donut caem após 1 segundo — não pare de se mexer!',
  };
}

function buildStage2_5(): LevelData {
  const W = 134;
  const H = 17;
  const b = createLevelBuilder(W, H);

  b.fillRect(0, 0, W, 2, TileId.CastleBrick);
  for (let x = 6; x < W - 4; x += 8) {
    b.set(x, 5, TileId.CastleBanner);
    b.set(x + 4, 10, TileId.TorchDecor);
  }

  b.ground(0, 44, 13, 'castle');
  b.set(7, 9, TileId.QuestionPower);
  b.addEnemy({ kind: 'dry_bones', x: 16, y: 11 });
  b.addEnemy({ kind: 'thwomp', x: 24, y: 3.5 });
  b.set(25, 8, TileId.DragonCoinTile); // #1
  b.addEnemy({ kind: 'dry_bones', x: 34, y: 11 });
  b.set(39, 9, TileId.QuestionPower);

  b.lavaPit(45, 76, 14);
  b.fillRect(46, 12, 6, 1, TileId.BossBridge);
  b.set(53, 12, TileId.DonutLift);
  b.set(54, 12, TileId.DonutLift);
  b.addEnemy({ kind: 'lava_bubble', x: 56, y: 14 });
  b.fillRect(58, 11, 7, 1, TileId.BossBridge);
  b.set(61, 7, TileId.DragonCoinTile); // #2
  b.addPlatform({ x: 66, y: 11, w: 3, endX: 73, endY: 11, speed: 1.5 });
  b.set(69, 7, TileId.DragonCoinTile); // #3

  b.ground(77, 96, 13, 'castle');
  b.set(82, 12, TileId.Checkpoint);
  b.set(86, 9, TileId.QuestionPower);
  b.set(88, 9, TileId.QuestionOneUp);
  b.set(90, 9, TileId.QuestionEgg);
  b.set(88, 5, TileId.DragonCoinTile); // #4
  b.set(93, 9, TileId.DragonCoinTile); // #5

  // Boss Arena: Mago Ignis (teleports & throws magic fire!)
  b.lavaPit(97, W - 1, 14);
  b.fillRect(97, 13, 2, 4, TileId.CastleBrick);
  b.fillRect(99, 13, 29, 1, TileId.BossBridge);
  b.fillRect(128, 13, 6, 4, TileId.CastleBrick);
  b.fillRect(129, 2, 5, 11, TileId.CastleBrick);
  b.fillRect(103, 9, 5, 1, TileId.Platform);
  b.fillRect(118, 9, 5, 1, TileId.Platform);

  b.addEnemy({ kind: 'boss_mago', x: 118, y: 9.5, dir: -1 });

  return {
    id: '2-5',
    worldId: 2,
    code: '2-5',
    name: 'Castelo do Mago',
    biome: 'castle',
    music: 'castle',
    width: W,
    height: H,
    timeLimit: 360,
    spawnX: 3,
    spawnY: 11,
    tiles: b.tiles,
    enemies: b.enemies,
    platforms: b.platforms,
    doors: b.doors,
    pipes: b.pipes,
    hasBoss: true,
    bossArenaMinX: 100,
    bossArenaMaxX: 126,
    bossBridgeY: 13,
    hint: 'Chefe: Mago Sombras! Ele flutua e dispara magia — vença-o para abrir o Mundo 3!',
  };
}

// =========================================================================
// WORLD 3: CÚPULA CELESTE & NEVE
// =========================================================================
function buildStage3_1(): LevelData {
  const W = 140;
  const H = 17;
  const b = createLevelBuilder(W, H);

  b.ground(0, 38, 14, 'snow');
  b.ground(42, 76, 13, 'snow');
  b.ground(80, 112, 14, 'snow');
  b.ground(116, W - 1, 13, 'snow');

  [5, 14, 27, 48, 63, 86, 102, 124].forEach((x) => b.decor(x, 13, TileId.SnowDecor));
  b.set(8, 10, TileId.QuestionEgg);
  b.set(12, 10, TileId.QuestionPower);
  b.coinArc(14, 22, 10, 2);
  b.addEnemy({ kind: 'turtle_green', x: 20, y: 12 });
  b.addEnemy({ kind: 'spiky', x: 29, y: 12 });
  b.set(25, 7, TileId.DragonCoinTile); // #1

  b.fillRect(34, 10, 4, 1, TileId.NoteBlock);
  b.set(40, 8, TileId.DragonCoinTile); // #2
  b.coinArc(38, 42, 10, 3);

  b.set(46, 9, TileId.QuestionPower);
  b.addEnemy({ kind: 'flyer', x: 54, y: 8 });
  b.set(57, 11, TileId.BillBlaster);
  b.set(57, 12, TileId.IceBody);
  b.set(62, 6, TileId.DragonCoinTile); // #3
  b.set(68, 12, TileId.Checkpoint);

  b.fillRect(77, 12, 3, 1, TileId.DonutLift);
  b.addEnemy({ kind: 'turtle_red', x: 86, y: 12 });
  b.set(88, 10, TileId.PSwitch);
  b.blueCoinRow(90, 98, 9);
  b.set(94, 6, TileId.DragonCoinTile); // #4
  b.set(100, 9, TileId.QuestionStar);

  b.addPlatform({ x: 112.5, y: 12, w: 3, endX: 114.5, endY: 11, speed: 1.7 });
  b.set(119, 8, TileId.DragonCoinTile); // #5
  b.set(122, 9, TileId.QuestionOneUp);
  b.set(129, 12, TileId.GoalPostBase);
  b.set(133, 12, TileId.GoalPostBase);

  return {
    id: '3-1',
    worldId: 3,
    code: '3-1',
    name: 'Encosta Nevada',
    biome: 'snow',
    music: 'snow',
    width: W,
    height: H,
    timeLimit: 320,
    spawnX: 3,
    spawnY: 12,
    tiles: b.tiles,
    enemies: b.enemies,
    platforms: b.platforms,
    doors: b.doors,
    pipes: b.pipes,
    goal: { x: 131, topY: 6, bottomY: 12 },
    hint: 'Piso de gelo escorrega! Antecipe suas freadas e saltos.',
  };
}

function buildStage3_2(): LevelData {
  const W = 142;
  const H = 17;
  const b = createLevelBuilder(W, H);

  b.fillRect(0, 0, W, 2, TileId.IceBody);
  b.ground(0, 36, 14, 'snow');
  b.ground(40, 72, 13, 'snow');
  b.ground(76, 108, 14, 'snow');
  b.ground(112, W - 1, 13, 'snow');

  b.set(8, 10, TileId.QuestionPower);
  b.addEnemy({ kind: 'spiky', x: 16, y: 12 });
  b.addEnemy({ kind: 'dry_bones', x: 24, y: 12 });
  b.set(22, 7, TileId.DragonCoinTile); // #1

  b.pipe(30, 11, 13, true);
  b.addPlatform({ x: 36.5, y: 13, w: 3, endX: 38.5, endY: 8, speed: 1.5 });
  b.set(38, 5, TileId.DragonCoinTile); // #2

  // P-Switch + Blue Coin canyon leading to Secret Exit (unlocks P-3 Blue Palace!)
  b.set(48, 12, TileId.PSwitch);
  b.blueCoinRow(50, 62, 10);
  b.fillRect(50, 8, 12, 1, TileId.Brick);
  b.set(58, 12, TileId.Spring);
  b.fillRect(57, 4, 15, 1, TileId.CloudTop);
  b.set(61, 3, TileId.KeyTile);
  b.set(65, 3, TileId.DragonCoinTile); // #3
  b.set(69, 3, TileId.Keyhole);
  const secretGoal: LevelGoal = { x: 69, topY: 1, bottomY: 3, secret: true };

  b.set(68, 12, TileId.Checkpoint);
  b.fillRect(73, 12, 3, 1, TileId.DonutLift);
  b.addEnemy({ kind: 'turtle_red', x: 84, y: 12 });
  b.set(88, 11, TileId.BillBlaster);
  b.set(88, 12, TileId.IceBody);
  b.set(92, 6, TileId.DragonCoinTile); // #4
  b.set(96, 9, TileId.QuestionPower);
  b.set(102, 9, TileId.QuestionStar);

  b.addPlatform({ x: 108.5, y: 13, w: 3, endX: 110.5, endY: 9, speed: 1.7 });
  b.set(118, 7, TileId.DragonCoinTile); // #5
  b.set(121, 9, TileId.QuestionOneUp);
  b.set(130, 12, TileId.GoalPostBase);
  b.set(134, 12, TileId.GoalPostBase);

  return {
    id: '3-2',
    worldId: 3,
    code: '3-2',
    name: 'Caverna Glacial',
    biome: 'snow',
    music: 'snow',
    width: W,
    height: H,
    timeLimit: 320,
    spawnX: 3,
    spawnY: 12,
    tiles: b.tiles,
    enemies: b.enemies,
    platforms: b.platforms,
    doors: b.doors,
    pipes: b.pipes,
    goal: { x: 132, topY: 6, bottomY: 12 },
    secretGoal,
    hint: 'Segredo: use a mola em x=58 para pegar a Chave e abrir o Palácio Azul!',
  };
}

function buildStage3_3(): LevelData {
  const W = 146;
  const H = 17;
  const b = createLevelBuilder(W, H);

  b.ground(0, 16, 13, 'sky');
  b.ground(124, W - 1, 13, 'sky');

  b.set(6, 9, TileId.QuestionEgg);
  b.set(10, 9, TileId.QuestionPower);

  // Rhythmic Note Block skyway!
  [19, 25, 31, 37].forEach((x, idx) => {
    b.fillRect(x, 12 - (idx % 2) * 2, 3, 1, TileId.NoteBlock);
  });
  b.coinArc(19, 39, 8, 3);
  b.set(29, 5, TileId.DragonCoinTile); // #1
  b.addEnemy({ kind: 'flyer', x: 34, y: 7 });

  b.fillRect(43, 11, 10, 1, TileId.CloudTop);
  b.set(47, 10, TileId.BillBlaster);
  b.set(47, 11, TileId.Stone);
  b.set(50, 7, TileId.DragonCoinTile); // #2

  b.fillRect(56, 12, 3, 1, TileId.DonutLift);
  b.fillRect(62, 11, 9, 1, TileId.CloudTop);
  b.set(66, 10, TileId.Checkpoint);
  b.set(69, 7, TileId.QuestionPower);

  b.addPlatform({ x: 74, y: 12, w: 3, endX: 81, endY: 8, speed: 1.7 });
  b.set(78, 5, TileId.DragonCoinTile); // #3
  b.fillRect(84, 10, 8, 1, TileId.NoteBlock);
  b.addEnemy({ kind: 'flyer', x: 88, y: 6 });
  b.set(96, 9, TileId.BlueSwitchBlock);
  b.set(97, 9, TileId.BlueSwitchBlock);
  b.set(98, 6, TileId.DragonCoinTile); // #4
  b.set(102, 10, TileId.BillBlaster);
  b.set(102, 11, TileId.Stone);
  b.fillRect(101, 11, 8, 1, TileId.BossBridge);
  b.set(112, 9, TileId.QuestionStar);
  b.fillRect(112, 11, 8, 1, TileId.CloudTop);
  b.set(116, 7, TileId.DragonCoinTile); // #5

  b.set(132, 12, TileId.GoalPostBase);
  b.set(136, 12, TileId.GoalPostBase);

  return {
    id: '3-3',
    worldId: 3,
    code: '3-3',
    name: 'Estratosfera',
    biome: 'sky',
    music: 'sky',
    width: W,
    height: H,
    timeLimit: 320,
    spawnX: 3,
    spawnY: 11,
    tiles: b.tiles,
    enemies: b.enemies,
    platforms: b.platforms,
    doors: b.doors,
    pipes: b.pipes,
    goal: { x: 134, topY: 6, bottomY: 12 },
    hint: 'Segure Pulo nos Blocos Musicais para voar ainda mais alto entre as nuvens!',
  };
}

function buildStage3_4(): LevelData {
  const W = 134;
  const H = 17;
  const b = createLevelBuilder(W, H);

  b.fillRect(0, 0, W, 2, TileId.CastleBrick);
  for (let x = 6; x < W - 4; x += 8) {
    b.set(x, 5, TileId.CastleBanner);
    b.set(x + 4, 10, TileId.TorchDecor);
  }

  b.ground(0, 44, 13, 'snow');
  b.set(7, 9, TileId.QuestionPower);
  b.addEnemy({ kind: 'spiky', x: 16, y: 11 });
  b.addEnemy({ kind: 'thwomp', x: 24, y: 3.5 });
  b.set(25, 8, TileId.DragonCoinTile); // #1
  b.set(32, 11, TileId.BillBlaster);
  b.set(32, 12, TileId.IceBody);
  b.set(39, 9, TileId.QuestionPower);

  b.lavaPit(45, 76, 14);
  b.fillRect(46, 12, 6, 1, TileId.BossBridge);
  b.fillRect(54, 11, 3, 1, TileId.DonutLift);
  b.fillRect(59, 11, 6, 1, TileId.BossBridge);
  b.set(62, 7, TileId.DragonCoinTile); // #2
  b.addPlatform({ x: 67, y: 11, w: 3, endX: 73, endY: 10, speed: 1.7 });
  b.set(70, 6, TileId.DragonCoinTile); // #3

  b.ground(77, 96, 13, 'snow');
  b.set(82, 12, TileId.Checkpoint);
  b.set(86, 9, TileId.QuestionPower);
  b.set(88, 9, TileId.QuestionOneUp);
  b.set(90, 9, TileId.QuestionEgg);
  b.set(88, 5, TileId.DragonCoinTile); // #4
  b.set(93, 9, TileId.DragonCoinTile); // #5

  b.lavaPit(97, W - 1, 14);
  b.fillRect(97, 13, 2, 4, TileId.IceBody);
  b.fillRect(99, 13, 29, 1, TileId.BossBridge);
  b.fillRect(128, 13, 6, 4, TileId.IceBody);
  b.fillRect(129, 2, 5, 11, TileId.IceBody);
  b.fillRect(103, 9, 4, 1, TileId.Platform);
  b.fillRect(119, 9, 4, 1, TileId.Platform);

  b.addEnemy({ kind: 'boss_gelo', x: 118, y: 9.5, dir: -1 });

  return {
    id: '3-4',
    worldId: 3,
    code: '3-4',
    name: 'Cidadela Glacial',
    biome: 'castle',
    music: 'castle',
    width: W,
    height: H,
    timeLimit: 360,
    spawnX: 3,
    spawnY: 11,
    tiles: b.tiles,
    enemies: b.enemies,
    platforms: b.platforms,
    doors: b.doors,
    pipes: b.pipes,
    hasBoss: true,
    bossArenaMinX: 100,
    bossArenaMaxX: 126,
    bossBridgeY: 13,
    hint: 'Chefe: Rei Gelado! Salte na coroa dele 6 vezes para abrir o Mundo 4!',
  };
}

// =========================================================================
// WORLD 4: VALE SOMBRIO & ESTRADA ESTRELA
// =========================================================================
function buildStage4_1(): LevelData {
  const W = 144;
  const H = 17;
  const b = createLevelBuilder(W, H);

  b.ground(0, 18, 13, 'volcano');
  b.lavaPit(19, 121, 14);
  b.ground(122, W - 1, 13, 'volcano');

  b.set(8, 9, TileId.QuestionEgg);
  b.set(12, 9, TileId.QuestionPower);

  b.fillRect(20, 12, 5, 1, TileId.DonutLift);
  b.addEnemy({ kind: 'lava_bubble', x: 26, y: 14 });
  b.fillRect(29, 11, 7, 1, TileId.BossBridge);
  b.set(32, 10, TileId.BillBlaster);
  b.set(32, 11, TileId.Stone);
  b.set(34, 6, TileId.DragonCoinTile); // #1

  b.fillRect(39, 10, 4, 1, TileId.DonutLift);
  b.addEnemy({ kind: 'flyer', x: 45, y: 8 });
  b.fillRect(46, 11, 7, 1, TileId.BossBridge);
  b.set(50, 7, TileId.DragonCoinTile); // #2
  b.set(56, 11, TileId.NoteBlock);
  b.set(57, 11, TileId.NoteBlock);

  b.ground(62, 70, 12, 'volcano');
  b.set(66, 11, TileId.Checkpoint);
  b.set(68, 8, TileId.QuestionPower);

  b.addPlatform({ x: 72, y: 11, w: 3, endX: 79, endY: 9, speed: 1.8 });
  b.set(76, 6, TileId.DragonCoinTile); // #3
  b.fillRect(82, 11, 8, 1, TileId.BossBridge);
  b.addEnemy({ kind: 'dry_bones', x: 86, y: 9 });
  b.set(92, 10, TileId.DonutLift);
  b.set(93, 10, TileId.DonutLift);
  b.addEnemy({ kind: 'lava_bubble', x: 96, y: 14 });
  b.fillRect(99, 10, 7, 1, TileId.BossBridge);
  b.set(102, 6, TileId.DragonCoinTile); // #4
  b.set(104, 6, TileId.QuestionStar);
  b.addPlatform({ x: 109, y: 11, w: 3, endX: 118, endY: 11, speed: 1.9 });
  b.set(114, 7, TileId.DragonCoinTile); // #5

  b.set(130, 12, TileId.GoalPostBase);
  b.set(134, 12, TileId.GoalPostBase);

  return {
    id: '4-1',
    worldId: 4,
    code: '4-1',
    name: 'Desfiladeiro Cinza',
    biome: 'volcano',
    music: 'volcano',
    width: W,
    height: H,
    timeLimit: 320,
    spawnX: 3,
    spawnY: 11,
    tiles: b.tiles,
    enemies: b.enemies,
    platforms: b.platforms,
    doors: b.doors,
    pipes: b.pipes,
    goal: { x: 132, topY: 6, bottomY: 12 },
    hint: 'Donuts sobre lava + canhões! Mantenha o embalo!',
  };
}

function buildStage4_2(): LevelData {
  const W = 142;
  const H = 17;
  const b = createLevelBuilder(W, H);

  b.fillRect(0, 0, W, 2, TileId.GhostWall);
  for (let x = 5; x < W - 4; x += 9) {
    b.set(x, 5, TileId.WindowDecor);
    b.set(x + 4, 11, TileId.TorchDecor);
  }

  // Room 1
  b.ground(0, 44, 14, 'ghost');
  b.fillRect(43, 2, 2, 12, TileId.GhostWall);
  b.set(7, 10, TileId.QuestionPower);
  b.addEnemy({ kind: 'boo', x: 18, y: 8 });
  b.addEnemy({ kind: 'dry_bones', x: 25, y: 12 });
  b.set(22, 6, TileId.DragonCoinTile); // #1
  b.set(34, 13, TileId.Door);
  b.addDoor({ x: 34, y: 13, targetX: 50, targetY: 12, label: 'SALA 2' });

  // Room 2 — Secret Keyhole to P-4 Red Switch Palace!
  b.ground(46, 94, 14, 'ghost');
  b.fillRect(45, 2, 2, 12, TileId.GhostWall);
  b.fillRect(93, 2, 2, 12, TileId.GhostWall);
  b.set(50, 13, TileId.Door);
  b.addDoor({ x: 50, y: 13, targetX: 34, targetY: 12, label: 'VOLTAR' });
  b.addEnemy({ kind: 'boo', x: 60, y: 8 });
  b.addEnemy({ kind: 'dry_bones', x: 70, y: 12 });
  b.set(62, 13, TileId.Spring);
  b.fillRect(56, 8, 28, 1, TileId.GhostFloor);
  b.set(60, 7, TileId.KeyTile);
  b.set(67, 5, TileId.DragonCoinTile); // #2
  b.set(72, 7, TileId.Keyhole);
  const secretGoal: LevelGoal = { x: 72, topY: 4, bottomY: 7, secret: true };
  b.set(80, 7, TileId.DragonCoinTile); // #3
  b.set(86, 13, TileId.Door);
  b.addDoor({ x: 86, y: 13, targetX: 100, targetY: 12, label: 'SAÍDA' });

  // Room 3
  b.ground(96, W - 1, 14, 'ghost');
  b.fillRect(95, 2, 2, 12, TileId.GhostWall);
  b.set(100, 13, TileId.Door);
  b.addDoor({ x: 100, y: 13, targetX: 86, targetY: 12, label: 'VOLTAR' });
  b.set(105, 13, TileId.Checkpoint);
  b.addEnemy({ kind: 'boo', x: 115, y: 7 });
  b.addEnemy({ kind: 'dry_bones', x: 121, y: 12 });
  b.set(114, 7, TileId.DragonCoinTile); // #4
  b.set(122, 6, TileId.DragonCoinTile); // #5
  b.set(130, 13, TileId.GoalPostBase);
  b.set(134, 13, TileId.GoalPostBase);

  return {
    id: '4-2',
    worldId: 4,
    code: '4-2',
    name: 'Labirinto Sombrio',
    biome: 'ghost',
    music: 'ghost',
    width: W,
    height: H,
    timeLimit: 340,
    spawnX: 3,
    spawnY: 12,
    tiles: b.tiles,
    enemies: b.enemies,
    platforms: b.platforms,
    doors: b.doors,
    pipes: b.pipes,
    goal: { x: 132, topY: 7, bottomY: 13 },
    secretGoal,
    hint: 'Segredo: na Sala 2, pegue a Chave no mezanino para abrir o Palácio Vermelho!',
  };
}

function buildStage4_3(): LevelData {
  const W = 148;
  const H = 17;
  const b = createLevelBuilder(W, H);

  b.ground(0, 20, 13, 'star_road');
  b.ground(122, W - 1, 13, 'star_road');

  b.set(7, 9, TileId.QuestionEgg);
  b.set(10, 9, TileId.QuestionPower);
  b.set(13, 9, TileId.QuestionStar);

  // Rainbow star highway!
  b.fillRect(24, 12, 10, 1, TileId.StarRoadTile);
  b.coinArc(24, 33, 9, 2);
  b.addEnemy({ kind: 'flyer', x: 29, y: 8 });
  b.set(30, 6, TileId.DragonCoinTile); // #1

  b.fillRect(37, 11, 4, 1, TileId.NoteBlock);
  b.fillRect(45, 10, 8, 1, TileId.StarRoadTile);
  b.set(48, 9, TileId.PSwitch);
  b.blueCoinRow(54, 62, 7);
  b.set(58, 5, TileId.DragonCoinTile); // #2

  b.fillRect(57, 12, 10, 1, TileId.StarRoadTile);
  b.set(62, 11, TileId.Checkpoint);
  b.set(65, 8, TileId.RedSwitchBlock);
  b.set(66, 8, TileId.RedSwitchBlock);
  b.set(67, 8, TileId.GreenSwitchBlock);
  b.set(68, 8, TileId.YellowSwitchBlock);
  b.set(69, 8, TileId.BlueSwitchBlock);

  b.addPlatform({ x: 71, y: 12, w: 3, endX: 79, endY: 9, speed: 2.0 });
  b.set(75, 5, TileId.DragonCoinTile); // #3
  b.fillRect(82, 10, 10, 1, TileId.StarRoadTile);
  b.addEnemy({ kind: 'turtle_red', x: 87, y: 8 });
  b.set(86, 6, TileId.QuestionStar);
  b.set(95, 11, TileId.DonutLift);
  b.set(96, 11, TileId.DonutLift);
  b.set(100, 10, TileId.NoteBlock);
  b.set(101, 10, TileId.NoteBlock);
  b.set(101, 5, TileId.DragonCoinTile); // #4
  b.fillRect(106, 11, 12, 1, TileId.StarRoadTile);
  b.coinRow(107, 116, 10);
  b.set(112, 7, TileId.DragonCoinTile); // #5
  b.set(115, 7, TileId.QuestionOneUp);

  b.set(130, 12, TileId.GoalPostBase);
  b.set(134, 12, TileId.GoalPostBase);

  return {
    id: '4-3',
    worldId: 4,
    code: '4-3',
    name: 'Estrada Estrela',
    biome: 'star_road',
    music: 'star_road',
    width: W,
    height: H,
    timeLimit: 300,
    spawnX: 3,
    spawnY: 11,
    tiles: b.tiles,
    enemies: b.enemies,
    platforms: b.platforms,
    doors: b.doors,
    pipes: b.pipes,
    goal: { x: 132, topY: 6, bottomY: 12 },
    hint: 'Bem-vindo à Estrada Estrela! Pegue as estrelas e corra até a Cidadela Final!',
  };
}

function buildStage4_4(): LevelData {
  const W = 138;
  const H = 17;
  const b = createLevelBuilder(W, H);

  b.fillRect(0, 0, W, 2, TileId.CastleBrick);
  for (let x = 6; x < W - 4; x += 8) {
    b.set(x, 5, TileId.CastleBanner);
    b.set(x + 4, 10, TileId.TorchDecor);
  }

  b.ground(0, 44, 13, 'castle');
  b.set(7, 9, TileId.QuestionPower);
  b.set(10, 9, TileId.QuestionEgg);
  b.addEnemy({ kind: 'thwomp', x: 17, y: 3.5 });
  b.addEnemy({ kind: 'dry_bones', x: 24, y: 11 });
  b.set(29, 11, TileId.BillBlaster);
  b.set(29, 12, TileId.CastleBrick);
  b.set(33, 8, TileId.DragonCoinTile); // #1
  b.addEnemy({ kind: 'thwomp', x: 37, y: 3.5 });
  b.set(41, 9, TileId.QuestionPower);

  b.lavaPit(45, 78, 14);
  b.fillRect(46, 12, 5, 1, TileId.BossBridge);
  b.fillRect(53, 11, 3, 1, TileId.DonutLift);
  b.addEnemy({ kind: 'lava_bubble', x: 58, y: 14 });
  b.addPlatform({ x: 60, y: 11, w: 3, endX: 67, endY: 11, speed: 1.7 });
  b.set(64, 7, TileId.DragonCoinTile); // #2
  b.addEnemy({ kind: 'lava_bubble', x: 69, y: 14 });
  b.fillRect(71, 11, 6, 1, TileId.BossBridge);
  b.set(74, 7, TileId.DragonCoinTile); // #3

  b.ground(79, 98, 13, 'castle');
  b.set(84, 12, TileId.Checkpoint);
  b.set(88, 9, TileId.QuestionPower);
  b.set(90, 9, TileId.QuestionOneUp);
  b.set(92, 9, TileId.QuestionEgg);
  b.set(90, 5, TileId.DragonCoinTile); // #4
  b.set(95, 9, TileId.DragonCoinTile); // #5

  // Grand Final Boss Arena!
  b.lavaPit(99, W - 1, 14);
  b.fillRect(99, 13, 2, 4, TileId.CastleBrick);
  b.fillRect(101, 13, 30, 1, TileId.BossBridge);
  b.fillRect(131, 13, 7, 4, TileId.CastleBrick);
  b.fillRect(132, 2, 6, 11, TileId.CastleBrick);
  b.fillRect(105, 9, 5, 1, TileId.Platform);
  b.fillRect(120, 9, 5, 1, TileId.Platform);

  b.addEnemy({ kind: 'boss_ignis', x: 121, y: 9.5, dir: -1 });

  return {
    id: '4-4',
    worldId: 4,
    code: '4-4',
    name: 'Cidadela Final',
    biome: 'castle',
    music: 'castle',
    width: W,
    height: H,
    timeLimit: 400,
    spawnX: 3,
    spawnY: 11,
    tiles: b.tiles,
    enemies: b.enemies,
    platforms: b.platforms,
    doors: b.doors,
    pipes: b.pipes,
    hasBoss: true,
    bossArenaMinX: 102,
    bossArenaMaxX: 129,
    bossBridgeY: 13,
    hint: 'BATALHA FINAL! Derrote o Rei Ignis Supremo para salvar todos os 4 mundos!',
  };
}

export function buildExtraWorldLevel(id: string): LevelData | null {
  switch (id) {
    case '2-1': return buildStage2_1();
    case '2-2': return buildStage2_2();
    case '2-3': return buildStage2_3();
    case 'p-2': return buildSwitchPalace('p-2', 2, 'P-2', 'Palácio Amarelo', 'yellow');
    case '2-4': return buildStage2_4();
    case '2-5': return buildStage2_5();
    case '3-1': return buildStage3_1();
    case '3-2': return buildStage3_2();
    case '3-3': return buildStage3_3();
    case 'p-3': return buildSwitchPalace('p-3', 3, 'P-3', 'Palácio Azul', 'blue');
    case '3-4': return buildStage3_4();
    case '4-1': return buildStage4_1();
    case '4-2': return buildStage4_2();
    case 'p-4': return buildSwitchPalace('p-4', 4, 'P-4', 'Palácio Vermelho', 'red');
    case '4-3': return buildStage4_3();
    case '4-4': return buildStage4_4();
    default: return null;
  }
}
