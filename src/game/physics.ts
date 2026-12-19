import { CURSOR_META, LASER_THICKNESS, STAGE_H, STAGE_W } from './constants';
import type { BlinkDef, CursorForm, LaserDef, Point, Rect } from './types';

export function clamp(val: number, min: number, max: number): number {
  return val < min ? min : val > max ? max : val;
}

export function aabbOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function expandRect(r: Rect, pad: number): Rect {
  return { x: r.x - pad, y: r.y - pad, w: r.w + pad * 2, h: r.h + pad * 2 };
}

export function getCursorRect(x: number, y: number, form: CursorForm): Rect {
  const { hitW, hitH } = CURSOR_META[form];
  return {
    x: x - hitW / 2,
    y: y - hitH / 2,
    w: hitW,
    h: hitH,
  };
}

export function hitsAnySolid(rect: Rect, solids: Rect[]): boolean {
  for (let i = 0; i < solids.length; i++) {
    if (aabbOverlap(rect, solids[i])) return true;
  }
  return false;
}

export function rectWithinStage(rect: Rect): boolean {
  return (
    rect.x >= 0 &&
    rect.y >= 0 &&
    rect.x + rect.w <= STAGE_W &&
    rect.y + rect.h <= STAGE_H
  );
}

/**
 * Axis-separated AABB step for a cursor centered at (cx, cy).
 * Allows smooth wall sliding without snagging or tunneling.
 */
export function stepCursor(
  cx: number,
  cy: number,
  dx: number,
  dy: number,
  form: CursorForm,
  solids: Rect[]
): { x: number; y: number; blockedX: boolean; blockedY: boolean } {
  const { hitW, hitH } = CURSOR_META[form];
  const halfW = hitW / 2;
  const halfH = hitH / 2;

  let nx = cx;
  let ny = cy;
  let blockedX = false;
  let blockedY = false;

  if (dx !== 0) {
    const tryX = clamp(cx + dx, halfW, STAGE_W - halfW);
    const rectX = { x: tryX - halfW, y: cy - halfH, w: hitW, h: hitH };
    if (!hitsAnySolid(rectX, solids)) {
      nx = tryX;
    } else {
      blockedX = true;
    }
  }

  if (dy !== 0) {
    const tryY = clamp(cy + dy, halfH, STAGE_H - halfH);
    const rectY = { x: nx - halfW, y: tryY - halfH, w: hitW, h: hitH };
    if (!hitsAnySolid(rectY, solids)) {
      ny = tryY;
    } else {
      blockedY = true;
    }
  }

  return { x: nx, y: ny, blockedX, blockedY };
}

/**
 * Spiral search to nudge the cursor out of a solid if a form change
 * expands its hitbox while grazing a wall.
 */
export function depenetrateCursor(
  cx: number,
  cy: number,
  form: CursorForm,
  solids: Rect[]
): Point | null {
  const initial = getCursorRect(cx, cy, form);
  if (rectWithinStage(initial) && !hitsAnySolid(initial, solids)) {
    return { x: cx, y: cy };
  }
  const { hitW, hitH } = CURSOR_META[form];
  const halfW = hitW / 2;
  const halfH = hitH / 2;
  const dirs: Point[] = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
    { x: 1, y: 1 },
    { x: -1, y: 1 },
    { x: 1, y: -1 },
    { x: -1, y: -1 },
  ];
  for (let dist = 1; dist <= 20; dist++) {
    for (const d of dirs) {
      const tx = clamp(cx + d.x * dist, halfW, STAGE_W - halfW);
      const ty = clamp(cy + d.y * dist, halfH, STAGE_H - halfH);
      const r = { x: tx - halfW, y: ty - halfH, w: hitW, h: hitH };
      if (!hitsAnySolid(r, solids)) {
        return { x: tx, y: ty };
      }
    }
  }
  return null;
}

/**
 * Axis-separated movement for a draggable rectangle clamped to its outer bounds
 * and blocked by static solids / closed gates.
 */
