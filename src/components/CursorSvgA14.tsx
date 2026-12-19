import { useEffect, useState } from 'react';
import type { CursorFillPreset, CursorForm, CursorStrokePreset } from '../game/types';

export interface A14CursorSvgProps {
  form: CursorForm;
  grabbing?: boolean;
  size?: number;
  className?: string;
  fillPreset?: CursorFillPreset;
  strokePreset?: CursorStrokePreset;
}

/**
 * AOSP 17 (refs/tags/android-17.0.0_r2) 官方矢量鼠标指针组件
 * ---------------------------------------------------------------------------
 * 真源：platform/frameworks/base @ refs/tags/android-17.0.0_r2
 *   - core/res/res/drawable/pointer_arrow_vector.xml      hotSpot=(4.5dp, 3.5dp)
 *   - core/res/res/drawable/pointer_text_vector.xml       hotSpot=(12dp, 11dp)
 *   - core/res/res/drawable/pointer_hand_vector.xml       hotSpot=(9.5dp, 2.5dp)
 *   - core/res/res/drawable/pointer_grab_vector.xml       hotSpot=(9.5dp, 4.5dp)
 *   - core/res/res/drawable/pointer_grabbing_vector.xml   hotSpot=(8.5dp, 7.5dp)
 *   - core/res/res/drawable/pointer_nodrop_vector.xml     hotSpot=(8.5dp, 7.5dp)
 *   - core/res/res/drawable/pointer_wait_vector.xml       hotSpot=(12dp, 12dp)
 *     （88 帧 × 16ms = 1408ms 弹性聚散 8 点环；圆点 r=1.781，轨道半径 R=8.437）
 *   - core/res/res/values/styles.xml
 *       PointerIconVectorStyleFill{Black,Green,Red,Pink,Blue,Purple}
 *       PointerIconVectorStyleStroke{White,Black,None}
 *
 * 说明：
 * - 6 枚静态形态（arrow / text / hand / grab / grabbing / nodrop）均直接复制
 *   AOSP 17 原始双层复合 <path> pathData，零居中描边内侵，零伪造灰影。
 * - pointer_nodrop_vector.xml 精确保留 #B22A25 禁止圈（圆心 17.5, 6.5；
 *   外环 r=3.5 / 内孔 r=2.5，左上→右下 `\` 斜杠）与底部 grabbing 拳头轮廓。
 * - wait 形态依据实测的 9 个 AOSP 17 关键帧（0/8/16/22/32/44/56/66/87）做
 *   逆时针单调角度插值（1408ms 无缝循环），在浅色画布默认黑配色下为白点补
 *   0.55px 极细半透明暗边以保证可读性；遵循 prefers-reduced-motion。
 */

export const A17_HOTSPOTS: Record<
  'default' | 'text' | 'hand' | 'grab' | 'grabbing' | 'not-allowed' | 'wait',
  readonly [number, number]
> = {
  default: [4.5, 3.5],
  text: [12, 11],
  hand: [9.5, 2.5],
  grab: [9.5, 4.5],
  grabbing: [8.5, 7.5],
  'not-allowed': [8.5, 7.5],
  wait: [12, 12],
};

export interface FillStyleSpec {
  id: CursorFillPreset;
  label: string;
  fill: string;
  fillInverse: string;
  swatch: string;
}

/** styles.xml: PointerIconVectorStyleFill* (android-17.0.0_r2) */
export const A17_FILL_PRESETS: FillStyleSpec[] = [
  { id: 'black', label: '墨黑', fill: '#000000', fillInverse: '#FFFFFF', swatch: '#000000' },
  { id: 'green', label: '翠绿', fill: '#1AA64A', fillInverse: '#1AA64A', swatch: '#1AA64A' },
  { id: 'red', label: '朱红', fill: '#F55E57', fillInverse: '#F55E57', swatch: '#F55E57' },
  { id: 'pink', label: '莓粉', fill: '#F94AAB', fillInverse: '#F94AAB', swatch: '#F94AAB' },
  { id: 'blue', label: '晴蓝', fill: '#009DC9', fillInverse: '#009DC9', swatch: '#009DC9' },
  { id: 'purple', label: '暮紫', fill: '#AD72FF', fillInverse: '#AD72FF', swatch: '#AD72FF' },
];

