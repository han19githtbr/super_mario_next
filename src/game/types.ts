export const TILE = 16;
export const VIEW_W = 480;
export const VIEW_H = 270;
export const FIXED_DT = 1 / 60;

export type GameMode =
  | 'title'
  | 'overworld'
  | 'playing'
  | 'paused'
  | 'stage_clear'
  | 'player_dead'
  | 'game_over'
  | 'ending';

export type Biome = 'plains' | 'underground' | 'forest' | 'ghost' | 'volcano' | 'castle' | 'palace';

export type PowerState = 'small' | 'super' | 'fire' | 'cape';

export type ItemKind = 'mushroom' | 'flower' | 'feather' | 'star' | 'oneup' | 'egg';

export const enum TileId {
  Empty = 0,
  GrassTop = 1,
  Dirt = 2,
  GrassLeft = 3,
  GrassRight = 4,
  Stone = 5,
  Brick = 6,
  QuestionCoin = 7,
  QuestionPower = 8,
  QuestionEgg = 9,
  QuestionOneUp = 10,
  UsedBlock = 11,
  PipeTopL = 12,
  PipeTopR = 13,
  PipeBodyL = 14,
  PipeBodyR = 15,
  Platform = 16, // one-way cloud/wood bridge
  CastleBrick = 17,
  LavaTop = 18,
  LavaBody = 19,
  Spike = 20,
  GreenSwitchBlock = 21, // solid only when greenSwitch === true
  YellowTurnBlock = 22, // breaks with spin jump when big
  SlopeUpRight = 23, // 45-degree hill slope /
  SlopeDownRight = 24, // 45-degree hill slope \
  WoodLog = 25,
  GhostFloor = 26,
  GhostWall = 27,
  CaveGround = 28,
  CaveRock = 29,
  QuestionStar = 30,
  HiddenOneUp = 31,
  SwitchPedestal = 32, // giant ! switch in Switch Palace
  BossBridge = 33,
  AxeSwitch = 34, // optional alternate victory trigger
  GoalPostBase = 35,
  CoinTile = 36, // collectible floating coin
  DragonCoinTile = 37, // big special coin (5 per stage)
  Checkpoint = 38,
  Spring = 39,
  CloudTop = 40,
  BushDecor = 41,
  FlowerDecor = 42,
  TorchDecor = 43,
  WindowDecor = 44,
  CastleBanner = 45,
}

export interface MovingPlatform {
  x: number;
  y: number;
  w: number;
  h: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  speed: number;
  phase: number;
  vx: number;
  vy: number;
}

export interface EnemySpawn {
  kind: EnemyKind;
  x: number; // in tiles
  y: number; // in tiles
  dir?: number;
  patrolMin?: number;
  patrolMax?: number;
}

export type EnemyKind =
  | 'shroom'
  | 'turtle_green'
  | 'turtle_red'
  | 'flyer'
  | 'piranha'
  | 'boo'
  | 'thwomp'
  | 'lava_bubble'
  | 'spiky'
  | 'boss_ignis';

export interface DoorLink {
  x: number; // tiles
  y: number; // tiles
  targetX: number; // tiles
  targetY: number; // tiles
  isSecretExit?: boolean;
  label?: string;
}

export interface LevelGoal {
  x: number; // tiles
  topY: number; // tiles
  bottomY: number; // tiles
  secret?: boolean;
}

export interface LevelData {
  id: string;
  code: string;
  name: string;
  biome: Biome;
  width: number;
  height: number;
  timeLimit: number;
  spawnX: number; // tiles
  spawnY: number; // tiles
  tiles: Uint8Array;
  enemies: EnemySpawn[];
  platforms: Array<{
    x: number;
    y: number;
    w: number;
    endX: number;
    endY: number;
    speed: number;
  }>;
  doors: DoorLink[];
  goal?: LevelGoal;
  secretGoal?: LevelGoal;
  hasSwitch?: { x: number; y: number };
  hasBoss?: boolean;
  music: Biome;
  hint?: string;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: 1 | -1;
  grounded: boolean;
  onSlope: boolean;
  power: PowerState;
  ridingDino: boolean;
  dinoTongueTimer: number;
  dinoTongueDir: 1 | -1;
  dinoFlutterUsed: boolean;
  dinoHasFire: boolean;
  invulnTimer: number;
  starTimer: number;
  spinJumping: boolean;
  crouching: boolean;
  skidding: boolean;
  runCharge: number; // 0..1 P-meter
  capeFlying: boolean;
  capeGlide: boolean;
  capeDive: boolean;
  carryingShell: EnemyEntity | null;
  coyoteTimer: number;
  jumpBuffer: number;
  fireCooldown: number;
  animTime: number;
  dead: boolean;
  deadTimer: number;
  hitStop: number;
  checkpointReached: boolean;
  checkpointX: number;
  checkpointY: number;
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  baseX: number;
  baseY: number;
  facing: 1 | -1;
  alive: boolean;
  squished: boolean;
  squishTimer: number;
  shell: boolean;
  shellMoving: boolean;
  carried: boolean;
  hp: number;
  maxHp: number;
  phaseTimer: number;
  state: string;
  animTime: number;
  invulnTimer: number;
  removed: boolean;
  patrolMin?: number;
  patrolMax?: number;
}

export interface ItemEntity {
  id: number;
  kind: ItemKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  emergeTimer: number;
  targetY: number;
  animTime: number;
  removed: boolean;
}

export interface ProjectileEntity {
  kind: 'player_fire' | 'dino_fire' | 'boss_fire';
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  bounces: number;
  life: number;
  removed: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  shape?: 'square' | 'circle' | 'star' | 'shard' | 'smoke' | 'ring';
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean;
  jumpPressed: boolean;
  spin: boolean;
  spinPressed: boolean;
  run: boolean;
  runPressed: boolean;
  pausePressed: boolean;
  reservePressed: boolean;
}

export interface SaveData {
  cleared: Record<string, boolean>;
  secretCleared: Record<string, boolean>;
  dragonCoins: Record<string, number>;
  greenSwitch: boolean;
  lives: number;
  coins: number;
  score: number;
  power: PowerState;
  reserve: ItemKind | null;
  ridingDino: boolean;
  currentNodeId: string;
  muted: boolean;
}

export interface WorldNode {
  id: string;
  levelId?: string;
  code: string;
  name: string;
  x: number; // in 480x270 overworld coords
  y: number;
  type: 'start' | 'stage' | 'palace' | 'ghost' | 'castle' | 'bridge';
  neighbors: Array<{
    dir: 'left' | 'right' | 'up' | 'down';
    targetId: string;
    requires?: 'clear' | 'secret' | 'always';
    fromLevel?: string;
  }>;
  biome: Biome;
}

export interface HudSnapshot {
  mode: GameMode;
  levelCode: string;
  levelName: string;
  score: number;
  coins: number;
  lives: number;
  time: number;
  dragonCoins: number;
  power: PowerState;
  reserve: ItemKind | null;
  greenSwitch: boolean;
  ridingDino: boolean;
  bossHp: number;
  bossMaxHp: number;
  muted: boolean;
  runCharge: number;
  clearSecret: boolean;
  clearBonus: number;
  currentNodeName: string;
  currentNodeCode: string;
  currentNodeCleared: boolean;
  currentNodeDragonCoins: number;
  hint?: string;
  totalCleared: number;
  totalStages: number;
}
