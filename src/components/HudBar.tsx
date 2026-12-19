import type { RefObject } from 'react';
import {
  ChevronDown,
  MousePointer2,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CURSOR_META } from '../game/constants';
import type {
  CursorFillPreset,
  CursorForm,
  CursorStrokePreset,
  CursorTheme,
  InputMode,
  LevelDef,
} from '../game/types';
import { CursorSvg } from './CursorSvg';

interface HudBarProps {
  level: LevelDef;
  levels: LevelDef[];
  activeForm: CursorForm;
  cursorTheme: CursorTheme;
  cursorFill: CursorFillPreset;
  cursorStroke: CursorStrokePreset;
  inputMode: InputMode;
  deaths: number;
  muted: boolean;
  timerTextRef: RefObject<HTMLSpanElement | null>;
  onSelectLevel: (index: number) => void;
  onOpenLevelGrid: () => void;
  onToggleInputMode: (mode: InputMode) => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onToggleSettings: () => void;
  onGoTitle: () => void;
  settingsOpen: boolean;
}

export function HudBar({
  level,
  levels,
  activeForm,
  cursorTheme,
  cursorFill,
  cursorStroke,
  inputMode,
  deaths,
  muted,
  timerTextRef,
  onSelectLevel,
  onOpenLevelGrid,
  onToggleInputMode,
  onRestart,
  onToggleMute,
  onToggleSettings,
  onGoTitle,
  settingsOpen,
}: HudBarProps) {
  const formMeta = CURSOR_META[activeForm];

  return (
    <header className="relative z-30 flex h-12 shrink-0 items-center justify-between gap-3 border-b border-slate-200/90 bg-white/95 px-3 backdrop-blur-xs sm:h-[52px] sm:gap-6 sm:px-5">
      {/* Zone 1: Brand + Level Selector */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onGoTitle}
          className="shrink-0 whitespace-nowrap text-[14px] font-extrabold tracking-tight text-slate-900 transition-colors hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:text-[15px]"
        >
          百变光标
        </button>

        <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
          /
        </span>

        {/* Compact native dropdown on desktop/mobile for quick level jump */}
        <div className="relative flex items-center">
          <select
            aria-label="选择关卡"
            value={level.index}
            onChange={(e) => onSelectLevel(Number(e.target.value))}
            className="h-8 max-w-[132px] cursor-pointer appearance-none truncate rounded-[7px] bg-slate-100/90 py-1 pr-7 pl-2.5 text-[12px] font-semibold text-slate-800 transition-colors hover:bg-slate-200/75 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 sm:max-w-[196px] sm:text-[13px]"
          >
            {levels.map((lv) => (
              <option key={lv.slug} value={lv.index}>
                {lv.index + 1}. {lv.title}
                {lv.isBonus ? ' (扩展)' : ''}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-slate-500"
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Zone 2: Clean unboxed live telemetry (Active Form · Timer · Deaths) */}
      <div className="flex shrink-0 items-center gap-2.5 text-[12px] text-slate-600 sm:gap-4 sm:text-[13px]">
        <button
          type="button"
          onClick={onToggleSettings}
          title={`${formMeta.name}：${formMeta.ability}`}
          className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-slate-800 transition-colors hover:text-blue-700"
        >
          <CursorSvg
            form={activeForm}
            size={18}
            theme={cursorTheme}
            fillPreset={cursorFill}
            strokePreset={cursorStroke}
          />
          <span className="hidden font-semibold sm:inline">{formMeta.name}</span>
          <span className="hidden font-mono text-[11px] text-slate-400 md:inline">
            {activeForm}
          </span>
        </button>

        <span className="text-slate-300" aria-hidden="true">
          ·
        </span>

        <span
          ref={timerTextRef}
          className="min-w-[42px] text-right font-mono font-semibold text-slate-800 tabular-nums"
          aria-label="本关用时"
        >
          0.0s
        </span>

        <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
          ·
        </span>

        <span
          className="hidden whitespace-nowrap font-mono text-slate-600 tabular-nums sm:inline"
          aria-label="失败次数"
        >
          失败 {deaths}
        </span>
      </div>

      {/* Zone 3: Mode Switch & Compact Controls */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {/* Interactive segmented input-mode switch */}
        <div
          className="flex items-center rounded-[8px] bg-slate-100 p-0.5"
          role="group"
          aria-label="操作模式"
        >
          <button
            type="button"
            onClick={() => onToggleInputMode('mouse')}
            aria-pressed={inputMode === 'mouse'}
            title="PC 鼠标模式"
            className={`flex h-7 items-center gap-1 rounded-[6px] px-2 text-[11px] font-semibold whitespace-nowrap transition-colors ${
              inputMode === 'mouse'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <MousePointer2 className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden lg:inline">鼠标</span>
          </button>
          <button
            type="button"
            onClick={() => onToggleInputMode('touchpad')}
            aria-pressed={inputMode === 'touchpad'}
            title="移动端触控板模式"
            className={`flex h-7 items-center gap-1 rounded-[6px] px-2 text-[11px] font-semibold whitespace-nowrap transition-colors ${
              inputMode === 'touchpad'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden lg:inline">触控板</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenLevelGrid}
          className="hidden h-8 items-center rounded-[7px] px-2.5 text-[12px] font-semibold whitespace-nowrap text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 md:inline-flex"
        >
          关卡
        </button>

        <button
          type="button"
          onClick={onRestart}
          title="重玩本关 (R)"
          aria-label="重玩本关"
          className="flex h-8 w-8 items-center justify-center rounded-[7px] text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600"
        >
          <RotateCcw className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          title={muted ? '开启音效 (M)' : '静音 (M)'}
          aria-label={muted ? '开启音效' : '静音'}
          className="flex h-8 w-8 items-center justify-center rounded-[7px] text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600"
        >
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={onToggleSettings}
          title="设置与形态说明"
          aria-label="设置与形态说明"
          aria-expanded={settingsOpen}
          className={`flex h-8 w-8 items-center justify-center rounded-[7px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 ${
            settingsOpen
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
