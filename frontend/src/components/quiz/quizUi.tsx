import React from 'react';
import { clsx } from 'clsx';
import type { DifficultyLevel } from '@/types/quiz';

/** Dark-theme difficulty styles (types/quiz.ts colours are light-mode only). */
const DIFF: Record<number, { label: string; cls: string; dots: number }> = {
  1: { label: 'Easy', cls: 'text-success-400 ring-success-400/30 bg-success-400/10', dots: 1 },
  2: { label: 'Medium', cls: 'text-volt-400 ring-volt-400/30 bg-volt-400/10', dots: 2 },
  3: { label: 'Hard', cls: 'text-flame ring-flame/30 bg-flame/10', dots: 3 },
  4: { label: 'Expert', cls: 'text-error-400 ring-error-400/30 bg-error-400/10', dots: 4 },
};

export function DifficultyPill({ level, className }: { level: DifficultyLevel | number; className?: string }) {
  const d = DIFF[level] ?? DIFF[2]!;
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider ring-1 ring-inset',
        d.cls,
        className
      )}
    >
      <span className="flex gap-0.5" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={clsx('h-1.5 w-1.5 rounded-full', i < d.dots ? 'bg-current' : 'bg-current opacity-20')} />
        ))}
      </span>
      {d.label}
    </span>
  );
}

export function MetaPill({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-md bg-white/[0.05] px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-300 ring-1 ring-inset ring-white/10',
        className
      )}
    >
      {children}
    </span>
  );
}

/** Small header bar shared by the solo screens. */
export function ErrorNote({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert" className="rounded-xl border border-error-500/30 bg-error-500/10 px-4 py-3 text-sm text-error-300">
      {children}
    </div>
  );
}
