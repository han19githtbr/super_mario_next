import { RetroAudio } from './audio';
import {
  ALL_STAGE_IDS,
  buildLevel,
  findWorldNode,
  getWorldMap,
  isNodeUnlockedGlobal,
  isWorldUnlocked,
  WORLD_MAPS,
} from './levels';
import { drawLevelFrame, drawOverworld } from './renderer';
import {
  deleteSlot,
  exportSaveJson,
  getActiveSlot,
  importSaveJson,
  listSaveSlots,
  loadSave,
  loadSlot,
  persistSave,
  requestPersistentStorage,
  resetSave,
  saveToSlot,
  setActiveSlot,
  SLOT_LABELS,
} from './storage';
import {
  DonutPlatformState,
  EnemyEntity,
  FIXED_DT,
  FloatingText,
  GameMode,
  HudSnapshot,
  InputState,
  ItemEntity,
  ItemKind,
  LevelData,
  MovingPlatform,
  Particle,
  PlayerState,
  ProjectileEntity,
  SaveData,
  SavedStageState,
  SaveSlotId,
  SaveSlotSummary,
  SwitchColor,
  TILE,
  TileId,
  VIEW_H,
  VIEW_W,
  WorldId,
} from './types';

function isSolidTile(id: number, switches: Record<SwitchColor, boolean>): boolean {
  switch (id) {
    case TileId.GrassTop:
    case TileId.Dirt:
    case TileId.GrassLeft:
    case TileId.GrassRight:
    case TileId.Stone:
    case TileId.Brick:
    case TileId.QuestionCoin:
    case TileId.QuestionPower:
    case TileId.QuestionEgg:
    case TileId.QuestionOneUp:
    case TileId.QuestionStar:
    case TileId.UsedBlock:
    case TileId.PipeTopL:
    case TileId.PipeTopR:
    case TileId.PipeBodyL:
    case TileId.PipeBodyR:
    case TileId.WarpPipeTopL:
    case TileId.WarpPipeTopR:
    case TileId.CastleBrick:
    case TileId.YellowTurnBlock:
    case TileId.WoodLog:
    case TileId.GhostFloor:
    case TileId.GhostWall:
    case TileId.CaveGround:
    case TileId.CaveRock:
    case TileId.NoteBlock:
    case TileId.BillBlaster:
    case TileId.IceTop:
    case TileId.IceBody:
    case TileId.StarRoadTile:
      return true;
    case TileId.GreenSwitchBlock:
      return switches.green;
    case TileId.YellowSwitchBlock:
      return switches.yellow;
    case TileId.BlueSwitchBlock:
      return switches.blue;
    case TileId.RedSwitchBlock:
      return switches.red;
    default:
      return false;
  }
}

function isOneWayTile(id: number): boolean {
  return id === TileId.Platform || id === TileId.CloudTop || id === TileId.BossBridge;
}

function isQuestionTile(id: number): boolean {
  return (
    id === TileId.QuestionCoin ||
    id === TileId.QuestionPower ||
    id === TileId.QuestionEgg ||
    id === TileId.QuestionOneUp ||
    id === TileId.QuestionStar
  );
}

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

