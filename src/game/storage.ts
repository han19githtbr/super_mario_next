import { SaveData } from './types';

const STORAGE_KEY = 'super-dino-world-save-v1';

export const DEFAULT_SAVE: SaveData = {
  cleared: {},
  secretCleared: {},
  dragonCoins: {},
  greenSwitch: false,
  lives: 5,
  coins: 0,
  score: 0,
  power: 'small',
  reserve: null,
  ridingDino: false,
  currentNodeId: '1-1',
  muted: false,
};

export function loadSave(): SaveData {
  if (typeof window === 'undefined') return { ...DEFAULT_SAVE };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...DEFAULT_SAVE,
      ...parsed,
      cleared: parsed.cleared ?? {},
      secretCleared: parsed.secretCleared ?? {},
      dragonCoins: parsed.dragonCoins ?? {},
    };
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

export function persistSave(save: SaveData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // ignore quota/private mode errors
  }
}

export function resetSave(): SaveData {
  const fresh: SaveData = {
    ...DEFAULT_SAVE,
    cleared: {},
    secretCleared: {},
    dragonCoins: {},
  };
  persistSave(fresh);
  return fresh;
}
