'use client';

/**
 * Shared building blocks for the multiplayer "stage": avatars, crown, modal shell,
 * switch, and segmented picker. Everything here follows the Stage Lights system.
 */

import React, { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { XMarkIcon } from '@heroicons/react/24/outline';
import { FireIcon as FireSolid } from '@heroicons/react/24/solid';
import { clsx } from 'clsx';

/* ------------------------------------------------------------------ Avatar */

const AVATAR_HUES = ['#8B7CFF', '#FF7A1A', '#3DDC97', '#5CC8FF', '#FF8FB1', '#FFD152', '#C4B5FD', '#7DE3D0'] as const;

export function avatarColor(seed: string | undefined): string {
  const s = seed || '?';
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return AVATAR_HUES[h % AVATAR_HUES.length] as string;
}

interface AvatarProps {
  name?: string | undefined;
  seed?: string | undefined;
  size?: number;
  className?: string;
  ring?: boolean;
}

/** Initial in a tinted rounded square. Colour is deterministic per user. */
export function Avatar({ name, seed, size = 44, className, ring = true }: AvatarProps) {
  const color = avatarColor(seed || name);
  return (
    <div
      aria-hidden
      className={clsx('flex shrink-0 select-none items-center justify-center rounded-2xl font-display font-extrabold', className)}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.44,
        color,
        background: `${color}1f`,
        boxShadow: ring ? `inset 0 0 0 1.5px ${color}55` : undefined,
      }}
    >
      {name?.[0]?.toUpperCase() || '?'}
    </div>
  );
}

export function CrownIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="currentColor">
      <path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 10H5L3 8zm2.5 12h13a.5.5 0 010 1h-13a.5.5 0 010-1z" />
    </svg>
  );
}

export function FlameIcon({ className }: { className?: string }) {
  return <FireSolid className={className} aria-hidden />;
}

/* ------------------------------------------------------------------- Modal */

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: React.ReactNode;
  eyebrow?: string;
  /** Block closing while a request is in flight */
  locked?: boolean;
  size?: 'md' | 'lg' | 'xl';
  children: React.ReactNode;
  footer?: React.ReactNode;
}

const MODAL_SIZES = { md: 'max-w-md', lg: 'max-w-2xl', xl: 'max-w-4xl' } as const;

/** Blurred backdrop, spring-in panel, Esc to close, scroll lock, sticky header/footer. */
export function Modal({ open, onClose, title, subtitle, eyebrow, locked, size = 'md', children, footer }: ModalProps) {
  const reduce = useReducedMotion();
  const titleId = useId();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !locked) onClose();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, locked, onClose]);

  if (!mounted) return null;

  // Portal to <body>: an ancestor with transform/filter would otherwise become the containing block of `fixed`.
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <div
            className="absolute inset-0 bg-ink-950/80 backdrop-blur-md"
            onClick={() => !locked && onClose()}
            aria-hidden
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className={clsx(
              'relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-ink-900 shadow-lift ring-1 ring-white/10 sm:rounded-3xl',
              MODAL_SIZES[size]
            )}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 40, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
          >
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-volt-400/60 to-transparent" />
            <header className="flex items-start justify-between gap-4 border-b border-white/[0.07] px-5 py-4 sm:px-7 sm:py-5">
              <div className="min-w-0">
                {eyebrow && <p className="eyebrow mb-1.5 text-volt-400">{eyebrow}</p>}
                <h2 id={titleId} className="font-display text-2xl font-extrabold tracking-tight text-ink-50 sm:text-3xl">
                  {title}
                </h2>
                {subtitle && <p className="mt-1 text-sm text-ink-400">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={locked}
                aria-label="Close"
                className="-mr-1 -mt-1 rounded-xl p-2 text-ink-400 transition-colors hover:bg-white/5 hover:text-ink-50 disabled:opacity-40"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-7 sm:py-6">{children}</div>
            {footer && (
              <footer className="border-t border-white/[0.07] bg-ink-900/95 px-5 py-4 pb-safe backdrop-blur sm:px-7">
                {footer}
              </footer>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

/* ------------------------------------------------------------------ Switch */

interface SwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}

/** Full-row switch: label left, spring knob right. */
export function SwitchRow({ checked, onChange, label, description, disabled }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="group flex w-full items-center justify-between gap-4 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/[0.03] disabled:opacity-50"
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium text-ink-100">{label}</span>
        {description && <span className="block text-xs text-ink-500">{description}</span>}
      </span>
      <span
        className={clsx(
          'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200',
          checked ? 'bg-volt-400' : 'bg-ink-700'
        )}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 700, damping: 32 }}
          className={clsx('h-5 w-5 rounded-full shadow', checked ? 'ml-auto bg-ink-950' : 'bg-ink-300')}
        />
      </span>
    </button>
  );
}

