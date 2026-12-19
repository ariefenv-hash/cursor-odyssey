import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  GripHorizontal,
  Hand,
  KeyRound,
  Lock,
  Shield,
  Star,
} from 'lucide-react';
import { sound } from '../game/audio';
import {
  ARM_RADIUS,
  BULLET_H,
  BULLET_HIT_H,
  BULLET_HIT_W,
  BULLET_W,
  CHROME_H,
  CURSOR_META,
  DEFLECT_RADIUS,
  GRAB_PADDING,
  MAX_SUBSTEPS_PER_FRAME,
  MAX_SUBSTEP_PX,
  RESPAWN_DELAY_MS,
  STAGE_H,
  STAGE_W,
  WAIT_TIME_SCALE,
  WINDOW_H,
} from '../game/constants';
import {
  spawnFloatingCallout,
  spawnParticles,
  spawnRipple,
  triggerShake,
} from '../game/effects';
import {
  aabbOverlap,
  clamp,
  computeLaserBeam,
  depenetrateCursor,
  expandRect,
  getBlinkState,
  getCursorRect,
  moveDraggable,
  stepCursor,
} from '../game/physics';
import type {
  CardinalDir,
  CursorFillPreset,
  CursorForm,
  CursorStrokePreset,
  CursorTheme,
  DraggableDef,
  GamePhase,
  GhostSample,
  InputMode,
  LevelDef,
  Point,
  Rect,
} from '../game/types';
import { CursorSvg } from './CursorSvg';

interface BulletEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  reflected: boolean;
  sourceId: string;
  label: string;
  el: HTMLDivElement;
}

interface GameStageProps {
  level: LevelDef;
  totalLevels: number;
  runKey: number;
  phase: GamePhase;
  inputMode: InputMode;
  cursorTheme: CursorTheme;
  cursorFill: CursorFillPreset;
  cursorStroke: CursorStrokePreset;
  sensitivity: number;
  showHitbox: boolean;
  showGhost: boolean;
  bestGhost?: GhostSample[];
  onPhaseChange: (phase: GamePhase) => void;
  onFormChange: (form: CursorForm) => void;
  onDeath: () => void;
  onTimerUpdate: (ms: number) => void;
  onLevelClear: (timeMs: number, tokenCollected: boolean, ghost: GhostSample[]) => void;
  onAutoDetectMode: (mode: InputMode) => void;
  children?: React.ReactNode;
}

interface DraggableRuntime {
  def: DraggableDef;
  x: number;
  y: number;
  consumed: boolean;
}

interface TurretRuntime {
  id: string;
  hp: number;
  maxHp: number;
  cooldownMs: number;
  destroyed: boolean;
}

function DirArrow({ dir }: { dir: CardinalDir }) {
  const cls = 'h-3 w-3 shrink-0 text-slate-500';
  if (dir === 'down') return <ArrowDown className={cls} />;
  if (dir === 'up') return <ArrowUp className={cls} />;
  if (dir === 'left') return <ArrowLeft className={cls} />;
  return <ArrowRight className={cls} />;
}

