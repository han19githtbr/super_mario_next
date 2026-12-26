import { buildExtraWorldLevel } from './levels_worlds';
import { Biome, DoorLink, EnemySpawn, LevelData, LevelGoal, SaveData, TileId, WarpPipeLink, WorldId, WorldMapDef, WorldNode } from './types';

function createBuilder(width: number, height: number) {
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
        : TileId.GrassTop;
    const body =
      biome === 'underground'
        ? TileId.CaveRock
        : biome === 'ghost'
        ? TileId.GhostWall
        : biome === 'castle' || biome === 'volcano'
        ? TileId.CastleBrick
        : biome === 'palace'
        ? TileId.Stone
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
    stair,
    lavaPit,
    decor,
    addEnemy: (e: EnemySpawn) => enemies.push(e),
    addPlatform: (p: LevelData['platforms'][number]) => platforms.push(p),
    addDoor: (d: DoorLink) => doors.push(d),
    addPipe: (p: WarpPipeLink) => pipes.push(p),
  };
}

// =========================================================================
// STAGE 1-1: COLINA VERDE (Sunny Plains — Dino Egg, Power-ups, Secrets!)
// =========================================================================
function buildStage1_1(): LevelData {
  const W = 135;
  const H = 17;
  const b = createBuilder(W, H);

  // Ground segments with fun gaps
  b.ground(0, 40, 14, 'plains');
  b.ground(44, 72, 14, 'plains');
  b.ground(76, 102, 13, 'plains');
  b.ground(106, W - 1, 14, 'plains');

  // Scenic bushes & flowers
  [4, 15, 29, 48, 63, 84, 96, 114].forEach((x) => b.decor(x, 13, TileId.BushDecor));
  [7, 11, 21, 35, 53, 66, 80, 91, 111, 120].forEach((x) => b.decor(x, 13, TileId.FlowerDecor));

  // Intro block cluster with Mushroom & Coin
  b.set(10, 10, TileId.QuestionCoin);
  b.set(11, 10, TileId.QuestionPower);
  b.set(12, 10, TileId.QuestionCoin);
  b.set(13, 10, TileId.Brick);
  b.set(14, 10, TileId.QuestionEgg); // Pip the Dino!
  b.coinArc(10, 14, 8, 1);

  // First friendly enemies
  b.addEnemy({ kind: 'shroom', x: 18, y: 13, dir: -1 });
  b.addEnemy({ kind: 'turtle_green', x: 25, y: 12, dir: -1 });

  // Pipes & Dragon Coin #1 — first pipe is a golden Warp Pipe to a Coin Heaven bonus deck!
  b.pipe(22, 12, 13, false, true);
  b.fillRect(19, 2, 11, 1, TileId.CloudTop);
  b.fillRect(19, 5, 11, 1, TileId.CloudTop);
  b.coinRow(20, 27, 4);
  b.pipe(28, 3, 4, false, true);
  b.addPipe({ x: 22, y: 12, targetX: 21.5, targetY: 3, dir: 'down', label: 'BÔNUS' });
  b.addPipe({ x: 28, y: 3, targetX: 30, targetY: 12, dir: 'down', label: 'SAIR' });
  b.pipe(31, 11, 13, true);
  b.set(27, 8, TileId.DragonCoinTile);
  b.fillRect(26, 10, 3, 1, TileId.Platform);

  // Elevated bonus path with Yellow Turn Blocks & Coin row
  b.fillRect(34, 10, 6, 1, TileId.YellowTurnBlock);
  b.set(36, 7, TileId.QuestionStar);
  b.coinRow(34, 39, 9);

  // First gap jump with coin arc
  b.coinArc(40, 44, 12, 3);
  b.set(42, 8, TileId.DragonCoinTile); // Dragon Coin #2

  // Slope hill & enemy gauntlet
  b.ground(46, 56, 13, 'plains');
  b.set(45, 13, TileId.SlopeUpRight);
  b.set(57, 13, TileId.SlopeDownRight);
  b.set(51, 9, TileId.QuestionPower); // Fire Flower / Cape Feather
  b.addEnemy({ kind: 'shroom', x: 49, y: 12 });
  b.addEnemy({ kind: 'shroom', x: 54, y: 12 });
  b.addEnemy({ kind: 'turtle_red', x: 63, y: 12 });

  // Green Switch bonus stairs (extra coins if Green Switch Palace completed!)
  b.set(60, 11, TileId.GreenSwitchBlock);
  b.set(61, 10, TileId.GreenSwitchBlock);
  b.set(62, 9, TileId.GreenSwitchBlock);
  b.set(63, 8, TileId.DragonCoinTile); // Dragon Coin #3
  b.set(60, 13, TileId.Spring);

  // Checkpoint!
  b.set(69, 13, TileId.Checkpoint);

  // Moving cloud bridge over gap + Dragon Coin #4
  b.addPlatform({ x: 72.5, y: 12, w: 3, endX: 74.5, endY: 12, speed: 1.4 });
  b.coinArc(72, 76, 10, 2);

  // High plateau with flyers & pipe forest
  b.pipe(81, 10, 12, true);
  b.pipe(88, 9, 12, true);
  b.addEnemy({ kind: 'flyer', x: 84, y: 9 });
  b.set(85, 6, TileId.DragonCoinTile); // Dragon Coin #4
  b.fillRect(83, 8, 4, 1, TileId.CloudTop);
  b.set(93, 9, TileId.QuestionOneUp);
  b.set(94, 9, TileId.Brick);
  b.set(95, 9, TileId.QuestionPower);

  // Hidden sky bonus cloud above final stretch
  b.fillRect(99, 6, 7, 1, TileId.CloudTop);
  b.coinRow(100, 105, 5);
  b.set(103, 4, TileId.DragonCoinTile); // Dragon Coin #5
  b.set(99, 12, TileId.Spring);

  // Stairway & Goal Tape!
  b.stair(108, 13, 5, 1, TileId.Stone);
  b.addEnemy({ kind: 'shroom', x: 115, y: 13 });
  b.set(124, 13, TileId.GoalPostBase);
  b.set(128, 13, TileId.GoalPostBase);

  const goal: LevelGoal = { x: 126, topY: 7, bottomY: 13 };

  return {
    id: '1-1',
    worldId: 1,
    code: '1-1',
    name: 'Colina Verde',
    biome: 'plains',
    music: 'plains',
    width: W,
    height: H,
    timeLimit: 300,
    spawnX: 3,
    spawnY: 12,
    tiles: b.tiles,
    enemies: b.enemies,
    platforms: b.platforms,
    doors: b.doors,
    pipes: b.pipes,
    goal,
    hint: 'Desça no cano dourado (↓) para moedas bônus! Quebre ? verdes para montar o Pip.',
  };
}

