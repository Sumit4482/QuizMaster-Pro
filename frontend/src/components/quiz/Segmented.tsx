'use client';

import React, { useId } from 'react';
import { motion } from 'framer-motion';
import { clsx } from 'clsx';

interface SegmentedOption<T extends string | number> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string | number> {
  label: string;
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

/** Radio-group segmented control with a spring-animated sliding pill. */
export function Segmented<T extends string | number>({ label, options, value, onChange, className }: SegmentedProps<T>) {
  const id = useId();
  return (
    <div className={className}>
      <div className="eyebrow mb-2.5" id={`${id}-label`}>{label}</div>
      <div
        role="radiogroup"
        aria-labelledby={`${id}-label`}
        className="relative flex rounded-xl bg-ink-950 p-1 ring-1 ring-white/[0.07]"
      >
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={String(opt.value)}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(opt.value)}
              className={clsx(
                'relative z-10 flex-1 rounded-lg px-2 py-2 font-mono text-xs font-semibold uppercase tracking-wider transition-colors duration-200 focus-visible:ring-offset-0',
                active ? 'text-ink-950' : 'text-ink-400 hover:text-ink-100'
              )}
            >
              {active && (
                <motion.span
                  layoutId={`${id}-pill`}
                  className="absolute inset-0 -z-10 rounded-lg bg-volt-400 shadow-[0_0_24px_-4px_rgba(214,255,58,0.6)]"
                  transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                />
              )}
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
