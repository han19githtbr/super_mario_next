import { SaveData, SaveSlotId, SaveSlotSummary } from './types';

const LEGACY_STORAGE_KEY = 'super-dino-world-save-v1';
const ACTIVE_SLOT_KEY = 'super-dino-world-active-slot-v2';
const slotKey = (slot: SaveSlotId) => `super-dino-world-slot-${slot}-v2`;

export const SLOT_LABELS: Record<SaveSlotId, string> = {
  1: 'Arquivo A',
  2: 'Arquivo B',
  3: 'Arquivo C',
};

export const ALL_SLOTS: SaveSlotId[] = [1, 2, 3];

export const DEFAULT_SAVE: SaveData = {
  cleared: {},
  secretCleared: {},
  dragonCoins: {},
  greenSwitch: false,
  switches: {
    green: false,
    yellow: false,
    blue: false,
    red: false,
  },
  lives: 5,
  coins: 0,
  score: 0,
  power: 'small',
  reserve: null,
  ridingDino: false,
  currentNodeId: '1-1',
  currentWorldId: 1,
  muted: false,
  savedStage: null,
  updatedAt: undefined,
};

function makeFreshSave(): SaveData {
  return {
    ...DEFAULT_SAVE,
    switches: { green: false, yellow: false, blue: false, red: false },
    cleared: {},
    secretCleared: {},
    dragonCoins: {},
    savedStage: null,
    updatedAt: undefined,
  };
}

function normalizeSave(parsed: Partial<SaveData>): SaveData {
  const green = parsed.switches?.green ?? parsed.greenSwitch ?? false;
  return {
    ...makeFreshSave(),
    ...parsed,
    greenSwitch: green,
    switches: {
      green,
      yellow: parsed.switches?.yellow ?? false,
      blue: parsed.switches?.blue ?? false,
      red: parsed.switches?.red ?? false,
    },
    cleared: parsed.cleared && typeof parsed.cleared === 'object' ? { ...parsed.cleared } : {},
    secretCleared:
      parsed.secretCleared && typeof parsed.secretCleared === 'object' ? { ...parsed.secretCleared } : {},
    dragonCoins:
      parsed.dragonCoins && typeof parsed.dragonCoins === 'object' ? { ...parsed.dragonCoins } : {},
    currentWorldId:
      parsed.currentWorldId === 2 || parsed.currentWorldId === 3 || parsed.currentWorldId === 4
        ? parsed.currentWorldId
        : 1,
    lives: typeof parsed.lives === 'number' && parsed.lives > 0 ? Math.min(99, Math.round(parsed.lives)) : 5,
    coins: typeof parsed.coins === 'number' && parsed.coins >= 0 ? Math.round(parsed.coins) : 0,
    score: typeof parsed.score === 'number' && parsed.score >= 0 ? Math.round(parsed.score) : 0,
    savedStage: parsed.savedStage && typeof parsed.savedStage === 'object' ? parsed.savedStage : null,
    updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : undefined,
  };
}

function migrateLegacySaveIfNeeded(): void {
  if (typeof window === 'undefined') return;
  try {
    if (window.localStorage.getItem(slotKey(1))) return;
    const legacyRaw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!legacyRaw) return;
    const parsed = JSON.parse(legacyRaw) as Partial<SaveData>;
    const migrated = normalizeSave({ ...parsed, updatedAt: Date.now() });
    window.localStorage.setItem(slotKey(1), JSON.stringify(migrated));
  } catch {
    // Ignore parse/storage errors in private mode
  }
}

export function requestPersistentStorage(): void {
  if (typeof navigator === 'undefined') return;
  try {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      void navigator.storage.persist().catch(() => {});
    }
  } catch {
    // Ignore unsupported storage manager implementations
  }
}

export function getActiveSlot(): SaveSlotId {
  if (typeof window === 'undefined') return 1;
  try {
    const raw = window.localStorage.getItem(ACTIVE_SLOT_KEY);
    if (raw === '2') return 2;
    if (raw === '3') return 3;
    return 1;
  } catch {
    return 1;
  }
}

