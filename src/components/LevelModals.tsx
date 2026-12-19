import { ArrowRight, Check, RotateCcw, Star, Trophy, X } from 'lucide-react';
// 实验田组件（drop-in 自包含包，版本由 scripts/verify-dropin-baseline.mjs 锁定）
import {
  AospExpressiveSlider,
  MdcCheckboxAvd,
  buildM3Theme,
} from '../drop-in';
import { CURSOR_META, FORM_ORDER } from '../game/constants';
import { formatTime } from '../game/storage';
import type {
  CursorTheme,
  LevelClearResult,
  LevelDef,
  SaveData,
  UserPrefs,
} from '../game/types';
import { CursorSvg } from './CursorSvg';
import { A17_FILL_PRESETS, A17_STROKE_PRESETS } from './CursorSvgA14';

interface StarRowProps {
  stars: number;
  size?: 'sm' | 'md' | 'lg';
}

function StarRow({ stars, size = 'md' }: StarRowProps) {
  const cls = size === 'lg' ? 'h-7 w-7' : size === 'sm' ? 'h-3.5 w-3.5' : 'h-5 w-5';
  return (
    <div className="flex items-center gap-1" aria-label={`获得 ${stars} / 3 星`}>
      {[1, 2, 3].map((n) => (
        <Star
          key={n}
          className={`${cls} ${
            n <= stars ? 'fill-amber-400 text-amber-500' : 'fill-slate-100 text-slate-300'
          }`}
        />
      ))}
    </div>
  );
}

interface LevelClearModalProps {
  level: LevelDef;
  result: LevelClearResult;
  hasNext: boolean;
  onRetry: () => void;
  onNext: () => void;
  onOpenLevels: () => void;
}

