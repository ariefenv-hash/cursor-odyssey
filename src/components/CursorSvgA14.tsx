import type { CursorForm } from '../game/types';

interface A14CursorSvgProps {
  form: CursorForm;
  grabbing?: boolean;
  size?: number;
  className?: string;
}

/**
 * Android 14+ 系统鼠标指针主题（矢量简洁近似，24×24 viewBox 与经典套一致）
 * ------------------------------------------------------------------
 * 真源：aosp-mirror/platform_frameworks_base @ android-14.0.0_r1
 *   core/res/res/values/styles.xml                 <style name="Pointer"> 整套指针主题
 *   core/res/res/drawable/pointer_arrow_icon.xml   android:hotSpotX=4.5dp hotSpotY=3.5dp
 *     （Android 13.0.0_r1 同文件为 5dp/5dp，热点迁移印证箭头形状改版）
 *   core/res/res/drawable-mdpi/pointer_arrow.png      sha256 ec3e0591…  圆角无尾黑三角 + 白边 + 灰柔光
 *     （24×24 逐行像素：黑主体 bbox (4,4)–(16,18)，白边/柔光 (2,2)–(17,20)，
 *       顶点 (4.5,3.5) = hotSpot；第 2 轮据此修正初版横向楔形偏差）
 *   core/res/res/drawable-mdpi/pointer_text.png       sha256 08200080…  纯黑 I 竖线
 *   core/res/res/drawable-mdpi/pointer_hand.png       sha256 fa579d7b…  白底黑边指向手
 *   core/res/res/drawable-mdpi/pointer_nodrop.png     sha256 aeef0fee…  白手 + 红禁止圈
 *   core/res/res/drawable-mdpi/pointer_wait_0..23.png 24 帧 8 点环形 spinner
 * 媒体旁证：Android 14 Beta 3 起新指针「更圆角、更大、无尾」，与 13 的类
 *   Windows/macOS 箭头区分（Android Headlines / Android Police，2023）。
 * 本文件按位图轮廓做简洁矢量近似（非逐像素复制），保留白描边 + 右下灰柔光
 * 与热点语义；碰撞盒仍由 CURSOR_META 的 hitW/hitH 决定，两套主题玩法等价。
 */