export function moveDraggable(
  rect: Rect,
  targetX: number,
  targetY: number,
  bounds: { minX: number; minY: number; maxX: number; maxY: number },
  axis: 'both' | 'x' | 'y',
  solids: Rect[]
): Point {
  const goalX =
    axis === 'y'
      ? rect.x
      : clamp(targetX, bounds.minX, Math.max(bounds.minX, bounds.maxX - rect.w));
  const goalY =
    axis === 'x'
      ? rect.y
      : clamp(targetY, bounds.minY, Math.max(bounds.minY, bounds.maxY - rect.h));

  const totalDx = goalX - rect.x;
  const totalDy = goalY - rect.y;
  const dist = Math.hypot(totalDx, totalDy);
  if (dist < 0.01) return { x: rect.x, y: rect.y };

  const steps = Math.min(80, Math.max(1, Math.ceil(dist / 3)));
  const sx = totalDx / steps;
  const sy = totalDy / steps;

  let curX = rect.x;
  let curY = rect.y;

  for (let i = 0; i < steps; i++) {
    let moved = false;
    if (sx !== 0) {
      const tryX = clamp(
        curX + sx,
        bounds.minX,
        Math.max(bounds.minX, bounds.maxX - rect.w)
      );
      if (!hitsAnySolid({ x: tryX, y: curY, w: rect.w, h: rect.h }, solids)) {
        curX = tryX;
        moved = true;
      }
    }
    if (sy !== 0) {
      const tryY = clamp(
        curY + sy,
        bounds.minY,
        Math.max(bounds.minY, bounds.maxY - rect.h)
      );
      if (!hitsAnySolid({ x: curX, y: tryY, w: rect.w, h: rect.h }, solids)) {
        curY = tryY;
        moved = true;
      }
    }
    if (!moved) break;
  }

  return { x: curX, y: curY };
}

export type BlinkState = 'on' | 'warn' | 'off';

export function getBlinkState(blink: BlinkDef | undefined, worldMs: number): BlinkState {
  if (!blink) return 'on';
  const period = blink.onMs + blink.offMs;
  if (period <= 0) return 'on';
  const t = ((worldMs + (blink.offsetMs ?? 0)) % period + period) % period;
  if (t < blink.onMs) return 'on';
  const warnMs = blink.warnMs ?? 0;
  if (warnMs > 0 && t >= period - warnMs) return 'warn';
  return 'off';
}

export interface LaserBeamGeometry {
  rect: Rect;
  hitPoint: Point | null;
  length: number;
}

/**
 * Raycasts a laser emitter against blocking rectangles (walls, closed gates,
 * and laser-blocking draggables) to return the clipped beam rectangle.
 */
export function computeLaserBeam(
  laser: LaserDef,
  blockers: Rect[]
): LaserBeamGeometry {
  const halfT = LASER_THICKNESS / 2;
  const cx = laser.x + laser.w / 2;
  const cy = laser.y + laser.h / 2;
  let len = laser.maxLength;
  let hit = false;

  if (laser.dir === 'right') {
    const startX = laser.x + laser.w;
    for (const b of blockers) {
      if (b.y + b.h > cy - halfT && b.y < cy + halfT && b.x + b.w > startX) {
        const d = Math.max(0, b.x - startX);
        if (d < len) {
          len = d;
          hit = true;
        }
      }
    }
    return {
      rect: { x: startX, y: cy - halfT, w: len, h: LASER_THICKNESS },
      hitPoint: hit ? { x: startX + len, y: cy } : null,
      length: len,
    };
  }

  if (laser.dir === 'left') {
    const startX = laser.x;
    for (const b of blockers) {
      if (b.y + b.h > cy - halfT && b.y < cy + halfT && b.x < startX) {
        const d = Math.max(0, startX - (b.x + b.w));
        if (d < len) {
          len = d;
          hit = true;
        }
      }
    }
    return {
      rect: { x: startX - len, y: cy - halfT, w: len, h: LASER_THICKNESS },
      hitPoint: hit ? { x: startX - len, y: cy } : null,
      length: len,
    };
  }

  if (laser.dir === 'down') {
    const startY = laser.y + laser.h;
    for (const b of blockers) {
      if (b.x + b.w > cx - halfT && b.x < cx + halfT && b.y + b.h > startY) {
        const d = Math.max(0, b.y - startY);
        if (d < len) {
          len = d;
          hit = true;
        }
      }
    }
    return {
      rect: { x: cx - halfT, y: startY, w: LASER_THICKNESS, h: len },
      hitPoint: hit ? { x: cx, y: startY + len } : null,
      length: len,
    };
  }

  // dir === 'up'
  const startY = laser.y;
  for (const b of blockers) {
    if (b.x + b.w > cx - halfT && b.x < cx + halfT && b.y < startY) {
      const d = Math.max(0, startY - (b.y + b.h));
      if (d < len) {
        len = d;
        hit = true;
      }
    }
  }
  return {
    rect: { x: cx - halfT, y: startY - len, w: LASER_THICKNESS, h: len },
    hitPoint: hit ? { x: cx, y: startY - len } : null,
    length: len,
  };
}