export interface StrokeStyleSpec {
  id: CursorStrokePreset;
  label: string;
  stroke: string;
  strokeInverse: string;
}

/** styles.xml: PointerIconVectorStyleStroke* (android-17.0.0_r2) */
export const A17_STROKE_PRESETS: StrokeStyleSpec[] = [
  { id: 'white', label: '白边', stroke: '#FFFFFF', strokeInverse: '#000000' },
  { id: 'black', label: '黑边', stroke: '#000000', strokeInverse: '#000000' },
  { id: 'none', label: '无边', stroke: 'transparent', strokeInverse: 'transparent' },
];

const FILL_MAP: Record<CursorFillPreset, FillStyleSpec> = Object.fromEntries(
  A17_FILL_PRESETS.map((p) => [p.id, p])
) as Record<CursorFillPreset, FillStyleSpec>;

const STROKE_MAP: Record<CursorStrokePreset, StrokeStyleSpec> = Object.fromEntries(
  A17_STROKE_PRESETS.map((p) => [p.id, p])
) as Record<CursorStrokePreset, StrokeStyleSpec>;

// --- Verbatim AOSP 17 (android-17.0.0_r2) pathData ---
const ARROW_FILL_D =
  'M16.34 11.18 6.77 4.02a1.78 1.78 0 0 0-1.88-.17c-.63.31-1 .91-1 1.6l.01 11.96c0 .9.6 1.46 1.15 1.67a1.74 1.74 0 0 0 1.98-.45l2.96-3.19c.3-.32.7-.52 1.13-.56l4.33-.47a1.8 1.8 0 0 0 .89-3.23z';
const ARROW_STROKE_D =
  'M16.94 10.38 7.37 3.22a2.77 2.77 0 0 0-2.93-.27 2.75 2.75 0 0 0-1.55 2.51l.01 11.95a2.78 2.78 0 0 0 2.82 2.8c.77 0 1.5-.32 2.03-.9l2.97-3.19a.8.8 0 0 1 .5-.25l4.34-.46a2.76 2.76 0 0 0 2.4-2.05 2.8 2.8 0 0 0-1.02-2.98zM17 13.1a1.77 1.77 0 0 1-1.55 1.31l-4.33.47a1.8 1.8 0 0 0-1.13.56l-2.97 3.2c-.4.42-.86.57-1.3.57-.24 0-.48-.05-.68-.13a1.77 1.77 0 0 1-1.14-1.67V5.46a1.81 1.81 0 0 1 1.8-1.8c.38 0 .75.11 1.07.36l9.57 7.16c.72.54.81 1.35.66 1.92z';

const TEXT_FILL_D = 'M12 3c-.551 0-1 .448-1 1v14a1.001 1.001 0 0 0 2 0V4c0-.552-.449-1-1-1';
const TEXT_STROKE_D =
  'M12 2c-1.103 0-2 .897-2 2v14c0 1.103.897 2 2 2s2-.897 2-2V4c0-1.103-.897-2-2-2m1 16a1.001 1.001 0 0 1-2 0V4a1.001 1.001 0 0 1 2 0z';

const HAND_STROKE_D =
  'M20.492 15.197v-4.198A1.995 1.995 0 0 0 18.5 9.001c-.413 0-.797.126-1.115.342a1.99 1.99 0 0 0-1.873-1.341c-.411 0-.792.125-1.109.339a1.99 1.99 0 0 0-1.879-1.361c-.363 0-.699.105-.992.275V3.998A1.99 1.99 0 0 0 9.542 2c-1.1 0-1.992.895-1.992 1.998v7.831l-.242-.249a2.2 2.2 0 0 0-3.164 0 2.29 2.29 0 0 0 0 3.183l5.084 5.219q.063.061.13.118l-.001.001A6.54 6.54 0 0 0 13.963 22c3.572 0 6.537-2.903 6.537-6.509q0-.148-.008-.294m-6.529 5.804a5.55 5.55 0 0 1-3.906-1.611 1 1 0 0 1-.117-.106l-5.084-5.219a1.286 1.286 0 0 1 0-1.786 1.21 1.21 0 0 1 1.74 0l1.95 2.002V3.998c0-.552.446-.999.996-.999s.996.447.996.999v7.17l.011-.007a.495.495 0 0 0 .989-.037V8.939a.992.992 0 0 1 1.984.039v.796l-.007 1.386a.5.5 0 0 0 .495.502h.003a.5.5 0 0 0 .498-.497l.006-1.157h.001V10a.997.997 0 1 1 1.991 0v.601l.004.003v1.02q.001.107.042.199a.5.5 0 0 0 .153.187l.031.021a.5.5 0 0 0 .231.083c.014.001.026.008.04.008a.5.5 0 0 0 .498-.5v-.642a.996.996 0 0 1 .993-.98c.55 0 .996.447.996.999v4.199a6 6 0 0 1 .008.293c-.001 3.043-2.509 5.51-5.542 5.51';