export class SuperDinoEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private audio = new RetroAudio();
  private onHudUpdate: (hud: HudSnapshot) => void;

  private mode: GameMode = 'title';
  private save: SaveData;
  private level: LevelData = buildLevel('1-1');
  private player: PlayerState;
  private enemies: EnemyEntity[] = [];
  private items: ItemEntity[] = [];
  private platforms: MovingPlatform[] = [];
  private donuts: DonutPlatformState[] = [];
  private blasters: Array<{ tx: number; ty: number; timer: number }> = [];
  private pSwitchSwappedBricks: number[] = [];
  private pSwitchTimer = 0;
  private pSwitchTickAccum = 0;
  private projectiles: ProjectileEntity[] = [];
  private particles: Particle[] = [];
  private popups: FloatingText[] = [];

  private nextId = 1;
  private worldTime = 0;
  private stageTimeLeft = 300;
  private stageDragonCoins = 0;
  private camX = 0;
  private camY = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private clearTimer = 0;
  private clearSecret = false;
  private clearBonus = 0;
  private clearLabel = '';
  private worldUnlockBanner: string | null = null;
  private unlockedWorldTarget: WorldId | null = null;
  private activeSlot: SaveSlotId = 1;
  private saveToast: string | null = null;
  private saveToastTimer = 0;
  private stageClearTransitioning = false;
  private irisRadius: number | null = null;
  private irisDir: 'open' | 'close' | null = null;
  private afterIris: (() => void) | null = null;

  // Overworld cursor smoothing
  private mapX = 84;
  private mapY = 185;
  private mapMoveCooldown = 0;

  private input: InputState = {
    left: false,
    right: false,
    up: false,
    down: false,
    jump: false,
    jumpPressed: false,
    spin: false,
    spinPressed: false,
    run: false,
    runPressed: false,
    pausePressed: false,
    reservePressed: false,
  };

  private rafId: number | null = null;
  private lastTs = 0;
  private accum = 0;
  private hudTimer = 0;
  private pausedRendering = false;
  private resizeObserver: ResizeObserver | null = null;
  private renderScaleX = 3;
  private renderScaleY = 3;

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (hud: HudSnapshot) => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Could not initialize 2D context');
    this.ctx = context;
    this.onHudUpdate = onHudUpdate;

    this.syncCanvasSize();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.syncCanvasSize());
      this.resizeObserver.observe(canvas);
    }

    this.activeSlot = getActiveSlot();
    this.save = loadSave();
    requestPersistentStorage();
    this.audio.setMuted(this.save.muted);

    const startNode = findWorldNode(this.save.currentNodeId);
    this.save.currentWorldId = startNode.worldId ?? this.save.currentWorldId ?? 1;
    this.mapX = startNode.x;
    this.mapY = startNode.y;

    this.player = this.createPlayer(3 * TILE, 12 * TILE);
    this.loadStage(this.save.currentNodeId || '1-1', false);
    this.emitHud();
  }

  private createPlayer(x: number, y: number): PlayerState {
    const isBig = this.save.power !== 'small';
    const h = isBig ? 26 : 16;
    return {
      x,
      y: y + (16 - h),
      vx: 0,
      vy: 0,
      w: 12,
      h,
      facing: 1,
      grounded: false,
      onSlope: false,
      power: this.save.power,
      ridingDino: this.save.ridingDino,
      dinoTongueTimer: 0,
      dinoTongueDir: 1,
      dinoFlutterUsed: false,
      dinoHasFire: false,
      invulnTimer: 0,
      starTimer: 0,
      spinJumping: false,
      crouching: false,
      skidding: false,
      runCharge: 0,
      capeFlying: false,
      capeGlide: false,
      capeDive: false,
      carryingShell: null,
      coyoteTimer: 0,
      jumpBuffer: 0,
      fireCooldown: 0,
      animTime: 0,
      dead: false,
      deadTimer: 0,
      hitStop: 0,
      checkpointReached: false,
      checkpointX: x,
      checkpointY: y,
      stompCombo: 0,
      hasKey: false,
      capeSpinTimer: 0,
      swimStrokeTimer: 0,
      doorCooldown: 0,
    };
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTs = performance.now();
    const loop = (ts: number) => {
      this.rafId = window.requestAnimationFrame(loop);
      if (this.pausedRendering) {
        this.lastTs = ts;
        return;
      }
      const rawDt = Math.min(0.05, Math.max(0, (ts - this.lastTs) / 1000));
      this.lastTs = ts;
      this.accum += rawDt;

      while (this.accum >= FIXED_DT) {
        this.step(FIXED_DT);
        this.accum -= FIXED_DT;
      }

      this.render();
    };
    this.rafId = window.requestAnimationFrame(loop);
  }

  public stop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.audio.dispose();
  }

  private syncCanvasSize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const cssW = rect.width > 0 ? rect.width : VIEW_W * 3;
    const cssH = rect.height > 0 ? rect.height : VIEW_H * 3;
    // Render at crisp Retina/HD backing resolution (at least 3x = 1440x810, up to 2880px wide)
    const maxW = 2880;
    const rawW = Math.round(cssW * dpr);
    const rawH = Math.round(cssH * dpr);
    const clampScale = rawW > maxW ? maxW / rawW : 1;
    const targetW = Math.max(VIEW_W * 3, Math.round(rawW * clampScale));
    const targetH = Math.max(VIEW_H * 3, Math.round(rawH * clampScale));
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    this.renderScaleX = targetW / VIEW_W;
    this.renderScaleY = targetH / VIEW_H;
  }

  public setPausedRendering(paused: boolean): void {
    this.pausedRendering = paused;
  }

  public unlockAudio(): void {
    this.audio.unlock();
    if (this.mode === 'title') this.audio.playMusic('title');
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    const m = this.audio.toggleMute();
    this.save.muted = m;
    persistSave(this.save);
    this.emitHud();
    return m;
  }

  public setInputState(partial: Partial<InputState>): void {
    if (partial.jump && !this.input.jump) this.input.jumpPressed = true;
    if (partial.spin && !this.input.spin) this.input.spinPressed = true;
    if (partial.run && !this.input.run) this.input.runPressed = true;
    if (partial.pausePressed) this.input.pausePressed = true;
    if (partial.reservePressed) this.input.reservePressed = true;
    Object.assign(this.input, {
      ...partial,
      jumpPressed: this.input.jumpPressed,
      spinPressed: this.input.spinPressed,
      runPressed: this.input.runPressed,
      pausePressed: this.input.pausePressed,
      reservePressed: this.input.reservePressed,
    });
  }

  public startNewGame(): void {
    this.audio.unlock();
    this.audio.sfx('map_enter');
    this.save = resetSave();
    this.save.muted = this.audio.isMuted();
    this.save.currentWorldId = 1;
    const first = getWorldMap(1).nodes[0];
    this.mapX = first.x;
    this.mapY = first.y;
    this.worldUnlockBanner = null;
    this.openOverworld();
  }

  public switchWorld(worldId: WorldId): void {
    if (!isWorldUnlocked(worldId, this.save)) {
      this.audio.sfx('bump');
      return;
    }
    this.audio.unlock();
    this.audio.sfx('map_move');
    const world = getWorldMap(worldId);
    this.save.currentWorldId = worldId;
    this.save.currentNodeId = world.entryNodeId;
    const entry = findWorldNode(world.entryNodeId);
    this.mapX = entry.x;
    this.mapY = entry.y;
    this.worldUnlockBanner = null;
    persistSave(this.save);
    this.emitHud();
  }

  public cycleWorld(delta: number): void {
    const order: WorldId[] = [1, 2, 3, 4];
    const unlocked = order.filter((w) => isWorldUnlocked(w, this.save));
    if (unlocked.length <= 1) return;
    const idx = unlocked.indexOf(this.save.currentWorldId);
    const next = unlocked[(idx + delta + unlocked.length) % unlocked.length];
    this.switchWorld(next);
  }

  public continueGame(): void {
    this.audio.unlock();
    this.audio.sfx('map_enter');
    this.openOverworld();
  }

  public openOverworld(): void {
    this.mode = 'overworld';
    this.stageClearTransitioning = false;
    this.afterIris = null;
    this.irisDir = 'open';
    this.irisRadius = 0;
    const cur = findWorldNode(this.save.currentNodeId);
    if (cur.worldId) this.save.currentWorldId = cur.worldId;
    this.mapX = cur.x;
    this.mapY = cur.y;
    this.audio.playMusic('overworld');
    this.emitHud();
  }

  public enterStage(stageId: string): void {
    if (!this.isNodeUnlocked(stageId) || this.irisDir === 'close') return;
    this.audio.unlock();
    this.audio.sfx('map_enter');
    this.worldUnlockBanner = null;
    this.save.currentNodeId = stageId;
    const node = findWorldNode(stageId);
    if (node.worldId) this.save.currentWorldId = node.worldId;
    persistSave(this.save);
    this.triggerIrisClose(() => {
      this.loadStage(stageId, false);
      this.mode = 'playing';
      this.audio.playMusic(this.level.music);
      this.irisDir = 'open';
      this.irisRadius = 0;
      this.emitHud();
    });
  }

  public restartCurrentStage(): void {
    this.audio.unlock();
    this.stageClearTransitioning = false;
    this.afterIris = null;
    this.irisDir = null;
    this.irisRadius = null;
    this.save.savedStage = null;
    persistSave(this.save);
    this.loadStage(this.level.id, false);
    this.mode = 'playing';
    this.audio.playMusic(this.level.music);
    this.emitHud();
  }

  private showSaveToast(msg: string): void {
    this.saveToast = msg;
    this.saveToastTimer = 2.6;
    this.emitHud();
  }

  private captureStageSnapshot(): SavedStageState {
    const p = this.player;
    return {
      levelId: this.level.id,
      levelCode: this.level.code,
      levelName: this.level.name,
      x: Math.round(p.x),
      y: Math.round(p.y),
      facing: p.facing,
      power: p.power,
      ridingDino: p.ridingDino,
      dinoHasFire: p.dinoHasFire,
      checkpointReached: p.checkpointReached,
      checkpointX: Math.round(p.checkpointX),
      checkpointY: Math.round(p.checkpointY),
      timeLeft: Math.max(30, Math.round(this.stageTimeLeft)),
      dragonCoins: this.stageDragonCoins,
      hasKey: p.hasKey,
      savedAt: Date.now(),
    };
  }

  public saveCurrentStage(silent = false): boolean {
    if (this.mode !== 'playing' && this.mode !== 'paused') {
      persistSave(this.save);
      if (!silent) {
        this.audio.sfx('checkpoint');
        this.showSaveToast(`💾 Progresso salvo no ${SLOT_LABELS[this.activeSlot]}!`);
      }
      return true;
    }
    if (this.player.dead) return false;
    const snap = this.captureStageSnapshot();
    this.save.savedStage = snap;
    this.save.power = this.player.power;
    this.save.ridingDino = this.player.ridingDino;
    this.save.currentNodeId = this.level.id;
    if (this.level.worldId) this.save.currentWorldId = this.level.worldId;
    saveToSlot(this.activeSlot, this.save);
    if (!silent) {
      this.audio.sfx('checkpoint');
      this.showSaveToast(`💾 Fase ${snap.levelCode} salva no ${SLOT_LABELS[this.activeSlot]}!`);
    }
    return true;
  }

  public autoSaveOnBackground(): void {
    if (this.mode === 'playing' || this.mode === 'paused') {
      this.saveCurrentStage(true);
    } else if (this.mode === 'overworld') {
      saveToSlot(this.activeSlot, this.save);
    }
  }

  public resumeSavedStage(): void {
    const snap = this.save.savedStage;
    if (!snap || !this.isNodeUnlocked(snap.levelId)) {
      this.openOverworld();
      return;
    }
    this.audio.unlock();
    this.audio.sfx('map_enter');
    this.worldUnlockBanner = null;
    this.save.currentNodeId = snap.levelId;
    const node = findWorldNode(snap.levelId);
    if (node.worldId) this.save.currentWorldId = node.worldId;
    this.save.power = snap.power;
    this.save.ridingDino = snap.ridingDino;

    this.triggerIrisClose(() => {
      this.loadStage(snap.levelId, false);
      const p = this.player;
      p.x = Math.max(4, Math.min(this.level.width * TILE - p.w - 4, snap.x));
      p.y = Math.max(8, Math.min(this.level.height * TILE - p.h - 4, snap.y));
      p.facing = snap.facing;
      p.power = snap.power;
      p.h = snap.power === 'small' ? 16 : 26;
      p.ridingDino = snap.ridingDino;
      p.dinoHasFire = snap.dinoHasFire;
      p.checkpointReached = snap.checkpointReached;
      p.checkpointX = snap.checkpointX;
      p.checkpointY = snap.checkpointY;
      p.hasKey = snap.hasKey;
      p.invulnTimer = 1.2;
      this.stageTimeLeft = Math.max(30, snap.timeLeft);
      this.stageDragonCoins = snap.dragonCoins;
      this.camX = Math.max(0, Math.min(this.level.width * TILE - VIEW_W, p.x - VIEW_W * 0.4));
      this.camY = Math.max(0, Math.min(this.level.height * TILE - VIEW_H, p.y - VIEW_H * 0.55));
      this.mode = 'playing';
      this.audio.playMusic(this.level.music);
      this.irisDir = 'open';
      this.irisRadius = 0;
      this.showSaveToast(`▶ Fase ${snap.levelCode} retomada!`);
      this.emitHud();
    });
  }

  public getSaveSlots(): SaveSlotSummary[] {
    return listSaveSlots(this.activeSlot);
  }

  public saveGameToSlot(slot: SaveSlotId): void {
    this.activeSlot = slot;
    setActiveSlot(slot);
    if ((this.mode === 'playing' || this.mode === 'paused') && !this.player.dead) {
      this.save.savedStage = this.captureStageSnapshot();
      this.save.power = this.player.power;
      this.save.ridingDino = this.player.ridingDino;
      this.save.currentNodeId = this.level.id;
      if (this.level.worldId) this.save.currentWorldId = this.level.worldId;
    }
    saveToSlot(slot, this.save);
    this.audio.unlock();
    this.audio.sfx('checkpoint');
    this.showSaveToast(`💾 Salvo no ${SLOT_LABELS[slot]}!`);
  }

  public loadSaveSlot(slot: SaveSlotId, resumeStageIfPresent = false): void {
    this.activeSlot = slot;
    setActiveSlot(slot);
    this.save = loadSlot(slot);
    this.audio.unlock();
    this.audio.setMuted(this.save.muted);
    const node = findWorldNode(this.save.currentNodeId);
    this.save.currentWorldId = node.worldId ?? this.save.currentWorldId ?? 1;
    this.mapX = node.x;
    this.mapY = node.y;
    this.worldUnlockBanner = null;
    if (resumeStageIfPresent && this.save.savedStage) {
      this.resumeSavedStage();
      return;
    }
    this.openOverworld();
    this.showSaveToast(`📂 ${SLOT_LABELS[slot]} carregado!`);
  }

  public deleteSaveSlot(slot: SaveSlotId): void {
    deleteSlot(slot);
    if (slot === this.activeSlot) {
      this.save = loadSlot(slot);
      this.save.muted = this.audio.isMuted();
      this.mapX = getWorldMap(1).nodes[0].x;
      this.mapY = getWorldMap(1).nodes[0].y;
    }
    this.audio.sfx('break');
    this.showSaveToast(`🗑 ${SLOT_LABELS[slot]} apagado.`);
  }

  public exportActiveSlotBackup(slot?: SaveSlotId): string {
    return exportSaveJson(slot ?? this.activeSlot);
  }

  public importBackupToSlot(slot: SaveSlotId, jsonText: string): { ok: true } | { ok: false; error: string } {
    const res = importSaveJson(slot, jsonText);
    if (!res.ok) return res;
    this.activeSlot = slot;
    this.save = res.save;
    const node = findWorldNode(this.save.currentNodeId);
    this.save.currentWorldId = node.worldId ?? 1;
    this.mapX = node.x;
    this.mapY = node.y;
    this.openOverworld();
    this.showSaveToast(`✅ Backup importado no ${SLOT_LABELS[slot]}!`);
    return { ok: true };
  }

  public togglePause(): void {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this.audio.sfx('pause');
      this.emitHud();
    } else if (this.mode === 'paused') {
      this.mode = 'playing';
      this.audio.sfx('pause');
      this.emitHud();
    }
  }

  public triggerReserve(): void {
    if (this.mode !== 'playing' || !this.save.reserve) return;
    const item = this.save.reserve;
    this.save.reserve = null;
    persistSave(this.save);
    this.audio.sfx('reserve');
    this.spawnItem(item, this.player.x, Math.max(24, this.camY + 24), false);
    this.addPopup(this.player.x + 8, this.player.y - 10, 'RESERVA!', '#ffe066');
    this.emitHud();
  }

  private triggerIrisClose(cb: () => void): void {
    if (this.irisDir === 'close') return;
    this.irisDir = 'close';
    this.irisRadius = 560;
    this.afterIris = cb;
  }

  private isNodeUnlocked(nodeId: string): boolean {
    return isNodeUnlockedGlobal(nodeId, this.save);
  }

  private loadStage(id: string, useCheckpoint: boolean): void {
    this.level = buildLevel(id);
    const keepCp = useCheckpoint && this.player?.checkpointReached;
    const spawnX = keepCp ? this.player.checkpointX : this.level.spawnX * TILE;
    const spawnY = keepCp ? this.player.checkpointY : this.level.spawnY * TILE;

    this.player = this.createPlayer(spawnX, spawnY);
    if (keepCp) {
      this.player.checkpointReached = true;
      this.player.checkpointX = spawnX;
      this.player.checkpointY = spawnY;
    }

    this.enemies = this.level.enemies.map((sp) => this.makeEnemy(sp.kind, sp.x * TILE, sp.y * TILE, sp.dir));
    this.items = [];
    this.projectiles = [];
    this.particles = [];
    this.popups = [];
    this.pSwitchTimer = 0;
    this.pSwitchSwappedBricks = [];
    this.donuts = [];
    this.blasters = [];
    for (let y = 0; y < this.level.height; y++) {
      for (let x = 0; x < this.level.width; x++) {
        const tid = this.level.tiles[y * this.level.width + x];
        if (tid === TileId.DonutLift) {
          this.donuts.push({ tx: x, ty: y, x: x * TILE, y: y * TILE, state: 'idle', timer: 0, vy: 0 });
        } else if (tid === TileId.BillBlaster) {
          this.blasters.push({ tx: x, ty: y, timer: 1.5 + (x % 3) * 0.7 });
        }
      }
    }
    this.platforms = this.level.platforms.map((p) => ({
      x: p.x * TILE,
      y: p.y * TILE,
      w: p.w * TILE,
      h: 10,
      startX: p.x * TILE,
      startY: p.y * TILE,
      endX: p.endX * TILE,
      endY: p.endY * TILE,
      speed: p.speed,
      phase: 0,
      vx: 0,
      vy: 0,
    }));

    this.stageTimeLeft = this.level.timeLimit;
    this.stageDragonCoins = 0;
    this.camX = Math.max(0, Math.min(this.level.width * TILE - VIEW_W, this.player.x - VIEW_W * 0.35));
    this.camY = Math.max(0, Math.min(this.level.height * TILE - VIEW_H, this.player.y - VIEW_H * 0.55));
  }

  private makeEnemy(kind: EnemyEntity['kind'], x: number, y: number, dir = -1): EnemyEntity {
    const id = this.nextId++;
    const isBoss = kind === 'boss_ignis' || kind === 'boss_mago' || kind === 'boss_gelo';
    const isThwomp = kind === 'thwomp';
    const isTall =
      kind === 'turtle_green' ||
      kind === 'turtle_red' ||
      kind === 'flyer' ||
      kind === 'piranha' ||
      kind === 'dry_bones';
    const bossHp = kind === 'boss_ignis' && this.level.id === '4-4' ? 7 : isBoss ? 6 : 1;
    return {
      id,
      kind,
      x,
      y,
      vx:
        kind === 'boo' || isThwomp || kind === 'piranha' || kind === 'lava_bubble'
          ? 0
          : kind === 'bullet_bill'
          ? (dir || -1) * 135
          : kind === 'cheep'
          ? (dir || -1) * 42
          : (dir || -1) * 32,
      vy: 0,
      w: isBoss ? 36 : isThwomp ? 28 : 14,
      h: isBoss ? 38 : isThwomp ? 28 : isTall ? 20 : 14,
      baseX: x,
      baseY: y,
      facing: (dir >= 0 ? 1 : -1) as 1 | -1,
      alive: true,
      squished: false,
      squishTimer: 0,
      shell: false,
      shellMoving: false,
      carried: false,
      hp: bossHp,
      maxHp: bossHp,
      phaseTimer: 0,
      state: 'idle',
      animTime: 0,
      invulnTimer: 0,
      removed: false,
    };
  }

  private spawnItem(kind: ItemKind, x: number, y: number, emerge = true): void {
    const item: ItemEntity = {
      id: this.nextId++,
      kind,
      x: x + 1,
      y: emerge ? y : y,
      vx: kind === 'flower' || kind === 'feather' ? 0 : 48,
      vy: kind === 'star' ? -180 : 0,
      w: 14,
      h: 14,
      emergeTimer: emerge ? 0.4 : 0,
      targetY: y - TILE,
      animTime: 0,
      removed: false,
    };
    this.items.push(item);
  }

  private addBurst(x: number, y: number, color: string, count = 8, speed = 110, shape: Particle['shape'] = 'square'): void {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = speed * (0.45 + Math.random() * 0.65);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 45,
        size: shape === 'smoke' ? 4 + Math.random() * 3 : 2 + Math.floor(Math.random() * 3),
        color,
        life: 0.4 + Math.random() * 0.25,
        maxLife: 0.65,
        gravity: shape === 'smoke' ? -20 : 280,
        shape,
      });
    }
  }

  private addPopup(x: number, y: number, text: string, color = '#fff7a8'): void {
    this.popups.push({ x, y, text, color, life: 0.85, maxLife: 0.85 });
  }

  private shake(intensity: number, dur = 0.22): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, dur);
  }

  private addScore(points: number, x?: number, y?: number, color = '#fff7a8'): void {
    this.save.score += points;
    if (x !== undefined && y !== undefined) {
      this.addPopup(x, y, `${points}`, color);
    }
  }

  private addCoin(count = 1, x?: number, y?: number): void {
    this.save.coins += count;
    this.addScore(100 * count);
    if (x !== undefined && y !== undefined) {
      this.addBurst(x, y, '#ffd924', 5, 85, 'circle');
    }
    if (this.save.coins >= 100) {
      this.save.coins -= 100;
      this.save.lives = Math.min(99, this.save.lives + 1);
      this.audio.sfx('oneup');
      this.addPopup(this.player.x + 6, this.player.y - 12, '1UP!', '#6eff78');
    } else {
      this.audio.sfx('coin');
    }
  }

  // =========================================================================
  // MAIN SIMULATION STEP
  // =========================================================================
  private step(dt: number): void {
    this.worldTime += dt;

    // Iris wipe update
    if (this.irisDir === 'open' && this.irisRadius !== null) {
      this.irisRadius += dt * 760;
      if (this.irisRadius >= 560) {
        this.irisRadius = null;
        this.irisDir = null;
      }
    } else if (this.irisDir === 'close' && this.irisRadius !== null) {
      this.irisRadius -= dt * 760;
      if (this.irisRadius <= 0) {
        this.irisRadius = 0;
        this.irisDir = null;
        const cb = this.afterIris;
        this.afterIris = null;
        if (cb) cb();
      }
    }

    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.saveToastTimer > 0) {
      this.saveToastTimer -= dt;
      if (this.saveToastTimer <= 0) {
        this.saveToast = null;
        this.emitHud();
      }
    }

    // Handle one-shot pause / reserve triggers
    if (this.input.pausePressed) {
      this.input.pausePressed = false;
      if (this.mode === 'playing' || this.mode === 'paused') {
        this.togglePause();
      }
    }
    if (this.input.reservePressed) {
      this.input.reservePressed = false;
      this.triggerReserve();
    }

    if (this.mode === 'title') {
      // Gentle showcase scroll of Stage 1-1!
      this.camX = (this.worldTime * 24) % Math.max(100, this.level.width * TILE - VIEW_W);
      this.player.animTime += dt;
      this.consumePressed();
      return;
    }

    if (this.mode === 'overworld') {
      this.stepOverworld(dt);
      this.consumePressed();
      return;
    }

    if (this.mode === 'paused' || this.mode === 'game_over' || this.mode === 'ending') {
      this.consumePressed();
      return;
    }

    if (this.mode === 'stage_clear') {
      this.clearTimer -= dt;
      this.updateParticles(dt);
      this.updatePopups(dt);
      if (this.clearTimer <= 0 && !this.stageClearTransitioning) {
        this.stageClearTransitioning = true;
        if (this.level.id === '4-4') {
          this.mode = 'ending';
          this.emitHud();
        } else if (this.unlockedWorldTarget) {
          const targetWorld = this.unlockedWorldTarget;
          this.unlockedWorldTarget = null;
          this.triggerIrisClose(() => {
            this.switchWorld(targetWorld);
            this.openOverworld();
            this.worldUnlockBanner = `🌟 ${getWorldMap(targetWorld).name.toUpperCase()} DESBLOQUEADO!`;
            this.audio.sfx('world_unlock');
            this.emitHud();
          });
        } else {
          this.triggerIrisClose(() => this.openOverworld());
        }
      }
      this.consumePressed();
      return;
    }

    if (this.mode === 'player_dead') {
      this.player.deadTimer += dt;
      this.player.vy += 680 * dt;
      this.player.y += this.player.vy * dt;
      this.updateParticles(dt);
      if (this.player.deadTimer > 2.0) {
        if (this.save.lives <= 0) {
          this.mode = 'game_over';
          this.audio.stopMusic();
          this.audio.sfx('gameover');
          this.emitHud();
        } else {
          this.loadStage(this.level.id, true);
          this.mode = 'playing';
          this.audio.playMusic(this.level.music);
          this.irisDir = 'open';
          this.irisRadius = 0;
          this.emitHud();
        }
      }
      this.consumePressed();
      return;
    }

    // Active Gameplay!
    if (this.player.hitStop > 0) {
      this.player.hitStop -= dt;
      this.consumePressed();
      return;
    }

    this.stageTimeLeft = Math.max(0, this.stageTimeLeft - dt);
    if (this.stageTimeLeft <= 0 && !this.player.dead) {
      this.killPlayer();
    }

    this.stepPlatforms(dt);
    this.stepDonuts(dt);
    this.stepBlasters(dt);
    this.stepPSwitch(dt);
    this.stepPlayer(dt);
    this.stepEnemies(dt);
    this.stepItems(dt);
    this.stepProjectiles(dt);
    this.updateParticles(dt);
    this.updatePopups(dt);
    this.updateCamera(dt);

    // Boss music switch when entering boss arena
    if (this.level.hasBoss) {
      const boss = this.enemies.find(
        (e) =>
          (e.kind === 'boss_ignis' || e.kind === 'boss_mago' || e.kind === 'boss_gelo') &&
          e.alive &&
          !e.removed
      );
      if (boss && Math.abs(this.player.x - boss.x) < 340) {
        this.audio.playMusic('boss');
      }
    }

    this.hudTimer += dt;
    if (this.hudTimer >= 0.08) {
      this.hudTimer = 0;
      this.emitHud();
    }

    this.consumePressed();
  }

  private consumePressed(): void {
    this.input.jumpPressed = false;
    this.input.spinPressed = false;
    this.input.runPressed = false;
  }

  private stepOverworld(dt: number): void {
    const cur = findWorldNode(this.save.currentNodeId);
    this.mapX += (cur.x - this.mapX) * Math.min(1, dt * 10);
    this.mapY += (cur.y - this.mapY) * Math.min(1, dt * 10);

    if (this.mapMoveCooldown > 0) {
      this.mapMoveCooldown -= dt;
    } else {
      let dir: 'left' | 'right' | 'up' | 'down' | null = null;
      if (this.input.left) dir = 'left';
      else if (this.input.right) dir = 'right';
      else if (this.input.up) dir = 'up';
      else if (this.input.down) dir = 'down';

      if (dir) {
        const edge = cur.neighbors.find((n) => n.dir === dir);
        if (edge && this.isNodeUnlocked(edge.targetId)) {
          this.save.currentNodeId = edge.targetId;
          persistSave(this.save);
          this.audio.sfx('map_move');
          this.mapMoveCooldown = 0.24;
          this.emitHud();
        }
      }
    }

    if (this.input.jumpPressed || this.input.spinPressed) {
      if (cur.levelId) {
        this.enterStage(cur.levelId);
      }
    }
  }

  private stepDonuts(dt: number): void {
    for (const d of this.donuts) {
      if (d.state === 'shake') {
        d.timer -= dt;
        if (d.timer <= 0) {
          d.state = 'fall';
          d.vy = 20;
        }
      } else if (d.state === 'fall') {
        d.vy = Math.min(340, d.vy + 620 * dt);
        d.y += d.vy * dt;
        if (d.y > this.level.height * TILE + 24) {
          d.state = 'respawn';
          d.timer = 3.2;
        }
      } else if (d.state === 'respawn') {
        d.timer -= dt;
        if (d.timer <= 0) {
          d.state = 'idle';
          d.x = d.tx * TILE;
          d.y = d.ty * TILE;
          d.vy = 0;
        }
      }
    }
  }

  private stepBlasters(dt: number): void {
    for (const bl of this.blasters) {
      const bx = bl.tx * TILE;
      const by = bl.ty * TILE;
      const dist = Math.abs(this.player.x - bx);
      if (dist > 340 || dist < 36) continue;
      bl.timer -= dt;
      if (bl.timer <= 0) {
        bl.timer = 3.4;
        const dir = this.player.x < bx ? -1 : 1;
        this.enemies.push(this.makeEnemy('bullet_bill', bx + (dir > 0 ? 12 : -12), by + 2, dir));
        this.addBurst(bx + (dir > 0 ? 16 : 0), by + 8, '#e2e8f0', 5, 60, 'smoke');
        this.audio.sfx('bill');
      }
    }
  }

  private stepPSwitch(dt: number): void {
    if (this.pSwitchTimer <= 0) return;
    this.pSwitchTimer = Math.max(0, this.pSwitchTimer - dt);
    if (this.pSwitchTimer < 3.0 && this.pSwitchTimer > 0) {
      this.pSwitchTickAccum += dt;
      if (this.pSwitchTickAccum >= 0.35) {
        this.pSwitchTickAccum = 0;
        this.audio.sfx('pswitch_tick');
      }
    }
    if (this.pSwitchTimer <= 0) {
      // Revert bricks that weren't collected as coins!
      for (const idx of this.pSwitchSwappedBricks) {
        if (this.level.tiles[idx] === TileId.CoinTile) {
          this.level.tiles[idx] = TileId.Brick;
        }
      }
      this.pSwitchSwappedBricks = [];
      this.addPopup(this.player.x + 8, this.player.y - 12, 'P-SWITCH FIM', '#a8f0ff');
    }
  }

  private activatePSwitch(tx: number, ty: number): void {
    this.level.tiles[ty * this.level.width + tx] = TileId.Empty;
    this.pSwitchTimer = 10.0;
    this.pSwitchTickAccum = 0;
    this.pSwitchSwappedBricks = [];
    for (let i = 0; i < this.level.tiles.length; i++) {
      if (this.level.tiles[i] === TileId.Brick) {
        this.level.tiles[i] = TileId.CoinTile;
        this.pSwitchSwappedBricks.push(i);
      }
    }
    this.audio.sfx('pswitch');
    this.shake(3.5, 0.2);
    this.addBurst(tx * TILE + 8, ty * TILE, '#52c7ff', 14, 130, 'circle');
    this.addPopup(tx * TILE + 8, ty * TILE - 18, 'P-SWITCH! 10s', '#78dcff');
    this.emitHud();
  }

  private tryEnterDoor(): boolean {
    const p = this.player;
    if (p.doorCooldown > 0) return false;
    for (const d of this.level.doors) {
      const dx = d.x * TILE + 8;
      const dy = d.y * TILE + 8;
      if (Math.abs(p.x + p.w / 2 - dx) < 18 && Math.abs(p.y + p.h - (d.y + 1) * TILE) < 18) {
        if (d.requiresKey && !p.hasKey) {
          this.audio.sfx('bump');
          this.addPopup(dx, dy - 18, 'PRECISA CHAVE!', '#ffe066');
          return true;
        }
        p.doorCooldown = 0.45;
        this.audio.sfx('door');
        this.triggerIrisClose(() => {
          p.x = d.targetX * TILE;
          p.y = d.targetY * TILE;
          p.vx = 0;
          p.vy = 0;
          this.camX = Math.max(0, Math.min(this.level.width * TILE - VIEW_W, p.x - VIEW_W * 0.42));
          this.irisDir = 'open';
          this.irisRadius = 0;
        });
        return true;
      }
    }
    return false;
  }

  private tryEnterPipe(): boolean {
    const p = this.player;
    if (p.doorCooldown > 0) return false;
    for (const pipe of this.level.pipes ?? []) {
      const px = pipe.x * TILE + 16;
      const py = pipe.y * TILE;
      if (Math.abs(p.x + p.w / 2 - px) < 20 && Math.abs(p.y + p.h - py) < 14) {
        p.doorCooldown = 0.5;
        this.audio.sfx('pipe');
        this.triggerIrisClose(() => {
          p.x = pipe.targetX * TILE;
          p.y = pipe.targetY * TILE;
          p.vx = 0;
          p.vy = 0;
          this.camX = Math.max(0, Math.min(this.level.width * TILE - VIEW_W, p.x - VIEW_W * 0.42));
          this.camY = Math.max(0, Math.min(this.level.height * TILE - VIEW_H, p.y - VIEW_H * 0.5));
          this.irisDir = 'open';
          this.irisRadius = 0;
        });
        return true;
      }
    }
    return false;
  }

  private stepPlatforms(dt: number): void {
    for (const p of this.platforms) {
      const prevX = p.x;
      const prevY = p.y;
      p.phase += dt * p.speed;
      const t = Math.sin(p.phase) * 0.5 + 0.5;
      p.x = p.startX + (p.endX - p.startX) * t;
      p.y = p.startY + (p.endY - p.startY) * t;
      p.vx = (p.x - prevX) / dt;
      p.vy = (p.y - prevY) / dt;
    }
  }

  private stepPlayer(dt: number): void {
    const p = this.player;
    p.animTime += dt;
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    if (p.dinoTongueTimer > 0) p.dinoTongueTimer = Math.max(0, p.dinoTongueTimer - dt);
    if (p.capeSpinTimer > 0) p.capeSpinTimer = Math.max(0, p.capeSpinTimer - dt);
    if (p.swimStrokeTimer > 0) p.swimStrokeTimer = Math.max(0, p.swimStrokeTimer - dt);
    if (p.doorCooldown > 0) p.doorCooldown = Math.max(0, p.doorCooldown - dt);

    // Check Door entry (Up) and Warp Pipe entry (Down)
    if (this.input.up && this.tryEnterDoor()) return;
    if (this.input.down && p.grounded && this.tryEnterPipe()) return;

    const isWater = this.level.biome === 'water';
    const isIce = this.level.biome === 'snow';

    if (p.starTimer > 0) {
      p.starTimer -= dt;
      if (Math.random() < 0.45) {
        this.particles.push({
          x: p.x + Math.random() * p.w,
          y: p.y + Math.random() * p.h,
          vx: (Math.random() - 0.5) * 30,
          vy: -20 - Math.random() * 25,
          size: 3,
          color: ['#ffe033', '#52f7ff', '#ff70c8', '#78ff6e'][Math.floor(Math.random() * 4)],
          life: 0.3,
          maxLife: 0.3,
          gravity: 0,
        });
      }
      if (p.starTimer <= 0) {
        this.audio.playMusic(this.level.music);
      }
    }

    // Horizontal input
    const moveDir = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    p.crouching = p.grounded && this.input.down && moveDir === 0;
    const targetH = p.power !== 'small' && !p.crouching ? 26 : 16;
    if (targetH !== p.h) {
      p.y += p.h - targetH;
      p.h = targetH;
    }

    const maxSpeed = isWater ? (this.input.run ? 98 : 74) : this.input.run ? 174 : 114;
    const accel = p.grounded
      ? isIce
        ? 230
        : this.input.run
        ? 540
        : 420
      : isWater
      ? 210
      : 320;
    const friction = p.grounded ? (isIce ? 78 : 520) : isWater ? 115 : 80;

    p.skidding = false;
    if (moveDir !== 0 && !p.crouching) {
      if (p.grounded && Math.sign(p.vx) !== 0 && Math.sign(p.vx) !== moveDir && Math.abs(p.vx) > 65) {
        p.skidding = true;
        if (Math.random() < 0.5) {
          this.particles.push({
            x: p.x + p.w / 2,
            y: p.y + p.h,
            vx: -moveDir * 30,
            vy: -18,
            size: 3,
            color: '#fff9e6',
            life: 0.25,
            maxLife: 0.25,
            gravity: -10,
            shape: 'smoke',
          });
        }
      }
      p.facing = moveDir as 1 | -1;
      p.vx += moveDir * accel * dt;
      if (Math.abs(p.vx) > maxSpeed) p.vx = Math.sign(p.vx) * maxSpeed;
    } else {
      if (Math.abs(p.vx) <= friction * dt) p.vx = 0;
      else p.vx -= Math.sign(p.vx) * friction * dt;
    }

    // P-meter run charge for Cape Feather flight!
    if (p.grounded && this.input.run && Math.abs(p.vx) > 145) {
      p.runCharge = Math.min(1, p.runCharge + dt * 1.15);
    } else if (!p.capeFlying) {
      p.runCharge = Math.max(0, p.runCharge - dt * 0.9);
    }

    // Carrying & releasing a Koopa shell (Classic SMW!)
    if (p.carryingShell) {
      const sh = p.carryingShell;
      if (sh.removed || !sh.alive || !this.input.run) {
        if (!sh.removed && sh.alive) {
          sh.carried = false;
          sh.shellMoving = true;
          if (this.input.up) {
            sh.vx = p.vx * 0.25;
            sh.vy = -260;
            this.addPopup(sh.x, sh.y - 8, '↑ CHUTE!', '#ffe066');
          } else {
            sh.vx = p.facing * 230;
          }
          this.audio.sfx('kick');
        }
        p.carryingShell = null;
      } else {
        sh.x = p.x + (p.facing === 1 ? p.w - 1 : -sh.w + 1);
        sh.y = p.y + p.h - sh.h - 2;
        sh.facing = p.facing;
      }
    }

    // Action button: Fireball / Cape Spin / Dino Tongue
    if (this.input.runPressed && !p.carryingShell) {
      if (p.ridingDino && p.dinoTongueTimer <= 0) {
        if (p.dinoHasFire) {
          this.audio.sfx('fire');
          p.dinoHasFire = false;
          for (let i = -1; i <= 1; i++) {
            this.projectiles.push({
              kind: 'dino_fire',
              x: p.x + p.w / 2,
              y: p.y + 8,
              vx: p.facing * 200,
              vy: i * 50,
              w: 8,
              h: 8,
              bounces: 1,
              life: 1.5,
              removed: false,
            });
          }
        } else {
          p.dinoTongueTimer = 0.24;
          p.dinoTongueDir = p.facing;
          this.audio.sfx('dino_tongue');
        }
      } else if (p.power === 'fire' && p.fireCooldown <= 0) {
        this.audio.sfx('fire');
        p.fireCooldown = 0.24;
        this.projectiles.push({
          kind: 'player_fire',
          x: p.x + (p.facing === 1 ? p.w : -6),
          y: p.y + 8,
          vx: p.facing * 225,
          vy: 40,
          w: 7,
          h: 7,
          bounces: 0,
          life: 1.8,
          removed: false,
        });
      } else if (p.power === 'cape' && p.capeSpinTimer <= 0) {
        p.capeSpinTimer = 0.24;
        this.audio.sfx('cape_spin');
        this.addBurst(p.x + p.w / 2 + p.facing * 14, p.y + 12, '#ffe066', 6, 75, 'smoke');
      }
    }

    // Cape Spin attack knocks away adjacent enemies!
    if (p.capeSpinTimer > 0) {
      const rx = p.x - 10;
      const rw = p.w + 20;
      for (const e of this.enemies) {
        if (e.removed || !e.alive || e.kind === 'thwomp' || e.kind === 'boss_ignis' || e.kind === 'boss_mago' || e.kind === 'boss_gelo') continue;
        if (rectsOverlap(rx, p.y, rw, p.h, e.x, e.y, e.w, e.h)) {
          if (e.kind === 'dry_bones' && e.state !== 'collapsed') {
            e.state = 'collapsed';
            e.phaseTimer = 4.2;
            e.vx = 0;
            this.audio.sfx('dry_bones');
          } else {
            e.alive = false;
            e.removed = true;
            this.addScore(200, e.x, e.y - 6, '#ffe666');
            this.addBurst(e.x + 8, e.y + 8, '#ffe666', 8, 120);
            this.audio.sfx('kick');
          }
        }
      }
    }

    // Coyote time & jump buffer
    if (p.grounded) {
      p.coyoteTimer = 0.11;
      p.spinJumping = false;
      p.capeFlying = false;
      p.capeGlide = false;
      p.dinoFlutterUsed = false;
      p.stompCombo = 0;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    if (this.input.jumpPressed || this.input.spinPressed) {
      p.jumpBuffer = 0.12;
    } else {
      p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
    }

    // Swimming controls in Water biome!
    if (isWater) {
      if (this.input.jumpPressed || this.input.spinPressed) {
        p.vy = -148;
        p.grounded = false;
        p.swimStrokeTimer = 0.25;
        this.audio.sfx('swim');
        this.addBurst(p.x + p.w / 2, p.y + 2, '#ccf7ff', 3, 45, 'circle');
      }
      p.vy = Math.min(115, p.vy + 185 * dt);
      if (p.y < 16) p.y = 16;
    } else {
      // Normal / Air Jump takeoff!
      if (p.jumpBuffer > 0 && p.coyoteTimer > 0) {
        const spin = this.input.spinPressed || this.input.spin;
        const runBonus = Math.min(26, Math.abs(p.vx) * 0.14);
        if (spin) {
          p.vy = -(282 + runBonus);
          p.spinJumping = true;
          this.audio.sfx('spin');
        } else {
          p.vy = -(312 + runBonus);
          p.spinJumping = false;
          this.audio.sfx('jump');
          if (p.power === 'cape' && p.runCharge >= 0.85) {
            p.capeFlying = true;
            this.audio.sfx('cape');
            this.addBurst(p.x + p.w / 2, p.y + p.h, '#ffe666', 8, 90, 'smoke');
          }
        }
        p.grounded = false;
        p.coyoteTimer = 0;
        p.jumpBuffer = 0;
      } else if (this.input.spinPressed && !p.grounded && p.ridingDino) {
        // Mid-air Pip dismount to save yourself just like Yoshi in SMW!
        p.ridingDino = false;
        this.save.ridingDino = false;
        p.vy = -275;
        this.audio.sfx('dino_mount');
        this.addBurst(p.x + p.w / 2, p.y + p.h, '#6eff78', 8, 100);
        this.addPopup(p.x + 8, p.y - 10, 'SALTO PIP!', '#6eff78');
        this.emitHud();
      } else if (this.input.jumpPressed && !p.grounded && p.ridingDino && !p.dinoFlutterUsed && p.vy > 0) {
        p.vy = -175;
        p.dinoFlutterUsed = true;
        this.audio.sfx('cape');
      }

      // Cape gliding / gentle floating!
      p.capeGlide = !p.grounded && p.power === 'cape' && (this.input.jump || this.input.spin) && p.vy > 0;

      // Variable jump gravity
      let gravity = 820;
      if (p.vy < 0 && (this.input.jump || this.input.spin)) {
        gravity = p.capeFlying ? 460 : 540;
      } else if (p.capeGlide) {
        gravity = 220;
        p.vy = Math.min(p.vy, 72);
      }
      p.vy = Math.min(420, p.vy + gravity * dt);
    }

    // Move & collide X
    p.x += p.vx * dt;
    p.x = Math.max(2, Math.min(this.level.width * TILE - p.w - 2, p.x));
    this.resolveCollisionsX();

    // Move & collide Y
    const prevBottom = p.y + p.h;
    p.y += p.vy * dt;
    p.grounded = false;
    p.onSlope = false;
    this.resolveCollisionsY(prevBottom);

    // Moving platforms riding
    for (const pl of this.platforms) {
      if (
        p.vy >= 0 &&
        prevBottom <= pl.y + 8 &&
        p.x + p.w > pl.x + 2 &&
        p.x < pl.x + pl.w - 2 &&
        p.y + p.h >= pl.y &&
        p.y + p.h <= pl.y + 12
      ) {
        p.y = pl.y - p.h;
        p.vy = 0;
        p.grounded = true;
        p.x += pl.vx * dt;
      }
    }

    // Donut Lift platforms (wiggle & fall!)
    for (const d of this.donuts) {
      if (d.state === 'respawn') continue;
      if (
        p.vy >= 0 &&
        prevBottom <= d.y + 8 &&
        p.x + p.w > d.x + 2 &&
        p.x < d.x + 14 &&
        p.y + p.h >= d.y &&
        p.y + p.h <= d.y + 12
      ) {
        p.y = d.y - p.h;
        p.vy = 0;
        p.grounded = true;
        if (d.state === 'idle') {
          d.state = 'shake';
          d.timer = 0.58;
        }
      }
    }

    // Dino tongue eating enemies!
    if (p.ridingDino && p.dinoTongueTimer > 0) {
      const tipX = p.x + p.w / 2 + p.dinoTongueDir * 36;
      const tipY = p.y + p.h - 14;
      for (const e of this.enemies) {
        if (e.removed || !e.alive || e.kind === 'boss_ignis' || e.kind === 'thwomp') continue;
        if (rectsOverlap(tipX - 18, tipY - 8, 36, 16, e.x, e.y, e.w, e.h)) {
          e.alive = false;
          e.removed = true;
          if (e.kind === 'turtle_red' || e.kind === 'lava_bubble') {
            p.dinoHasFire = true;
            this.addPopup(e.x, e.y - 8, 'FOGO!', '#ff8833');
          } else {
            this.addScore(200, e.x, e.y - 8, '#88ff7a');
          }
          this.addBurst(e.x + e.w / 2, e.y + e.h / 2, '#ff7aa8', 6, 80);
          this.audio.sfx('stomp');
        }
      }
    }

    // Collectibles, hazards, checkpoints, switches, goal gates!
    this.checkTileInteractions();

    // Pit death
    if (p.y > this.level.height * TILE + 24) {
      this.killPlayer();
    }
  }

  private resolveCollisionsX(): void {
    const p = this.player;
    const minY = Math.floor((p.y + 2) / TILE);
    const maxY = Math.floor((p.y + p.h - 3) / TILE);
    const checkX = p.vx >= 0 ? Math.floor((p.x + p.w) / TILE) : Math.floor(p.x / TILE);

    for (let ty = minY; ty <= maxY; ty++) {
      if (ty < 0 || ty >= this.level.height) continue;
      if (checkX < 0 || checkX >= this.level.width) continue;
      const id = this.level.tiles[ty * this.level.width + checkX];
      if (isSolidTile(id, this.save.switches)) {
        if (p.vx > 0) {
          p.x = checkX * TILE - p.w - 0.01;
          p.vx = 0;
        } else if (p.vx < 0) {
          p.x = (checkX + 1) * TILE + 0.01;
          p.vx = 0;
        }
        return;
      }
    }
  }

  private resolveCollisionsY(prevBottom: number): void {
    const p = this.player;
    const minX = Math.floor((p.x + 1) / TILE);
    const maxX = Math.floor((p.x + p.w - 1) / TILE);

    // Check slopes under center foot!
    const footCx = p.x + p.w / 2;
    const footTx = Math.floor(footCx / TILE);
    const footTy = Math.floor((p.y + p.h) / TILE);
    if (footTx >= 0 && footTx < this.level.width && footTy >= 0 && footTy < this.level.height) {
      const slopeId = this.level.tiles[footTy * this.level.width + footTx];
      if (slopeId === TileId.SlopeUpRight && p.vy >= 0) {
        const localX = footCx - footTx * TILE;
        const surfaceY = (footTy + 1) * TILE - localX;
        if (p.y + p.h >= surfaceY - 4) {
          p.y = surfaceY - p.h;
          p.vy = 0;
          p.grounded = true;
          p.onSlope = true;
          return;
        }
      } else if (slopeId === TileId.SlopeDownRight && p.vy >= 0) {
        const localX = footCx - footTx * TILE;
        const surfaceY = footTy * TILE + localX;
        if (p.y + p.h >= surfaceY - 4) {
          p.y = surfaceY - p.h;
          p.vy = 0;
          p.grounded = true;
          p.onSlope = true;
          return;
        }
      }
    }

    if (p.vy >= 0) {
      const ty = Math.floor((p.y + p.h) / TILE);
      if (ty >= 0 && ty < this.level.height) {
        for (let tx = minX; tx <= maxX; tx++) {
          if (tx < 0 || tx >= this.level.width) continue;
          const id = this.level.tiles[ty * this.level.width + tx];
          if (id === TileId.Spring) {
            p.y = ty * TILE - p.h;
            p.vy = this.input.jump || this.input.spin ? -465 : -390;
            p.grounded = false;
            this.audio.sfx('spring');
            this.addBurst(tx * TILE + 8, ty * TILE + 4, '#fff5a0', 6, 90);
            return;
          }
          if (id === TileId.NoteBlock) {
            p.y = ty * TILE - p.h;
            p.vy = this.input.jump || this.input.spin ? -385 : -290;
            p.grounded = false;
            this.audio.sfx('noteblock');
            this.addBurst(tx * TILE + 8, ty * TILE + 4, '#ff9ecb', 6, 90, 'circle');
            return;
          }
          if (isSolidTile(id, this.save.switches) || (isOneWayTile(id) && prevBottom <= ty * TILE + 6)) {
            p.y = ty * TILE - p.h;
            p.vy = 0;
            p.grounded = true;
            return;
          }
        }
      }
    } else {
      const ty = Math.floor(p.y / TILE);
      if (ty >= 0 && ty < this.level.height) {
        for (let tx = minX; tx <= maxX; tx++) {
          if (tx < 0 || tx >= this.level.width) continue;
          const id = this.level.tiles[ty * this.level.width + tx];
          if (isSolidTile(id, this.save.switches)) {
            p.y = (ty + 1) * TILE;
            p.vy = 0;
            this.hitBlockFromBelow(tx, ty, id);
            return;
          }
        }
      }
    }
  }

  private hitBlockFromBelow(tx: number, ty: number, id: number): void {
    const px = tx * TILE;
    const py = ty * TILE;

    if (isQuestionTile(id)) {
      this.level.tiles[ty * this.level.width + tx] = TileId.UsedBlock;
      this.audio.sfx('bump');
      this.addBurst(px + 8, py, '#ffe666', 6, 75);

      if (id === TileId.QuestionCoin) {
        this.addCoin(1, px + 8, py - 6);
      } else if (id === TileId.QuestionPower) {
        const reward: ItemKind =
          this.player.power === 'small'
            ? 'mushroom'
            : this.player.power === 'super'
            ? 'flower'
            : 'feather';
        this.spawnItem(reward, px, py);
        this.audio.sfx('powerup');
      } else if (id === TileId.QuestionEgg) {
        if (!this.player.ridingDino) {
          this.spawnItem('egg', px, py);
          this.audio.sfx('powerup');
        } else {
          this.spawnItem('oneup', px, py);
          this.audio.sfx('powerup');
        }
      } else if (id === TileId.QuestionOneUp) {
        this.spawnItem('oneup', px, py);
        this.audio.sfx('powerup');
      } else if (id === TileId.QuestionStar) {
        this.spawnItem('star', px, py);
        this.audio.sfx('powerup');
      }
      return;
    }

    if (id === TileId.Brick || id === TileId.YellowTurnBlock) {
      if (this.player.power !== 'small') {
        this.level.tiles[ty * this.level.width + tx] = TileId.Empty;
        this.audio.sfx('break');
        this.addBurst(px + 8, py + 8, id === TileId.YellowTurnBlock ? '#ffd924' : '#d66d3c', 10, 140, 'shard');
        this.addScore(50);
      } else {
        this.audio.sfx('bump');
      }
      return;
    }

    this.audio.sfx('bump');
  }

  private checkTileInteractions(): void {
    const p = this.player;
    const minX = Math.max(0, Math.floor(p.x / TILE));
    const maxX = Math.min(this.level.width - 1, Math.floor((p.x + p.w) / TILE));
    const minY = Math.max(0, Math.floor((p.y - 2) / TILE));
    const maxY = Math.min(this.level.height - 1, Math.floor((p.y + p.h) / TILE));

    for (let ty = minY; ty <= maxY; ty++) {
      for (let tx = minX; tx <= maxX; tx++) {
        const id = this.level.tiles[ty * this.level.width + tx];
        if (id === TileId.CoinTile) {
          this.level.tiles[ty * this.level.width + tx] = TileId.Empty;
          this.addCoin(1, tx * TILE + 8, ty * TILE + 8);
        } else if (id === TileId.BlueCoinTile && this.pSwitchTimer > 0) {
          this.level.tiles[ty * this.level.width + tx] = TileId.Empty;
          this.addCoin(2, tx * TILE + 8, ty * TILE + 8);
          this.addBurst(tx * TILE + 8, ty * TILE + 8, '#5ce1ff', 6, 95, 'circle');
        } else if (id === TileId.PSwitch && p.vy >= 0) {
          this.activatePSwitch(tx, ty);
        } else if (id === TileId.KeyTile) {
          this.level.tiles[ty * this.level.width + tx] = TileId.Empty;
          p.hasKey = true;
          this.audio.sfx('key');
          this.addPopup(tx * TILE + 8, ty * TILE - 12, 'CHAVE!', '#ffe066');
          this.addBurst(tx * TILE + 8, ty * TILE + 8, '#ffe066', 12, 110);
          this.emitHud();
        } else if (id === TileId.Keyhole && p.hasKey) {
          p.hasKey = false;
          this.completeStage(true);
          return;
        } else if (id === TileId.DragonCoinTile) {
          this.level.tiles[ty * this.level.width + tx] = TileId.Empty;
          this.stageDragonCoins++;
          this.audio.sfx('dragon_coin');
          this.addScore(1000, tx * TILE + 8, ty * TILE, '#ffe04d');
          this.addBurst(tx * TILE + 8, ty * TILE + 8, '#ffe04d', 12, 130);
          if (this.stageDragonCoins >= 5) {
            this.save.lives = Math.min(99, this.save.lives + 1);
            this.audio.sfx('oneup');
            this.addPopup(tx * TILE + 8, ty * TILE - 14, '5/5 1UP!', '#6eff78');
          }
        } else if (id === TileId.Checkpoint && !p.checkpointReached) {
          p.checkpointReached = true;
          p.checkpointX = tx * TILE;
          p.checkpointY = (ty - 1) * TILE;
          this.level.tiles[ty * this.level.width + tx] = TileId.Empty;
          this.audio.sfx('checkpoint');
          this.addPopup(tx * TILE + 8, ty * TILE - 18, 'CHECKPOINT!', '#fff5a0');
          this.addBurst(tx * TILE + 8, ty * TILE, '#fff5a0', 12, 120);
          if (p.power === 'small') this.setPower('super');
        } else if (id === TileId.Spike || id === TileId.LavaTop || id === TileId.LavaBody) {
          if (id === TileId.LavaTop || id === TileId.LavaBody) {
            this.killPlayer();
          } else if (p.spinJumping && p.vy > 0) {
            p.vy = -245;
            this.audio.sfx('stomp');
          } else if (p.starTimer <= 0) {
            this.hurtPlayer();
          }
        } else if (
          (id === TileId.SwitchPedestal && !this.save.switches.green && p.vy >= 0) ||
          (id === TileId.SwitchPedestalYellow && !this.save.switches.yellow && p.vy >= 0) ||
          (id === TileId.SwitchPedestalBlue && !this.save.switches.blue && p.vy >= 0) ||
          (id === TileId.SwitchPedestalRed && !this.save.switches.red && p.vy >= 0)
        ) {
          const color: SwitchColor =
            id === TileId.SwitchPedestalYellow
              ? 'yellow'
              : id === TileId.SwitchPedestalBlue
              ? 'blue'
              : id === TileId.SwitchPedestalRed
              ? 'red'
              : 'green';
          this.save.switches[color] = true;
          if (color === 'green') this.save.greenSwitch = true;
          persistSave(this.save);
          p.vy = -220;
          this.shake(6, 0.45);
          this.audio.sfx('switch');
          const bColor =
            color === 'yellow' ? '#ffd93d' : color === 'blue' ? '#33b5ff' : color === 'red' ? '#ff4757' : '#5eff7d';
          const label =
            color === 'yellow'
              ? 'BLOCOS AMARELOS ATIVADOS!'
              : color === 'blue'
              ? 'BLOCOS AZUIS ATIVADOS!'
              : color === 'red'
              ? 'BLOCOS VERMELHOS ATIVADOS!'
              : 'BLOCOS VERDES ATIVADOS!';
          this.addBurst(tx * TILE + 8, ty * TILE, bColor, 22, 170);
          this.addPopup(tx * TILE + 8, ty * TILE - 22, label, bColor);
          this.emitHud();
        }
      }
    }

    // Check Goal Gate(s) with SMW Tape Height Bonus!
    if (this.level.goal) {
      const gx = this.level.goal.x * TILE;
      if (
        p.x + p.w > gx - 16 &&
        p.x < gx + 16 &&
        p.y + p.h > this.level.goal.topY * TILE &&
        p.y < (this.level.goal.bottomY + 1) * TILE
      ) {
        const span = Math.max(16, (this.level.goal.bottomY - this.level.goal.topY) * TILE);
        const heightRatio = 1 - Math.max(0, Math.min(1, (p.y - this.level.goal.topY * TILE) / span));
        const tapeBonus = heightRatio > 0.68 ? 5000 : heightRatio > 0.35 ? 2000 : 500;
        if (heightRatio > 0.68) {
          this.save.lives = Math.min(99, this.save.lives + 1);
          this.addPopup(gx, p.y - 16, 'ALTO! 1UP!', '#6eff78');
        }
        this.completeStage(false, tapeBonus);
        return;
      }
    }
    if (this.level.secretGoal) {
      const gx = this.level.secretGoal.x * TILE;
      if (
        p.x + p.w > gx - 16 &&
        p.x < gx + 16 &&
        p.y + p.h > this.level.secretGoal.topY * TILE &&
        p.y < (this.level.secretGoal.bottomY + 1) * TILE
      ) {
        this.completeStage(true, 3000);
      }
    }
  }

  private completeStage(secret: boolean, extraBonus = 0): void {
    if (this.mode === 'stage_clear') return;
    this.mode = 'stage_clear';
    this.stageClearTransitioning = false;
    this.clearSecret = secret;
    this.clearBonus = Math.round(this.stageTimeLeft) * 10 + extraBonus;
    this.save.score += this.clearBonus;
    const wasCleared = !!this.save.cleared[this.level.id];
    this.save.cleared[this.level.id] = true;
    if (secret) this.save.secretCleared[this.level.id] = true;
    const prevDC = this.save.dragonCoins[this.level.id] ?? 0;
    this.save.dragonCoins[this.level.id] = Math.max(prevDC, this.stageDragonCoins);
    this.save.power = this.player.power;
    this.save.ridingDino = this.player.ridingDino;
    this.save.savedStage = null;
    persistSave(this.save);

    // Check if beating this stage unlocks the next World Map!
    this.unlockedWorldTarget = null;
    if (!wasCleared) {
      const unlockMap = WORLD_MAPS.find((w) => w.unlockBy === this.level.id);
      if (unlockMap) {
        this.unlockedWorldTarget = unlockMap.id;
      }
    }

    const isBossStage = this.level.hasBoss;
    this.clearLabel = secret
      ? 'SAÍDA SECRETA!'
      : this.level.id === '4-4'
      ? 'VITÓRIA SUPREMA!'
      : this.unlockedWorldTarget
      ? `MUNDO ${this.unlockedWorldTarget} ABERTO!`
      : 'FASE CONCLUÍDA!';

    this.audio.stopMusic();
    this.audio.sfx(isBossStage ? 'boss_defeat' : 'goal');
    this.clearTimer = this.level.id === '4-4' ? 3.4 : isBossStage ? 2.9 : 2.2;
    this.addBurst(this.player.x + 8, this.player.y, secret ? '#ff69a8' : '#ffe04d', 24, 165);
    this.addPopup(
      this.player.x + 8,
      this.player.y - 24,
      this.clearLabel,
      secret ? '#ff99cc' : '#ffe666'
    );
    this.emitHud();
  }

  private setPower(next: PlayerState['power']): void {
    if (this.player.power === next) return;
    const prevH = this.player.h;
    this.player.power = next;
    this.player.h = next === 'small' ? 16 : 26;
    this.player.y += prevH - this.player.h;
    this.save.power = next;
    persistSave(this.save);
  }

  private hurtPlayer(): void {
    const p = this.player;
    if (p.invulnTimer > 0 || p.starTimer > 0 || p.dead) return;

    if (p.carryingShell) {
      p.carryingShell.carried = false;
      p.carryingShell.shellMoving = false;
      p.carryingShell = null;
    }

    if (p.ridingDino) {
      p.ridingDino = false;
      this.save.ridingDino = false;
      p.invulnTimer = 1.6;
      p.vy = -190;
      this.audio.sfx('hurt');
      this.shake(3, 0.2);
      this.addBurst(p.x + 8, p.y + 8, '#54f070', 10, 120);
      this.emitHud();
      return;
    }

    if (p.power !== 'small') {
      this.setPower('small');
      p.invulnTimer = 1.7;
      this.audio.sfx('hurt');
      this.shake(3, 0.2);
      this.addBurst(p.x + 8, p.y + 8, '#fff5a0', 10, 100);
      this.emitHud();
      return;
    }

    this.killPlayer();
  }

  private killPlayer(): void {
    if (this.player.dead) return;
    this.player.dead = true;
    this.player.deadTimer = 0;
    if (this.player.carryingShell) {
      this.player.carryingShell.carried = false;
      this.player.carryingShell = null;
    }
    this.player.vy = -270;
    this.player.vx = 0;
    this.save.lives = Math.max(0, this.save.lives - 1);
    this.save.power = 'small';
    this.save.ridingDino = false;
    persistSave(this.save);
    this.mode = 'player_dead';
    this.audio.stopMusic();
    this.audio.sfx('death');
    this.shake(4, 0.25);
    this.emitHud();
  }

  // =========================================================================
  // ENEMIES & BOSS AI
  // =========================================================================
  private stepEnemies(dt: number): void {
    const p = this.player;

    for (const e of this.enemies) {
      if (e.removed) continue;
      e.animTime += dt;
      if (e.invulnTimer > 0) e.invulnTimer = Math.max(0, e.invulnTimer - dt);

      if (e.squished) {
        e.squishTimer -= dt;
        if (e.squishTimer <= 0) e.removed = true;
        continue;
      }

      // Skip far-away normal enemies for crisp performance
      const isBossKind = e.kind === 'boss_ignis' || e.kind === 'boss_mago' || e.kind === 'boss_gelo';
      if (!isBossKind && Math.abs(e.x - p.x) > VIEW_W * 1.35) continue;

      if (e.carried) continue;

      if (e.kind === 'bullet_bill') {
        e.x += e.vx * dt;
        e.facing = e.vx >= 0 ? 1 : -1;
        if (e.x < -32 || e.x > this.level.width * TILE + 32) {
          e.removed = true;
          continue;
        }
      } else if (e.kind === 'cheep') {
        e.phaseTimer += dt;
        e.x += e.vx * dt;
        e.y = e.baseY + Math.sin(e.phaseTimer * 2.6 + e.id) * 18;
        if (Math.abs(e.x - e.baseX) > 90) e.vx = -e.vx;
        e.facing = e.vx >= 0 ? 1 : -1;
      } else if (e.kind === 'dry_bones' && e.state === 'collapsed') {
        e.phaseTimer -= dt;
        if (e.phaseTimer <= 0) {
          e.state = 'idle';
          e.vx = e.facing * 32;
          this.addBurst(e.x + 8, e.y + 8, '#e2e8f0', 4, 50);
        }
        continue;
      } else if (e.kind === 'piranha') {
        e.phaseTimer += dt;
        const cycle = (Math.sin(e.phaseTimer * 1.8) + 1) * 0.5;
        const playerNear = Math.abs(p.x - e.baseX) < 26 && p.y < e.baseY;
        const targetOffset = playerNear && cycle < 0.2 ? 18 : cycle * 22;
        e.y = e.baseY - targetOffset + 12;
      } else if (e.kind === 'boo') {
        const playerFacingBoo =
          (e.x > p.x && p.facing === 1) || (e.x < p.x && p.facing === -1);
        e.state = playerFacingBoo ? 'shy' : 'chase';
        if (!playerFacingBoo) {
          const dx = p.x - e.x;
          const dy = p.y - e.y;
          const len = Math.max(1, Math.hypot(dx, dy));
          e.x += (dx / len) * 46 * dt;
          e.y += (dy / len) * 38 * dt;
          e.facing = dx >= 0 ? 1 : -1;
        }
      } else if (e.kind === 'thwomp') {
        if (e.state === 'idle') {
          if (Math.abs(p.x + p.w / 2 - (e.x + e.w / 2)) < 46 && p.y > e.y) {
            e.state = 'fall';
            e.vy = 20;
          }
        } else if (e.state === 'fall') {
          e.vy = Math.min(340, e.vy + 900 * dt);
          e.y += e.vy * dt;
          const ty = Math.floor((e.y + e.h) / TILE);
          const tx = Math.floor((e.x + e.w / 2) / TILE);
          if (ty < this.level.height && isSolidTile(this.level.tiles[ty * this.level.width + tx], this.save.switches)) {
            e.y = ty * TILE - e.h;
            e.state = 'wait';
            e.phaseTimer = 0.85;
            this.shake(3.5, 0.16);
            this.audio.sfx('bump');
          }
        } else if (e.state === 'wait') {
          e.phaseTimer -= dt;
          if (e.phaseTimer <= 0) e.state = 'rise';
        } else if (e.state === 'rise') {
          e.y -= 48 * dt;
          if (e.y <= e.baseY) {
            e.y = e.baseY;
            e.state = 'idle';
          }
        }
      } else if (e.kind === 'lava_bubble') {
        e.phaseTimer += dt;
        const t = e.phaseTimer % 2.4;
        if (t < 1.35) {
          const arc = Math.sin((t / 1.35) * Math.PI);
          e.y = e.baseY - arc * 105;
        } else {
          e.y = e.baseY + 24;
        }
      } else if (e.kind === 'boss_ignis' || e.kind === 'boss_mago' || e.kind === 'boss_gelo') {
        this.stepBoss(e, dt);
      } else {
        // Walkers / shells / flyers
        if (e.shell && !e.shellMoving) {
          e.vx = 0;
        } else if (e.kind === 'flyer' && !e.shell) {
          e.vy += 420 * dt;
        } else {
          e.vy += 760 * dt;
        }

        // Ledge check for red turtle!
        if (e.kind === 'turtle_red' && !e.shell) {
          const aheadX = Math.floor((e.x + (e.vx > 0 ? e.w + 2 : -2)) / TILE);
          const belowY = Math.floor((e.y + e.h + 4) / TILE);
          if (
            aheadX >= 0 &&
            aheadX < this.level.width &&
            belowY < this.level.height &&
            !isSolidTile(this.level.tiles[belowY * this.level.width + aheadX], this.save.switches)
          ) {
            e.vx = -e.vx;
          }
        }

        e.x += e.vx * dt;
        const wallX = e.vx >= 0 ? Math.floor((e.x + e.w) / TILE) : Math.floor(e.x / TILE);
        const midY = Math.floor((e.y + e.h / 2) / TILE);
        if (
          wallX < 0 ||
          wallX >= this.level.width ||
          (midY >= 0 && midY < this.level.height && isSolidTile(this.level.tiles[midY * this.level.width + wallX], this.save.switches))
        ) {
          e.vx = -e.vx;
          if (e.shellMoving) this.audio.sfx('kick');
        }
        e.facing = e.vx >= 0 ? 1 : -1;

        e.y += e.vy * dt;
        const footY = Math.floor((e.y + e.h) / TILE);
        const footX = Math.floor((e.x + e.w / 2) / TILE);
        if (footY >= 0 && footY < this.level.height && footX >= 0 && footX < this.level.width) {
          const bid = this.level.tiles[footY * this.level.width + footX];
          if (isSolidTile(bid, this.save.switches) || isOneWayTile(bid)) {
            e.y = footY * TILE - e.h;
            e.vy = e.kind === 'flyer' && !e.shell ? -195 : 0;
          }
        }

        // Shell hits other enemies!
        if (e.shellMoving) {
          for (const other of this.enemies) {
            if (other.id === e.id || other.removed || !other.alive || other.kind === 'thwomp') continue;
            if (rectsOverlap(e.x, e.y, e.w, e.h, other.x, other.y, other.w, other.h)) {
              other.alive = false;
              other.removed = true;
              this.addScore(400, other.x, other.y, '#ffe666');
              this.addBurst(other.x + 8, other.y + 8, '#ffe666', 8, 120);
              this.audio.sfx('kick');
            }
          }
        }
      }

      // Check collision with Player!
      if (p.dead || e.removed || !e.alive) continue;
      if (!rectsOverlap(p.x, p.y, p.w, p.h, e.x + 1, e.y + 1, e.w - 2, e.h - 2)) continue;

      if (p.starTimer > 0 && e.kind !== 'thwomp') {
        if (isBossKind) {
          this.damageBoss(e);
        } else {
          e.alive = false;
          e.removed = true;
          this.addScore(300, e.x, e.y, '#52f7ff');
          this.addBurst(e.x + 8, e.y + 8, '#52f7ff', 10, 140);
          this.audio.sfx('kick');
        }
        continue;
      }

      const stomping = p.vy > 0 && p.y + p.h - e.y < 14;
      if (e.kind === 'thwomp' || e.kind === 'lava_bubble' || e.kind === 'piranha' || e.kind === 'boo' || e.kind === 'cheep') {
        if (e.kind === 'boo' && p.spinJumping && stomping) {
          p.vy = -240;
          this.audio.sfx('stomp');
        } else {
          this.hurtPlayer();
        }
        continue;
      }

      if (e.kind === 'spiky') {
        if ((p.spinJumping || p.ridingDino) && stomping) {
          p.vy = -245;
          this.audio.sfx('stomp');
        } else {
          this.hurtPlayer();
        }
        continue;
      }

      if (isBossKind) {
        if (stomping && e.invulnTimer <= 0) {
          p.vy = -295;
          this.damageBoss(e);
        } else if (e.invulnTimer <= 0) {
          this.hurtPlayer();
        }
        continue;
      }

      // Stationary shell grab (Hold Run) OR kick!
      if (e.shell && !e.shellMoving) {
        if (this.input.run && !p.carryingShell && !p.ridingDino) {
          e.carried = true;
          p.carryingShell = e;
          this.audio.sfx('carry');
          this.addPopup(e.x, e.y - 8, 'SEGURANDO!', '#ffe066');
          continue;
        }
        e.shellMoving = true;
        e.vx = (p.x + p.w / 2 < e.x + e.w / 2 ? 1 : -1) * 210;
        this.audio.sfx('kick');
        this.addScore(100, e.x, e.y - 6);
        p.x += e.vx > 0 ? -4 : 4;
        continue;
      }

      if (stomping) {
        p.vy = this.input.jump || this.input.spin ? -300 : -215;
        p.hitStop = 0.04;
        p.stompCombo = Math.min(8, p.stompCombo + 1);
        const comboTable = [100, 200, 400, 800, 1000, 2000, 4000, 8000];
        const pts = comboTable[Math.min(comboTable.length - 1, p.stompCombo - 1)];
        if (p.stompCombo >= 8) {
          this.save.lives = Math.min(99, this.save.lives + 1);
          this.audio.sfx('oneup');
          this.addPopup(e.x, e.y - 12, 'COMBO 1UP!', '#6eff78');
        } else {
          this.audio.sfx('stomp');
        }
        if (e.kind === 'shroom') {
          e.squished = true;
          e.squishTimer = 0.35;
          this.addScore(pts, e.x, e.y - 6);
        } else if (e.kind === 'bullet_bill') {
          e.alive = false;
          e.removed = true;
          this.addScore(pts * 2, e.x, e.y - 6, '#ffe666');
        } else if (e.kind === 'dry_bones') {
          e.state = 'collapsed';
          e.phaseTimer = 4.2;
          e.vx = 0;
          this.audio.sfx('dry_bones');
          this.addScore(pts, e.x, e.y - 6, '#e2e8f0');
        } else if (e.kind === 'flyer') {
          e.kind = 'turtle_green';
          e.vy = 0;
          this.addScore(Math.max(200, pts), e.x, e.y - 6);
        } else if (e.kind === 'turtle_green' || e.kind === 'turtle_red') {
          e.shell = true;
          e.shellMoving = false;
          e.h = 12;
          e.y += 8;
          e.vx = 0;
          this.addScore(Math.max(200, pts), e.x, e.y - 6);
        }
        this.addBurst(e.x + e.w / 2, e.y + 4, '#fff5d1', 6, 85);
      } else {
        this.hurtPlayer();
      }
    }
  }

  private stepBoss(e: EnemyEntity, dt: number): void {
    const p = this.player;
    if (Math.abs(p.x - e.x) > 360) return;

    e.phaseTimer += dt;
    const enraged = e.hp <= 2;
    const speed = enraged ? 82 : 52;
    const targetX = p.x > e.x ? 1 : -1;
    e.facing = targetX as 1 | -1;

    const minX = (this.level.bossArenaMinX ?? 100) * TILE;
    const maxX = (this.level.bossArenaMaxX ?? 125) * TILE;
    const bridgeY = (this.level.bossBridgeY ?? 13) * TILE;

    // Patrol & jump toward player inside bridge arena
    e.x += e.vx * dt;
    if (e.x < minX) {
      e.x = minX;
      e.vx = speed;
    } else if (e.x > maxX - e.w) {
      e.x = maxX - e.w;
      e.vx = -speed;
    } else if (Math.abs(e.vx) < 10) {
      e.vx = -speed;
    }

    e.vy += 640 * dt;
    e.y += e.vy * dt;
    if (e.y + e.h >= bridgeY) {
      e.y = bridgeY - e.h;
      e.vy = 0;
    }

    // Periodic leap / teleport (Mago) / fireball breath!
    if (e.phaseTimer > (enraged ? 1.45 : 2.15)) {
      e.phaseTimer = 0;
      if (e.kind === 'boss_mago' && Math.random() < 0.45) {
        this.addBurst(e.x + e.w / 2, e.y + e.h / 2, '#d8b4fe', 12, 110, 'circle');
        e.x = minX + Math.random() * Math.max(40, maxX - minX - e.w);
        e.y = bridgeY - e.h - 24;
        this.addBurst(e.x + e.w / 2, e.y + e.h / 2, '#ec4899', 12, 110, 'circle');
        this.audio.sfx('door');
      } else if (Math.random() < 0.52) {
        e.vy = e.kind === 'boss_gelo' ? -295 : -265;
        e.vx = targetX * (speed + 26);
        this.audio.sfx('boss_roar');
      } else {
        this.audio.sfx('boss_roar');
        const count = enraged || e.kind === 'boss_mago' ? 2 : 1;
        for (let i = 0; i < count; i++) {
          this.projectiles.push({
            kind: 'boss_fire',
            x: e.x + (e.facing === 1 ? e.w : -8),
            y: e.y + 14 + i * 8,
            vx: e.facing * (e.kind === 'boss_gelo' ? 150 + i * 35 : 125 + i * 35),
            vy: i === 0 ? 0 : -45,
            w: 12,
            h: 12,
            bounces: 0,
            life: 2.8,
            removed: false,
          });
        }
      }
    }
  }

  private damageBoss(e: EnemyEntity): void {
    e.hp--;
    e.invulnTimer = 1.0;
    this.player.hitStop = 0.08;
    this.shake(5, 0.28);
    this.audio.sfx('boss_hit');
    this.addBurst(e.x + e.w / 2, e.y + 10, '#ffae00', 14, 150);

    if (e.hp <= 0) {
      e.alive = false;
      e.removed = true;
      this.addScore(5000, e.x + e.w / 2, e.y, '#ffe04d');
      this.addBurst(e.x + e.w / 2, e.y + e.h / 2, '#ff6200', 30, 200);
      this.addBurst(e.x + e.w / 2, e.y + e.h / 2, '#fff5a0', 22, 160, 'circle');
      this.completeStage(false);
    }
  }

  private stepItems(dt: number): void {
    const p = this.player;
    for (const it of this.items) {
      if (it.removed) continue;
      it.animTime += dt;
      if (it.emergeTimer > 0) {
        it.emergeTimer -= dt;
        it.y -= 40 * dt;
        continue;
      }

      if (it.kind === 'feather') {
        it.vy = 28;
        it.x += Math.sin(it.animTime * 4) * 35 * dt;
      } else if (it.kind !== 'flower') {
        it.vy = Math.min(340, it.vy + 720 * dt);
        it.x += it.vx * dt;
        const wx = it.vx >= 0 ? Math.floor((it.x + it.w) / TILE) : Math.floor(it.x / TILE);
        const wy = Math.floor((it.y + it.h / 2) / TILE);
        if (
          wx < 0 ||
          wx >= this.level.width ||
          (wy >= 0 && wy < this.level.height && isSolidTile(this.level.tiles[wy * this.level.width + wx], this.save.switches))
        ) {
          it.vx = -it.vx;
        }
      }

      it.y += it.vy * dt;
      const fy = Math.floor((it.y + it.h) / TILE);
      const fx = Math.floor((it.x + it.w / 2) / TILE);
      if (fy >= 0 && fy < this.level.height && fx >= 0 && fx < this.level.width) {
        const bid = this.level.tiles[fy * this.level.width + fx];
        if (isSolidTile(bid, this.save.switches) || isOneWayTile(bid)) {
          it.y = fy * TILE - it.h;
          it.vy = it.kind === 'star' ? -210 : 0;
        }
      }

      if (rectsOverlap(p.x, p.y, p.w, p.h, it.x, it.y, it.w, it.h)) {
        it.removed = true;
        if (it.kind === 'oneup') {
          this.save.lives = Math.min(99, this.save.lives + 1);
          this.audio.sfx('oneup');
          this.addPopup(it.x, it.y - 6, '1UP!', '#6eff78');
        } else if (it.kind === 'egg') {
          p.ridingDino = true;
          this.save.ridingDino = true;
          this.audio.sfx('dino_mount');
          this.addPopup(it.x, it.y - 10, 'PIP!', '#6eff78');
          this.addBurst(it.x + 8, it.y + 8, '#6eff78', 12, 110);
        } else if (it.kind === 'star') {
          p.starTimer = 9.0;
          this.audio.playMusic('star');
          this.addScore(1000, it.x, it.y - 6, '#52f7ff');
        } else if (it.kind === 'mushroom') {
          if (p.power === 'small') this.setPower('super');
          else this.save.reserve = 'mushroom';
          this.audio.sfx('powerup');
          this.addScore(1000, it.x, it.y - 6, '#ff9999');
        } else if (it.kind === 'flower') {
          if (p.power === 'cape') this.save.reserve = 'flower';
          else this.setPower('fire');
          this.audio.sfx('powerup');
          this.addScore(1000, it.x, it.y - 6, '#ffbe66');
        } else if (it.kind === 'feather') {
          if (p.power === 'fire') this.save.reserve = 'flower';
          this.setPower('cape');
          this.audio.sfx('powerup');
          this.addScore(1000, it.x, it.y - 6, '#ffe64d');
        }
        persistSave(this.save);
        this.emitHud();
      }
    }
  }

  private stepProjectiles(dt: number): void {
    const p = this.player;
    for (const pr of this.projectiles) {
      if (pr.removed) continue;
      pr.life -= dt;
      if (pr.life <= 0) {
        pr.removed = true;
        continue;
      }

      if (pr.kind === 'player_fire') {
        pr.vy += 680 * dt;
      }
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      // Wall bounce / floor bounce
      const tx = Math.floor((pr.x + pr.w / 2) / TILE);
      const ty = Math.floor((pr.y + pr.h) / TILE);
      if (tx >= 0 && tx < this.level.width && ty >= 0 && ty < this.level.height) {
        const bid = this.level.tiles[ty * this.level.width + tx];
        if (isSolidTile(bid, this.save.switches) || isOneWayTile(bid)) {
          if (pr.kind === 'player_fire') {
            pr.y = ty * TILE - pr.h;
            pr.vy = -175;
            pr.bounces++;
            if (pr.bounces > 5) pr.removed = true;
          } else {
            pr.removed = true;
          }
        }
      }

      if (pr.kind === 'boss_fire') {
        if (rectsOverlap(pr.x, pr.y, pr.w, pr.h, p.x, p.y, p.w, p.h)) {
          pr.removed = true;
          this.hurtPlayer();
        }
        continue;
      }

      // Player/Dino fireball hits enemies!
      for (const e of this.enemies) {
        if (e.removed || !e.alive || e.kind === 'thwomp') continue;
        if (rectsOverlap(pr.x, pr.y, pr.w, pr.h, e.x, e.y, e.w, e.h)) {
          pr.removed = true;
          if (e.kind === 'boss_ignis' || e.kind === 'boss_mago' || e.kind === 'boss_gelo') {
            if (e.invulnTimer <= 0) this.damageBoss(e);
          } else if (e.kind === 'dry_bones') {
            e.state = 'collapsed';
            e.phaseTimer = 4.2;
            e.vx = 0;
            this.audio.sfx('dry_bones');
          } else {
            e.alive = false;
            e.removed = true;
            this.addScore(200, e.x, e.y, '#ffbe66');
            this.addBurst(e.x + 8, e.y + 8, '#ff7722', 8, 110);
            this.audio.sfx('kick');
          }
          break;
        }
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
  }

  private updatePopups(dt: number): void {
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life -= dt;
      if (pop.life <= 0) {
        this.popups.splice(i, 1);
        continue;
      }
      pop.y -= 28 * dt;
    }
  }

  private updateCamera(dt: number): void {
    const p = this.player;
    const lookAhead = p.facing * 36;
    const targetX = p.x + lookAhead - VIEW_W * 0.42;
    const targetY = p.y - VIEW_H * 0.56;
    const maxX = Math.max(0, this.level.width * TILE - VIEW_W);
    const maxY = Math.max(0, this.level.height * TILE - VIEW_H);

    this.camX += (Math.max(0, Math.min(maxX, targetX)) - this.camX) * Math.min(1, dt * 7);
    this.camY += (Math.max(0, Math.min(maxY, targetY)) - this.camY) * Math.min(1, dt * 5);
  }

  private render(): void {
    this.ctx.setTransform(this.renderScaleX, 0, 0, this.renderScaleY, 0, 0);
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = 'high';
    this.ctx.lineJoin = 'round';
    this.ctx.lineCap = 'round';

    const rawShakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0;
    const rawShakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0;
    // Snap camera & shake to backing-store pixels so crisp outlines and tile edges never shimmer
    const snapX = (v: number) => Math.round(v * this.renderScaleX) / this.renderScaleX;
    const snapY = (v: number) => Math.round(v * this.renderScaleY) / this.renderScaleY;
    const camX = snapX(this.camX);
    const camY = snapY(this.camY);
    const shakeX = snapX(rawShakeX);
    const shakeY = snapY(rawShakeY);

    if (this.mode === 'overworld') {
      drawOverworld(
        this.ctx,
        this.save,
        this.worldTime,
        snapX(this.mapX),
        snapY(this.mapY),
        this.save.currentNodeId,
        this.save.currentWorldId
      );
      return;
    }

    drawLevelFrame(
      this.ctx,
      this.level,
      camX,
      camY,
      shakeX,
      shakeY,
      this.worldTime,
      this.player,
      this.enemies,
      this.items,
      this.platforms,
      this.donuts,
      this.projectiles,
      this.particles,
      this.popups,
      this.save.greenSwitch,
      this.save.switches,
      this.pSwitchTimer > 0,
      this.irisRadius
    );
  }

  private emitHud(): void {
    const curNode = findWorldNode(this.save.currentNodeId);
    const curWorld = getWorldMap(this.save.currentWorldId);
    const boss = this.enemies.find(
      (e) =>
        (e.kind === 'boss_ignis' || e.kind === 'boss_mago' || e.kind === 'boss_gelo') &&
        !e.removed
    );
    const bossName =
      boss?.kind === 'boss_mago'
        ? 'Mago Sombras'
        : boss?.kind === 'boss_gelo'
        ? 'Rei Gelado'
        : this.level.id === '4-4'
        ? 'Rei Ignis Supremo'
        : 'Rei Ignis';

    let nearDoorLabel: string | null = null;
    let nearPipeLabel: string | null = null;
    if (this.mode === 'playing') {
      for (const d of this.level.doors) {
        if (Math.hypot(this.player.x + this.player.w / 2 - (d.x * TILE + 8), this.player.y + this.player.h - (d.y + 1) * TILE) < 34) {
          nearDoorLabel = d.label ?? 'ENTRAR';
          break;
        }
      }
      for (const pp of this.level.pipes ?? []) {
        if (Math.abs(this.player.x + this.player.w / 2 - (pp.x * TILE + 16)) < 26 && Math.abs(this.player.y + this.player.h - pp.y * TILE) < 22) {
          nearPipeLabel = pp.label ?? 'CANO';
          break;
        }
      }
    }

    const worldProgress = WORLD_MAPS.map((w) => ({
      id: w.id,
      code: w.code,
      name: w.name,
      cleared: w.nodes.filter((n) => this.save.cleared[n.id]).length,
      total: w.nodes.length,
      unlocked: isWorldUnlocked(w.id, this.save),
      accent: w.accent,
    }));

    this.onHudUpdate({
      mode: this.mode,
      levelCode: this.level.code,
      levelName: this.level.name,
      currentWorldId: this.save.currentWorldId,
      worldName: curWorld.name,
      worldSubtitle: curWorld.subtitle,
      worldAccent: curWorld.accent,
      unlockedWorlds: worldProgress.filter((w) => w.unlocked).map((w) => w.id),
      worldProgress,
      score: this.save.score,
      coins: this.save.coins,
      lives: this.save.lives,
      time: Math.ceil(this.stageTimeLeft),
      dragonCoins: this.stageDragonCoins,
      power: this.player.power,
      reserve: this.save.reserve,
      greenSwitch: this.save.switches.green,
      switches: { ...this.save.switches },
      pSwitchTimer: this.pSwitchTimer,
      hasKey: this.player.hasKey,
      carryingShell: !!this.player.carryingShell,
      nearDoorLabel,
      nearPipeLabel,
      ridingDino: this.player.ridingDino,
      bossHp: boss ? Math.max(0, boss.hp) : 0,
      bossMaxHp: boss ? boss.maxHp : 0,
      bossName,
      muted: this.audio.isMuted(),
      runCharge: this.player.runCharge,
      clearSecret: this.clearSecret,
      clearBonus: this.clearBonus,
      clearLabel: this.clearLabel,
      currentNodeName: curNode.name,
      currentNodeCode: curNode.code,
      currentNodeId: curNode.id,
      currentNodeCleared: !!this.save.cleared[curNode.id],
      currentNodeDragonCoins: this.save.dragonCoins[curNode.id] ?? 0,
      hint: this.level.hint,
      totalCleared: ALL_STAGE_IDS.filter((id) => this.save.cleared[id]).length,
      totalStages: ALL_STAGE_IDS.length,
      worldUnlockBanner: this.worldUnlockBanner,
      activeSlot: this.activeSlot,
      savedStage: this.save.savedStage ?? null,
      saveToast: this.saveToast,
    });
  }
}
