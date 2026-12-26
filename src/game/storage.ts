import { SaveData } from './types';

const STORAGE_KEY = 'super-dino-world-save-v1';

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
};

export function loadSave(): SaveData {
  if (typeof window === 'undefined') {
    return {
      ...DEFAULT_SAVE,
      switches: { ...DEFAULT_SAVE.switches },
      cleared: {},
      secretCleared: {},
      dragonCoins: {},
    };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_SAVE,
        switches: { ...DEFAULT_SAVE.switches },
        cleared: {},
        secretCleared: {},
        dragonCoins: {},
      };
    }
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const green = parsed.switches?.green ?? parsed.greenSwitch ?? false;
    return {
      ...DEFAULT_SAVE,
      ...parsed,
      greenSwitch: green,
      switches: {
        green,
        yellow: parsed.switches?.yellow ?? false,
        blue: parsed.switches?.blue ?? false,
        red: parsed.switches?.red ?? false,
      },
      cleared: parsed.cleared ?? {},
      secretCleared: parsed.secretCleared ?? {},
      dragonCoins: parsed.dragonCoins ?? {},
      currentWorldId: parsed.currentWorldId ?? 1,
    };
  } catch {
    return {
      ...DEFAULT_SAVE,
      switches: { ...DEFAULT_SAVE.switches },
      cleared: {},
      secretCleared: {},
      dragonCoins: {},
    };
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
    switches: { green: false, yellow: false, blue: false, red: false },
    cleared: {},
    secretCleared: {},
    dragonCoins: {},
  };
  persistSave(fresh);
  return fresh;
}