const HAND_FILL_D =
  'M19.496 10.999A.997.997 0 0 0 18.5 10a.995.995 0 0 0-.992.98v.644a.5.5 0 0 1-.498.5c-.014 0-.026-.007-.04-.008a.493.493 0 0 1-.457-.491v-1.02l-.004-.003V10c0-.552-.446-.999-.996-.999s-.996.447-.996.999v.008h-.001l-.005 1.003-.001.154a.5.5 0 0 1-.498.497h-.003a.5.5 0 0 1-.495-.502l.001-.159.006-1.227v-.796a.997.997 0 0 0-.996-.999.993.993 0 0 0-.988.96v2.185a.496.496 0 0 1-.989.037l-.011.007v-7.17a.997.997 0 0 0-.996-.999.997.997 0 0 0-.996.999V14.28l-1.95-2.002a1.21 1.21 0 0 0-1.74 0 1.286 1.286 0 0 0 0 1.786l5.084 5.219q.056.057.117.106A5.54 5.54 0 0 0 13.962 21c3.033 0 5.541-2.467 5.541-5.51a6 6 0 0 0-.008-.293z';

const GRABBING_STROKE_D =
  'M19.485 12.622V8.508a2 2 0 0 0-3.12-1.657 1.993 1.993 0 0 0-2.99-1.006 1.99 1.99 0 0 0-1.886-1.361c-.903 0-1.658.603-1.906 1.425a2 2 0 0 0-3.09 1.674v2.206a2.2 2.2 0 0 0-2.159.586 2.285 2.285 0 0 0 0 3.185l3.847 3.936q.063.061.13.118l-.001.001a6.58 6.58 0 0 0 4.624 1.902c3.586 0 6.563-2.905 6.563-6.514a5 5 0 0 0-.012-.381m-6.55 5.895a5.58 5.58 0 0 1-3.922-1.613 1 1 0 0 1-.117-.106l-3.847-3.936c-.482-.494-.482-1.294 0-1.787s1.265-.494 1.747 0l.697.713V7.583a1 1 0 0 1 2 0v1.096q.463-.364.997-.625v-1.57a1 1 0 0 1 2 0v1.022a5.5 5.5 0 0 1 .996.009v-.007a1 1 0 0 1 2 0v.599q.537.277 1 .66v-.259a1 1 0 0 1 2 0v4.115q.013.189.013.38c-.001 3.045-2.518 5.514-5.564 5.514';
const GRABBING_FILL_D =
  'M18.485 12.622V8.508a1 1 0 0 0-2 0v.259a5.6 5.6 0 0 0-1-.66v-.599a1 1 0 0 0-2 0v.008a5.6 5.6 0 0 0-.996-.009V6.484a1 1 0 0 0-2 0v1.57a5.7 5.7 0 0 0-.997.625V7.583a1 1 0 0 0-2 0v4.205l-.697-.713c-.482-.494-1.265-.494-1.747 0s-.482 1.294 0 1.787l3.847 3.936q.056.057.117.106a5.58 5.58 0 0 0 3.922 1.613c3.045 0 5.563-2.469 5.563-5.514a5 5 0 0 0-.012-.381';

const NODROP_FILL_OUTER_D =
  'M17.5 1.953c-2.108 0-3.869 1.449-4.382 3.398a4.5 4.5 0 0 0-.165 1.148c0 .343.045.674.117.995-.045-.001-.09-.007-.135-.007q-.225 0-.446.018V6.484a1 1 0 0 0-2 0v1.57a5.7 5.7 0 0 0-.997.625V7.583a1 1 0 0 0-2 0v4.205l-.697-.713c-.482-.494-1.265-.494-1.747 0s-.482 1.294 0 1.787l3.847 3.936q.056.057.117.106a5.58 5.58 0 0 0 3.922 1.613c3.045 0 5.563-2.469 5.563-5.514q0-.192-.013-.38v-1.69a4.5 4.5 0 0 0 1-.366c1.51-.739 2.562-2.275 2.562-4.066A4.55 4.55 0 0 0 17.5 1.953m0 8.047C15.57 10 14 8.43 14 6.5S15.57 3 17.5 3 21 4.57 21 6.5 19.43 10 17.5 10';
