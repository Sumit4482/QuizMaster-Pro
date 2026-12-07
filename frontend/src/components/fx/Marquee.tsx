import { clsx } from 'clsx';

interface MarqueeProps {
  items: React.ReactNode[];
  reverse?: boolean;
  className?: string;
}

/** Endless ticker. Content is duplicated once so the -50% keyframe loops seamlessly. */
export function Marquee({ items, reverse, className }: MarqueeProps) {
  const row = (aria: boolean) => (
    <div className="flex shrink-0 items-center gap-10 pr-10" aria-hidden={aria || undefined}>
      {items.map((it, i) => (
        <span key={i} className="whitespace-nowrap">{it}</span>
      ))}
    </div>
  );
  return (
    <div className={clsx('mask-fade-x overflow-hidden', className)}>
      <div className={clsx('flex w-max', reverse ? 'animate-marquee-rev' : 'animate-marquee')}>
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}