export function setActiveSlot(slot: SaveSlotId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACTIVE_SLOT_KEY, String(slot));
  } catch {
    // ignore
  }
}

export function hasSlotData(slot: SaveSlotId): boolean {
  if (typeof window === 'undefined') return false;
  migrateLegacySaveIfNeeded();
  try {
    return window.localStorage.getItem(slotKey(slot)) !== null;
  } catch {
    return false;
  }
}

export function loadSlot(slot: SaveSlotId): SaveData {
  if (typeof window === 'undefined') return makeFreshSave();
  migrateLegacySaveIfNeeded();
  try {
    const raw = window.localStorage.getItem(slotKey(slot));
    if (!raw) return makeFreshSave();
    return normalizeSave(JSON.parse(raw) as Partial<SaveData>);
  } catch {
    return makeFreshSave();
  }
}

export function saveToSlot(slot: SaveSlotId, save: SaveData): void {
  if (typeof window === 'undefined') return;
  try {
    const stamped: SaveData = {
      ...save,
      greenSwitch: save.switches.green,
      updatedAt: Date.now(),
    };
    window.localStorage.setItem(slotKey(slot), JSON.stringify(stamped));
    // Also mirror active slot to legacy key only for slot 1 compatibility
    if (slot === 1) {
      window.localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(stamped));
    }
  } catch {
    // ignore quota/private mode errors
  }
}

export function deleteSlot(slot: SaveSlotId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(slotKey(slot));
    if (slot === 1) {
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export function listSaveSlots(activeSlot: SaveSlotId): SaveSlotSummary[] {
  migrateLegacySaveIfNeeded();
  return ALL_SLOTS.map((slot) => {
    const empty = !hasSlotData(slot);
    if (empty) {
      return {
        slot,
        label: SLOT_LABELS[slot],
        empty: true,
        active: slot === activeSlot,
        worldId: 1,
        currentNodeId: '1-1',
        clearedCount: 0,
        totalDragonCoins: 0,
        score: 0,
        lives: 5,
        switches: { green: false, yellow: false, blue: false, red: false },
        savedStage: null,
        updatedAt: null,
      };
    }
    const data = loadSlot(slot);
    const clearedCount = Object.values(data.cleared).filter(Boolean).length;
    const totalDragonCoins = Object.values(data.dragonCoins).reduce((sum, n) => sum + (Number(n) || 0), 0);
    return {
      slot,
      label: SLOT_LABELS[slot],
      empty: false,
      active: slot === activeSlot,
      worldId: data.currentWorldId,
      currentNodeId: data.currentNodeId,
      clearedCount,
      totalDragonCoins,
      score: data.score,
      lives: data.lives,
      switches: { ...data.switches },
      savedStage: data.savedStage ?? null,
      updatedAt: data.updatedAt ?? null,
    };
  });
}

export function exportSaveJson(slot: SaveSlotId): string {
  const data = loadSlot(slot);
  return JSON.stringify(
    {
      app: 'super-dino-world',
      version: 2,
      slot,
      data,
    },
    null,
    2
  );
}

export function importSaveJson(slot: SaveSlotId, rawText: string): { ok: true; save: SaveData } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawText) as { app?: string; data?: Partial<SaveData> } & Partial<SaveData>;
    const candidate = parsed && typeof parsed === 'object' && parsed.data ? parsed.data : parsed;
    if (!candidate || typeof candidate !== 'object') {
      return { ok: false, error: 'Formato inválido de backup.' };
    }
    const save = normalizeSave({ ...candidate, updatedAt: Date.now() });
    saveToSlot(slot, save);
    setActiveSlot(slot);
    return { ok: true, save };
  } catch {
    return { ok: false, error: 'Não foi possível ler o código de backup (JSON inválido).' };
  }
}

// Active-slot convenience wrappers (used across engine)
export function loadSave(): SaveData {
  return loadSlot(getActiveSlot());
}

export function persistSave(save: SaveData): void {
  saveToSlot(getActiveSlot(), save);
}

export function resetSave(): SaveData {
  const fresh = makeFreshSave();
  saveToSlot(getActiveSlot(), fresh);
  return fresh;
}