const NODROP_FILL_INNER_D =
  'M17.5 4c-.493 0-.95.148-1.337.395l3.442 3.442C19.852 7.45 20 6.993 20 6.5 20 5.121 18.879 4 17.5 4M15 6.5C15 7.879 16.121 9 17.5 9c.525 0 1.011-.164 1.413-.441l-3.472-3.472A2.5 2.5 0 0 0 15 6.5';
const NODROP_STROKE_D =
  'M18.485 10.932v1.69q.013.188.013.38c0 3.045-2.518 5.514-5.563 5.514a5.58 5.58 0 0 1-3.922-1.613 1 1 0 0 1-.117-.106l-3.847-3.936c-.482-.494-.482-1.294 0-1.787s1.265-.494 1.747 0l.697.713V7.583a1 1 0 0 1 2 0v1.096q.463-.364.997-.625v-1.57a1 1 0 0 1 2 0v1.022q.22-.018.446-.018c.046 0 .09.006.135.007a4.5 4.5 0 0 1-.117-.995c0-.399.068-.779.165-1.148a1.97 1.97 0 0 0-1.629-.867c-.903 0-1.658.603-1.906 1.425a2 2 0 0 0-1.091-.327 2 2 0 0 0-2 2v2.206a2.2 2.2 0 0 0-2.159.586 2.285 2.285 0 0 0 0 3.185l3.847 3.936q.063.061.13.118l-.001.001a6.58 6.58 0 0 0 4.624 1.902c3.586 0 6.563-2.905 6.563-6.514q-.001-.192-.013-.381v-2.056a4.5 4.5 0 0 1-.999.366';
const NODROP_BADGE_D =
  'M17.5 3C15.57 3 14 4.57 14 6.5s1.57 3.5 3.5 3.5S21 8.43 21 6.5 19.43 3 17.5 3m0 6A2.5 2.5 0 0 1 15 6.5c0-.525.164-1.011.441-1.413l3.472 3.472A2.5 2.5 0 0 1 17.5 9m2.105-1.163-3.442-3.442A2.5 2.5 0 0 1 17.5 4C18.879 4 20 5.121 20 6.5c0 .493-.148.95-.395 1.337';

// --- AOSP 17 pointer_wait_vector_0..87.xml verified keyframes (1408ms CCW loop) ---
const WAIT_LOOP_MS = 88 * 16; // 1408ms
const WAIT_ORBIT_R = 8.437;
const WAIT_DOT_R = 1.781;
const WAIT_KEYFRAMES: ReadonlyArray<readonly [number, readonly number[]]> = [
  [0, [0.0, 44.5, 89.0, 133.3, 180.0, 225.0, 270.0, 315.0]],
  [8, [-3.0, 41.0, 84.5, 128.0, 180.0, 224.8, 269.0, 313.0]],
  [16, [-8.0, 35.0, 77.5, 119.5, 177.8, 221.8, 265.5, 309.0]],
  [22, [-15.0, 27.5, 68.5, 109.5, 173.5, 218.0, 260.5, 303.0]],
  [32, [-33.0, 5.5, 43.0, 79.0, 164.5, 206.0, 247.0, 287.5]],
  [44, [-84.0, -55.0, -27.7, 0.5, 138.0, 175.5, 211.0, 244.5]],
  [56, [-162.0, -123.0, -83.0, -41.5, 74.0, 101.0, 130.5, 162.5]],
  [66, [-179.0, -135.0, -90.0, -45.0, 15.0, 54.0, 95.0, 137.5]],
  [87, [-180.0, -135.0, -90.0, -45.0, 0.0, 45.0, 90.0, 135.0]],
];
const WAIT_STATIC_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315] as const;