// =========================================================================
// STAGE 1-2: VALE DAS FLORES (Has SECRET EXIT unlocking Green Switch Palace!)
// =========================================================================
function buildStage1_2(): LevelData {
  const W = 140;
  const H = 17;
  const b = createBuilder(W, H);

  b.ground(0, 32, 14, 'plains');
  b.ground(36, 60, 14, 'plains');
  b.ground(64, 92, 13, 'plains');
  b.ground(96, W - 1, 14, 'plains');

  [5, 14, 24, 41, 52, 70, 82, 103, 118].forEach((x) => b.decor(x, 13, TileId.BushDecor));
  [3, 9, 19, 28, 45, 56, 74, 88, 108, 123].forEach((x) => b.decor(x, 13, TileId.FlowerDecor));

  b.set(8, 10, TileId.QuestionEgg);
  b.set(12, 10, TileId.QuestionPower);
  b.set(13, 10, TileId.QuestionCoin);
  b.set(14, 10, TileId.QuestionCoin);
  b.addEnemy({ kind: 'turtle_green', x: 18, y: 12 });
  b.addEnemy({ kind: 'flyer', x: 25, y: 10 });

  // Cloud climb to Dragon Coin #1
  b.fillRect(20, 9, 4, 1, TileId.CloudTop);
  b.fillRect(26, 6, 4, 1, TileId.CloudTop);
  b.set(28, 4, TileId.DragonCoinTile);
  b.coinRow(21, 23, 8);

  // Rolling hills + gap
  b.coinArc(32, 36, 12, 3);
  b.addEnemy({ kind: 'shroom', x: 40, y: 13 });
  b.addEnemy({ kind: 'turtle_red', x: 46, y: 12 });
  b.pipe(42, 11, 13, true);
  b.set(49, 10, TileId.Brick);
  b.set(50, 10, TileId.QuestionPower); // Cape Feather opportunity!
  b.set(51, 10, TileId.Brick);
  b.set(50, 6, TileId.DragonCoinTile); // Dragon Coin #2

  // High sky secret route leading to SECRET EXIT! (Reach via Spring + Green Blocks or Flying!)
  b.set(58, 13, TileId.Spring);
  b.set(58, 10, TileId.GreenSwitchBlock);
  b.set(59, 9, TileId.GreenSwitchBlock);
  b.fillRect(60, 5, 16, 1, TileId.CloudTop);
  b.coinRow(61, 70, 4);
  b.set(66, 3, TileId.DragonCoinTile); // Dragon Coin #3
  b.set(74, 4, TileId.QuestionOneUp);
  b.set(72, 4, TileId.CastleBanner); // Visual marker for secret exit!
  // Secret exit right up on the cloud deck!
  const secretGoal: LevelGoal = { x: 73, topY: 1, bottomY: 4, secret: true };

  // Main lower route
  b.set(67, 12, TileId.Checkpoint);
  b.addPlatform({ x: 60.5, y: 12, w: 3, endX: 62.5, endY: 12, speed: 1.5 });
  b.addEnemy({ kind: 'spiky', x: 74, y: 12 });
  b.addEnemy({ kind: 'flyer', x: 80, y: 9 });
  b.fillRect(77, 9, 5, 1, TileId.Platform);
  b.set(79, 7, TileId.DragonCoinTile); // Dragon Coin #4

  // Double pipe canyon
  b.pipe(86, 10, 12, true);
  b.addPlatform({ x: 92.5, y: 12, w: 3, endX: 94.5, endY: 12, speed: 1.7 });
  b.addEnemy({ kind: 'turtle_green', x: 101, y: 12 });
  b.addEnemy({ kind: 'turtle_red', x: 108, y: 12 });
  b.fillRect(102, 9, 8, 1, TileId.YellowTurnBlock);
  b.set(106, 7, TileId.DragonCoinTile); // Dragon Coin #5
  b.set(112, 10, TileId.QuestionStar);

  b.stair(117, 13, 4, 1, TileId.Stone);
  b.set(129, 13, TileId.GoalPostBase);
  b.set(133, 13, TileId.GoalPostBase);

  return {
    id: '1-2',
    code: '1-2',
    name: 'Vale das Flores',
    biome: 'plains',
    music: 'plains',
    width: W,
    height: H,
    timeLimit: 300,
    spawnX: 3,
    spawnY: 12,
    tiles: b.tiles,
    enemies: b.enemies,
    platforms: b.platforms,
    doors: b.doors,
    goal: { x: 131, topY: 7, bottomY: 13 },
    secretGoal,
    hint: 'Segredo: use a mola no x=58 para subir às nuvens e achar a Saída Secreta!',
  };
}

