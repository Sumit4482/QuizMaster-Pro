/**
 * Dependency-free canvas confetti. Call fireConfetti() from any client handler.
 * Particles are physics-driven (gravity + drag + spin) and the canvas removes itself when done.
 */
export interface ConfettiOptions {
  /** Origin in viewport px; defaults to centre-bottom-third */
  x?: number;
  y?: number;
  count?: number;
  spread?: number; // radians
  angle?: number; // radians, 0 = right, -PI/2 = up
  power?: number;
  colors?: string[];
}

const DEFAULT_COLORS = ['#d6ff3a', '#f6f5f0', '#3ddc97', '#ff7a1a', '#8b7cff'];

export function fireConfetti(opts: ConfettiOptions = {}): void {
  if (typeof window === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  const {
    x = window.innerWidth / 2,
    y = window.innerHeight * 0.6,
    count = 90,
    spread = Math.PI / 1.6,
    angle = -Math.PI / 2,
    power = 16,
    colors = DEFAULT_COLORS,
  } = opts;

  const canvas = document.createElement('canvas');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    zIndex: '100',
  });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas.remove();
  ctx.scale(dpr, dpr);

  const parts = Array.from({ length: count }, () => {
    const a = angle + (Math.random() - 0.5) * spread;
    const v = power * (0.45 + Math.random() * 0.75);
    return {
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      w: 5 + Math.random() * 7,
      h: 3 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.4,
      color: colors[Math.floor(Math.random() * colors.length)] as string,
      round: Math.random() > 0.7,
      life: 0,
    };
  });

  let raf = 0;
  const tick = () => {
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    let alive = 0;
    for (const p of parts) {
      p.life += 1;
      p.vx *= 0.985;
      p.vy = p.vy * 0.985 + 0.42; // drag + gravity
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      const fade = Math.max(0, 1 - Math.max(0, p.life - 70) / 50);
      if (fade <= 0 || p.y > window.innerHeight + 40) continue;
      alive++;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.round) {
        ctx.beginPath();
        ctx.arc(0, 0, p.h, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      }
      ctx.restore();
    }
    if (alive > 0) raf = requestAnimationFrame(tick);
    else {
      cancelAnimationFrame(raf);
      canvas.remove();
    }
  };
  raf = requestAnimationFrame(tick);
}

/** Two cannons from the bottom corners: used for podiums and perfect scores. */
export function fireCelebration(): void {
  if (typeof window === 'undefined') return;
  const y = window.innerHeight * 0.85;
  fireConfetti({ x: window.innerWidth * 0.12, y, angle: -Math.PI / 3, count: 110, power: 22 });
  fireConfetti({ x: window.innerWidth * 0.88, y, angle: (-2 * Math.PI) / 3, count: 110, power: 22 });
  setTimeout(() => fireConfetti({ x: window.innerWidth / 2, y: window.innerHeight * 0.4, count: 80, spread: Math.PI * 2, power: 12 }), 350);
}