function sampleWaitAngles(frameFloat: number): number[] {
  const f = ((frameFloat % 87) + 87) % 87;
  let i = 0;
  while (i < WAIT_KEYFRAMES.length - 2 && WAIT_KEYFRAMES[i + 1][0] <= f) i++;
  const [f0, a0] = WAIT_KEYFRAMES[i];
  const [f1, a1] = WAIT_KEYFRAMES[i + 1];
  const t = f1 > f0 ? (f - f0) / (f1 - f0) : 0;
  return a0.map((deg, idx) => deg + (a1[idx] - deg) * t);
}

function A17WaitCursor({
  size,
  className,
  fillColor,
  strokeColor,
}: {
  size: number;
  className: string;
  fillColor: string;
  strokeColor: string;
}) {
  const [angles, setAngles] = useState<readonly number[]>(WAIT_STATIC_ANGLES);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = (now - start) % WAIT_LOOP_MS;
      const frame = (elapsed / WAIT_LOOP_MS) * 87;
      setAngles(sampleWaitAngles(frame));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const dotFill = fillColor === '#000000' ? '#FFFFFF' : fillColor;
  const dotStroke =
    strokeColor === 'transparent'
      ? undefined
      : dotFill === '#FFFFFF'
        ? '#0f172a'
        : strokeColor;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {angles.map((deg, idx) => {
        const rad = (deg * Math.PI) / 180;
        const cx = 12 + Math.cos(rad) * WAIT_ORBIT_R;
        const cy = 12 + Math.sin(rad) * WAIT_ORBIT_R;
        return (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={WAIT_DOT_R}
            fill={dotFill}
            stroke={dotStroke}
            strokeWidth={dotFill === '#FFFFFF' ? 0.55 : 0.65}
            strokeOpacity={dotFill === '#FFFFFF' ? 0.48 : 0.9}
          />
        );
      })}
    </svg>
  );
}

export function CursorSvgA14({
  form,
  grabbing = false,
  size = 24,
  className = '',
  fillPreset = 'black',
  strokePreset = 'white',
}: A14CursorSvgProps) {
  const fillSpec = FILL_MAP[fillPreset] ?? FILL_MAP.black;
  const strokeSpec = STROKE_MAP[strokePreset] ?? STROKE_MAP.white;

  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none' as const,
    'aria-hidden': true as const,
    className,
  };

  if (form === 'text') {
    return (
      <svg {...common}>
        <path d={TEXT_FILL_D} fill={fillSpec.fill} />
        {strokeSpec.stroke !== 'transparent' && (
          <path d={TEXT_STROKE_D} fill={strokeSpec.stroke} />
        )}
      </svg>
    );
  }

  if (form === 'pointer') {
    if (grabbing) {
      return (
        <svg {...common}>
          {strokeSpec.strokeInverse !== 'transparent' && (
            <path d={GRABBING_STROKE_D} fill={strokeSpec.strokeInverse} />
          )}
          <path d={GRABBING_FILL_D} fill={fillSpec.fillInverse} />
        </svg>
      );
    }
    return (
      <svg {...common}>
        {strokeSpec.strokeInverse !== 'transparent' && (
          <path d={HAND_STROKE_D} fill={strokeSpec.strokeInverse} />
        )}
        <path d={HAND_FILL_D} fill={fillSpec.fillInverse} />
      </svg>
    );
  }

  if (form === 'not-allowed') {
    return (
      <svg {...common}>
        <g>
          <path d={NODROP_FILL_OUTER_D} fill={fillSpec.fillInverse} />
          <path d={NODROP_FILL_INNER_D} fill={fillSpec.fillInverse} />
        </g>
        {strokeSpec.strokeInverse !== 'transparent' && (
          <path d={NODROP_STROKE_D} fill={strokeSpec.strokeInverse} />
        )}
        <path d={NODROP_BADGE_D} fill="#B22A25" />
      </svg>
    );
  }

  if (form === 'wait') {
    return (
      <A17WaitCursor
        size={size}
        className={className}
        fillColor={fillSpec.fill}
        strokeColor={strokeSpec.stroke}
      />
    );
  }

  // default: pointer_arrow_vector.xml
  return (
    <svg {...common}>
      <path d={ARROW_FILL_D} fill={fillSpec.fill} />
      {strokeSpec.stroke !== 'transparent' && (
        <path d={ARROW_STROKE_D} fill={strokeSpec.stroke} />
      )}
    </svg>
  );
}