// =========================================================================
// STAGE P-1: PALÁCIO DO BOTÃO VERDE (Switch Palace!)
// =========================================================================
function buildPalaceGreen(): LevelData {
  const W = 68;
  const H = 17;
  const b = createBuilder(W, H);

  b.ground(0, 22, 14, 'palace');
  b.ground(26, 46, 14, 'palace');
  b.ground(49, W - 1, 14, 'palace');

  // Decorative banners & columns
  [4, 10, 16, 32, 40, 56].forEach((x) => {
    b.set(x, 6, TileId.CastleBanner);
    b.set(x, 5, TileId.Stone);
  });

  // Big treasure room feel!
  b.set(7, 10, TileId.QuestionPower);
  b.coinRow(9, 18, 12);
  b.coinRow(9, 18, 10);
  b.coinRow(9, 18, 8);
  b.set(13, 6, TileId.DragonCoinTile);
  b.set(17, 6, TileId.DragonCoinTile);
  b.fillRect(10, 11, 8, 1, TileId.Platform);

  b.addPlatform({ x: 22.5, y: 12, w: 3, endX: 24.5, endY: 10, speed: 1.5 });
  b.addEnemy({ kind: 'shroom', x: 30, y: 13 });
  b.addEnemy({ kind: 'shroom', x: 35, y: 13 });
  b.set(33, 9, TileId.DragonCoinTile);
  b.set(38, 9, TileId.QuestionOneUp);
  b.set(42, 10, TileId.DragonCoinTile);

  // Giant GREEN ! SWITCH pedestal!
  b.set(55, 13, TileId.SwitchPedestal);
  b.coinArc(51, 59, 9, 3);
  b.set(55, 6, TileId.DragonCoinTile);

  return {
    id: 'p-1',
    code: 'P-1',
    name: 'Palácio Verde',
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
    hasSwitch: { x: 55, y: 13 },
    goal: { x: 63, topY: 7, bottomY: 13 },
    hint: 'Pule no grande botão verde ! para ativar todos os blocos verdes do mundo!',
  };
}

// =========================================================================
// STAGE 1-3: GRUTA DE CRISTAL (Underground Cavern)
// =========================================================================
function buildStage1_3(): LevelData {
  const W = 138;
  const H = 17;
  const b = createBuilder(W, H);

  // Cavern ceiling!
  b.fillRect(0, 0, W, 2, TileId.CaveRock);
  for (let x = 0; x < W; x++) {
    if (x % 7 === 0 || x % 11 === 0) b.set(x, 2, TileId.CaveRock);
  }

  b.ground(0, 34, 14, 'underground');
  b.ground(39, 68, 13, 'underground');
  b.ground(72, 106, 14, 'underground');
  b.ground(110, W - 1, 13, 'underground');

  b.set(8, 10, TileId.QuestionPower);
  b.set(9, 10, TileId.Brick);
  b.set(10, 10, TileId.QuestionCoin);
  b.set(11, 10, TileId.Brick);
  b.set(12, 10, TileId.QuestionEgg);

  // Coin cache alcove
  b.fillRect(16, 10, 6, 1, TileId.Brick);
  b.coinRow(16, 21, 9);
  b.set(19, 7, TileId.DragonCoinTile); // Dragon Coin #1
  b.addEnemy({ kind: 'shroom', x: 18, y: 13 });
  b.addEnemy({ kind: 'turtle_red', x: 25, y: 12 });
  b.pipe(29, 11, 13, true);

  // Vertical moving platform shaft
  b.addPlatform({ x: 34.5, y: 13, w: 3, endX: 36.5, endY: 8, speed: 1.5 });
  b.set(36, 5, TileId.DragonCoinTile); // Dragon Coin #2

  // Spiky pit crossing
  b.fillRect(46, 12, 5, 1, TileId.Spike);
  b.fillRect(45, 9, 7, 1, TileId.Platform);
  b.coinRow(46, 50, 8);
  b.addEnemy({ kind: 'spiky', x: 56, y: 12 });
  b.set(55, 8, TileId.QuestionPower);
  b.set(60, 8, TileId.GreenSwitchBlock);
  b.set(61, 8, TileId.GreenSwitchBlock);
  b.set(62, 6, TileId.DragonCoinTile); // Dragon Coin #3

  // Checkpoint! + P-Switch & Blue Coins!
  b.set(66, 12, TileId.Checkpoint);
  b.set(74, 13, TileId.PSwitch);
  for (let x = 76; x <= 84; x++) b.set(x, 11, TileId.BlueCoinTile);
  b.addPlatform({ x: 68.5, y: 12, w: 3, endX: 70.5, endY: 12, speed: 1.6 });

  // Crystal pillar run
  b.addEnemy({ kind: 'turtle_green', x: 78, y: 12 });
  b.addEnemy({ kind: 'shroom', x: 84, y: 13 });
  b.pipe(80, 11, 13, true);
  b.fillRect(88, 10, 8, 1, TileId.YellowTurnBlock);
  b.coinRow(88, 95, 9);
  b.set(92, 6, TileId.DragonCoinTile); // Dragon Coin #4
  b.set(98, 9, TileId.QuestionStar);
  b.addEnemy({ kind: 'turtle_red', x: 100, y: 12 });

  // Final ascent
  b.addPlatform({ x: 106.5, y: 13, w: 3, endX: 108.5, endY: 10, speed: 1.7 });
  b.fillRect(114, 9, 5, 1, TileId.Platform);
  b.set(116, 7, TileId.DragonCoinTile); // Dragon Coin #5
  b.set(121, 9, TileId.QuestionOneUp);
  b.addEnemy({ kind: 'shroom', x: 118, y: 12 });

  b.set(127, 12, TileId.GoalPostBase);
  b.set(131, 12, TileId.GoalPostBase);

  return {
    id: '1-3',
    code: '1-3',
    name: 'Gruta de Cristal',
    biome: 'underground',
    music: 'underground',
    width: W,
    height: H,
    timeLimit: 320,
    spawnX: 3,
    spawnY: 12,
    tiles: b.tiles,
    enemies: b.enemies,
    platforms: b.platforms,
    doors: b.doors,
    goal: { x: 129, topY: 6, bottomY: 12 },
    hint: 'Use o pulo giratório (C / Spin) para quicar nos inimigos com espinhos!',
  };
}