export function GameStage({
  level,
  totalLevels,
  runKey,
  phase,
  inputMode,
  cursorTheme,
  cursorFill,
  cursorStroke,
  sensitivity,
  showHitbox,
  showGhost,
  bestGhost,
  onPhaseChange,
  onFormChange,
  onDeath,
  onTimerUpdate,
  onLevelClear,
  onAutoDetectMode,
  children,
}: GameStageProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const windowShakeRef = useRef<HTMLDivElement | null>(null);
  const playfieldRef = useRef<HTMLDivElement | null>(null);
  const cursorWrapRef = useRef<HTMLDivElement | null>(null);
  const hitboxElRef = useRef<HTMLDivElement | null>(null);
  const ghostElRef = useRef<HTMLDivElement | null>(null);
  const rawPointerRef = useRef<HTMLDivElement | null>(null);
  const tetherLineRef = useRef<SVGLineElement | null>(null);
  const trailLineRef = useRef<SVGPolylineElement | null>(null);
  const bulletLayerRef = useRef<HTMLDivElement | null>(null);
  const fxLayerRef = useRef<HTMLDivElement | null>(null);

  const hazardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const laserBeamRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const laserSparkRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const laserEmitterRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const laserEmitterLabelRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const draggableRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const turretRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const gateRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Responsive stage scale
  const [layout, setLayout] = useState({ scale: 1, isPortraitPad: false });
  const scaleRef = useRef(1);

  // Discrete reactive visual states (updated only on state transitions, never per-frame)
  const [activeForm, setActiveForm] = useState<CursorForm>(level.initialForm ?? 'default');
  const [isGrabbing, setIsGrabbing] = useState(false);
  const [nearDraggableId, setNearDraggableId] = useState<string | null>(null);
  const [grabbedId, setGrabbedId] = useState<string | null>(null);
  const [turretHpMap, setTurretHpMap] = useState<Record<string, number>>({});
  const [filledLocks, setFilledLocks] = useState<Record<string, boolean>>({});
  const [checkedBoxes, setCheckedBoxes] = useState<Record<string, boolean>>({});
  const [consumedKeys, setConsumedKeys] = useState<Record<string, boolean>>({});
  const [tokenTaken, setTokenTaken] = useState(false);
  const [grabBtnPressed, setGrabBtnPressed] = useState(false);
  const [padTouching, setPadTouching] = useState(false);
  const [cursorDeadVis, setCursorDeadVis] = useState(false);
  const [hasGrabCandidate, setHasGrabCandidate] = useState(false);

  // Props synced into refs for 60fps simulation loop
  const phaseRef = useRef(phase);
  const inputModeRef = useRef(inputMode);
  const sensitivityRef = useRef(sensitivity);
  const showGhostRef = useRef(showGhost);
  const bestGhostRef = useRef(bestGhost);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    inputModeRef.current = inputMode;
  }, [inputMode]);
  useEffect(() => {
    sensitivityRef.current = sensitivity;
  }, [sensitivity]);
  useEffect(() => {
    showGhostRef.current = showGhost;
  }, [showGhost]);
  useEffect(() => {
    bestGhostRef.current = bestGhost;
  }, [bestGhost]);

  // Dual-pointer isolation refs (Touchpad mode)
  const padPointerIdRef = useRef<number | null>(null);
  const padLastClientRef = useRef<Point | null>(null);
  const grabPointerIdRef = useRef<number | null>(null);

  // Simulation mutable state
  const simRef = useRef({
    cx: level.spawn.x,
    cy: level.spawn.y,
    mouseX: level.spawn.x,
    mouseY: level.spawn.y,
    hasMouse: false,
    pendingDx: 0,
    pendingDy: 0,
    form: (level.initialForm ?? 'default') as CursorForm,
    grabHeld: false,
    grabId: null as string | null,
    grabOffsetX: 0,
    grabOffsetY: 0,
    nearId: null as string | null,
    worldMs: 0,
    levelMs: 0,
    lastTimerEmitMs: 0,
    hitstopMs: 0,
    bumpCooldownMs: 0,
    deflectCombo: 0,
    deflectComboTimerMs: 0,
    respawnTimerMs: 0,
    tokenCollected: false,
    nextBulletId: 1,
    bullets: [] as BulletEntity[],
    draggables: [] as DraggableRuntime[],
    turrets: [] as TurretRuntime[],
    hazardRects: new Map<string, Rect>(),
    filledLocks: new Set<string>(),
    checkedBoxes: new Set<string>(),
    trail: [] as Point[],
    trailAccumMs: 0,
    ghostSamples: [] as GhostSample[],
    ghostAccumMs: 0,
    lastFormHintMs: 0,
  });

  // Compute responsive transform scale using ResizeObserver
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const recompute = () => {
      const rect = el.getBoundingClientRect();
      const isPortrait = rect.height > rect.width * 1.08 && rect.width < 900;
      const isPortraitPad = isPortrait && inputMode === 'touchpad';

      const padX = rect.width < 640 ? 12 : 36;
      const padTop = rect.width < 640 ? 10 : 20;
      // Reserve comfortable thumb touchpad space below the stage on mobile portrait
      const reservedBottom = isPortraitPad
        ? Math.max(175, Math.min(rect.height * 0.38, 280))
        : inputMode === 'touchpad'
          ? 24
          : 24;

      const availW = Math.max(240, rect.width - padX * 2);
      const availH = Math.max(180, rect.height - padTop - reservedBottom);
      const maxScale = inputMode === 'touchpad' ? 1.15 : 1.28;
      const nextScale = Math.max(
        0.3,
        Math.min(availW / STAGE_W, availH / WINDOW_H, maxScale)
      );
      scaleRef.current = nextScale;
      setLayout({ scale: nextScale, isPortraitPad });
    };

    recompute();
    const ro = new ResizeObserver(recompute);
    ro.observe(el);
    window.addEventListener('orientationchange', recompute);
    return () => {
      ro.disconnect();
      window.removeEventListener('orientationchange', recompute);
    };
  }, [inputMode]);

  const applyCursorDom = useCallback((x: number, y: number, form: CursorForm) => {
    const wrap = cursorWrapRef.current;
    if (wrap) {
      wrap.style.transform = `translate3d(${x - 16}px, ${y - 16}px, 0)`;
    }
    const hb = hitboxElRef.current;
    if (hb) {
      const meta = CURSOR_META[form];
      hb.style.width = `${meta.hitW}px`;
      hb.style.height = `${meta.hitH}px`;
      hb.style.transform = `translate3d(${x - meta.hitW / 2}px, ${y - meta.hitH / 2}px, 0)`;
    }
  }, []);

  const clearBullets = useCallback(() => {
    const sim = simRef.current;
    for (const b of sim.bullets) {
      b.el.remove();
    }
    sim.bullets = [];
    if (bulletLayerRef.current) {
      bulletLayerRef.current.innerHTML = '';
    }
  }, []);

  // Reset level runtime state whenever level or runKey changes
  const resetSimulation = useCallback(
    (preserveTime = false) => {
      const sim = simRef.current;
      clearBullets();
      const startForm = level.initialForm ?? 'default';

      sim.cx = level.spawn.x;
      sim.cy = level.spawn.y;
      sim.pendingDx = 0;
      sim.pendingDy = 0;
      sim.form = startForm;
      sim.grabHeld = false;
      sim.grabId = null;
      sim.nearId = null;
      sim.hitstopMs = 0;
      sim.bumpCooldownMs = 0;
      sim.deflectCombo = 0;
      sim.deflectComboTimerMs = 0;
      sim.respawnTimerMs = 0;
      sim.worldMs = 0;
      if (!preserveTime) {
        sim.levelMs = 0;
        sim.lastTimerEmitMs = 0;
        onTimerUpdate(0);
      }
      sim.tokenCollected = false;
      sim.filledLocks = new Set();
      sim.checkedBoxes = new Set();
      sim.trail = [{ x: level.spawn.x, y: level.spawn.y }];
      sim.trailAccumMs = 0;
      sim.ghostSamples = [{ t: 0, x: level.spawn.x, y: level.spawn.y }];
      sim.ghostAccumMs = 0;

      sim.draggables = level.draggables.map((d) => ({
        def: d,
        x: d.x,
        y: d.y,
        consumed: false,
      }));
      sim.turrets = level.turrets.map((t) => ({
        id: t.id,
        hp: t.hp,
        maxHp: t.hp,
        cooldownMs: t.initialDelayMs ?? t.fireIntervalMs * 0.7,
        destroyed: false,
      }));
      sim.hazardRects.clear();
      for (const h of level.hazards) {
        sim.hazardRects.set(h.id, { x: h.x, y: h.y, w: h.w, h: h.h });
        const el = hazardRefs.current[h.id];
        if (el) {
          el.style.transform = `translate3d(${h.x}px, ${h.y}px, 0)`;
        }
      }
      for (const d of sim.draggables) {
        const el = draggableRefs.current[d.def.id];
        if (el) {
          el.style.transform = `translate3d(${d.x}px, ${d.y}px, 0)`;
        }
      }

      const hpInit: Record<string, number> = {};
      for (const t of level.turrets) hpInit[t.id] = t.hp;
      setTurretHpMap(hpInit);
      setFilledLocks({});
      setCheckedBoxes({});
      setConsumedKeys({});
      setTokenTaken(false);
      setActiveForm(startForm);
      setIsGrabbing(false);
      setGrabbedId(null);
      setNearDraggableId(null);
      setHasGrabCandidate(false);
      setGrabBtnPressed(false);
      setCursorDeadVis(false);
      onFormChange(startForm);

      applyCursorDom(level.spawn.x, level.spawn.y, startForm);
      if (trailLineRef.current) trailLineRef.current.setAttribute('points', '');
      if (tetherLineRef.current) tetherLineRef.current.style.opacity = '0';
      if (rawPointerRef.current) rawPointerRef.current.style.opacity = '0';
      if (ghostElRef.current) ghostElRef.current.style.opacity = '0';

      // Clear active pointers so respawn starts cleanly
      grabPointerIdRef.current = null;
      padPointerIdRef.current = null;
      padLastClientRef.current = null;
      setPadTouching(false);
    },
    [level, clearBullets, onFormChange, onTimerUpdate, applyCursorDom]
  );

  useEffect(() => {
    resetSimulation(false);
  }, [level, runKey, resetSimulation]);

  // Helper to check if an unlock source ID is satisfied
  const isSourceSatisfied = useCallback((id: string): boolean => {
    const sim = simRef.current;
    if (sim.filledLocks.has(id) || sim.checkedBoxes.has(id)) return true;
    const t = sim.turrets.find((item) => item.id === id);
    return Boolean(t && t.destroyed);
  }, []);

  // Keyboard shortcuts (Space = alternate grab)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        if (phaseRef.current === 'PLAYING' || phaseRef.current === 'ARMING') {
          e.preventDefault();
          if (!e.repeat) {
            sound.unlock();
            simRef.current.grabHeld = true;
            setGrabBtnPressed(true);
          }
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        simRef.current.grabHeld = false;
        setGrabBtnPressed(false);
      }
    };
    const onWindowPointerUp = (e: PointerEvent) => {
      if (inputModeRef.current === 'mouse' && e.button === 0) {
        simRef.current.grabHeld = false;
      }
      if (e.pointerId === grabPointerIdRef.current) {
        grabPointerIdRef.current = null;
        simRef.current.grabHeld = false;
        setGrabBtnPressed(false);
      }
      if (e.pointerId === padPointerIdRef.current) {
        padPointerIdRef.current = null;
        padLastClientRef.current = null;
        setPadTouching(false);
      }
    };
    const onBlur = () => {
      simRef.current.grabHeld = false;
      grabPointerIdRef.current = null;
      padPointerIdRef.current = null;
      padLastClientRef.current = null;
      setGrabBtnPressed(false);
      setPadTouching(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerup', onWindowPointerUp);
    window.addEventListener('pointercancel', onWindowPointerUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('pointercancel', onWindowPointerUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Main 60fps simulation loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const buildSolids = (includeTurrets: boolean, excludeLaserId?: string): Rect[] => {
      const sim = simRef.current;
      const solids: Rect[] = [...level.walls];
      for (const l of level.lasers) {
        if (l.id !== excludeLaserId) solids.push(l);
      }
      for (const g of level.gates) {
        const unlocked = g.requiredIds.every((req) => isSourceSatisfied(req));
        if (!unlocked) solids.push(g);
      }
      if (includeTurrets) {
        for (let i = 0; i < level.turrets.length; i++) {
          if (!sim.turrets[i]?.destroyed) solids.push(level.turrets[i]);
        }
      }
      return solids;
    };

    // Laser emitter hardware must mirror the beam state each frame: an emitter that
    // stays red while its beam is off (blink window or linked source satisfied) reads
    // as "laser cannot be turned off". Synced via DOM refs to avoid 60fps React renders.
    const syncEmitterVisual = (id: string, state: 'on' | 'warn' | 'off') => {
      const el = laserEmitterRefs.current[id];
      const label = laserEmitterLabelRefs.current[id];
      if (!el || !label) return;
      const base = 'pointer-events-none absolute z-20 flex items-center justify-center rounded-[5px] border shadow-xs transition-colors ';
      const cls = base + (state === 'on'
        ? 'border-red-700 bg-slate-800 text-red-400'
        : state === 'warn'
          ? 'border-amber-500 bg-slate-800 text-amber-300'
          : 'border-slate-300 bg-slate-200 text-slate-500');
      if (el.className !== cls) el.className = cls;
      if (el.dataset.state !== state) el.dataset.state = state;
      const txt = state === 'on' ? 'LASER' : state === 'warn' ? 'WARN' : 'OFF';
      if (label.textContent !== txt) label.textContent = txt;
    };

    const updateAllLasers = (worldMs: number): Array<{ id: string; rect: Rect; active: boolean }> => {
      const sim = simRef.current;
      const results: Array<{ id: string; rect: Rect; active: boolean }> = [];
      const shieldBlockers: Rect[] = [];
      for (const d of sim.draggables) {
        if (!d.consumed && d.def.blocksLaser) {
          shieldBlockers.push({ x: d.x, y: d.y, w: d.def.w, h: d.def.h });
        }
      }

      for (const l of level.lasers) {
        const beamEl = laserBeamRefs.current[l.id];
        const sparkEl = laserSparkRefs.current[l.id];
        const linkedOff = l.linkedTo ? isSourceSatisfied(l.linkedTo) : false;
        const blinkState = linkedOff ? 'off' : getBlinkState(l.blink, worldMs);
        const blockers = [...buildSolids(true, l.id), ...shieldBlockers];
        const geom = computeLaserBeam(l, blockers);

        if (beamEl) {
          beamEl.style.transform = `translate3d(${geom.rect.x}px, ${geom.rect.y}px, 0)`;
          beamEl.style.width = `${geom.rect.w}px`;
          beamEl.style.height = `${geom.rect.h}px`;
          if (blinkState === 'on') {
            beamEl.style.opacity = '1';
            beamEl.dataset.state = 'on';
          } else if (blinkState === 'warn') {
            beamEl.style.opacity = '0.35';
            beamEl.dataset.state = 'warn';
          } else {
            beamEl.style.opacity = '0';
            beamEl.dataset.state = 'off';
          }
        }
        if (sparkEl) {
          if (blinkState === 'on' && geom.hitPoint) {
            sparkEl.style.opacity = '1';
            sparkEl.style.transform = `translate3d(${geom.hitPoint.x - 6}px, ${geom.hitPoint.y - 6}px, 0)`;
          } else {
            sparkEl.style.opacity = '0';
          }
        }

        syncEmitterVisual(l.id, blinkState);
        results.push({ id: l.id, rect: geom.rect, active: blinkState === 'on' });
      }
      return results;
    };

    const syncCheckboxes = () => {
      const sim = simRef.current;
      let changed = false;
      const nextMap: Record<string, boolean> = {};
      for (const cb of level.checkboxes) {
        const pressed = sim.draggables.some(
          (d) =>
            !d.consumed &&
            (d.def.kind === 'weight' || d.def.kind === 'shield') &&
            aabbOverlap(cb, { x: d.x, y: d.y, w: d.def.w, h: d.def.h })
        );
        nextMap[cb.id] = pressed;
        const was = sim.checkedBoxes.has(cb.id);
        if (pressed !== was) {
          changed = true;
          if (pressed) {
            sim.checkedBoxes.add(cb.id);
            sound.playCheckbox(true);
            spawnParticles(fxLayerRef.current, cb.x + cb.w / 2, cb.y + cb.h / 2, '#16a34a', 10, 58, 5);
            spawnFloatingCallout(fxLayerRef.current, cb.x + cb.w / 2, cb.y, '已勾选 ✓', '#15803d');
          } else {
            sim.checkedBoxes.delete(cb.id);
            sound.playCheckbox(false);
          }
        }
      }
      if (changed) {
        setCheckedBoxes(nextMap);
      }
    };

    const triggerDeath = () => {
      const sim = simRef.current;
      if (phaseRef.current !== 'PLAYING') return;
      phaseRef.current = 'DYING';
      sim.respawnTimerMs = RESPAWN_DELAY_MS;
      sim.grabHeld = false;
      sim.grabId = null;
      setIsGrabbing(false);
      setGrabbedId(null);
      setCursorDeadVis(true);
      sound.playFail();
      spawnParticles(fxLayerRef.current, sim.cx, sim.cy, '#ef4444', 18, 95, 6);
      spawnRipple(fxLayerRef.current, sim.cx, sim.cy, '#ef4444', 70);
      triggerShake(windowShakeRef.current, 6, 240);
      onDeath();
      onPhaseChange('DYING');
    };

    const triggerWin = () => {
      const sim = simRef.current;
      if (phaseRef.current !== 'PLAYING') return;
      phaseRef.current = 'LEVEL_CLEAR';
      sim.grabHeld = false;
      sim.grabId = null;
      setIsGrabbing(false);
      setGrabbedId(null);
      sound.playWin();
      const gx = level.goal.x + level.goal.w / 2;
      const gy = level.goal.y + level.goal.h / 2;
      spawnParticles(fxLayerRef.current, gx, gy, '#16a34a', 20, 120, 7);
      spawnParticles(fxLayerRef.current, gx, gy, '#2563eb', 14, 100, 6);
      spawnParticles(fxLayerRef.current, gx, gy, '#f59e0b', 12, 110, 6);
      spawnRipple(fxLayerRef.current, gx, gy, '#16a34a', 110);
      onTimerUpdate(sim.levelMs);
      onLevelClear(sim.levelMs, sim.tokenCollected, sim.ghostSamples);
    };

    const spawnBullet = (turretIdx: number) => {
      const sim = simRef.current;
      const layer = bulletLayerRef.current;
      if (!layer) return;
      const tDef = level.turrets[turretIdx];
      let sx = tDef.x + tDef.w / 2;
      let sy = tDef.y + tDef.h / 2;
      let vx = 0;
      let vy = 0;
      if (tDef.dir === 'left') {
        sx = tDef.x - BULLET_W / 2 + 2;
        vx = -tDef.bulletSpeed;
      } else if (tDef.dir === 'right') {
        sx = tDef.x + tDef.w + BULLET_W / 2 - 2;
        vx = tDef.bulletSpeed;
      } else if (tDef.dir === 'up') {
        sy = tDef.y - BULLET_H / 2 + 2;
        vy = -tDef.bulletSpeed;
      } else {
        sy = tDef.y + tDef.h + BULLET_H / 2 - 2;
        vy = tDef.bulletSpeed;
      }

      const tag = tDef.label === '503' ? '503' : '404';
      const el = document.createElement('div');
      el.className =
        'pointer-events-none absolute top-0 left-0 flex items-center justify-center rounded-[4px] border border-red-300 bg-red-600 font-mono text-[10px] font-bold leading-none text-white shadow-sm will-change-transform';
      el.style.width = `${BULLET_W}px`;
      el.style.height = `${BULLET_H}px`;
      el.style.transform = `translate3d(${sx - BULLET_W / 2}px, ${sy - BULLET_H / 2}px, 0)`;
      el.textContent = tag;
      layer.appendChild(el);

      sim.bullets.push({
        id: sim.nextBulletId++,
        x: sx,
        y: sy,
        vx,
        vy,
        reflected: false,
        sourceId: tDef.id,
        label: tag,
        el,
      });
      sound.playShoot();
    };

    const tick = (now: number) => {
      const rawDt = Math.min(40, Math.max(0, now - lastTs));
      lastTs = now;
      const sim = simRef.current;
      const curPhase = phaseRef.current;

      // Hitstop pause after crisp bullet deflection
      if (sim.hitstopMs > 0) {
        sim.hitstopMs = Math.max(0, sim.hitstopMs - rawDt);
        rafId = requestAnimationFrame(tick);
        return;
      }

      if (curPhase === 'DYING') {
        sim.respawnTimerMs -= rawDt;
        if (sim.respawnTimerMs <= 0) {
          resetSimulation(true);
          phaseRef.current = 'ARMING';
          onPhaseChange('ARMING');
        }
        rafId = requestAnimationFrame(tick);
        return;
      }

      // Compute time scale (wait form slows world hazards/lasers/bullets to 30%)
      const isSlow = curPhase === 'PLAYING' && sim.form === 'wait';
      const worldDt = curPhase === 'PLAYING' ? rawDt * (isSlow ? WAIT_TIME_SCALE : 1) : rawDt * 0.45;
      sim.worldMs += worldDt;

      if (sim.bumpCooldownMs > 0) sim.bumpCooldownMs -= rawDt;
      if (sim.deflectComboTimerMs > 0) {
        sim.deflectComboTimerMs -= rawDt;
        if (sim.deflectComboTimerMs <= 0) sim.deflectCombo = 0;
      }

      // Update patrolling hazards
      for (const h of level.hazards) {
        let hx = h.x;
        let hy = h.y;
        if (h.patrol) {
          const offset = Math.sin((sim.worldMs / 1000) * h.patrol.speed + (h.patrol.phase ?? 0)) * h.patrol.range;
          if (h.patrol.axis === 'x') hx += offset;
          else hy += offset;
        }
        sim.hazardRects.set(h.id, { x: hx, y: hy, w: h.w, h: h.h });
        const el = hazardRefs.current[h.id];
        if (el) {
          el.style.transform = `translate3d(${hx}px, ${hy}px, 0)`;
          const bState = getBlinkState(h.blink, sim.worldMs);
          el.style.opacity = bState === 'on' ? '1' : bState === 'warn' ? '0.35' : '0.08';
        }
      }

      // Update lasers for visual preview even during TITLE/ARMING
      let activeLasers = updateAllLasers(sim.worldMs);

      // Update PC arming guide & engagement check
      if (curPhase === 'ARMING') {
        if (inputModeRef.current === 'mouse' && sim.hasMouse) {
          const d = Math.hypot(sim.mouseX - level.spawn.x, sim.mouseY - level.spawn.y);
          if (rawPointerRef.current) {
            rawPointerRef.current.style.opacity = '0.7';
            rawPointerRef.current.style.transform = `translate3d(${sim.mouseX - 7}px, ${sim.mouseY - 7}px, 0)`;
          }
          if (tetherLineRef.current) {
            tetherLineRef.current.setAttribute('x1', String(level.spawn.x));
            tetherLineRef.current.setAttribute('y1', String(level.spawn.y));
            tetherLineRef.current.setAttribute('x2', String(sim.mouseX));
            tetherLineRef.current.setAttribute('y2', String(sim.mouseY));
            tetherLineRef.current.style.opacity = d > 18 ? '0.55' : '0';
          }
          if (d <= ARM_RADIUS) {
            sound.unlock();
            sound.playArm();
            spawnRipple(fxLayerRef.current, level.spawn.x, level.spawn.y, '#2563eb', 48);
            if (tetherLineRef.current) tetherLineRef.current.style.opacity = '0';
            if (rawPointerRef.current) rawPointerRef.current.style.opacity = '0';
            phaseRef.current = 'PLAYING';
            onPhaseChange('PLAYING');
          }
        } else {
          if (tetherLineRef.current) tetherLineRef.current.style.opacity = '0';
          if (rawPointerRef.current) rawPointerRef.current.style.opacity = '0';
        }
        applyCursorDom(sim.cx, sim.cy, sim.form);
        rafId = requestAnimationFrame(tick);
        return;
      }

      if (curPhase !== 'PLAYING') {
        rafId = requestAnimationFrame(tick);
        return;
      }

      // Live timer update (throttled ~60ms for smooth readout without React churn)
      sim.levelMs += rawDt;
      if (sim.levelMs - sim.lastTimerEmitMs >= 65) {
        sim.lastTimerEmitMs = sim.levelMs;
        onTimerUpdate(sim.levelMs);
      }

      // Advance ghost replay if enabled
      const ghost = bestGhostRef.current;
      if (ghostElRef.current) {
        if (showGhostRef.current && ghost && ghost.length >= 2) {
          const t = sim.levelMs;
          if (t <= ghost[ghost.length - 1].t) {
            let idx = 0;
            while (idx < ghost.length - 2 && ghost[idx + 1].t < t) idx++;
            const a = ghost[idx];
            const b = ghost[idx + 1];
            const frac = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0;
            const gx = a.x + (b.x - a.x) * frac;
            const gy = a.y + (b.y - a.y) * frac;
            ghostElRef.current.style.opacity = '0.36';
            ghostElRef.current.style.transform = `translate3d(${gx - 10}px, ${gy - 10}px, 0)`;
          } else {
            ghostElRef.current.style.opacity = '0';
          }
        } else {
          ghostElRef.current.style.opacity = '0';
        }
      }

      // Handle grabbing / releasing draggables when in pointer form
      const solidsNoTurret = buildSolids(false);
      const solidsAll = buildSolids(true);

      if (sim.form === 'pointer') {
        if (sim.grabHeld && sim.grabId === null) {
          const cRect = getCursorRect(sim.cx, sim.cy, sim.form);
          let chosen: DraggableRuntime | null = null;
          let bestDist = Infinity;
          for (const d of sim.draggables) {
            if (d.consumed) continue;
            const box = expandRect({ x: d.x, y: d.y, w: d.def.w, h: d.def.h }, GRAB_PADDING);
            if (aabbOverlap(cRect, box)) {
              const dist = Math.hypot(
                sim.cx - (d.x + d.def.w / 2),
                sim.cy - (d.y + d.def.h / 2)
              );
              if (dist < bestDist) {
                bestDist = dist;
                chosen = d;
              }
            }
          }
          if (chosen) {
            sim.grabId = chosen.def.id;
            // Clamp grab offset slightly inside the draggable so cursor remains shielded when carrying a laser blocker
            const padX = Math.min(10, chosen.def.w * 0.25);
            const padY = Math.min(8, chosen.def.h * 0.25);
            sim.grabOffsetX = clamp(chosen.x - sim.cx, -(chosen.def.w - padX), -padX);
            sim.grabOffsetY = clamp(chosen.y - sim.cy, -(chosen.def.h - padY), -padY);
            setIsGrabbing(true);
            setGrabbedId(chosen.def.id);
            sound.playGrab();
          }
        } else if (!sim.grabHeld && sim.grabId !== null) {
          sim.grabId = null;
          setIsGrabbing(false);
          setGrabbedId(null);
          sound.playRelease();
        }
      } else if (sim.grabId !== null) {
        sim.grabId = null;
        setIsGrabbing(false);
        setGrabbedId(null);
      }

      // Compute desired cursor displacement
      let totalDx = 0;
      let totalDy = 0;
      if (inputModeRef.current === 'mouse') {
        if (sim.hasMouse) {
          totalDx = sim.mouseX - sim.cx;
          totalDy = sim.mouseY - sim.cy;
        }
      } else {
        totalDx = sim.pendingDx;
        totalDy = sim.pendingDy;
        sim.pendingDx = 0;
        sim.pendingDy = 0;
      }

      const dist = Math.hypot(totalDx, totalDy);
      const steps =
        dist > 0.01
          ? Math.min(MAX_SUBSTEPS_PER_FRAME, Math.max(1, Math.ceil(dist / MAX_SUBSTEP_PX)))
          : 1;
      const stepDx = totalDx / steps;
      const stepDy = totalDy / steps;

      let died = false;
      let won = false;
      let hitWallThisFrame = false;

      for (let s = 0; s < steps; s++) {
        if (dist > 0.01) {
          const moved = stepCursor(sim.cx, sim.cy, stepDx, stepDy, sim.form, solidsAll);
          if (moved.blockedX || moved.blockedY) hitWallThisFrame = true;
          sim.cx = moved.x;
          sim.cy = moved.y;
        }

        // Move grabbed draggable BEFORE laser raycast so dragging a shield across a laser protects the cursor
        if (sim.grabId !== null) {
          const dr = sim.draggables.find((d) => d.def.id === sim.grabId);
          if (dr && !dr.consumed) {
            const targetX = sim.cx + sim.grabOffsetX;
            const targetY = sim.cy + sim.grabOffsetY;
            const movedDr = moveDraggable(
              { x: dr.x, y: dr.y, w: dr.def.w, h: dr.def.h },
              targetX,
              targetY,
              dr.def.bounds,
              dr.def.axis ?? 'both',
              solidsNoTurret
            );
            dr.x = movedDr.x;
            dr.y = movedDr.y;
            const el = draggableRefs.current[dr.def.id];
            if (el) {
              el.style.transform = `translate3d(${dr.x}px, ${dr.y}px, 0)`;
            }

            // Key -> LockSlot check
            if (dr.def.kind === 'key' && dr.def.keyId) {
              for (const slot of level.lockSlots) {
                if (
                  slot.keyId === dr.def.keyId &&
                  !sim.filledLocks.has(slot.id) &&
                  aabbOverlap(slot, { x: dr.x, y: dr.y, w: dr.def.w, h: dr.def.h })
                ) {
                  dr.consumed = true;
                  sim.grabId = null;
                  sim.filledLocks.add(slot.id);
                  setIsGrabbing(false);
                  setGrabbedId(null);
                  setConsumedKeys((prev) => ({ ...prev, [dr.def.id]: true }));
                  setFilledLocks((prev) => ({ ...prev, [slot.id]: true }));
                  sound.playUnlock();
                  const lx = slot.x + slot.w / 2;
                  const ly = slot.y + slot.h / 2;
                  spawnParticles(fxLayerRef.current, lx, ly, '#f59e0b', 16, 85, 6);
                  spawnRipple(fxLayerRef.current, lx, ly, '#16a34a', 76);
                  spawnFloatingCallout(fxLayerRef.current, lx, slot.y, '已解锁！', '#15803d');
                  break;
                }
              }
            }
          }
          // Recompute lasers & checkboxes whenever a draggable moves
          syncCheckboxes();
          activeLasers = updateAllLasers(sim.worldMs);
        }

        const cRect = getCursorRect(sim.cx, sim.cy, sim.form);

        // Morph zones check (locked while actively dragging so moving a text zone won't drop it)
        // Draggable morph zones sit visually above static zones and take priority.
        if (sim.grabId === null) {
          let desiredForm: CursorForm | null = null;
          for (const dr of sim.draggables) {
            if (
              !dr.consumed &&
              dr.def.kind === 'zone' &&
              dr.def.morphForm &&
              aabbOverlap(cRect, { x: dr.x, y: dr.y, w: dr.def.w, h: dr.def.h })
            ) {
              desiredForm = dr.def.morphForm;
              break;
            }
          }
          if (!desiredForm) {
            for (const mz of level.morphZones) {
              if (aabbOverlap(cRect, mz)) {
                desiredForm = mz.form;
                break;
              }
            }
          }

          if (desiredForm && desiredForm !== sim.form) {
            const safePos = depenetrateCursor(sim.cx, sim.cy, desiredForm, solidsAll);
            if (safePos) {
              sim.cx = safePos.x;
              sim.cy = safePos.y;
              sim.form = desiredForm;
              setActiveForm(desiredForm);
              onFormChange(desiredForm);
              sound.playMorph(desiredForm);
              const meta = CURSOR_META[desiredForm];
              spawnRipple(fxLayerRef.current, sim.cx, sim.cy, meta.accent, 62);
              spawnParticles(fxLayerRef.current, sim.cx, sim.cy, meta.accent, 10, 58, 5);
              spawnFloatingCallout(fxLayerRef.current, sim.cx, sim.cy - 10, meta.cssTag, meta.accent);
            }
          }
        }

        // Token collectible check
        if (level.token && !sim.tokenCollected) {
          const tokRect: Rect = {
            x: level.token.x - 13,
            y: level.token.y - 13,
            w: 26,
            h: 26,
          };
          if (aabbOverlap(cRect, tokRect)) {
            sim.tokenCollected = true;
            setTokenTaken(true);
            sound.playToken();
            spawnParticles(fxLayerRef.current, level.token.x, level.token.y, '#f59e0b', 16, 80, 6);
            spawnFloatingCallout(
              fxLayerRef.current,
              level.token.x,
              level.token.y - 8,
              `★ ${level.token.label ?? '彩蛋'}`,
              '#b45309'
            );
          }
        }

        // Hazard collision
        for (const h of level.hazards) {
          if (getBlinkState(h.blink, sim.worldMs) !== 'on') continue;
          const hr = sim.hazardRects.get(h.id);
          // Slight 2px inner forgiveness on rectangular hazards for crisp arcade feel
          if (hr && aabbOverlap(cRect, expandRect(hr, -2))) {
            died = true;
            break;
          }
        }
        if (died) break;

        // Laser collision
        for (const lb of activeLasers) {
          if (lb.active && aabbOverlap(cRect, lb.rect)) {
            died = true;
            break;
          }
        }
        if (died) break;

        // Goal collision
        if (aabbOverlap(cRect, level.goal)) {
          won = true;
          break;
        }
      }

      if (died) {
        triggerDeath();
        rafId = requestAnimationFrame(tick);
        return;
      }
      if (won) {
        triggerWin();
        rafId = requestAnimationFrame(tick);
        return;
      }

      // Soft bump cue when brushing a narrow gap in a non-text wide form
      if (hitWallThisFrame && sim.bumpCooldownMs <= 0 && dist > 3) {
        sim.bumpCooldownMs = 260;
        sound.playBump();
        if (
          sim.form !== 'text' &&
          level.featuredForms.includes('text') &&
          sim.levelMs - sim.lastFormHintMs > 2400
        ) {
          // Check if pressing near a typography wall
          const nearTypo = level.walls.some(
            (w) => w.variant === 'typo' && aabbOverlap(expandRect(w, 6), getCursorRect(sim.cx, sim.cy, sim.form))
          );
          if (nearTypo) {
            sim.lastFormHintMs = sim.levelMs;
            spawnFloatingCallout(fxLayerRef.current, sim.cx, sim.cy - 10, '需要 text 变瘦', '#2563eb');
          }
        }
      }

      // Update checkboxes each frame (e.g. initial or released state)
      syncCheckboxes();

      // Update nearby draggable highlight (for pointer mode affordance)
      if (sim.form === 'pointer' && sim.grabId === null) {
        const cRect = getCursorRect(sim.cx, sim.cy, sim.form);
        let found: string | null = null;
        for (const d of sim.draggables) {
          if (d.consumed) continue;
          if (aabbOverlap(cRect, expandRect({ x: d.x, y: d.y, w: d.def.w, h: d.def.h }, GRAB_PADDING))) {
            found = d.def.id;
            break;
          }
        }
        if (found !== sim.nearId) {
          sim.nearId = found;
          setNearDraggableId(found);
          setHasGrabCandidate(found !== null);
        }
      } else if (sim.nearId !== null) {
        sim.nearId = null;
        setNearDraggableId(null);
        setHasGrabCandidate(false);
      }

      // Update turrets firing
      for (let i = 0; i < sim.turrets.length; i++) {
        const tr = sim.turrets[i];
        if (tr.destroyed) continue;
        tr.cooldownMs -= worldDt;
        if (tr.cooldownMs <= 0) {
          tr.cooldownMs += level.turrets[i].fireIntervalMs;
          spawnBullet(i);
        }
      }

      // Update bullets
      const curSolids = buildSolids(false);
      const cursorRect = getCursorRect(sim.cx, sim.cy, sim.form);
      const survivors: BulletEntity[] = [];

      for (const b of sim.bullets) {
        // Reflected bullets zoom faster even during slow-mo for punchy feedback
        const bDtSec = (b.reflected ? rawDt : worldDt) / 1000;
        b.x += b.vx * bDtSec;
        b.y += b.vy * bDtSec;

        let remove =
          b.x < -BULLET_W ||
          b.x > STAGE_W + BULLET_W ||
          b.y < -BULLET_H ||
          b.y > STAGE_H + BULLET_H;

        const bRect: Rect = {
          x: b.x - BULLET_HIT_W / 2,
          y: b.y - BULLET_HIT_H / 2,
          w: BULLET_HIT_W,
          h: BULLET_HIT_H,
        };

        // Walls / closed gates destroy bullets
        if (!remove) {
          for (const w of curSolids) {
            if (aabbOverlap(bRect, w)) {
              remove = true;
              spawnParticles(fxLayerRef.current, b.x, b.y, b.reflected ? '#10b981' : '#ef4444', 5, 42, 4);
              break;
            }
          }
        }

        // Active lasers vaporize hostile enemy bullets
        if (!remove && !b.reflected) {
          for (const lb of activeLasers) {
            if (lb.active && aabbOverlap(bRect, lb.rect)) {
              remove = true;
              spawnParticles(fxLayerRef.current, b.x, b.y, '#ef4444', 5, 45, 4);
              break;
            }
          }
        }

        // Bullet-blocking draggables stop hostile bullets
        if (!remove && !b.reflected) {
          for (const d of sim.draggables) {
            if (
              !d.consumed &&
              d.def.blocksBullets &&
              aabbOverlap(bRect, { x: d.x, y: d.y, w: d.def.w, h: d.def.h })
            ) {
              remove = true;
              spawnParticles(fxLayerRef.current, b.x, b.y, '#f59e0b', 6, 48, 4);
              break;
            }
          }
        }

        // Reflected bullet hits alive turret
        if (!remove && b.reflected) {
          for (let i = 0; i < level.turrets.length; i++) {
            const tr = sim.turrets[i];
            if (tr.destroyed) continue;
            const tDef = level.turrets[i];
            if (aabbOverlap(bRect, tDef)) {
              remove = true;
              tr.hp -= 1;
              const tx = tDef.x + tDef.w / 2;
              const ty = tDef.y + tDef.h / 2;
              if (tr.hp <= 0) {
                tr.destroyed = true;
                sound.playTurretDestroy();
                spawnParticles(fxLayerRef.current, tx, ty, '#ef4444', 18, 105, 6);
                spawnParticles(fxLayerRef.current, tx, ty, '#10b981', 12, 85, 5);
                spawnRipple(fxLayerRef.current, tx, ty, '#10b981', 84);
                spawnFloatingCallout(fxLayerRef.current, tx, tDef.y, '已拦截！', '#059669');
                triggerShake(windowShakeRef.current, 6, 220);
                // Check if any gate just opened
                for (const g of level.gates) {
                  if (
                    g.requiredIds.includes(tr.id) &&
                    g.requiredIds.every((req) => isSourceSatisfied(req))
                  ) {
                    sound.playUnlock();
                    spawnFloatingCallout(
                      fxLayerRef.current,
                      g.x + g.w / 2,
                      Math.max(40, g.y + g.h / 2),
                      '防火墙已开启',
                      '#059669'
                    );
                  }
                }
              } else {
                sound.playTurretHit();
                spawnParticles(fxLayerRef.current, b.x, b.y, '#10b981', 10, 72, 5);
                triggerShake(windowShakeRef.current, 3.5, 130);
                const tEl = turretRefs.current[tr.id];
                if (tEl) {
                  tEl.animate(
                    [
                      { filter: 'brightness(1.9)' },
                      { filter: 'brightness(1)' },
                    ],
                    { duration: 150 }
                  );
                }
              }
              setTurretHpMap((prev) => ({ ...prev, [tr.id]: Math.max(0, tr.hp) }));
              break;
            }
          }
        }

        // Hostile bullet hits cursor -> deflect (not-allowed) or die
        if (!remove && !b.reflected) {
          const distToCursor = Math.hypot(b.x - sim.cx, b.y - sim.cy);
          if (sim.form === 'not-allowed' && distToCursor <= DEFLECT_RADIUS + BULLET_HIT_W * 0.42) {
            b.reflected = true;
            const speed = Math.hypot(b.vx, b.vy) * 1.9;
            // Base reverse vector
            let rvx = -b.vx;
            let rvy = -b.vy;
            const rLen = Math.hypot(rvx, rvy) || 1;
            rvx /= rLen;
            rvy /= rLen;

            // Gentle aim-assist toward nearest alive turret in the reflected cone
            let bestTarget: Point | null = null;
            let bestScore = Infinity;
            for (let i = 0; i < level.turrets.length; i++) {
              const tr = sim.turrets[i];
              if (tr.destroyed) continue;
              const td = level.turrets[i];
              const tx = td.x + td.w / 2;
              const ty = td.y + td.h / 2;
              const dx = tx - b.x;
              const dy = ty - b.y;
              const len = Math.hypot(dx, dy) || 1;
              const dot = (dx / len) * rvx + (dy / len) * rvy;
              if (dot > 0.5 && len < bestScore) {
                bestScore = len;
                bestTarget = { x: dx / len, y: dy / len };
              }
            }
            if (bestTarget) {
              rvx = rvx * 0.25 + bestTarget.x * 0.75;
              rvy = rvy * 0.25 + bestTarget.y * 0.75;
              const nLen = Math.hypot(rvx, rvy) || 1;
              rvx /= nLen;
              rvy /= nLen;
            }

            b.vx = rvx * speed;
            b.vy = rvy * speed;
            b.el.textContent = '200';
            b.el.className =
              'pointer-events-none absolute top-0 left-0 flex items-center justify-center rounded-[4px] border border-emerald-200 bg-emerald-600 font-mono text-[10px] font-bold leading-none text-white shadow-sm will-change-transform';
            b.el.style.boxShadow = '0 0 10px rgba(16, 185, 129, 0.7)';

            sound.playDeflect(sim.deflectCombo);
            sim.deflectCombo += 1;
            sim.deflectComboTimerMs = 2200;
            sim.hitstopMs = 36;
            spawnRipple(fxLayerRef.current, b.x, b.y, '#6d28d9', 54);
            spawnParticles(fxLayerRef.current, b.x, b.y, '#10b981', 10, 82, 5);
            spawnFloatingCallout(fxLayerRef.current, b.x, b.y - 8, '反弹 200', '#6d28d9');
            triggerShake(windowShakeRef.current, 3, 120);
          } else if (aabbOverlap(bRect, cursorRect)) {
            died = true;
          }
        }

        if (remove) {
          b.el.remove();
        } else {
          b.el.style.transform = `translate3d(${b.x - BULLET_W / 2}px, ${b.y - BULLET_H / 2}px, 0)`;
          survivors.push(b);
        }
      }
      sim.bullets = survivors;

      if (died) {
        triggerDeath();
        rafId = requestAnimationFrame(tick);
        return;
      }

      // Apply cursor DOM transform
      applyCursorDom(sim.cx, sim.cy, sim.form);

      // Update PC tether line if physical mouse moved behind a blocking wall
      if (tetherLineRef.current && rawPointerRef.current) {
        if (inputModeRef.current === 'mouse' && sim.hasMouse) {
          const gap = Math.hypot(sim.mouseX - sim.cx, sim.mouseY - sim.cy);
          if (gap > 14) {
            tetherLineRef.current.setAttribute('x1', String(sim.cx));
            tetherLineRef.current.setAttribute('y1', String(sim.cy));
            tetherLineRef.current.setAttribute('x2', String(sim.mouseX));
            tetherLineRef.current.setAttribute('y2', String(sim.mouseY));
            tetherLineRef.current.style.opacity = '0.42';
            rawPointerRef.current.style.opacity = '0.5';
            rawPointerRef.current.style.transform = `translate3d(${sim.mouseX - 7}px, ${sim.mouseY - 7}px, 0)`;
          } else {
            tetherLineRef.current.style.opacity = '0';
            rawPointerRef.current.style.opacity = '0';
          }
        } else {
          tetherLineRef.current.style.opacity = '0';
          rawPointerRef.current.style.opacity = '0';
        }
      }

      // Subtle motion trail
      sim.trailAccumMs += rawDt;
      if (sim.trailAccumMs >= 18) {
        sim.trailAccumMs = 0;
        const last = sim.trail[sim.trail.length - 1];
        if (!last || Math.hypot(sim.cx - last.x, sim.cy - last.y) > 2) {
          sim.trail.push({ x: sim.cx, y: sim.cy });
          if (sim.trail.length > 14) sim.trail.shift();
        } else if (sim.trail.length > 1) {
          sim.trail.shift();
        }
        if (trailLineRef.current) {
          trailLineRef.current.setAttribute(
            'points',
            sim.trail.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
          );
        }
      }

      // Record ghost sample every 80ms
      sim.ghostAccumMs += rawDt;
      if (sim.ghostAccumMs >= 80) {
        sim.ghostAccumMs = 0;
        sim.ghostSamples.push({
          t: Math.round(sim.levelMs),
          x: Math.round(sim.cx),
          y: Math.round(sim.cy),
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    level,
    applyCursorDom,
    isSourceSatisfied,
    onDeath,
    onFormChange,
    onLevelClear,
    onPhaseChange,
    onTimerUpdate,
    resetSimulation,
  ]);

  // Unified Pointer Events on the entire playfield viewport wrapper
  const updateMouseLogical = (clientX: number, clientY: number) => {
    const pf = playfieldRef.current;
    if (!pf) return;
    const rect = pf.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const lx = clamp(((clientX - rect.left) / rect.width) * STAGE_W, 0, STAGE_W);
    const ly = clamp(((clientY - rect.top) / rect.height) * STAGE_H, 0, STAGE_H);
    simRef.current.mouseX = lx;
    simRef.current.mouseY = ly;
    simRef.current.hasMouse = true;
  };

  const handleSurfacePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-ui-control="true"]') || target?.closest('[data-grab-btn="true"]')) {
      return;
    }
    sound.unlock();

    if (e.pointerType === 'touch') {
      onAutoDetectMode('touchpad');
    }

    const mode = e.pointerType === 'touch' ? 'touchpad' : inputModeRef.current;

    if (mode === 'mouse') {
      updateMouseLogical(e.clientX, e.clientY);
      if (e.button === 0 && (phaseRef.current === 'PLAYING' || phaseRef.current === 'ARMING')) {
        simRef.current.grabHeld = true;
      }
      return;
    }

    // Touchpad mode: ignore if this finger is already holding the Grab button
    if (e.pointerId === grabPointerIdRef.current) return;
    if (padPointerIdRef.current !== null) return;

    padPointerIdRef.current = e.pointerId;
    padLastClientRef.current = { x: e.clientX, y: e.clientY };
    setPadTouching(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic pointers
    }

    // In touchpad mode, first touch immediately engages gameplay
    if (phaseRef.current === 'ARMING') {
      sound.playArm();
      spawnRipple(fxLayerRef.current, level.spawn.x, level.spawn.y, '#2563eb', 48);
      phaseRef.current = 'PLAYING';
      onPhaseChange('PLAYING');
    }
  };

  const handleSurfacePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (inputModeRef.current === 'mouse' && e.pointerType !== 'touch') {
      updateMouseLogical(e.clientX, e.clientY);
      return;
    }

    // Touchpad mode: strictly track ONLY the dedicated pad finger
    if (e.pointerId !== padPointerIdRef.current || !padLastClientRef.current) return;
    if (e.pointerId === grabPointerIdRef.current) return;

    const dx = e.clientX - padLastClientRef.current.x;
    const dy = e.clientY - padLastClientRef.current.y;
    padLastClientRef.current = { x: e.clientX, y: e.clientY };

    const sc = Math.max(0.25, scaleRef.current);
    const mult = sensitivityRef.current;
    simRef.current.pendingDx += (dx / sc) * mult;
    simRef.current.pendingDy += (dy / sc) * mult;
  };

  const releasePadPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (inputModeRef.current === 'mouse' && e.button === 0) {
      simRef.current.grabHeld = false;
    }
    if (e.pointerId === padPointerIdRef.current) {
      padPointerIdRef.current = null;
      padLastClientRef.current = null;
      setPadTouching(false);
    }
  };

  // Dedicated multi-touch isolated Grab button handlers
  const handleGrabPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    sound.unlock();
    if (e.pointerId === padPointerIdRef.current) return;
    if (grabPointerIdRef.current !== null) return;

    grabPointerIdRef.current = e.pointerId;
    simRef.current.grabHeld = true;
    setGrabBtnPressed(true);
    sound.vibrate(10);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }
  };

  const handleGrabPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (e.pointerId === grabPointerIdRef.current) {
      grabPointerIdRef.current = null;
      simRef.current.grabHeld = false;
      setGrabBtnPressed(false);
    }
  };

  // Wiring connectors linking turrets / lockSlots / checkboxes to gates / linked lasers
  const wiringLines = useMemo(() => {
    const lines: Array<{ id: string; x1: number; y1: number; x2: number; y2: number; active: boolean }> = [];
    const findCenter = (id: string): Point | null => {
      const t = level.turrets.find((x) => x.id === id);
      if (t) return { x: t.x + t.w / 2, y: t.y + t.h / 2 };
      const l = level.lockSlots.find((x) => x.id === id);
      if (l) return { x: l.x + l.w / 2, y: l.y + l.h / 2 };
      const c = level.checkboxes.find((x) => x.id === id);
      if (c) return { x: c.x + c.w / 2, y: c.y + c.h / 2 };
      return null;
    };
    const isDone = (id: string) =>
      Boolean(filledLocks[id] || checkedBoxes[id] || (turretHpMap[id] !== undefined && turretHpMap[id] <= 0));

    for (const g of level.gates) {
      const gx = g.x + g.w / 2;
      const gy = g.y + g.h / 2;
      for (const req of g.requiredIds) {
        const p = findCenter(req);
        if (p) {
          lines.push({
            id: `${req}-${g.id}`,
            x1: p.x,
            y1: p.y,
            x2: gx,
            y2: gy,
            active: isDone(req),
          });
        }
      }
    }
    for (const l of level.lasers) {
      if (!l.linkedTo) continue;
      const p = findCenter(l.linkedTo);
      if (p) {
        lines.push({
          id: `${l.linkedTo}-${l.id}`,
          x1: p.x,
          y1: p.y,
          x2: l.x + l.w / 2,
          y2: l.y + l.h / 2,
          active: isDone(l.linkedTo),
        });
      }
    }
    return lines;
  }, [level, filledLocks, checkedBoxes, turretHpMap]);

  const hideNativeCursor =
    inputMode === 'mouse' && (phase === 'PLAYING' || phase === 'ARMING');
  const isSlowMo = phase === 'PLAYING' && activeForm === 'wait';
  const scaledW = STAGE_W * layout.scale;
  const scaledH = WINDOW_H * layout.scale;
  const grabAvailable = activeForm === 'pointer';

  return (
    <div
      ref={viewportRef}
      onPointerDown={handleSurfacePointerDown}
      onPointerMove={handleSurfacePointerMove}
      onPointerUp={releasePadPointer}
      onPointerCancel={releasePadPointer}
      className={`desk-backdrop game-touch-lock relative flex flex-1 flex-col items-center overflow-hidden ${
        layout.isPortraitPad ? 'justify-start pt-2.5' : 'justify-center'
      }`}
    >
      {/* Scaled stage bounding box */}
      <div
        className="relative shrink-0"
        style={{ width: `${scaledW}px`, height: `${scaledH}px` }}
      >
        <div
          className="origin-top-left"
          style={{
            width: `${STAGE_W}px`,
            height: `${WINDOW_H}px`,
            transform: `scale(${layout.scale})`,
          }}
        >
          {/* Shakeable Browser Window */}
          <div
            ref={windowShakeRef}
            className="relative flex h-full w-full flex-col overflow-hidden rounded-[14px] bg-white shadow-[0_24px_60px_-15px_rgba(15,23,42,0.18),0_0_0_1px_rgba(15,23,42,0.09)]"
          >
            {/* Minimalist OS Browser Chrome */}
            <div
              className="relative flex shrink-0 items-center justify-between gap-4 border-b border-slate-200/90 bg-slate-50 px-3.5"
              style={{ height: `${CHROME_H}px` }}
            >
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
              </div>

              <div className="flex min-w-0 flex-1 items-center justify-center gap-3">
                <span className="shrink-0 font-mono text-[11px] font-medium text-slate-400">
                  {level.url}
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="truncate text-[12px] font-medium text-slate-600">
                  {level.hint}
                </span>
              </div>

              <span className="shrink-0 font-mono text-[11px] text-slate-400 tabular-nums">
                {String(level.index + 1).padStart(2, '0')} / {String(totalLevels).padStart(2, '0')}
              </span>

              {/* Slow-motion loading progress bar */}
              {isSlowMo && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] overflow-hidden bg-teal-100">
                  <div className="buffer-bar-track h-full w-1/3 bg-teal-500" />
                </div>
              )}
            </div>

            {/* Logical 840 × 520 Playfield */}
            <div
              ref={playfieldRef}
              className={`stage-grid relative overflow-hidden transition-colors duration-200 ${
                hideNativeCursor ? 'cursor-none' : ''
              } ${isSlowMo ? 'bg-teal-50/35' : ''}`}
              style={{ width: `${STAGE_W}px`, height: `${STAGE_H}px` }}
            >
              {/* Soft slow-mo inset vignette */}
              <div
                className={`pointer-events-none absolute inset-0 z-10 border-4 border-teal-500/25 transition-opacity duration-200 ${
                  isSlowMo ? 'opacity-100' : 'opacity-0'
                }`}
              />

              {/* SVG wiring lines & cursor trail & tether */}
              <svg
                width={STAGE_W}
                height={STAGE_H}
                viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}
                className="pointer-events-none absolute inset-0 z-0"
                aria-hidden="true"
              >
                {wiringLines.map((w) => (
                  <line
                    key={w.id}
                    x1={w.x1}
                    y1={w.y1}
                    x2={w.x2}
                    y2={w.y2}
                    stroke={w.active ? '#16a34a' : '#94a3b8'}
                    strokeWidth={w.active ? 2 : 1.5}
                    strokeDasharray={w.active ? undefined : '5 5'}
                    strokeOpacity={w.active ? 0.5 : 0.55}
                  />
                ))}
                <polyline
                  ref={trailLineRef}
                  fill="none"
                  stroke={CURSOR_META[activeForm].accent}
                  strokeWidth={activeForm === 'text' ? 2 : 3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeOpacity={0.22}
                />
                <line
                  ref={tetherLineRef}
                  stroke="#2563eb"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  opacity={0}
                />
              </svg>

              {/* Subtle spatial guide labels */}
              {level.guides?.map((g) => (
                <div
                  key={g.id}
                  className="pointer-events-none absolute z-0 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 whitespace-nowrap font-mono text-[11px] font-semibold text-slate-500"
                  style={{ left: `${g.x}px`, top: `${g.y}px` }}
                >
                  <span>{g.text}</span>
                  {g.arrow && <DirArrow dir={g.arrow} />}
                </div>
              ))}

              {/* Static Morph Zones */}
              {level.morphZones.map((mz) => {
                const meta = CURSOR_META[mz.form];
                const isActive = activeForm === mz.form;
                return (
                  <div
                    key={mz.id}
                    className={`pointer-events-none absolute z-0 flex flex-col items-center justify-center rounded-[10px] border-2 border-dashed transition-shadow duration-150 ${meta.zoneBg} ${meta.zoneBorder} ${
                      isActive ? 'ring-2 ring-slate-900/10' : ''
                    }`}
                    style={{
                      left: `${mz.x}px`,
                      top: `${mz.y}px`,
                      width: `${mz.w}px`,
                      height: `${mz.h}px`,
                    }}
                  >
                    <CursorSvg
                      form={mz.form}
                      size={mz.w < 72 ? 18 : 22}
                      theme={cursorTheme}
                      fillPreset={cursorFill}
                      strokePreset={cursorStroke}
                    />
                    {mz.w >= 72 && (
                      <span
                        className={`mt-1 whitespace-nowrap font-mono text-[10px] font-bold tracking-tight ${meta.zoneText}`}
                      >
                        {mz.w < 110 ? mz.form : meta.cssTag}
                      </span>
                    )}
                    {mz.caption && (
                      <span className="mt-0.5 whitespace-nowrap text-[10px] font-medium text-slate-600">
                        {mz.caption}
                      </span>
                    )}
                  </div>
                );
              })}

              {/* Slider rails for axis-constrained draggables */}
              {level.draggables
                .filter((d) => d.showRail)
                .map((d) => (
                  <div
                    key={`rail-${d.id}`}
                    className="pointer-events-none absolute z-0 rounded-full bg-slate-200/90 ring-1 ring-inset ring-slate-300"
                    style={{
                      left: `${d.bounds.minX}px`,
                      top: `${d.y + d.h / 2 - 4}px`,
                      width: `${d.bounds.maxX - d.bounds.minX}px`,
                      height: '8px',
                    }}
                  />
                ))}

              {/* Start Pad */}
              <div
                className="pointer-events-none absolute z-0 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center"
                style={{ left: `${level.spawn.x}px`, top: `${level.spawn.y}px` }}
              >
                {phase === 'ARMING' && (
                  <span className="arm-ring absolute h-14 w-14 rounded-full border-2 border-blue-500" />
                )}
                <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-blue-500/70 bg-blue-50/90 shadow-xs">
                  <span className="text-[10px] font-bold text-blue-700">起点</span>
                </div>
                {phase === 'ARMING' && (
                  <span className="absolute top-12 whitespace-nowrap rounded-[6px] bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-white shadow-sm">
                    {inputMode === 'mouse' ? '移入起点开始' : '滑动屏幕开始'}
                  </span>
                )}
              </div>

              {/* Checkbox Pressure Pads */}
              {level.checkboxes.map((cb) => {
                const checked = Boolean(checkedBoxes[cb.id]);
                return (
                  <div
                    key={cb.id}
                    className={`pointer-events-none absolute z-0 flex flex-col items-center justify-center gap-1 rounded-[10px] border-2 border-dashed transition-colors duration-150 ${
                      checked
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                        : 'border-slate-400 bg-white/85 text-slate-600'
                    }`}
                    style={{
                      left: `${cb.x}px`,
                      top: `${cb.y}px`,
                      width: `${cb.w}px`,
                      height: `${cb.h}px`,
                    }}
                  >
                    <div
                      className={`flex h-5 w-5 items-center justify-center rounded-[4px] border-2 ${
                        checked
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-400 bg-white'
                      }`}
                    >
                      {checked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </div>
                    <span className="text-[10px] font-semibold leading-none">{cb.label}</span>
                  </div>
                );
              })}

              {/* Lock Slots */}
              {level.lockSlots.map((slot) => {
                const filled = Boolean(filledLocks[slot.id]);
                const carryingKey =
                  grabbedId !== null &&
                  level.draggables.some(
                    (d) => d.id === grabbedId && d.kind === 'key' && d.keyId === slot.keyId
                  );
                return (
                  <div
                    key={slot.id}
                    className={`pointer-events-none absolute z-0 flex flex-col items-center justify-center gap-1 rounded-[10px] border-2 border-dashed transition-all duration-150 ${
                      filled
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                        : carryingKey
                          ? 'border-amber-500 bg-amber-50 text-amber-800 ring-4 ring-amber-400/30'
                          : 'border-amber-500/80 bg-amber-50/60 text-amber-700'
                    }`}
                    style={{
                      left: `${slot.x}px`,
                      top: `${slot.y}px`,
                      width: `${slot.w}px`,
                      height: `${slot.h}px`,
                    }}
                  >
                    {filled ? (
                      <Check className="h-5 w-5 stroke-[2.6]" />
                    ) : (
                      <KeyRound className="h-4 w-4" />
                    )}
                    <span className="text-[10px] font-semibold leading-none">
                      {filled ? '已开启' : slot.label ?? '锁孔'}
                    </span>
                  </div>
                );
              })}

              {/* Optional Collectible Token */}
              {level.token && !tokenTaken && (
                <div
                  className="pointer-events-none absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
                  style={{ left: `${level.token.x}px`, top: `${level.token.y}px` }}
                >
                  <div className="token-float flex h-7 w-7 items-center justify-center rounded-[8px] border border-amber-400 bg-amber-100 text-amber-600 shadow-xs">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-600" />
                  </div>
                  {level.token.label && (
                    <span className="mt-0.5 whitespace-nowrap font-mono text-[9px] font-semibold text-amber-700/90">
                      {level.token.label}
                    </span>
                  )}
                </div>
              )}

              {/* Solid UI Walls */}
              {level.walls.map((w) => {
                if (w.variant === 'typo') {
                  const alignCls =
                    w.align === 'right'
                      ? 'justify-end pr-1.5'
                      : w.align === 'left'
                        ? 'justify-start pl-1.5'
                        : 'justify-center';
                  return (
                    <div
                      key={w.id}
                      className={`pointer-events-none absolute z-10 flex items-center overflow-hidden border border-slate-300 bg-white text-slate-800 shadow-xs ${alignCls}`}
                      style={{
                        left: `${w.x}px`,
                        top: `${w.y}px`,
                        width: `${w.w}px`,
                        height: `${w.h}px`,
                      }}
                    >
                      {w.sublabel && w.align === 'right' && (
                        <span className="mr-auto ml-4 font-mono text-[11px] font-medium text-slate-400">
                          {w.sublabel}
                        </span>
                      )}
                      <span
                        className="font-sans font-extrabold leading-none tracking-tight text-slate-800 select-none"
                        style={{ fontSize: `${Math.min(54, Math.max(30, w.h * 0.62))}px` }}
                      >
                        {w.label}
                      </span>
                      {w.sublabel && w.align === 'left' && (
                        <span className="mr-4 ml-auto font-mono text-[11px] font-medium text-slate-400">
                          {w.sublabel}
                        </span>
                      )}
                    </div>
                  );
                }

                return (
                  <div
                    key={w.id}
                    className={`pointer-events-none absolute z-10 flex flex-col items-center justify-center rounded-[4px] border border-slate-300 shadow-xs ${
                      w.variant === 'sidebar' || w.variant === 'bar'
                        ? 'bg-slate-200/95 text-slate-600'
                        : 'bg-white text-slate-600'
                    }`}
                    style={{
                      left: `${w.x}px`,
                      top: `${w.y}px`,
                      width: `${w.w}px`,
                      height: `${w.h}px`,
                    }}
                  >
                    {w.label && (
                      <span
                        className={`text-[11px] font-semibold tracking-tight ${
                          w.w <= 42 && w.h > 70 ? '[writing-mode:vertical-rl]' : ''
                        }`}
                      >
                        {w.label}
                      </span>
                    )}
                  </div>
                );
              })}

              {/* Firewall Gates */}
              {level.gates.map((g) => {
                const remaining = g.requiredIds.filter((req) => {
                  if (filledLocks[req] || checkedBoxes[req]) return false;
                  const hp = turretHpMap[req];
                  if (hp !== undefined && hp <= 0) return false;
                  return true;
                }).length;
                const unlocked = remaining === 0;
                const vertical = g.h > g.w;
                return (
                  <div
                    key={g.id}
                    ref={(el) => {
                      gateRefs.current[g.id] = el;
                    }}
                    className={`pointer-events-none absolute z-10 flex items-center justify-center gap-1 rounded-[4px] border text-white transition-all duration-300 ${
                      unlocked
                        ? 'scale-95 border-emerald-400 bg-emerald-500/10 opacity-0'
                        : 'gate-stripes border-red-500/80 shadow-sm opacity-100'
                    } ${vertical ? 'flex-col py-2' : 'flex-row px-2'}`}
                    style={{
                      left: `${g.x}px`,
                      top: `${g.y}px`,
                      width: `${g.w}px`,
                      height: `${g.h}px`,
                    }}
                  >
                    <Lock className="h-3.5 w-3.5 shrink-0 text-red-300" />
                    {g.label && (
                      <span
                        className={`whitespace-nowrap font-mono text-[10px] font-bold text-slate-100 ${
                          vertical ? '[writing-mode:vertical-rl]' : ''
                        }`}
                      >
                        {g.label}
                        {g.requiredIds.length > 1 ? ` ${remaining}` : ''}
                      </span>
                    )}
                  </div>
                );
              })}

              {/* Laser Beams & Impact Sparks */}
              {level.lasers.map((l) => (
                <div key={`lwrap-${l.id}`} className="pointer-events-none">
                  <div
                    ref={(el) => {
                      laserBeamRefs.current[l.id] = el;
                    }}
                    className="laser-beam absolute top-0 left-0 z-10 rounded-full bg-gradient-to-r from-red-500 via-rose-400 to-red-500 will-change-transform"
                  />
                  <div
                    ref={(el) => {
                      laserSparkRefs.current[l.id] = el;
                    }}
                    className="absolute top-0 left-0 z-20 h-3 w-3 rounded-full bg-white opacity-0 shadow-[0_0_8px_3px_rgba(239,68,68,0.95)] will-change-transform"
                  />
                </div>
              ))}

              {/* Laser Emitters */}
              {level.lasers.map((l) => (
                  <div
                    key={l.id}
                    ref={(el) => {
                      laserEmitterRefs.current[l.id] = el;
                    }}
                    className="pointer-events-none absolute z-20 flex items-center justify-center rounded-[5px] border shadow-xs transition-colors border-red-700 bg-slate-800 text-red-400"
                    style={{
                      left: `${l.x}px`,
                      top: `${l.y}px`,
                      width: `${l.w}px`,
                      height: `${l.h}px`,
                    }}
                  >
                    <span
                      ref={(el) => {
                        laserEmitterLabelRefs.current[l.id] = el;
                      }}
                      className="font-mono text-[9px] font-bold"
                    >
                      LASER
                    </span>
                  </div>
              ))}

              {/* Red Hazards (Static / Patrolling Cookie Banners & Popups) */}
              {level.hazards.map((h) => (
                <div
                  key={h.id}
                  ref={(el) => {
                    hazardRefs.current[h.id] = el;
                  }}
                  className="hazard-stripes pointer-events-none absolute top-0 left-0 z-20 flex flex-col items-center justify-center overflow-hidden rounded-[8px] border-2 border-red-700 bg-red-600 px-1.5 text-center text-white shadow-sm will-change-transform"
                  style={{
                    width: `${h.w}px`,
                    height: `${h.h}px`,
                    transform: `translate3d(${h.x}px, ${h.y}px, 0)`,
                  }}
                >
                  {h.variant === 'banner' && (
                    <div className="mb-0.5 flex w-full items-center justify-between border-b border-red-400/50 pb-0.5 text-[8px] font-bold text-red-100">
                      <span>警告</span>
                      <span>×</span>
                    </div>
                  )}
                  <div className="flex items-center justify-center gap-1">
                    {h.w >= 48 && <AlertTriangle className="h-3 w-3 shrink-0" />}
                    <span className="text-[11px] font-bold leading-tight">
                      {h.label ?? '危险'}
                    </span>
                  </div>
                  {h.sublabel && h.h >= 44 && (
                    <span className="mt-0.5 rounded-[3px] bg-red-800/70 px-1.5 py-0.5 font-mono text-[9px] font-semibold leading-none text-red-50">
                      {h.sublabel}
                    </span>
                  )}
                </div>
              ))}

              {/* Ad Turrets */}
              {level.turrets.map((t) => {
                const hp = turretHpMap[t.id] ?? t.hp;
                const destroyed = hp <= 0;
                return (
                  <div
                    key={t.id}
                    ref={(el) => {
                      turretRefs.current[t.id] = el;
                    }}
                    className={`pointer-events-none absolute z-20 flex flex-col items-center justify-center rounded-[10px] border-2 transition-all duration-200 ${
                      destroyed
                        ? 'border-dashed border-slate-300 bg-slate-100/70 text-slate-400'
                        : 'border-red-700 bg-white text-slate-900 shadow-sm'
                    }`}
                    style={{
                      left: `${t.x}px`,
                      top: `${t.y}px`,
                      width: `${t.w}px`,
                      height: `${t.h}px`,
                    }}
                  >
                    {/* Nozzle */}
                    {!destroyed && (
                      <div
                        className={`absolute h-3.5 w-2.5 bg-red-600 ${
                          t.dir === 'left'
                            ? '-left-2 top-1/2 -translate-y-1/2 rounded-l-[3px]'
                            : t.dir === 'right'
                              ? '-right-2 top-1/2 -translate-y-1/2 rounded-r-[3px]'
                              : t.dir === 'up'
                                ? '-top-2 left-1/2 -translate-x-1/2 rounded-t-[3px]'
                                : '-bottom-2 left-1/2 -translate-x-1/2 rounded-b-[3px]'
                        }`}
                      />
                    )}
                    <span
                      className={`font-mono text-[10px] font-bold ${
                        destroyed ? 'line-through' : 'text-red-600'
                      }`}
                    >
                      {destroyed ? '已拦截' : t.label ?? 'AD'}
                    </span>
                    {!destroyed && (
                      <div className="mt-1.5 flex items-center gap-1" aria-label={`生命 ${hp}`}>
                        {Array.from({ length: t.hp }).map((_, idx) => (
                          <span
                            key={idx}
                            className={`h-1.5 w-4 rounded-[2px] ${
                              idx < hp ? 'bg-red-600' : 'bg-slate-200'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Draggable UI Objects (Shields, Keys, Weights, Movable Morph Zones) */}
              {level.draggables.map((d) => {
                if (consumedKeys[d.id]) return null;
                const isNear = nearDraggableId === d.id;
                const isHeld = grabbedId === d.id;

                if (d.kind === 'zone' && d.morphForm) {
                  const meta = CURSOR_META[d.morphForm];
                  return (
                    <div
                      key={d.id}
                      ref={(el) => {
                        draggableRefs.current[d.id] = el;
                      }}
                      className={`pointer-events-none absolute top-0 left-0 z-20 flex flex-col items-center justify-center rounded-[10px] border-2 border-dashed will-change-transform ${meta.zoneBg} ${meta.zoneBorder} ${
                        isHeld
                          ? 'ring-3 ring-amber-400 shadow-lg'
                          : isNear
                            ? 'ring-2 ring-amber-400/80 shadow-md'
                            : 'shadow-sm'
                      }`}
                      style={{
                        width: `${d.w}px`,
                        height: `${d.h}px`,
                        transform: `translate3d(${d.x}px, ${d.y}px, 0)`,
                      }}
                    >
                      <div className="flex items-center gap-1 text-amber-700">
                        <GripHorizontal className="h-3.5 w-3.5" />
                        <span className="text-[9px] font-bold">可拖拽</span>
                      </div>
                      <CursorSvg
                        form={d.morphForm}
                        size={19}
                        theme={cursorTheme}
                        fillPreset={cursorFill}
                        strokePreset={cursorStroke}
                      />
                      <span className={`font-mono text-[10px] font-bold ${meta.zoneText}`}>
                        {d.label}
                      </span>
                      {d.sublabel && (
                        <span className="text-[9px] font-medium text-slate-600">
                          {d.sublabel}
                        </span>
                      )}
                    </div>
                  );
                }

                if (d.kind === 'key') {
                  return (
                    <div
                      key={d.id}
                      ref={(el) => {
                        draggableRefs.current[d.id] = el;
                      }}
                      className={`pointer-events-none absolute top-0 left-0 z-20 flex items-center justify-center gap-1.5 rounded-[9px] border-2 bg-amber-100 px-2 text-amber-900 will-change-transform ${
                        isHeld
                          ? 'border-amber-600 ring-4 ring-amber-400/45 shadow-lg'
                          : isNear
                            ? 'border-amber-500 ring-2 ring-amber-400/70 shadow-md'
                            : 'border-amber-500/90 shadow-sm'
                      }`}
                      style={{
                        width: `${d.w}px`,
                        height: `${d.h}px`,
                        transform: `translate3d(${d.x}px, ${d.y}px, 0)`,
                      }}
                    >
                      <KeyRound className="h-4 w-4 shrink-0 text-amber-700" />
                      <span className="text-[11px] font-bold">{d.label}</span>
                    </div>
                  );
                }

                return (
                  <div
                    key={d.id}
                    ref={(el) => {
                      draggableRefs.current[d.id] = el;
                    }}
                    className={`pointer-events-none absolute top-0 left-0 z-20 flex items-center justify-center gap-1.5 rounded-[8px] border-2 bg-white px-2.5 text-slate-800 will-change-transform ${
                      isHeld
                        ? 'border-amber-500 bg-amber-50/90 ring-4 ring-amber-400/40 shadow-lg'
                        : isNear
                          ? 'border-amber-500 ring-2 ring-amber-400/60 shadow-md'
                          : 'border-slate-500 shadow-sm'
                    }`}
                    style={{
                      width: `${d.w}px`,
                      height: `${d.h}px`,
                      transform: `translate3d(${d.x}px, ${d.y}px, 0)`,
                    }}
                  >
                    <GripHorizontal className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                    <div className="flex flex-col leading-none">
                      <span className="text-[11px] font-bold">{d.label}</span>
                      {d.sublabel && (
                        <span className="mt-0.5 text-[9px] font-medium text-slate-500">
                          {d.sublabel}
                        </span>
                      )}
                    </div>
                    {d.blocksLaser && (
                      <Shield className="ml-auto h-3.5 w-3.5 shrink-0 text-slate-500" />
                    )}
                  </div>
                );
              })}

              {/* Goal Button */}
              <div
                className="pointer-events-none absolute z-10 flex items-center justify-center gap-2 rounded-[10px] border-2 border-emerald-700 bg-emerald-600 text-white shadow-[0_6px_18px_-4px_rgba(22,163,74,0.55)]"
                style={{
                  left: `${level.goal.x}px`,
                  top: `${level.goal.y}px`,
                  width: `${level.goal.w}px`,
                  height: `${level.goal.h}px`,
                }}
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-emerald-700">
                  <Check className="h-3.5 w-3.5 stroke-[3]" />
                </span>
                <span className="text-[14px] font-bold tracking-tight">
                  {level.goal.label ?? '通关按钮'}
                </span>
              </div>

              {/* Dynamic Bullet DOM Layer */}
              <div
                ref={bulletLayerRef}
                className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
              />

              {/* Ghost Cursor (Best Run Replay) */}
              <div
                ref={ghostElRef}
                className="pointer-events-none absolute top-0 left-0 z-30 flex h-5 w-5 items-center justify-center opacity-0 will-change-transform"
                aria-hidden="true"
              >
                <div className="h-3.5 w-3.5 rounded-full border-2 border-slate-500 bg-white/70" />
              </div>

              {/* Physical Mouse Indicator when tethered or arming */}
              <div
                ref={rawPointerRef}
                className="pointer-events-none absolute top-0 left-0 z-30 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-blue-600 bg-white/80 opacity-0 will-change-transform"
                aria-hidden="true"
              />

              {/* Optional Hitbox Debug Overlay */}
              <div
                ref={hitboxElRef}
                className={`pointer-events-none absolute top-0 left-0 z-40 border border-blue-600 bg-blue-500/25 will-change-transform ${
                  showHitbox && !cursorDeadVis ? 'opacity-100' : 'opacity-0'
                }`}
                aria-hidden="true"
              />

              {/* Virtual SVG Cursor */}
              <div
                ref={cursorWrapRef}
                className={`pointer-events-none absolute top-0 left-0 z-40 flex h-8 w-8 items-center justify-center will-change-transform transition-opacity duration-100 ${
                  cursorDeadVis ? 'opacity-0' : 'opacity-100'
                }`}
              >
                {activeForm === 'not-allowed' && (
                  <span
                    className="pointer-events-none absolute rounded-full border border-dashed border-violet-500/65 bg-violet-500/10"
                    style={{
                      width: `${DEFLECT_RADIUS * 2}px`,
                      height: `${DEFLECT_RADIUS * 2}px`,
                    }}
                  />
                )}
                <CursorSvg
                  form={activeForm}
                  grabbing={isGrabbing}
                  size={activeForm === 'text' ? 24 : 25}
                  className={
                    cursorTheme === 'a14'
                      ? 'drop-shadow-[0_1px_1.5px_rgba(15,23,42,0.2)]'
                      : 'drop-shadow-[0_2px_3px_rgba(15,23,42,0.28)]'
                  }
                  theme={cursorTheme}
                  fillPreset={cursorFill}
                  strokePreset={cursorStroke}
                />
              </div>

              {/* Compositor-thread DOM Particles & Ripples */}
              <div
                ref={fxLayerRef}
                className="pointer-events-none absolute inset-0 z-50 overflow-hidden"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Portrait Mobile Touchpad Blind-Operation Zone */}
      {layout.isPortraitPad && (
        <div
          className={`touchpad-surface mt-3 flex w-[calc(100%-24px)] flex-1 max-h-[240px] mb-3 items-center justify-center rounded-[16px] border transition-colors ${
            padTouching ? 'border-blue-400/80' : 'border-slate-300/90'
          }`}
        >
          <span className="pointer-events-none text-xs font-medium text-slate-500">
            {padTouching ? '正在控制光标' : '在此区域单指滑动控制光标'}
          </span>
        </div>
      )}

      {/* Landscape / Desktop Touchpad Subtle Hint */}
      {!layout.isPortraitPad && inputMode === 'touchpad' && phase === 'PLAYING' && (
        <span className="pointer-events-none absolute bottom-2 left-4 text-[11px] font-medium text-slate-500">
          任意处滑动控制光标 · 右下角按住抓取
        </span>
      )}

      {/* Floating Multi-Touch Isolated Grab Button (Touchpad mode only) */}
      {inputMode === 'touchpad' &&
        (phase === 'PLAYING' || phase === 'ARMING' || phase === 'DYING') && (
          <button
            type="button"
            data-grab-btn="true"
            onPointerDown={handleGrabPointerDown}
            onPointerUp={handleGrabPointerUp}
            onPointerCancel={handleGrabPointerUp}
            onLostPointerCapture={handleGrabPointerUp}
            aria-label="按住抓取物体"
            aria-pressed={grabBtnPressed}
            className={`game-touch-lock fixed right-5 bottom-6 z-40 flex h-[78px] w-[78px] flex-col items-center justify-center gap-0.5 rounded-full border-2 shadow-lg backdrop-blur-md transition-transform duration-100 select-none ${
              grabBtnPressed
                ? 'scale-95 border-amber-600 bg-amber-500/95 text-white'
                : grabAvailable && hasGrabCandidate
                  ? 'scale-105 border-amber-500 bg-amber-50/95 text-amber-800 ring-4 ring-amber-400/35'
                  : grabAvailable
                    ? 'border-amber-500/80 bg-white/85 text-amber-800'
                    : 'border-slate-300/90 bg-white/65 text-slate-400'
            }`}
          >
            <Hand className="h-6 w-6" />
            <span className="text-[12px] font-bold leading-none">
              {grabBtnPressed ? '已抓取' : '抓取'}
            </span>
          </button>
        )}

      {/* Overlays (Title, Level Clear, Victory, Level Select) */}
      {children}
    </div>
  );
}
