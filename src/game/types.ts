export type CursorForm = 'default' | 'text' | 'pointer' | 'not-allowed' | 'wait';

/** 鼠标指针皮肤：classic = 原 5 形态矢量套；a14 = AOSP 17 官方矢量指针主题（android-17.0.0_r2 真源） */
export type CursorTheme = 'classic' | 'a14';

/** AOSP 17 PointerIconVectorStyleFill* 预设配色 */
export type CursorFillPreset = 'black' | 'green' | 'red' | 'pink' | 'blue' | 'purple';

/** AOSP 17 PointerIconVectorStyleStroke* 预设描边 */
export type CursorStrokePreset = 'white' | 'black' | 'none';

export type InputMode = 'mouse' | 'touchpad';

export type GamePhase =
  | 'TITLE'
  | 'ARMING'
  | 'PLAYING'
  | 'DYING'
  | 'LEVEL_CLEAR'
  | 'VICTORY';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface WallDef extends Rect {
  id: string;
  variant?: 'card' | 'bar' | 'typo' | 'sidebar' | 'frame';
  label?: string;
  sublabel?: string;
  align?: 'left' | 'right' | 'center';
}

export interface PatrolDef {
  axis: 'x' | 'y';
  range: number;
  speed: number;
  phase?: number;
}

export interface BlinkDef {
  onMs: number;
  offMs: number;
  offsetMs?: number;
  warnMs?: number;
}

export interface HazardDef extends Rect {
  id: string;
  variant?: 'alert' | 'banner' | 'spike' | 'popup';
  label?: string;
  sublabel?: string;
  patrol?: PatrolDef;
  blink?: BlinkDef;
}

export type CardinalDir = 'left' | 'right' | 'up' | 'down';

export interface LaserDef extends Rect {
  id: string;
  dir: CardinalDir;
  maxLength: number;
  blink?: BlinkDef;
  /** Turns laser OFF while this entity ID is satisfied (turret destroyed, lock filled, checkbox checked). */
  linkedTo?: string;
  label?: string;
}

export interface MorphZoneDef extends Rect {
  id: string;
  form: CursorForm;
  /** Optional concise note shown beneath the CSS tag. */
  caption?: string;
}

export interface DraggableDef extends Rect {
  id: string;
  kind: 'shield' | 'key' | 'zone' | 'weight';
  label: string;
  sublabel?: string;
  /** Outer bounding box enclosing the entire draggable rect. */
  bounds: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
  };
  axis?: 'both' | 'x' | 'y';
  blocksLaser?: boolean;
  blocksBullets?: boolean;
  keyId?: string;
  morphForm?: CursorForm;
  /** Visual slider track shown behind axis-constrained shield. */
  showRail?: boolean;
}

export interface TurretDef extends Rect {
  id: string;
  hp: number;
  dir: CardinalDir;
  fireIntervalMs: number;
  initialDelayMs?: number;
  bulletSpeed: number;
  label?: string;
}

export interface LockSlotDef extends Rect {
  id: string;
  keyId: string;
  label?: string;
}

export interface CheckboxPadDef extends Rect {
  id: string;
  label: string;
}

export interface GateDef extends Rect {
  id: string;
  requiredIds: string[];
  label?: string;
}

export interface TokenDef {
  id: string;
  x: number;
  y: number;
  label?: string;
}

export interface GoalDef extends Rect {
  id: string;
  label?: string;
}

export interface GuideNoteDef {
  id: string;
  x: number;
  y: number;
  text: string;
  arrow?: CardinalDir;
}

export interface LevelDef {
  index: number;
  slug: string;
  title: string;
  subtitle: string;
  url: string;
  hint: string;
  parTimeSec: number;
  featuredForms: CursorForm[];
  isBonus?: boolean;
  spawn: Point;
  initialForm?: CursorForm;
  goal: GoalDef;
  walls: WallDef[];
  hazards: HazardDef[];
  lasers: LaserDef[];
  morphZones: MorphZoneDef[];
  draggables: DraggableDef[];
  turrets: TurretDef[];
  lockSlots: LockSlotDef[];
  checkboxes: CheckboxPadDef[];
  gates: GateDef[];
  token?: TokenDef;
  guides?: GuideNoteDef[];
}

export interface GhostSample {
  t: number;
  x: number;
  y: number;
}

export interface LevelRecord {
  cleared: boolean;
  bestTimeMs: number;
  bestDeaths: number;
  stars: number;
  tokenCollected: boolean;
  ghost?: GhostSample[];
}

export interface UserPrefs {
  muted: boolean;
  cursorTheme: CursorTheme;
  /** 用户是否在设置里主动选过鼠标样式；缺省表示沿用默认值（可被默认升级） */
  themeExplicit?: boolean;
  cursorFill: CursorFillPreset;
  cursorStroke: CursorStrokePreset;
  sensitivity: number;
  showHitbox: boolean;
  showGhost: boolean;
}

export interface SaveData {
  records: Record<number, LevelRecord>;
  prefs: UserPrefs;
}

export interface LevelClearResult {
  levelIndex: number;
  timeMs: number;
  deaths: number;
  stars: number;
  tokenCollected: boolean;
  isNewBestTime: boolean;
  isNewBestStars: boolean;
}