// =========================================================================
// STAGE 1-4: BOSQUE DOURADO (Golden Sunset Forest & Treetops!)
// =========================================================================
function buildStage1_4(): LevelData {
  const W = 142;
  const H = 17;
  const b = createBuilder(W, H);

  b.ground(0, 20, 14, 'forest');
  b.ground(118, W - 1, 14, 'forest');

  // Tree trunk & platform canopy journey!
  const tree = (tx: number, topY: number, width: number) => {
    const mid = tx + Math.floor(width / 2);
    for (let y = topY + 1; y < H; y++) {
      b.set(mid, y, TileId.WoodLog);
    }
    b.fillRect(tx, topY, width, 1, TileId.Platform);
  };

  tree(23, 12, 8);
  tree(34, 10, 7);
  tree(44, 12, 8);
  tree(55, 9, 9);
  tree(67, 11, 10);
  tree(80, 9, 7);
  tree(90, 11, 8);
  tree(101, 10, 7);
  tree(110, 12, 6);

  // Starting supplies (Cape Feather!)
  b.set(7, 10, TileId.QuestionEgg);
  b.set(11, 10, TileId.QuestionPower);
  b.set(12, 10, TileId.QuestionCoin);
  b.decor(4, 13, TileId.BushDecor);
  b.decor(15, 13, TileId.FlowerDecor);

  b.addEnemy({ kind: 'flyer', x: 26, y: 9 });
  b.coinArc(23, 30, 10, 2);
  b.set(37, 7, TileId.DragonCoinTile); // Dragon Coin #1
  b.addEnemy({ kind: 'turtle_green', x: 47, y: 10 });
  b.set(48, 8, TileId.QuestionPower);
  b.addEnemy({ kind: 'flyer', x: 58, y: 6 });
  b.set(59, 5, TileId.DragonCoinTile); // Dragon Coin #2
  b.coinRow(56, 62, 8);

  // Checkpoint on giant canopy
  b.set(70, 10, TileId.Checkpoint);
  b.set(73, 7, TileId.GreenSwitchBlock);
  b.set(74, 7, TileId.GreenSwitchBlock);
  b.set(75, 5, TileId.DragonCoinTile); // Dragon Coin #3

  // Fast action canopies
  b.addEnemy({ kind: 'turtle_red', x: 82, y: 7 });
  b.addEnemy({ kind: 'flyer', x: 88, y: 8 });
  b.coinArc(80, 96, 8, 2);
  b.set(94, 7, TileId.QuestionStar);
  b.set(93, 9, TileId.DragonCoinTile); // Dragon Coin #4
  b.addEnemy({ kind: 'turtle_green', x: 103, y: 8 });
  b.set(105, 6, TileId.QuestionOneUp);
  b.set(112, 8, TileId.DragonCoinTile); // Dragon Coin #5

  // Finishing stretch
  b.addEnemy({ kind: 'shroom', x: 122, y: 13 });
  b.set(130, 13, TileId.GoalPostBase);
  b.set(134, 13, TileId.GoalPostBase);

  return {
    id: '1-4',
    code: '1-4',
    name: 'Bosque Dourado',
    biome: 'forest',
    music: 'forest',
    width: W,
    height: H,
    timeLimit: 320,
    spawnX: 3,
    spawnY: 12,
    tiles: b.tiles,
    enemies: b.enemies,
    platforms: b.platforms,
    doors: b.doors,
    goal: { x: 132, topY: 7, bottomY: 13 },
    hint: 'Corra e pule com a Pena da Capa para planar entre as copas douradas!',
  };
}

// =========================================================================
// STAGE 1-5: MANSÃO SOMBRIA (Spooky Ghost House with Boo spirits!)
// =========================================================================
function buildStage1_5(): LevelData {
  const W = 128;
  const H = 17;
  const b = createBuilder(W, H);

  // Ceiling & atmospheric windows
  b.fillRect(0, 0, W, 2, TileId.GhostWall);
  for (let x = 5; x < W - 6; x += 10) {
    b.set(x, 5, TileId.WindowDecor);
    b.set(x + 5, 11, TileId.TorchDecor);
  }

  b.ground(0, 38, 14, 'ghost');
  b.ground(42, 76, 14, 'ghost');
  b.ground(80, W - 1, 14, 'ghost');

  b.set(8, 10, TileId.QuestionPower);
  b.set(14, 10, TileId.Brick);
  b.set(15, 10, TileId.QuestionCoin);
  b.set(16, 10, TileId.QuestionCoin);

  // Boo ambush gallery!
  b.addEnemy({ kind: 'boo', x: 20, y: 9 });
  b.addEnemy({ kind: 'boo', x: 30, y: 7 });
  b.fillRect(22, 10, 6, 1, TileId.Platform);
  b.set(25, 7, TileId.DragonCoinTile); // Dragon Coin #1
  b.coinRow(22, 27, 9);

  // Gap with floating chandelier platforms
  b.addPlatform({ x: 38.5, y: 12, w: 3, endX: 40.5, endY: 9, speed: 1.4 });
  b.set(40, 6, TileId.DragonCoinTile); // Dragon Coin #2

  // Upper haunted mezzanine + Dry Bones & Secret shortcut Door!
  b.fillRect(46, 9, 14, 1, TileId.GhostFloor);
  b.addEnemy({ kind: 'boo', x: 52, y: 6 });
  b.addEnemy({ kind: 'dry_bones', x: 54, y: 12 });
  b.set(50, 6, TileId.QuestionPower);
  b.set(57, 6, TileId.DragonCoinTile); // Dragon Coin #3
  b.set(45, 13, TileId.Spring);
  b.set(48, 8, TileId.Door);
  b.set(84, 13, TileId.Door);
  b.addDoor({ x: 48, y: 8, targetX: 84, targetY: 12, label: 'ATALHO' });
  b.addDoor({ x: 84, y: 13, targetX: 48, targetY: 7, label: 'VOLTAR' });

  // Checkpoint!
  b.set(66, 13, TileId.Checkpoint);
  b.addEnemy({ kind: 'boo', x: 72, y: 8 });
  b.set(70, 9, TileId.GreenSwitchBlock);
  b.set(71, 9, TileId.GreenSwitchBlock);
  b.set(73, 7, TileId.QuestionOneUp);

  // Final haunted hall with rising platforms
  b.addPlatform({ x: 76.5, y: 13, w: 3, endX: 78.5, endY: 11, speed: 1.5 });
  b.fillRect(86, 10, 6, 1, TileId.YellowTurnBlock);
  b.addEnemy({ kind: 'boo', x: 92, y: 8 });
  b.addEnemy({ kind: 'boo', x: 102, y: 6 });
  b.set(89, 7, TileId.DragonCoinTile); // Dragon Coin #4
  b.fillRect(98, 9, 7, 1, TileId.Platform);
  b.coinRow(99, 104, 8);
  b.set(102, 5, TileId.DragonCoinTile); // Dragon Coin #5
  b.set(108, 10, TileId.QuestionStar);

  b.set(116, 13, TileId.GoalPostBase);
  b.set(120, 13, TileId.GoalPostBase);

  return {
    id: '1-5',
    code: '1-5',
    name: 'Mansão Sombria',
    biome: 'ghost',
    music: 'ghost',
    width: W,
    height: H,
    timeLimit: 320,
    spawnX: 3,
    spawnY: 12,
    tiles: b.tiles,
    enemies: b.enemies,
    platforms: b.platforms,
    doors: b.doors,
    goal: { x: 118, topY: 7, bottomY: 13 },
    hint: 'Os espíritos Boo param envergonhados quando você olha para eles!',
  };
}