/* --------------------------------------------------------------- Segmented */

interface SegmentedProps<T extends string | number> {
  options: { value: T; label: React.ReactNode; hint?: string }[];
  value: T;
  onChange: (v: T) => void;
  name: string; // unique layoutId scope
  columns?: number;
  disabled?: boolean;
  ariaLabel: string;
}

/** Single-select control with a sliding volt pill. */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  name,
  columns,
  disabled,
  ariaLabel,
}: SegmentedProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="grid gap-1 rounded-2xl bg-ink-950/70 p-1 ring-1 ring-white/[0.06]"
      style={{ gridTemplateColumns: `repeat(${columns ?? options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => onChange(o.value)}
            className={clsx(
              'relative rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50',
              active ? 'text-ink-950' : 'text-ink-300 hover:text-ink-50'
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${name}`}
                className="absolute inset-0 rounded-xl bg-volt-400 shadow-[0_6px_20px_-6px_rgba(214,255,58,0.6)]"
                transition={{ type: 'spring', stiffness: 500, damping: 36 }}
              />
            )}
            <span className="relative z-10 flex flex-col items-center leading-tight">
              <span>{o.label}</span>
              {o.hint && (
                <span className={clsx('text-[10px] font-normal', active ? 'text-ink-800' : 'text-ink-500')}>{o.hint}</span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------- Check chip */

interface ChipProps {
  checked: boolean;
  onChange: () => void;
  title: string;
  sub?: string | undefined;
}

/** Multi-select tile: dark by default, volt edge + check when on. */
export function CheckChip({ checked, onChange, title, sub }: ChipProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onChange}
      className={clsx(
        'group relative flex items-center gap-3 rounded-2xl px-3.5 py-3 text-left ring-1 transition-all duration-200 active:scale-[0.98]',
        checked ? 'bg-volt-400/[0.08] ring-volt-400/60' : 'bg-ink-950/60 ring-white/[0.07] hover:ring-white/20'
      )}
    >
      <span
        className={clsx(
          'flex h-5 w-5 shrink-0 items-center justify-center rounded-md ring-1 transition-colors',
          checked ? 'bg-volt-400 ring-volt-400' : 'bg-transparent ring-white/20'
        )}
      >
        <motion.svg
          viewBox="0 0 20 20"
          className="h-3.5 w-3.5 text-ink-950"
          initial={false}
          animate={{ scale: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
          transition={{ type: 'spring', stiffness: 600, damping: 25 }}
        >
          <path d="M4 10.500l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </motion.svg>
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-ink-50">{title}</span>
        {sub && <span className="block truncate text-xs text-ink-500">{sub}</span>}
      </span>
    </button>
  );
}

/* ------------------------------------------------------------ Page chrome */

/** Reduced-motion aware helper for components that gate JS effects. */
export function usePrefersReducedMotion(): boolean {
  return !!useReducedMotion();
}

/** Pass to <LoadingSpinner className=…> when it sits on a volt (primary) button. */
export const SPINNER_ON_VOLT = '!border-ink-950/25 !border-t-ink-950';