export function LevelClearModal({
  level,
  result,
  hasNext,
  onRetry,
  onNext,
  onOpenLevels,
}: LevelClearModalProps) {
  return (
    <div
      data-ui-control="true"
      className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/32 p-4 backdrop-blur-[3px]"
    >
      <div className="modal-in max-h-full w-full max-w-[420px] overflow-y-auto rounded-[16px] bg-white p-5 shadow-[0_28px_70px_-18px_rgba(15,23,42,0.28),0_0_0_1px_rgba(15,23,42,0.08)] sm:p-7">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-mono text-[12px] font-semibold text-emerald-700">
              第 {level.index + 1} 关完成
            </p>
            <h2 className="mt-0.5 text-[24px] font-extrabold tracking-tight text-slate-900">
              {level.title}
            </h2>
          </div>
          <StarRow stars={result.stars} size="lg" />
        </div>

        {/* Clean tabular metrics */}
        <div className="mt-6 grid grid-cols-3 gap-4 border-y border-slate-200/80 py-4">
          <div>
            <p className="text-[12px] text-slate-500">本关用时</p>
            <p className="mt-1 font-mono text-[19px] font-bold text-slate-900 tabular-nums">
              {formatTime(result.timeMs)}
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
              {result.isNewBestTime ? '新纪录' : `目标 ${level.parTimeSec}s`}
            </p>
          </div>
          <div>
            <p className="text-[12px] text-slate-500">失败次数</p>
            <p className="mt-1 font-mono text-[19px] font-bold text-slate-900 tabular-nums">
              {result.deaths}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              {result.deaths === 0 ? '零失误' : '0 失误 +1 星'}
            </p>
          </div>
          <div>
            <p className="text-[12px] text-slate-500">隐藏彩蛋</p>
            <p className="mt-1 text-[16px] font-bold text-slate-900">
              {result.tokenCollected ? '已收集' : '未收集'}
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-slate-400">
              {level.token?.label ?? '—'}
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex h-10 items-center gap-1.5 rounded-[9px] px-3.5 text-[13px] font-semibold whitespace-nowrap text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>重玩</span>
            </button>
            <button
              type="button"
              onClick={onOpenLevels}
              className="inline-flex h-10 items-center rounded-[9px] px-3 text-[13px] font-semibold whitespace-nowrap text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              关卡列表
            </button>
          </div>

          <button
            type="button"
            onClick={onNext}
            className="inline-flex h-10 items-center gap-1.5 rounded-[9px] bg-emerald-600 px-5 text-[14px] font-semibold whitespace-nowrap text-white transition-colors hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
          >
            <span>{hasNext ? '下一关' : '查看战绩'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

interface VictoryModalProps {
  levels: LevelDef[];
  save: SaveData;
  sessionTimeMs: number;
  sessionDeaths: number;
  onPlayAgain: () => void;
  onSelectLevel: (index: number) => void;
}

export function VictoryModal({
  levels,
  save,
  sessionTimeMs,
  sessionDeaths,
  onPlayAgain,
  onSelectLevel,
}: VictoryModalProps) {
  const totalStars = levels.reduce((s, lv) => s + (save.records[lv.index]?.stars ?? 0), 0);
  const maxStars = levels.length * 3;
  const totalTokens = levels.reduce(
    (s, lv) => s + (save.records[lv.index]?.tokenCollected ? 1 : 0),
    0
  );
  const totalBestMs = levels.reduce(
    (s, lv) => s + (save.records[lv.index]?.bestTimeMs ?? 0),
    0
  );
  const displayTime = sessionTimeMs > 0 ? sessionTimeMs : totalBestMs;
  const starRatio = totalStars / maxStars;
  const grade = starRatio >= 0.9 ? 'S' : starRatio >= 0.7 ? 'A' : starRatio >= 0.5 ? 'B' : 'C';

  return (
    <div
      data-ui-control="true"
      className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/36 p-4 backdrop-blur-[3px]"
    >
      <div className="modal-in flex max-h-[90dvh] w-full max-w-[540px] flex-col rounded-[16px] bg-white p-6 shadow-[0_28px_70px_-18px_rgba(15,23,42,0.3),0_0_0_1px_rgba(15,23,42,0.08)] sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 font-mono text-[12px] font-semibold text-emerald-700">
              <Trophy className="h-3.5 w-3.5" />
              <span>全部通关</span>
            </p>
            <h2 className="mt-1 text-[26px] font-extrabold tracking-tight text-slate-900">
              百变光标大冒险 · 战绩单
            </h2>
          </div>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[12px] bg-slate-900 font-mono text-[24px] font-extrabold text-white">
            {grade}
          </div>
        </div>

        {/* Summary metrics */}
        <div className="mt-5 grid grid-cols-4 gap-3 border-y border-slate-200/80 py-4">
          <div>
            <p className="text-[11px] text-slate-500">本次总耗时</p>
            <p className="mt-1 font-mono text-[17px] font-bold text-slate-900 tabular-nums">
              {formatTime(displayTime)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500">总失败次数</p>
            <p className="mt-1 font-mono text-[17px] font-bold text-slate-900 tabular-nums">
              {sessionDeaths}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500">累计星数</p>
            <p className="mt-1 font-mono text-[17px] font-bold text-slate-900 tabular-nums">
              {totalStars}/{maxStars}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500">彩蛋收集</p>
            <p className="mt-1 font-mono text-[17px] font-bold text-slate-900 tabular-nums">
              {totalTokens}/{levels.length}
            </p>
          </div>
        </div>

        {/* Per-level best breakdown table */}
        <div className="mt-4 overflow-y-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-slate-200/70 text-[11px] text-slate-500">
                <th className="py-2 font-medium">关卡</th>
                <th className="py-2 font-medium">星级</th>
                <th className="py-2 text-right font-medium">最佳耗时</th>
                <th className="py-2 text-right font-medium">彩蛋</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {levels.map((lv) => {
                const rec = save.records[lv.index];
                return (
                  <tr
                    key={lv.slug}
                    onClick={() => onSelectLevel(lv.index)}
                    className="cursor-pointer transition-colors hover:bg-slate-50"
                  >
                    <td className="py-2 font-medium text-slate-800">
                      <span className="mr-1.5 font-mono text-[11px] text-slate-400 tabular-nums">
                        {String(lv.index + 1).padStart(2, '0')}
                      </span>
                      {lv.title}
                    </td>
                    <td className="py-2">
                      <StarRow stars={rec?.stars ?? 0} size="sm" />
                    </td>
                    <td className="py-2 text-right font-mono text-slate-700 tabular-nums">
                      {rec ? formatTime(rec.bestTimeMs) : '—'}
                    </td>
                    <td className="py-2 text-right font-mono text-[11px] text-slate-500">
                      {rec?.tokenCollected ? '★' : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-5 flex items-center justify-end gap-3 border-t border-slate-200/80 pt-4">
          <button
            type="button"
            onClick={onPlayAgain}
            className="inline-flex h-10 items-center gap-2 rounded-[9px] bg-slate-900 px-5 text-[14px] font-semibold whitespace-nowrap text-white transition-colors hover:bg-slate-800"
          >
            <RotateCcw className="h-4 w-4" />
            <span>从第 1 关重玩</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface LevelSelectModalProps {
  levels: LevelDef[];
  currentIndex: number;
  save: SaveData;
  onSelect: (index: number) => void;
  onClose: () => void;
}

export function LevelSelectModal({
  levels,
  currentIndex,
  save,
  onSelect,
  onClose,
}: LevelSelectModalProps) {
  return (
    <div
      data-ui-control="true"
      onClick={onClose}
      className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/32 p-4 backdrop-blur-[3px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="modal-in flex max-h-[88dvh] w-full max-w-[660px] flex-col rounded-[16px] bg-white p-6 shadow-[0_28px_70px_-18px_rgba(15,23,42,0.28),0_0_0_1px_rgba(15,23,42,0.08)]"
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
          <div>
            <h2 className="text-[20px] font-extrabold tracking-tight text-slate-900">
              选择关卡
            </h2>
            <p className="mt-0.5 text-[12px] text-slate-500">
              共 {levels.length} 关，包含 2 个创意扩展关，全部可直接挑战
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭关卡列表"
            className="flex h-8 w-8 items-center justify-center rounded-[8px] text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 overflow-y-auto pr-0.5 sm:grid-cols-2">
          {levels.map((lv) => {
            const rec = save.records[lv.index];
            const isCurrent = lv.index === currentIndex;
            return (
              <button
                key={lv.slug}
                type="button"
                onClick={() => onSelect(lv.index)}
                className={`flex flex-col items-start rounded-[11px] border p-3.5 text-left transition-colors ${
                  isCurrent
                    ? 'border-blue-600 bg-blue-50/45'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/80'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[12px] font-bold text-slate-400 tabular-nums">
                      {String(lv.index + 1).padStart(2, '0')}
                    </span>
                    <span className="text-[14px] font-bold text-slate-900">
                      {lv.title}
                    </span>
                    {lv.isBonus && (
                      <span className="font-mono text-[10px] font-semibold text-teal-700">
                        扩展
                      </span>
                    )}
                  </div>
                  {rec?.cleared ? (
                    <StarRow stars={rec.stars} size="sm" />
                  ) : (
                    <span className="text-[11px] text-slate-400">未通关</span>
                  )}
                </div>

                <p className="mt-1 line-clamp-1 text-[12px] text-slate-600">
                  {lv.subtitle}
                </p>

                <div className="mt-2.5 flex w-full items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    {lv.featuredForms.map((f) => (
                      <CursorSvg
                        key={f}
                        form={f}
                        size={16}
                        theme={save.prefs.cursorTheme}
                        fillPreset={save.prefs.cursorFill}
                        strokePreset={save.prefs.cursorStroke}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-2 font-mono text-[11px] text-slate-500 tabular-nums">
                    {rec?.tokenCollected && <span className="text-amber-600">★</span>}
                    <span>{rec ? formatTime(rec.bestTimeMs) : `目标 ${lv.parTimeSec}s`}</span>
                    {rec?.cleared && <Check className="h-3.5 w-3.5 text-emerald-600" />}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface SettingsPopoverProps {
  prefs: UserPrefs;
  onUpdatePrefs: (patch: Partial<UserPrefs>) => void;
  onClose: () => void;
}

export function SettingsPopover({
  prefs,
  onUpdatePrefs,
  onClose,
}: SettingsPopoverProps) {
  // 实验田组件实装：M3 Expressive 滑块与复选框（纯前端、零新增依赖）
  // 加载形变指示器不在这里常驻示范，只在进场初始化时由 SceneLoadingOverlay 短暂露出
  const theme = buildM3Theme('#1a73e8', 'tonal_spot', false);
  return (
    <div
      data-ui-control="true"
      className="modal-in fixed top-14 right-3 z-50 max-h-[calc(100dvh-72px)] w-[300px] overflow-y-auto rounded-[14px] border border-slate-200 bg-white p-4 shadow-[0_20px_50px_-14px_rgba(15,23,42,0.22)] sm:right-5"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-[14px] font-bold text-slate-900">设置与形态图鉴</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭设置"
          className="flex h-7 w-7 items-center justify-center rounded-[6px] text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Controls —— 实验田组件接管：原生 range 的默认圆点手柄已移除 */}
      <div className="mt-3 space-y-3 border-b border-slate-200/80 pb-3.5 text-[12px]">
        <AospExpressiveSlider
          label="触控板灵敏度"
          value={prefs.sensitivity}
          min={0.85}
          max={1.85}
          step={0.05}
          size="xs"
          compact
          unit="×"
          formatValue={(v) => `${v.toFixed(2)}×`}
          accentHex="#1a73e8"
          theme={theme}
          onChange={(v) => onUpdatePrefs({ sensitivity: v })}
        />

        {/* 鼠标指针主题：原有 5 形态矢量套 + AOSP 17 官方矢量指针主题 */}
        <div className="flex items-center justify-between">
          <span className="font-medium text-slate-700">鼠标样式</span>
          <div className="flex items-center gap-1 rounded-full bg-slate-100 p-0.5" role="group" aria-label="鼠标指针主题">
            {(['classic', 'a14'] as CursorTheme[]).map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={prefs.cursorTheme === id}
                title={
                  id === 'classic'
                    ? '原有五形态矢量光标'
                    : 'AOSP 17 官方矢量指针（android-17.0.0_r2 原生 pathData）'
                }
                onClick={() => onUpdatePrefs({ cursorTheme: id })}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  prefs.cursorTheme === id
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {id === 'classic' ? '经典' : 'AOSP 17'}
              </button>
            ))}
          </div>
        </div>

        {/* AOSP 17 官方配色与描边预设（PointerIconVectorStyleFill* / Stroke*） */}
        {prefs.cursorTheme === 'a14' && (
          <div className="space-y-2 rounded-[10px] bg-slate-50 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-slate-600">填充色</span>
              <div className="flex items-center gap-1.5" role="group" aria-label="AOSP 17 指针填充色">
                {A17_FILL_PRESETS.map((p) => {
                  const active = prefs.cursorFill === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-label={p.label}
                      aria-pressed={active}
                      title={`${p.label} (${p.swatch})`}
                      onClick={() => onUpdatePrefs({ cursorFill: p.id })}
                      className={`h-5 w-5 rounded-full transition-transform ${
                        active
                          ? 'scale-110 ring-2 ring-slate-900 ring-offset-1'
                          : 'ring-1 ring-black/15 hover:scale-105'
                      }`}
                      style={{ backgroundColor: p.swatch }}
                    />
                  );
                })}
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-slate-600">描边</span>
              <div className="flex items-center gap-1" role="group" aria-label="AOSP 17 指针描边">
                {A17_STROKE_PRESETS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={prefs.cursorStroke === s.id}
                    onClick={() => onUpdatePrefs({ cursorStroke: s.id })}
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                      prefs.cursorStroke === s.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <button
          type="button"
          role="checkbox"
          aria-checked={prefs.showGhost}
          onClick={() => onUpdatePrefs({ showGhost: !prefs.showGhost })}
          className="flex w-full cursor-pointer items-center justify-between rounded-[8px] py-0.5 text-left transition-colors hover:text-slate-950"
        >
          <span className="font-medium text-slate-700">显示最佳幽灵光标</span>
          <MdcCheckboxAvd
            state={prefs.showGhost ? 'checked' : 'unchecked'}
            size={20}
            boxColor={theme.primary}
            iconColor={theme.onPrimary}
            outlineColor={theme.onSurfaceVariant}
          />
        </button>

        <button
          type="button"
          role="checkbox"
          aria-checked={prefs.showHitbox}
          onClick={() => onUpdatePrefs({ showHitbox: !prefs.showHitbox })}
          className="flex w-full cursor-pointer items-center justify-between rounded-[8px] py-0.5 text-left transition-colors hover:text-slate-950"
        >
          <span className="font-medium text-slate-700">显示碰撞盒辅助线</span>
          <MdcCheckboxAvd
            state={prefs.showHitbox ? 'checked' : 'unchecked'}
            size={20}
            boxColor={theme.primary}
            iconColor={theme.onPrimary}
            outlineColor={theme.onSurfaceVariant}
          />
        </button>
      </div>

      {/* Form quick guide */}
      <div className="mt-3 space-y-2">
        {FORM_ORDER.map((form) => {
          const meta = CURSOR_META[form];
          return (
            <div key={form} className="flex items-center gap-2.5 text-[12px]">
              <CursorSvg
                form={form}
                size={18}
                theme={prefs.cursorTheme}
                fillPreset={prefs.cursorFill}
                strokePreset={prefs.cursorStroke}
                className="shrink-0"
              />
              <span className="shrink-0 font-semibold text-slate-800">{meta.name}</span>
              <span className="truncate text-[11px] text-slate-500">{meta.shortDesc}</span>
              <span className="ml-auto shrink-0 font-mono text-[10px] text-slate-400">
                {meta.hitW}×{meta.hitH}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