// =========================================================================
// STAGE 1-6: PICOS DE BRASA (Volcanic Bridge & Magma Canyon!)
// =========================================================================
function buildStage1_6(): LevelData {
  const W = 136;
  const H = 17;
  const b = createBuilder(W, H);

  b.ground(0, 18, 13, 'volcano');
  b.lavaPit(19, 115, 14);
  b.ground(116, W - 1, 13, 'volcano');

  // Atmospheric torches
  [5, 13, 120, 130].forEach((x) => b.set(x, 12, TileId.TorchDecor));

  b.set(8, 9, TileId.QuestionEgg);
  b.set(12, 9, TileId.QuestionPower);

  // Suspension bridges over molten magma!
  b.fillRect(20, 12, 10, 1, TileId.BossBridge);
  b.addEnemy({ kind: 'lava_bubble', x: 31.5, y: 14 });
  b.fillRect(33, 11, 9, 1, TileId.BossBridge);
  b.set(37, 7, TileId.DragonCoinTile); // Dragon Coin #1
  b.addEnemy({ kind: 'flyer', x: 38, y: 8 });

  b.addPlatform({ x: 43, y: 11, w: 3, endX: 49, endY: 11, speed: 1.5 });
  b.addEnemy({ kind: 'lava_bubble', x: 46, y: 14 });
  b.coinArc(44, 50, 8, 2);

  b.fillRect(52, 12, 10, 1, TileId.BossBridge);
  b.set(62, 12, TileId.DonutLift);
  b.set(63, 12, TileId.DonutLift);
  b.addEnemy({ kind: 'spiky', x: 56, y: 11 });
  b.set(57, 8, TileId.QuestionPower);
  b.set(60, 7, TileId.DragonCoinTile); // Dragon Coin #2

  // Mid magma island with Checkpoint!
  b.ground(64, 72, 12, 'volcano');
  b.set(68, 11, TileId.Checkpoint);
  b.set(66, 11, TileId.TorchDecor);
  b.set(70, 11, TileId.TorchDecor);

  b.addEnemy({ kind: 'lava_bubble', x: 74, y: 14 });
  b.fillRect(76, 11, 8, 1, TileId.BossBridge);
  b.addEnemy({ kind: 'flyer', x: 80, y: 7 });
  b.set(80, 5, TileId.DragonCoinTile); // Dragon Coin #3

  b.fillRect(87, 9, 7, 1, TileId.Platform);
  b.set(90, 6, TileId.QuestionStar);
  b.addEnemy({ kind: 'lava_bubble', x: 85.5, y: 14 });
  b.addEnemy({ kind: 'lava_bubble', x: 95.5, y: 14 });
  b.set(92, 6, TileId.DragonCoinTile); // Dragon Coin #4

  b.addPlatform({ x: 97, y: 11, w: 3, endX: 103, endY: 9, speed: 1.6 });
  b.fillRect(106, 11, 8, 1, TileId.BossBridge);
  b.addEnemy({ kind: 'turtle_red', x: 110, y: 9 });
  b.set(110, 7, TileId.DragonCoinTile); // Dragon Coin #5
  b.set(112, 7, TileId.QuestionOneUp);

  b.set(125, 12, TileId.GoalPostBase);
  b.set(129, 12, TileId.GoalPostBase);

  return {
    id: '1-6',
    code: '1-6',
    name: 'Picos de Brasa',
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
    goal: { x: 127, topY: 6, bottomY: 12 },
    hint: 'Cuidado com as bolas de lava! Elas pulam em ritmo constante.',
  };
}

