const reducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function spawnParticles(
  container: HTMLElement | null,
  x: number,
  y: number,
  color: string,
  count = 10,
  speed = 70,
  size = 6
): void {
  if (!container || reducedMotion()) return;
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.55;
    const dist = speed * (0.45 + Math.random() * 0.7);
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist;
    const s = size * (0.65 + Math.random() * 0.6);
    const rot = Math.floor(Math.random() * 360 - 180);

    el.className = 'pointer-events-none absolute top-0 left-0 rounded-[2px]';
    el.style.width = `${s}px`;
    el.style.height = `${s}px`;
    el.style.backgroundColor = color;
    container.appendChild(el);

    const anim = el.animate(
      [
        {
          transform: `translate3d(${x - s / 2}px, ${y - s / 2}px, 0) scale(1) rotate(0deg)`,
          opacity: 1,
        },
        {
          transform: `translate3d(${x + dx - s / 2}px, ${y + dy - s / 2}px, 0) scale(0.2) rotate(${rot}deg)`,
          opacity: 0,
        },
      ],
      {
        duration: 280 + Math.random() * 200,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        fill: 'forwards',
      }
    );
    anim.onfinish = () => el.remove();
  }
}

export function spawnRipple(
  container: HTMLElement | null,
  x: number,
  y: number,
  color: string,
  maxSize = 58
): void {
  if (!container || reducedMotion()) return;
  const el = document.createElement('div');
  el.className = 'pointer-events-none absolute top-0 left-0 rounded-full border-2';
  el.style.width = `${maxSize}px`;
  el.style.height = `${maxSize}px`;
  el.style.borderColor = color;
  container.appendChild(el);

  const half = maxSize / 2;
  const anim = el.animate(
    [
      {
        transform: `translate3d(${x - half}px, ${y - half}px, 0) scale(0.25)`,
        opacity: 0.9,
      },
      {
        transform: `translate3d(${x - half}px, ${y - half}px, 0) scale(1.15)`,
        opacity: 0,
      },
    ],
    {
      duration: 300,
      easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
      fill: 'forwards',
    }
  );
  anim.onfinish = () => el.remove();
}

export function triggerShake(
  el: HTMLElement | null,
  intensity = 5,
  duration = 210
): void {
  if (!el || reducedMotion()) return;
  el.animate(
    [
      { transform: 'translate3d(0, 0, 0)' },
      { transform: `translate3d(${-intensity}px, ${intensity * 0.5}px, 0)` },
      { transform: `translate3d(${intensity}px, ${-intensity * 0.5}px, 0)` },
      { transform: `translate3d(${-intensity * 0.5}px, ${-intensity * 0.4}px, 0)` },
      { transform: `translate3d(${intensity * 0.4}px, ${intensity * 0.3}px, 0)` },
      { transform: 'translate3d(0, 0, 0)' },
    ],
    { duration, easing: 'ease-out' }
  );
}

export function spawnFloatingCallout(
  container: HTMLElement | null,
  x: number,
  y: number,
  text: string,
  color: string
): void {
  if (!container) return;
  const el = document.createElement('div');
  el.className =
    'pointer-events-none absolute top-0 left-0 whitespace-nowrap font-mono text-[11px] font-bold tracking-tight';
  el.style.color = color;
  el.textContent = text;
  container.appendChild(el);

  const anim = el.animate(
    [
      {
        transform: `translate3d(${x}px, ${y - 8}px, 0) translateX(-50%) scale(0.9)`,
        opacity: 0,
      },
      {
        transform: `translate3d(${x}px, ${y - 18}px, 0) translateX(-50%) scale(1)`,
        opacity: 1,
        offset: 0.2,
      },
      {
        transform: `translate3d(${x}px, ${y - 36}px, 0) translateX(-50%) scale(1)`,
        opacity: 0,
      },
    ],
    {
      duration: 620,
      easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
      fill: 'forwards',
    }
  );
  anim.onfinish = () => el.remove();
}
