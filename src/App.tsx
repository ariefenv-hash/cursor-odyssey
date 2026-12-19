import { useCallback, useEffect, useRef, useState } from 'react';
import { GameStage } from './components/GameStage';
import { HudBar } from './components/HudBar';
import {
  LevelClearModal,
  LevelSelectModal,
  SettingsPopover,
  VictoryModal,
} from './components/LevelModals';
import { SceneLoadingOverlay } from './components/SceneLoadingOverlay';
import { TitleOverlay } from './components/TitleOverlay';
import { sound } from './game/audio';
import { LEVELS, getLevel } from './game/levels';
import {
  formatTime,
  loadSaveData,
  mergeLevelClear,
  persistSaveData,
} from './game/storage';
import type {
  CursorForm,
  GamePhase,
  GhostSample,
  InputMode,
  LevelClearResult,
  SaveData,
  UserPrefs,
} from './game/types';

function detectInitialInputMode(): InputMode {
  if (typeof window === 'undefined') return 'mouse';
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  const fine = window.matchMedia?.('(pointer: fine)').matches;
  if (coarse && !fine) return 'touchpad';
  if (!fine && 'ontouchstart' in window && navigator.maxTouchPoints > 0) {
    return 'touchpad';
  }
  return 'mouse';
}

export function App() {
  const [save, setSave] = useState<SaveData>(() => {
    const loaded = loadSaveData();
    sound.setMuted(loaded.prefs.muted);
    return loaded;
  });

  const [levelIndex, setLevelIndex] = useState(0);
  const [runKey, setRunKey] = useState(1);
  const [phase, setPhase] = useState<GamePhase>('TITLE');
  const [activeForm, setActiveForm] = useState<CursorForm>('default');
  const [deaths, setDeaths] = useState(0);
  const [inputMode, setInputMode] = useState<InputMode>(detectInitialInputMode);
  const manualModeRef = useRef(false);

  const [levelGridOpen, setLevelGridOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // 仅在「进入场景且需要初始化」时短暂置真，不在设置面板常驻
  const [sceneLoading, setSceneLoading] = useState(false);
  const initializedLevelsRef = useRef<Set<number>>(new Set());
  const [lastClear, setLastClear] = useState<LevelClearResult | null>(null);

  // Campaign session totals shown on final victory card
  const [sessionTimeMs, setSessionTimeMs] = useState(0);
  const [sessionDeaths, setSessionDeaths] = useState(0);

  // Direct DOM ref for timer text to avoid React re-renders during 60fps play
  const timerTextRef = useRef<HTMLSpanElement | null>(null);

  const level = getLevel(levelIndex);
  const deathsRef = useRef(deaths);
  deathsRef.current = deaths;
  const saveRef = useRef(save);
  saveRef.current = save;

  const handleTimerUpdate = useCallback((ms: number) => {
    if (timerTextRef.current) {
      timerTextRef.current.textContent = formatTime(ms);
    }
  }, []);

  const startLevel = useCallback((idx: number, resetSession = false) => {
    const clamped = Math.max(0, Math.min(LEVELS.length - 1, idx));
    sound.unlock();
    setLevelIndex(clamped);
    setRunKey((k) => k + 1);
    setDeaths(0);
    setLastClear(null);
    setLevelGridOpen(false);
    setSettingsOpen(false);
    if (resetSession) {
      setSessionTimeMs(0);
      setSessionDeaths(0);
    }
    if (timerTextRef.current) {
      timerTextRef.current.textContent = '0.0s';
    }
    setPhase('ARMING');
    // 首次进入该关卡或字体资源尚未就绪时才需要初始化加载态
    const needsInit =
      !initializedLevelsRef.current.has(clamped) ||
      (typeof document !== 'undefined' && !!document.fonts && document.fonts.status !== 'loaded');
    initializedLevelsRef.current.add(clamped);
    setSceneLoading(needsInit);
  }, []);

  const handleStartFromTitle = useCallback(() => {
    const firstUncleared = LEVELS.findIndex((lv) => !save.records[lv.index]?.cleared);
    if (firstUncleared === -1) {
      startLevel(0, true);
    } else {
      startLevel(firstUncleared, firstUncleared === 0);
    }
  }, [save.records, startLevel]);

  const handleRestart = useCallback(() => {
    startLevel(levelIndex, false);
  }, [levelIndex, startLevel]);

  const handleDeath = useCallback(() => {
    setDeaths((d) => d + 1);
    setSessionDeaths((d) => d + 1);
  }, []);

  const handleLevelClear = useCallback(
    (timeMs: number, tokenCollected: boolean, ghost: GhostSample[]) => {
      const lv = getLevel(levelIndex);
      const attemptDeaths = deathsRef.current;
      const { next, result } = mergeLevelClear(
        saveRef.current,
        lv.index,
        timeMs,
        attemptDeaths,
        lv.parTimeSec,
        tokenCollected,
        ghost
      );
      setSessionTimeMs((prev) => prev + timeMs);
      setSave(next);
      setLastClear(result);
      setPhase('LEVEL_CLEAR');
    },
    [levelIndex]
  );

  const handleNextAfterClear = useCallback(() => {
    if (levelIndex + 1 < LEVELS.length) {
      startLevel(levelIndex + 1, false);
    } else {
      setPhase('VICTORY');
    }
  }, [levelIndex, startLevel]);

  const handleToggleInputMode = useCallback((mode: InputMode) => {
    manualModeRef.current = true;
    setInputMode(mode);
  }, []);

  const handleAutoDetectMode = useCallback((mode: InputMode) => {
    if (!manualModeRef.current) {
      setInputMode(mode);
    }
  }, []);

  const handleUpdatePrefs = useCallback((patch: Partial<UserPrefs>) => {
    setSave((prev) => {
      const next: SaveData = {
        ...prev,
        prefs: {
          ...prev.prefs,
          ...patch,
          ...(Object.prototype.hasOwnProperty.call(patch, 'cursorTheme')
            ? { themeExplicit: true }
            : {}),
        },
      };
      sound.setMuted(next.prefs.muted);
      persistSaveData(next);
      return next;
    });
  }, []);

  // 等字体资源 + 最短一拍 + 两帧绘制；受限网络下 1.2s 超时兜底，绝不阻塞进场
  useEffect(() => {
    if (!sceneLoading) return;
    let alive = true;
    const minBeat = new Promise<void>((r) => setTimeout(r, 420));
    const fontsReady = document.fonts?.ready ?? Promise.resolve();
    const cap = new Promise<void>((r) => setTimeout(r, 1200));
    Promise.race([Promise.all([fontsReady, minBeat]).then(() => undefined), cap]).then(() => {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (alive) setSceneLoading(false);
        })
      );
    });
    return () => {
      alive = false;
    };
  }, [sceneLoading, runKey]);

  const handleToggleMute = useCallback(() => {
    handleUpdatePrefs({ muted: !save.prefs.muted });
  }, [handleUpdatePrefs, save.prefs.muted]);

  // Global keyboard shortcuts: R restart, M mute, Esc close popovers
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.key === 'Escape') {
        setSettingsOpen(false);
        setLevelGridOpen(false);
        return;
      }
      if (e.key === 'm' || e.key === 'M') {
        handleToggleMute();
        return;
      }
      if ((e.key === 'r' || e.key === 'R') && (phase === 'PLAYING' || phase === 'ARMING' || phase === 'DYING')) {
        handleRestart();
        return;
      }
      if (e.key === 'Enter' && phase === 'LEVEL_CLEAR') {
        handleNextAfterClear();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, handleRestart, handleToggleMute, handleNextAfterClear]);

  return (
    <div className="flex h-dvh w-screen flex-col overflow-hidden bg-[#eef2f6]">
      <HudBar
        level={level}
        levels={LEVELS}
        activeForm={activeForm}
        cursorTheme={save.prefs.cursorTheme}
        cursorFill={save.prefs.cursorFill}
        cursorStroke={save.prefs.cursorStroke}
        inputMode={inputMode}
        deaths={deaths}
        muted={save.prefs.muted}
        timerTextRef={timerTextRef}
        onSelectLevel={(idx) => startLevel(idx, false)}
        onOpenLevelGrid={() => {
          setSettingsOpen(false);
          setLevelGridOpen(true);
        }}
        onToggleInputMode={handleToggleInputMode}
        onRestart={handleRestart}
        onToggleMute={handleToggleMute}
        onToggleSettings={() => {
          setLevelGridOpen(false);
          setSettingsOpen((o) => !o);
        }}
        onGoTitle={() => {
          setLevelGridOpen(false);
          setSettingsOpen(false);
          setPhase('TITLE');
        }}
        settingsOpen={settingsOpen}
      />

      <GameStage
        level={level}
        totalLevels={LEVELS.length}
        runKey={runKey}
        phase={phase}
        inputMode={inputMode}
        cursorTheme={save.prefs.cursorTheme}
        cursorFill={save.prefs.cursorFill}
        cursorStroke={save.prefs.cursorStroke}
        sensitivity={save.prefs.sensitivity}
        showHitbox={save.prefs.showHitbox}
        showGhost={save.prefs.showGhost}
        bestGhost={save.records[level.index]?.ghost}
        onPhaseChange={setPhase}
        onFormChange={setActiveForm}
        onDeath={handleDeath}
        onTimerUpdate={handleTimerUpdate}
        onLevelClear={handleLevelClear}
        onAutoDetectMode={handleAutoDetectMode}
      >
        {phase === 'TITLE' && !levelGridOpen && (
          <TitleOverlay
            levels={LEVELS}
            save={save}
            inputMode={inputMode}
            onStart={handleStartFromTitle}
            onOpenLevels={() => setLevelGridOpen(true)}
          />
        )}

        {phase === 'LEVEL_CLEAR' && lastClear && !levelGridOpen && (
          <LevelClearModal
            level={level}
            result={lastClear}
            hasNext={levelIndex + 1 < LEVELS.length}
            onRetry={handleRestart}
            onNext={handleNextAfterClear}
            onOpenLevels={() => setLevelGridOpen(true)}
          />
        )}

        {phase === 'VICTORY' && !levelGridOpen && (
          <VictoryModal
            levels={LEVELS}
            save={save}
            sessionTimeMs={sessionTimeMs}
            sessionDeaths={sessionDeaths}
            onPlayAgain={() => startLevel(0, true)}
            onSelectLevel={(idx) => startLevel(idx, false)}
          />
        )}

        {levelGridOpen && (
          <LevelSelectModal
            levels={LEVELS}
            currentIndex={levelIndex}
            save={save}
            onSelect={(idx) => startLevel(idx, false)}
            onClose={() => setLevelGridOpen(false)}
          />
        )}
      </GameStage>

      <SceneLoadingOverlay active={sceneLoading} />

      {settingsOpen && (
        <SettingsPopover
          prefs={save.prefs}
          onUpdatePrefs={handleUpdatePrefs}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