// =========================================================================
// STAGE 1-7: FORTALEZA DE IGNIS (Grand Castle + Multi-Phase BOSS!)
// =========================================================================
function buildStage1_7(): LevelData {
  const W = 132;
  const H = 17;
  const b = createBuilder(W, H);

  // Heavy castle ceiling
  b.fillRect(0, 0, W, 2, TileId.CastleBrick);
  for (let x = 6; x < W - 4; x += 8) {
    b.set(x, 5, TileId.CastleBanner);
    b.set(x + 4, 10, TileId.TorchDecor);
  }

  // Section 1: Thwomp Hallway
  b.ground(0, 44, 13, 'castle');
  b.set(7, 9, TileId.QuestionPower);
  b.set(11, 9, TileId.QuestionCoin);
  b.addEnemy({ kind: 'thwomp', x: 17, y: 3.5 });
  b.coinRow(16, 19, 12);
  b.addEnemy({ kind: 'dry_bones', x: 24, y: 11 });
  b.set(21, 11, TileId.BillBlaster);
  b.set(21, 12, TileId.CastleBrick);
  b.addEnemy({ kind: 'thwomp', x: 29, y: 3.5 });
  b.set(30, 8, TileId.DragonCoinTile); // Dragon Coin #1
  b.addEnemy({ kind: 'turtle_red', x: 38, y: 11 });
  b.set(41, 9, TileId.QuestionPower);

  // Section 2: Magma Crossing with Spikes & Lava Bubbles
  b.lavaPit(45, 76, 14);
  b.fillRect(46, 12, 6, 1, TileId.BossBridge);
  b.addEnemy({ kind: 'lava_bubble', x: 53.5, y: 14 });
  b.addPlatform({ x: 55, y: 11, w: 3, endX: 61, endY: 11, speed: 1.4 });
  b.set(58, 7, TileId.DragonCoinTile); // Dragon Coin #2
  b.addEnemy({ kind: 'lava_bubble', x: 63, y: 14 });
  b.fillRect(65, 11, 8, 1, TileId.BossBridge);
  b.addEnemy({ kind: 'thwomp', x: 69, y: 3.5 });
  b.set(72, 7, TileId.DragonCoinTile); // Dragon Coin #3

  // Pre-Boss Checkpoint & Power-Up Sanctuary!
  b.ground(77, 96, 13, 'castle');
  b.set(82, 12, TileId.Checkpoint);
  b.set(86, 9, TileId.QuestionPower);
  b.set(88, 9, TileId.QuestionOneUp);
  b.set(90, 9, TileId.QuestionEgg);
  b.set(93, 9, TileId.DragonCoinTile); // Dragon Coin #4
  b.set(88, 5, TileId.DragonCoinTile); // Dragon Coin #5
  b.fillRect(86, 11, 6, 1, TileId.Platform);

  // Grand Boss Arena! (King Ignis)
  b.lavaPit(97, W - 1, 14);
  b.fillRect(97, 13, 2, 4, TileId.CastleBrick);
  b.fillRect(99, 13, 28, 1, TileId.BossBridge);
  b.fillRect(127, 13, 5, 4, TileId.CastleBrick);
  b.fillRect(128, 2, 4, 11, TileId.CastleBrick); // solid back wall
  // Helpful upper dodge ledges during boss fight
  b.fillRect(103, 9, 4, 1, TileId.Platform);
  b.fillRect(118, 9, 4, 1, TileId.Platform);

  // Boss spawn!
  b.addEnemy({ kind: 'boss_ignis', x: 118, y: 9.5, dir: -1 });

  return {
    id: '1-7',
    code: '1-7',
    name: 'Fortaleza de Ignis',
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
    hasBoss: true,
    hint: 'Derrote o Rei Ignis pulando na coroa dele 5 vezes (ou use bolas de fogo)!',
  };
}

export function buildLevel(id: string): LevelData {
  switch (id) {
    case '1-1':
      return buildStage1_1();
    case '1-2':
      return buildStage1_2();
    case 'p-1':
      return buildPalaceGreen();
    case '1-3':
      return buildStage1_3();
    case '1-4':
      return buildStage1_4();
    case '1-5':
      return buildStage1_5();
    case '1-6':
      return buildStage1_6();
    case '1-7':
      return buildStage1_7();
    default: {
      const extra = buildExtraWorldLevel(id);
      return extra ?? buildStage1_1();
    }
  }
}

export const WORLD_1_NODES: WorldNode[] = [
  {
    id: '1-1',
    worldId: 1,
    levelId: '1-1',
    code: '1-1',
    name: 'Colina Verde',
    x: 84,
    y: 185,
    type: 'stage',
    biome: 'plains',
    neighbors: [{ dir: 'right', targetId: '1-2', requires: 'clear', fromLevel: '1-1' }],
  },
  {
    id: '1-2',
    worldId: 1,
    levelId: '1-2',
    code: '1-2',
    name: 'Vale das Flores',
    x: 152,
    y: 170,
    type: 'stage',
    biome: 'plains',
    neighbors: [
      { dir: 'left', targetId: '1-1', requires: 'always' },
      { dir: 'up', targetId: 'p-1', requires: 'secret', fromLevel: '1-2' },
      { dir: 'right', targetId: '1-3', requires: 'clear', fromLevel: '1-2' },
    ],
  },
  {
    id: 'p-1',
    worldId: 1,
    levelId: 'p-1',
    code: 'P-1',
    name: 'Palácio Verde',
    x: 152,
    y: 102,
    type: 'palace',
    palaceColor: 'green',
    biome: 'palace',
    neighbors: [{ dir: 'down', targetId: '1-2', requires: 'always' }],
  },
  {
    id: '1-3',
    worldId: 1,
    levelId: '1-3',
    code: '1-3',
    name: 'Gruta de Cristal',
    x: 222,
    y: 182,
    type: 'stage',
    biome: 'underground',
    neighbors: [
      { dir: 'left', targetId: '1-2', requires: 'always' },
      { dir: 'up', targetId: '1-4', requires: 'clear', fromLevel: '1-3' },
    ],
  },
  {
    id: '1-4',
    worldId: 1,
    levelId: '1-4',
    code: '1-4',
    name: 'Bosque Dourado',
    x: 242,
    y: 120,
    type: 'stage',
    biome: 'forest',
    neighbors: [
      { dir: 'down', targetId: '1-3', requires: 'always' },
      { dir: 'right', targetId: '1-5', requires: 'clear', fromLevel: '1-4' },
    ],
  },
  {
    id: '1-5',
    worldId: 1,
    levelId: '1-5',
    code: '1-5',
    name: 'Mansão Sombria',
    x: 312,
    y: 112,
    type: 'ghost',
    biome: 'ghost',
    neighbors: [
      { dir: 'left', targetId: '1-4', requires: 'always' },
      { dir: 'down', targetId: '1-6', requires: 'clear', fromLevel: '1-5' },
    ],
  },
  {
    id: '1-6',
    worldId: 1,
    levelId: '1-6',
    code: '1-6',
    name: 'Picos de Brasa',
    x: 332,
    y: 178,
    type: 'bridge',
    biome: 'volcano',
    neighbors: [
      { dir: 'up', targetId: '1-5', requires: 'always' },
      { dir: 'right', targetId: '1-7', requires: 'clear', fromLevel: '1-6' },
    ],
  },
  {
    id: '1-7',
    worldId: 1,
    levelId: '1-7',
    code: '1-7',
    name: 'Fortaleza de Ignis',
    x: 404,
    y: 150,
    type: 'castle',
    biome: 'castle',
    neighbors: [{ dir: 'left', targetId: '1-6', requires: 'always' }],
  },
];

