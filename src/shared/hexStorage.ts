export type LevelProgress = {
  readonly levelId: string;
  readonly stars: number;
  readonly bestMoves: number;
  readonly timestamp: number;
};

export type PlayerSaveData = {
  readonly levels: Record<string, LevelProgress>;
  readonly endlessHighScore: number;
  readonly colorblindMode: boolean;
};

const STORAGE_KEY = 'hex_down_player_data';

const DEFAULT_SAVE: PlayerSaveData = {
  levels: {},
  endlessHighScore: 0,
  colorblindMode: false,
};

type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

const getStorage = (): StorageLike | null => {
  try {
    const g = globalThis as unknown as { localStorage?: StorageLike };
    if (g.localStorage && typeof g.localStorage.getItem === 'function') {
      return g.localStorage;
    }
  } catch {
    // Ignore
  }
  return null;
};

export const loadPlayerData = (): PlayerSaveData => {
  try {
    const storage = getStorage();
    if (!storage) return DEFAULT_SAVE;
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SAVE;
    const parsed = JSON.parse(raw) as Partial<PlayerSaveData>;
    return {
      levels: parsed.levels ?? {},
      endlessHighScore: parsed.endlessHighScore ?? 0,
      colorblindMode: parsed.colorblindMode ?? false,
    };
  } catch {
    return DEFAULT_SAVE;
  }
};

export const savePlayerData = (data: PlayerSaveData): void => {
  try {
    const storage = getStorage();
    if (!storage) return;
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
};

export const recordLevelCompletion = (
  levelId: string,
  moves: number,
  par: number
): { data: PlayerSaveData; starsEarned: number; isNewBest: boolean } => {
  const current = loadPlayerData();

  let stars = 3;
  if (moves > par + 2) stars = 1;
  else if (moves > par) stars = 2;

  const existing = current.levels[levelId];
  const isNewBest = !existing || moves < existing.bestMoves;
  const bestStars = existing ? Math.max(existing.stars, stars) : stars;
  const bestMoves = existing ? Math.min(existing.bestMoves, moves) : moves;

  const updatedLevels = {
    ...current.levels,
    [levelId]: {
      levelId,
      stars: bestStars,
      bestMoves,
      timestamp: Date.now(),
    },
  };

  const updatedData: PlayerSaveData = {
    ...current,
    levels: updatedLevels,
  };

  savePlayerData(updatedData);
  return { data: updatedData, starsEarned: stars, isNewBest };
};

export const recordEndlessStreak = (
  streak: number
): { data: PlayerSaveData; isNewHigh: boolean } => {
  const current = loadPlayerData();
  const isNewHigh = streak > current.endlessHighScore;
  const updatedData: PlayerSaveData = {
    ...current,
    endlessHighScore: Math.max(current.endlessHighScore, streak),
  };
  savePlayerData(updatedData);
  return { data: updatedData, isNewHigh };
};

export const getTotalStars = (data: PlayerSaveData): number => {
  return Object.values(data.levels).reduce((sum, lvl) => sum + lvl.stars, 0);
};

export const generateShareText = (
  levelName: string,
  moves: number,
  par: number,
  stars: number
): string => {
  const starSymbols = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
  return `Hex Down ⬡ Solved "${levelName}" in ${moves} moves (Par: ${par}) ${starSymbols}! Play on Reddit.`;
};
