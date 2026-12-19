import { M3LoadingIndicator, buildM3Theme } from '../drop-in';

interface SceneLoadingOverlayProps {
  /** 由 App 在「进入场景且需要初始化」时置真，资源与首帧就绪后自行置假 */
  active: boolean;
}

const overlayTheme = buildM3Theme('#1a73e8', 'tonal_spot', false);

/**
 * 进场初始化的短暂加载态。
 * 加载形变指示器只在真正等资源/首帧时露面，不常驻设置弹窗或主界面；
 * 与 M3LoadingIndicator 的 show()/hide()（LoadingIndicator.java L120/L147）语义一致。
 */
export function SceneLoadingOverlay({ active }: SceneLoadingOverlayProps) {
  if (!active) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="场景初始化中"
      className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center"
    >
      <div className="flex items-center gap-3 rounded-[28px] bg-white/90 px-5 py-3 shadow-[0_12px_40px_-12px_rgba(15,23,42,0.25)] backdrop-blur-sm">
        <M3LoadingIndicator
          theme={overlayTheme}
          running
          indicatorSize={30}
          containerSize={44}
          contained
        />
        <span className="text-[12px] font-medium text-slate-700">场景初始化中…</span>
      </div>
    </div>
  );
}