export const WORLD_2_NODES: WorldNode[] = [
  {
    id: '2-1',
    worldId: 2,
    levelId: '2-1',
    code: '2-1',
    name: 'Prado Donut',
    x: 92,
    y: 162,
    type: 'stage',
    biome: 'plains',
    neighbors: [
      { dir: 'up', targetId: 'p-2', requires: 'secret', fromLevel: '2-1' },
      { dir: 'right', targetId: '2-2', requires: 'clear', fromLevel: '2-1' },
    ],
  },
  {
    id: 'p-2',
    worldId: 2,
    levelId: 'p-2',
    code: 'P-2',
    name: 'Palácio Amarelo',
    x: 108,
    y: 86,
    type: 'palace',
    palaceColor: 'yellow',
    biome: 'palace',
    neighbors: [{ dir: 'down', targetId: '2-1', requires: 'always' }],
  },
  {
    id: '2-2',
    worldId: 2,
    levelId: '2-2',
    code: '2-2',
    name: 'Lagoa Cristal',
    x: 178,
    y: 192,
    type: 'water',
    biome: 'water',
    neighbors: [
      { dir: 'left', targetId: '2-1', requires: 'always' },
      { dir: 'up', targetId: '2-3', requires: 'clear', fromLevel: '2-2' },
    ],
  },
  {
    id: '2-3',
    worldId: 2,
    levelId: '2-3',
    code: '2-3',
    name: 'Mansão Donut',
    x: 244,
    y: 106,
    type: 'ghost',
    biome: 'ghost',
    neighbors: [
      { dir: 'down', targetId: '2-2', requires: 'always' },
      { dir: 'right', targetId: '2-4', requires: 'clear', fromLevel: '2-3' },
    ],
  },
  {
    id: '2-4',
    worldId: 2,
    levelId: '2-4',
    code: '2-4',
    name: 'Ponte Celeste',
    x: 332,
    y: 132,
    type: 'bridge',
    biome: 'sky',
    neighbors: [
      { dir: 'left', targetId: '2-3', requires: 'always' },
      { dir: 'down', targetId: '2-5', requires: 'clear', fromLevel: '2-4' },
    ],
  },
  {
    id: '2-5',
    worldId: 2,
    levelId: '2-5',
    code: '2-5',
    name: 'Castelo do Mago',
    x: 396,
    y: 184,
    type: 'castle',
    biome: 'castle',
    neighbors: [{ dir: 'up', targetId: '2-4', requires: 'always' }],
  },
];

export const WORLD_3_NODES: WorldNode[] = [
  {
    id: '3-1',
    worldId: 3,
    levelId: '3-1',
    code: '3-1',
    name: 'Encosta Nevada',
    x: 84,
    y: 186,
    type: 'snow',
    biome: 'snow',
    neighbors: [{ dir: 'right', targetId: '3-2', requires: 'clear', fromLevel: '3-1' }],
  },
  {
    id: '3-2',
    worldId: 3,
    levelId: '3-2',
    code: '3-2',
    name: 'Caverna Glacial',
    x: 168,
    y: 158,
    type: 'snow',
    biome: 'snow',
    neighbors: [
      { dir: 'left', targetId: '3-1', requires: 'always' },
      { dir: 'up', targetId: 'p-3', requires: 'secret', fromLevel: '3-2' },
      { dir: 'right', targetId: '3-3', requires: 'clear', fromLevel: '3-2' },
    ],
  },
  {
    id: 'p-3',
    worldId: 3,
    levelId: 'p-3',
    code: 'P-3',
    name: 'Palácio Azul',
    x: 174,
    y: 84,
    type: 'palace',
    palaceColor: 'blue',
    biome: 'palace',
    neighbors: [{ dir: 'down', targetId: '3-2', requires: 'always' }],
  },
  {
    id: '3-3',
    worldId: 3,
    levelId: '3-3',
    code: '3-3',
    name: 'Estratosfera',
    x: 282,
    y: 120,
    type: 'stage',
    biome: 'sky',
    neighbors: [
      { dir: 'left', targetId: '3-2', requires: 'always' },
      { dir: 'right', targetId: '3-4', requires: 'clear', fromLevel: '3-3' },
    ],
  },
  {
    id: '3-4',
    worldId: 3,
    levelId: '3-4',
    code: '3-4',
    name: 'Cidadela Glacial',
    x: 392,
    y: 146,
    type: 'castle',
    biome: 'castle',
    neighbors: [{ dir: 'left', targetId: '3-3', requires: 'always' }],
  },
];

