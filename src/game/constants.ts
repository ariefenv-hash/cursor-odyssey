import type { CursorForm } from './types';

export const STAGE_W = 840;
export const STAGE_H = 520;
export const CHROME_H = 38;
export const WINDOW_H = STAGE_H + CHROME_H;

/** Max pixel advance per swept collision substep to eliminate tunneling. */
export const MAX_SUBSTEP_PX = 2;
/** Cap on total substeps per frame to guard against pathological spikes. */
export const MAX_SUBSTEPS_PER_FRAME = 260;
/** Time multiplier while in cursor: wait form. */
export const WAIT_TIME_SCALE = 0.3;
/** Deflect trigger radius (px) around cursor center for not-allowed. */
export const DEFLECT_RADIUS = 23;
/** Generous extra padding (px) around draggables when grabbing with pointer. */
export const GRAB_PADDING = 16;
/** Radius (px) around spawn pad where PC mouse engages a level. */
export const ARM_RADIUS = 28;
/** Laser beam thickness (px). */
export const LASER_THICKNESS = 8;
/** Bullet dimensions (px). */
export const BULLET_W = 34;
export const BULLET_H = 18;
export const BULLET_HIT_W = 26;
export const BULLET_HIT_H = 13;
/** Delay (ms) between dying and respawning at the start pad. */
export const RESPAWN_DELAY_MS = 520;
/** Default relative displacement multiplier in touchpad mode. */
export const DEFAULT_SENSITIVITY = 1.3;

export interface CursorFormMeta {
  form: CursorForm;
  name: string;
  cssTag: string;
  shortDesc: string;
  ability: string;
  hitW: number;
  hitH: number;
  accent: string;
  zoneBg: string;
  zoneBorder: string;
  zoneText: string;
}

export const CURSOR_META: Record<CursorForm, CursorFormMeta> = {
  default: {
    form: 'default',
    name: '默认箭头',
    cssTag: 'cursor: default;',
    shortDesc: '基础形态',
    ability: '标准碰撞体积，碰到红色危险物会失败。',
    hitW: 14,
    hitH: 16,
    accent: '#334155',
    zoneBg: 'bg-slate-200/65',
    zoneBorder: 'border-slate-500/75',
    zoneText: 'text-slate-700',
  },
  text: {
    form: 'text',
    name: '文本竖线',
    cssTag: 'cursor: text;',
    shortDesc: '极细穿缝',
    ability: '宽度骤缩为 4px，可穿过 10px 字间距窄隙。',
    hitW: 4,
    hitH: 18,
    accent: '#2563eb',
    zoneBg: 'bg-blue-50/85',
    zoneBorder: 'border-blue-500/80',
    zoneText: 'text-blue-700',
  },
  pointer: {
    form: 'pointer',
    name: '交互小手',
    cssTag: 'cursor: pointer;',
    shortDesc: '抓取拖拽',
    ability: '按住左键或抓取键拖动挡板、钥匙与可移动区域。',
    hitW: 14,
    hitH: 16,
    accent: '#d97706',
    zoneBg: 'bg-amber-50/85',
    zoneBorder: 'border-amber-500/80',
    zoneText: 'text-amber-800',
  },
  'not-allowed': {
    form: 'not-allowed',
    name: '禁止护盾',
    cssTag: 'cursor: not-allowed;',
    shortDesc: '弹反弹幕',
    ability: '触碰红色 404 弹幕时将其高速反弹并击毁炮台。',
    hitW: 18,
    hitH: 18,
    accent: '#6d28d9',
    zoneBg: 'bg-violet-50/85',
    zoneBorder: 'border-violet-500/80',
    zoneText: 'text-violet-800',
  },
  wait: {
    form: 'wait',
    name: '加载沙漏',
    cssTag: 'cursor: wait;',
    shortDesc: '缓冲减速',
    ability: '触发页面加载，令巡逻横幅、激光与弹幕减速至 30%。',
    hitW: 14,
    hitH: 16,
    accent: '#0d9488',
    zoneBg: 'bg-teal-50/85',
    zoneBorder: 'border-teal-500/80',
    zoneText: 'text-teal-800',
  },
};

export const FORM_ORDER: CursorForm[] = [
  'default',
  'text',
  'pointer',
  'not-allowed',
  'wait',
];
