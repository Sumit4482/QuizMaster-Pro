import { clsx } from 'clsx';

/** Ambient stage: faint grid, one drifting volt glow, vignette. Purely decorative. */
export function Backdrop({ className, intense = false }: { className?: string; intense?: boolean }) {
  return (
    <div aria-hidden className={clsx('pointer-events-none absolute inset-0 -z-10 overflow-hidden', className)}>
      <div className="bg-grid absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_0%,#000,transparent)]" />
      <div
        className={clsx(
          'absolute -top-1/3 left-1/2 h-[70vmax] w-[70vmax] -translate-x-1/2 animate-drift rounded-full blur-3xl',
          intense ? 'opacity-[0.22]' : 'opacity-[0.12]'
        )}
        style={{ background: 'radial-gradient(circle, #d6ff3a 0%, transparent 62%)' }}
      />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,#0b0b0a_100%)]" />
    </div>
  );
}
