import type {
  CursorFillPreset,
  CursorForm,
  CursorStrokePreset,
  CursorTheme,
} from '../game/types';
import { CursorSvgA14 } from './CursorSvgA14';

interface CursorSvgProps {
  form: CursorForm;
  grabbing?: boolean;
  size?: number;
  className?: string;
  /** 鼠标主题；默认 classic（原有 5 形态矢量套） */
  theme?: CursorTheme;
  /** AOSP 17 填充配色（仅在 theme='a14' 时生效） */
  fillPreset?: CursorFillPreset;
  /** AOSP 17 描边风格（仅在 theme='a14' 时生效） */
  strokePreset?: CursorStrokePreset;
}

/**
 * Crisp OS-grade inline SVG icons for every cursor form.
 * Visual silhouettes are centered so gameplay hitboxes align naturally.
 */
export function CursorSvg({
  form,
  grabbing = false,
  size = 24,
  className = '',
  theme = 'classic',
  fillPreset = 'black',
  strokePreset = 'white',
}: CursorSvgProps) {
  if (theme === 'a14') {
    return (
      <CursorSvgA14
        form={form}
        grabbing={grabbing}
        size={size}
        className={className}
        fillPreset={fillPreset}
        strokePreset={strokePreset}
      />
    );
  }
  if (form === 'text') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        {/* Crisp halo for legibility over dark walls and grids */}
        <path
          d="M8 3.5H16M8 20.5H16M12 3.5V20.5"
          stroke="#ffffff"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M8.5 3.5H15.5M8.5 20.5H15.5M12 3.5V20.5"
          stroke="#1d4ed8"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="12" cy="12" r="1.4" fill="#60a5fa" />
      </svg>
    );
  }
  if (form === 'pointer') {
    if (grabbing) {
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M7 10.5C7 9.4 7.8 8.6 8.8 8.6C9.4 8.6 9.9 8.9 10.2 9.3C10.5 8.6 11.1 8.1 11.9 8.1C12.7 8.1 13.3 8.6 13.6 9.2C13.9 8.8 14.4 8.5 15 8.5C16 8.5 16.8 9.3 16.8 10.3V10.8C17.1 10.6 17.5 10.5 17.9 10.5C18.8 10.5 19.5 11.2 19.5 12.1V14.8C19.5 17.9 17 20.4 13.9 20.4H11.5C9.4 20.4 7.5 19.2 6.5 17.3L5.1 14.5C4.6 13.6 4.9 12.5 5.8 12C6.2 11.8 6.6 11.8 7 11.9V10.5Z"
            fill="#f59e0b"
            stroke="#ffffff"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path
            d="M7 10.5C7 9.4 7.8 8.6 8.8 8.6C9.4 8.6 9.9 8.9 10.2 9.3C10.5 8.6 11.1 8.1 11.9 8.1C12.7 8.1 13.3 8.6 13.6 9.2C13.9 8.8 14.4 8.5 15 8.5C16 8.5 16.8 9.3 16.8 10.3V10.8C17.1 10.6 17.5 10.5 17.9 10.5C18.8 10.5 19.5 11.2 19.5 12.1V14.8C19.5 17.9 17 20.4 13.9 20.4H11.5C9.4 20.4 7.5 19.2 6.5 17.3L5.1 14.5C4.6 13.6 4.9 12.5 5.8 12C6.2 11.8 6.6 11.8 7 11.9V10.5Z"
            fill="#fef3c7"
            stroke="#92400e"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M10.2 9.8V12.8M13.5 9.6V12.8M16.6 10.8V13.2"
            stroke="#92400e"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      );
    }
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <path
          d="M9.5 12V5.2C9.5 4.2 10.3 3.4 11.3 3.4C12.3 3.4 13.1 4.2 13.1 5.2V10.6C13.5 10.2 14.1 9.9 14.7 9.9C15.5 9.9 16.2 10.4 16.5 11.1C16.9 10.8 17.4 10.6 17.9 10.6C18.9 10.6 19.7 11.4 19.7 12.4V15.2C19.7 18.2 17.3 20.6 14.3 20.6H11.9C9.8 20.6 7.8 19.4 6.8 17.5L4.9 13.9C4.4 13 4.7 11.9 5.6 11.4C6.5 10.9 7.6 11.2 8.1 12.1L9.5 14.2V12Z"
          fill="#ffffff"
          stroke="#ffffff"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <path
          d="M9.5 12V5.2C9.5 4.2 10.3 3.4 11.3 3.4C12.3 3.4 13.1 4.2 13.1 5.2V10.6C13.5 10.2 14.1 9.9 14.7 9.9C15.5 9.9 16.2 10.4 16.5 11.1C16.9 10.8 17.4 10.6 17.9 10.6C18.9 10.6 19.7 11.4 19.7 12.4V15.2C19.7 18.2 17.3 20.6 14.3 20.6H11.9C9.8 20.6 7.8 19.4 6.8 17.5L4.9 13.9C4.4 13 4.7 11.9 5.6 11.4C6.5 10.9 7.6 11.2 8.1 12.1L9.5 14.2V12Z"
          fill="#ffffff"
          stroke="#b45309"
          strokeWidth="1.65"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (form === 'not-allowed') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <circle cx="12" cy="12" r="9.6" fill="#ffffff" />
        <circle
          cx="12"
          cy="12"
          r="8"
          fill="#f5f3ff"
          stroke="#6d28d9"
          strokeWidth="2.4"
        />
        <line
          x1="6.6"
          y1="6.6"
          x2="17.4"
          y2="17.4"
          stroke="#6d28d9"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (form === 'wait') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <circle cx="12" cy="12" r="9.8" fill="#ffffff" />
        <circle
          cx="12"
          cy="12"
          r="8"
          stroke="#ccfbf1"
          strokeWidth="2.4"
        />
        <g className="cursor-spin">
          <path
            d="M12 4A8 8 0 0 1 20 12"
            stroke="#0d9488"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M12 20A8 8 0 0 1 4 12"
            stroke="#0f766e"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </g>
        <circle cx="12" cy="12" r="2.2" fill="#0d9488" />
      </svg>
    );
  }
  // default arrow
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M5.5 3.5L18.5 13.1L12.6 14.1L15.1 19.6L12.4 20.8L9.9 15.2L5.5 18.8V3.5Z"
        fill="#0f172a"
        stroke="#ffffff"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path
        d="M5.5 3.5L18.5 13.1L12.6 14.1L15.1 19.6L12.4 20.8L9.9 15.2L5.5 18.8V3.5Z"
        fill="#0f172a"
        stroke="#ffffff"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
