import { DEFAULT_SENSITIVITY } from './constants';
import type { GhostSample, LevelClearResult, SaveData, UserPrefs } from './types';

const STORAGE_KEY = 'cursor-odyssey-save-v1';

const DEFAULT_PREFS: UserPrefs = {
  muted: false,
  cursorTheme: 'a14',
  cursorFill: 'black',
  cursorStroke: 'white',
  sensitivity: DEFAULT_SENSITIVITY,
  showHitbox: false,
  showGhost: true,
};

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { records: {}, prefs: { ...DEFAULT_PREFS } };
    }
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const prefs: UserPrefs = {
      ...DEFAULT_PREFS,
      ...(parsed.prefs && typeof parsed.prefs === 'object' ? parsed.prefs : {}),
    };
    // 老存档在通关/改设置时把当时的默认值 'classic' 固化进了 localStorage。
    // 没有主动选过样式的人应当直接看到 AOSP 17 官方矢量指针；
    // 主动进设置选过的人（themeExplicit）保持其选择不变。
    if (!prefs.themeExplicit && prefs.cursorTheme !== DEFAULT_PREFS.cursorTheme) {
      prefs.cursorTheme = DEFAULT_PREFS.cursorTheme;
    }
    return {
      records: parsed.records && typeof parsed.records === 'object' ? parsed.records : {},
      prefs,
    };
  } catch {
    return { records: {}, prefs: { ...DEFAULT_PREFS } };
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function computeStars(timeMs: number, deaths: number, parTimeSec: number): number {
  let stars = 1;
  if (deaths === 0) stars += 1;
  if (timeMs <= parTimeSec * 1000) stars += 1;
  return stars;
}

export function mergeLevelClear(
  prev: SaveData,
  levelIndex: number,
  timeMs: number,
  deaths: number,
  parTimeSec: number,
  tokenCollected: boolean,
  ghost: GhostSample[]
): { next: SaveData; result: LevelClearResult } {
  const existing = prev.records[levelIndex];
  const stars = computeStars(timeMs, deaths, parTimeSec);
  const isNewBestTime = !existing || timeMs < existing.bestTimeMs;
  const isNewBestStars = !existing || stars > existing.stars;

  // Compact ghost samples to keep localStorage tiny (max ~240 points)
  let trimmedGhost = ghost;
  if (trimmedGhost.length > 240) {
    const stride = Math.ceil(trimmedGhost.length / 240);
    trimmedGhost = trimmedGhost.filter((_, i) => i % stride === 0 || i === trimmedGhost.length - 1);
  }

  const nextRecord = {
    cleared: true,
    bestTimeMs: existing ? Math.min(existing.bestTimeMs, timeMs) : timeMs,
    bestDeaths: existing ? Math.min(existing.bestDeaths, deaths) : deaths,
    stars: existing ? Math.max(existing.stars, stars) : stars,
    tokenCollected: Boolean(existing?.tokenCollected || tokenCollected),
    ghost: isNewBestTime ? trimmedGhost : existing?.ghost,
  };

  const next: SaveData = {
    ...prev,
    records: {
      ...prev.records,
      [levelIndex]: nextRecord,
    },
  };
  persistSaveData(next);

  return {
    next,
    result: {
      levelIndex,
      timeMs,
      deaths,
      stars,
      tokenCollected,
      isNewBestTime,
      isNewBestStars,
    },
  };
}

export function formatTime(ms: number): string {
  const totalSec = Math.max(0, ms) / 1000;
  if (totalSec >= 60) {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins}:${secs.toFixed(1).padStart(4, '0')}`;
  }
  return `${totalSec.toFixed(1)}s`;
}
