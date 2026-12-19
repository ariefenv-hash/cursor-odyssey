import { Play, Star } from 'lucide-react';
import { CURSOR_META, FORM_ORDER } from '../game/constants';
import { formatTime } from '../game/storage';
import type { InputMode, LevelDef, SaveData } from '../game/types';
import { CursorSvg } from './CursorSvg';

interface TitleOverlayProps {
  levels: LevelDef[];
  save: SaveData;
  inputMode: InputMode;
  onStart: () => void;
  onOpenLevels: () => void;
}

export function TitleOverlay({
  levels,
  save,
  inputMode,
  onStart,
  onOpenLevels,
}: TitleOverlayProps) {
  const clearedCount = levels.filter((lv) => save.records[lv.index]?.cleared).length;
  const totalStars = levels.reduce(
    (sum, lv) => sum + (save.records[lv.index]?.stars ?? 0),
    0
  );
  const totalTokens = levels.reduce(
    (sum, lv) => sum + (save.records[lv.index]?.tokenCollected ? 1 : 0),
    0
  );
  const bestTotalMs = levels.reduce(
    (sum, lv) => sum + (save.records[lv.index]?.bestTimeMs ?? 0),
    0
  );

  return (
    <div
      data-ui-control="true"
      className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/28 p-4 backdrop-blur-[3px]"
    >
      <div className="modal-in max-h-full w-full max-w-[600px] overflow-y-auto rounded-[16px] bg-white p-5 shadow-[0_28px_70px_-18px_rgba(15,23,42,0.28),0_0_0_1px_rgba(15,23,42,0.08)] sm:p-8">
        <div className="flex flex-col items-start">
          <p className="font-mono text-[12px] font-semibold text-blue-700">
            Cursor Odyssey
          </p>
          <h1 className="mt-1.5 text-[28px] font-extrabold leading-tight tracking-tight text-balance text-slate-900 sm:text-[36px]">
            百变光标大冒险
          </h1>
          <p className="mt-2.5 max-w-[48ch] text-[14px] leading-relaxed text-slate-600 sm:text-[15px]">
            在充满网页 UI 机关的画布中操控虚拟光标，经过虚线转换区切换五种 CSS
            形态，破解障碍并按下绿色的通关按钮。
          </p>
        </div>

        {/* 5 Cursor Forms concise row */}
        <div className="mt-6 grid grid-cols-1 gap-2.5 border-y border-slate-200/80 py-5 sm:grid-cols-2">
          {FORM_ORDER.filter((f) => f !== 'default').map((form) => {
            const meta = CURSOR_META[form];
            return (
              <div key={form} className="flex items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-slate-100">
                  <CursorSvg
                    form={form}
                    size={22}
                    theme={save.prefs.cursorTheme}
                    fillPreset={save.prefs.cursorFill}
                    strokePreset={save.prefs.cursorStroke}
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="text-[13px] font-bold text-slate-900">
                      {meta.name}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {meta.form}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[12px] leading-snug text-slate-600">
                    {meta.ability}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Subtle progress line if player has prior records */}
        {clearedCount > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-slate-500 tabular-nums">
            <span>
              已通关 <strong className="font-semibold text-slate-800">{clearedCount}</strong>/{levels.length}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
              <strong className="font-semibold text-slate-800">{totalStars}</strong>/{levels.length * 3}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              彩蛋 <strong className="font-semibold text-slate-800">{totalTokens}</strong>/{levels.length}
            </span>
            {clearedCount === levels.length && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  总最佳 <strong className="font-mono font-semibold text-slate-800">{formatTime(bestTotalMs)}</strong>
                </span>
              </>
            )}
          </div>
        )}

        {/* Primary CTA + Secondary action */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onStart}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-slate-900 px-6 text-[14px] font-semibold whitespace-nowrap text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>{clearedCount > 0 && clearedCount < levels.length ? '继续冒险' : '开始冒险'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenLevels}
              className="inline-flex h-11 items-center justify-center rounded-[10px] px-4 text-[14px] font-semibold whitespace-nowrap text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              选择关卡
            </button>
          </div>

          <span className="text-[12px] text-slate-500">
            {inputMode === 'touchpad'
              ? '触控板模式：单指滑动 · 右下角抓取'
              : '鼠标模式：左键 / 空格抓取 · R 重玩'}
          </span>
        </div>
      </div>
    </div>
  );
}