export const WORLD_4_NODES: WorldNode[] = [
  {
    id: '4-1',
    worldId: 4,
    levelId: '4-1',
    code: '4-1',
    name: 'Desfiladeiro Cinza',
    x: 82,
    y: 184,
    type: 'bridge',
    biome: 'volcano',
    neighbors: [{ dir: 'right', targetId: '4-2', requires: 'clear', fromLevel: '4-1' }],
  },
  {
    id: '4-2',
    worldId: 4,
    levelId: '4-2',
    code: '4-2',
    name: 'Labirinto Sombrio',
    x: 168,
    y: 148,
    type: 'ghost',
    biome: 'ghost',
    neighbors: [
      { dir: 'left', targetId: '4-1', requires: 'always' },
      { dir: 'up', targetId: 'p-4', requires: 'secret', fromLevel: '4-2' },
      { dir: 'right', targetId: '4-3', requires: 'clear', fromLevel: '4-2' },
    ],
  },
  {
    id: 'p-4',
    worldId: 4,
    levelId: 'p-4',
    code: 'P-4',
    name: 'Palácio Vermelho',
    x: 168,
    y: 80,
    type: 'palace',
    palaceColor: 'red',
    biome: 'palace',
    neighbors: [{ dir: 'down', targetId: '4-2', requires: 'always' }],
  },
  {
    id: '4-3',
    worldId: 4,
    levelId: '4-3',
    code: '4-3',
    name: 'Estrada Estrela',
    x: 288,
    y: 122,
    type: 'star',
    biome: 'star_road',
    neighbors: [
      { dir: 'left', targetId: '4-2', requires: 'always' },
      { dir: 'right', targetId: '4-4', requires: 'clear', fromLevel: '4-3' },
    ],
  },
  {
    id: '4-4',
    worldId: 4,
    levelId: '4-4',
    code: '4-4',
    name: 'Cidadela Final',
    x: 398,
    y: 158,
    type: 'castle',
    biome: 'castle',
    neighbors: [{ dir: 'left', targetId: '4-3', requires: 'always' }],
  },
];

export const WORLD_MAPS: WorldMapDef[] = [
  {
    id: 1,
    code: 'M1',
    name: 'Ilha dos Dinos',
    subtitle: 'Colinas, Grutas & Fortaleza de Ignis',
    theme: 'island',
    accent: '#42e66b',
    entryNodeId: '1-1',
    nodes: WORLD_1_NODES,
  },
  {
    id: 2,
    code: 'M2',
    name: 'Planície Donut',
    subtitle: 'Lagoa Subaquática, Mansão & Mago',
    theme: 'donut',
    accent: '#ffd93d',
    unlockBy: '1-7',
    entryNodeId: '2-1',
    nodes: WORLD_2_NODES,
  },
  {
    id: 3,
    code: 'M3',
    name: 'Cúpula Celeste',
    subtitle: 'Montanhas de Gelo & Reino das Nuvens',
    theme: 'sky',
    accent: '#5ce1ff',
    unlockBy: '2-5',
    entryNodeId: '3-1',
    nodes: WORLD_3_NODES,
  },
  {
    id: 4,
    code: 'M4',
    name: 'Estrada Estrela',
    subtitle: 'Vale Sombrio & Cidadela Final',
    theme: 'dark_star',
    accent: '#ff70c8',
    unlockBy: '3-4',
    entryNodeId: '4-1',
    nodes: WORLD_4_NODES,
  },
];

export const WORLD_NODES: WorldNode[] = [
  ...WORLD_1_NODES,
  ...WORLD_2_NODES,
  ...WORLD_3_NODES,
  ...WORLD_4_NODES,
];

export const ALL_STAGE_IDS = WORLD_NODES.map((n) => n.levelId ?? n.id);

export function getWorldMap(id: WorldId): WorldMapDef {
  return WORLD_MAPS.find((w) => w.id === id) ?? WORLD_MAPS[0];
}

export function findWorldNode(nodeId: string): WorldNode {
  return WORLD_NODES.find((n) => n.id === nodeId) ?? WORLD_1_NODES[0];
}

export function isWorldUnlocked(worldId: WorldId, save: SaveData): boolean {
  const def = getWorldMap(worldId);
  if (!def.unlockBy) return true;
  return !!save.cleared[def.unlockBy];
}

export function isNodeUnlockedGlobal(nodeId: string, save: SaveData): boolean {
  switch (nodeId) {
    // World 1
    case '1-1': return true;
    case '1-2': return !!save.cleared['1-1'];
    case 'p-1': return !!save.secretCleared['1-2'];
    case '1-3': return !!save.cleared['1-2'];
    case '1-4': return !!save.cleared['1-3'];
    case '1-5': return !!save.cleared['1-4'];
    case '1-6': return !!save.cleared['1-5'];
    case '1-7': return !!save.cleared['1-6'];
    // World 2
    case '2-1': return isWorldUnlocked(2, save);
    case 'p-2': return !!save.secretCleared['2-1'];
    case '2-2': return !!save.cleared['2-1'];
    case '2-3': return !!save.cleared['2-2'];
    case '2-4': return !!save.cleared['2-3'];
    case '2-5': return !!save.cleared['2-4'];
    // World 3
    case '3-1': return isWorldUnlocked(3, save);
    case '3-2': return !!save.cleared['3-1'];
    case 'p-3': return !!save.secretCleared['3-2'];
    case '3-3': return !!save.cleared['3-2'];
    case '3-4': return !!save.cleared['3-3'];
    // World 4
    case '4-1': return isWorldUnlocked(4, save);
    case '4-2': return !!save.cleared['4-1'];
    case 'p-4': return !!save.secretCleared['4-2'];
    case '4-3': return !!save.cleared['4-2'];
    case '4-4': return !!save.cleared['4-3'];
    default: return false;
  }
}