export function CursorSvgA14({
  form,
  grabbing = false,
  size = 24,
  className = '',
}: A14CursorSvgProps) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none' as const,
    'aria-hidden': true,
    className,
  };
  // 右下浅灰柔光（位图含 (223,223,223,255) 灰层与半透明灰），统一放在主体之下
  const glow = (d: string) => (
    <path d={d} fill="#9ca3af" opacity="0.45" transform="translate(0.8 1.2)" />
  );
  // 真源位图白描边只有 1px；过粗会向内吃掉黑色主体，使三角显瘦、外轮廓发胀
  const whiteEdge = (d: string, w = 1.0) => (
    <path d={d} stroke="#ffffff" strokeWidth={w} strokeLinejoin="round" />
  );

  if (form === 'text') {
    return (
      <svg {...common}>
        {glow('M10.6 3.4h3v17.2h-3z')}
        <rect x="10.6" y="3.4" width="3" height="17.2" rx="1.3" stroke="#ffffff" strokeWidth="2.4" />
        <rect x="10.6" y="3.4" width="3" height="17.2" rx="1.3" fill="#111827" />
      </svg>
    );
  }

  if (form === 'pointer') {
    if (grabbing) {
      // 对应 pointer_grabbing：握拳白手
      const d = 'M7 11.2C7 10 8 9.1 9.2 9.1h5.6c1.2 0 2.2.9 2.2 2.1v3.1c0 3-2.2 5.2-5.2 5.2h-1.3C8 19.5 6.3 18 5.6 16.1l-.9-2.5c-.3-.9.2-1.9 1.1-2.2.4-.2.8-.2 1.2-.2z';
      return (
        <svg {...common}>
          {glow(d)}
          {whiteEdge(d)}
          <path d={d} fill="#ffffff" stroke="#1f2937" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M9.4 11.4v3M12 11.1v3.3M14.6 11.4v3" stroke="#1f2937" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
    }
    // 对应 pointer_hand：食指伸出的白底黑边指向手
    const d = 'M9.5 12V5.2C9.5 4.2 10.3 3.4 11.3 3.4C12.3 3.4 13.1 4.2 13.1 5.2V10.6C13.5 10.2 14.1 9.9 14.7 9.9C15.5 9.9 16.2 10.4 16.5 11.1C16.9 10.8 17.4 10.6 17.9 10.6C18.9 10.6 19.7 11.4 19.7 12.4V15.2C19.7 18.2 17.3 20.6 14.3 20.6H11.9C9.8 20.6 7.8 19.4 6.8 17.5L4.9 13.9C4.4 13 4.7 11.9 5.6 11.4C6.5 10.9 7.6 11.2 8.1 12.1L9.5 14.2V12Z';
    return (
      <svg {...common}>
        {glow(d)}
        {whiteEdge(d, 2.8)}
        <path d={d} fill="#ffffff" stroke="#1f2937" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    );
  }

  if (form === 'not-allowed') {
    // 对应 pointer_nodrop：白手 + 右上红色禁止圈
    const hand = 'M7.3 13.2c-.9-.6-1-1.9-.3-2.7l3.3-3.9c.6-.7 1.7-.8 2.4-.2.7.6.8 1.7.2 2.4l-1.4 1.6h4.1c1 0 1.8.8 1.8 1.8v3.3c0 2.8-2.2 5-5 5H9.6c-1.5 0-2.9-.7-3.8-1.9l-2.1-2.8c-.6-.8-.4-1.9.4-2.5.7-.5 1.7-.4 2.3.3l.9 1.1z';
    return (
      <svg {...common}>
        {glow(hand)}
        <path d={hand} fill="#ffffff" stroke="#334155" strokeWidth="1.5" strokeLinejoin="round" />
        <circle cx="17" cy="7" r="5.2" fill="#ffffff" />
        <circle cx="17" cy="7" r="4.1" fill="none" stroke="#dc2626" strokeWidth="2.3" />
        <path d="M14 10 L20 4" stroke="#dc2626" strokeWidth="2.3" strokeLinecap="round" />
      </svg>
    );
  }

  if (form === 'wait') {
    // 对应 pointer_wait_0..23 的 8 点环形 spinner（帧动画转为矢量旋转）
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9.4" fill="#334155" opacity="0.35" />
        <g className="cursor-spin">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg, i) => (
            <circle
              key={deg}
              cx="12"
              cy="3.6"
              r="1.55"
              fill="#ffffff"
              opacity={0.45 + 0.55 * (i / 7)}
              transform={`rotate(${deg} 12 12)`}
            />
          ))}
        </g>
      </svg>
    );
  }

  // default：Android 14 圆角带折角黑箭头（**不是纯三角**）
  // pointer_arrow.png 24×24 逐行黑主体右边界：
  //   y=4..13 → 6,7,9,10,11,13,14,15,16,16（上斜边，dx/dy≈1.28）
  //   y=14    → 11（一行骤缩 5，右侧白色 V 形缺口切入 = 内凹折角）
  //   y=15..18 → 9,8,7,6（下斜边/尾巴，dx/dy≈-1.25）
  // 黑主体 bbox (4,4)–(16,18)，白边/柔光 bbox (2,2)–(17,20)；
  // 左上尖点 (4.5,3.5) 恰与 hotSpotX/Y 重合。
  // 六顶点：A(4.5,3.5) → B(16.5,12.5) → C(16.5,13.5)
  //        → D(10.5,14.5)【内凹折角】→ E(6.5,18.5) → F(4,18.5)，左竖边回 A。
  // 外凸角作 r≈1 圆角；D 处保持尖折角，缺口不被填平。
  const arrow =
    'M5.6 4.3 L15.4 11.9 Q16.7 12.7 16.5 13.6 ' +
    'L10.6 14.5 L6.6 18.2 Q5.6 19.1 4.6 18.4 ' +
    'Q3.9 18 4 16.9 L4 5 Q4 3.6 5.6 4.3 Z';
  return (
    <svg {...common}>
      {glow(arrow)}
      {whiteEdge(arrow)}
      <path d={arrow} fill="#000000" />
    </svg>
  );
}
