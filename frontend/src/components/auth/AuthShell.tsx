'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { Backdrop, Logo } from '@/components/fx';

const CARDS = [
  { topic: 'Science', q: 'Which planet spins on its side?', a: 'Uranus', tilt: -6, x: 0, y: 0 },
  { topic: 'History', q: 'Who painted the Sistine Chapel ceiling?', a: 'Michelangelo', tilt: 4, x: 38, y: 130 },
  { topic: 'Tech', q: 'What does HTTP stand for?', a: 'HyperText Transfer Protocol', tilt: -3, x: 8, y: 260 },
];

function Showcase() {
  return (
    <div className="relative hidden overflow-hidden bg-ink-900 lg:block">
      <Backdrop intense />
      <div className="relative flex h-full flex-col justify-between p-12 xl:p-16">
        <p className="eyebrow !text-volt-400">Round in progress</p>

        <div className="relative mx-auto h-[400px] w-full max-w-sm">
          {CARDS.map((c, i) => (
            <motion.div
              key={c.q}
              initial={{ opacity: 0, y: 50, rotate: c.tilt * 2 }}
              animate={{ opacity: 1, y: 0, rotate: c.tilt }}
              transition={{ delay: 0.3 + i * 0.18, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
              className="absolute left-0 right-0 animate-float rounded-2xl bg-ink-800 p-5 shadow-lift"
              style={{ top: c.y, marginLeft: c.x, animationDelay: `${i * 1.2}s` }}
            >
              <span className="eyebrow">{c.topic}</span>
              <p className="mt-2 font-display text-lg font-bold leading-tight text-ink-50">{c.q}</p>
              <p className="mt-3 inline-flex items-center gap-2 rounded-lg bg-success-400/15 px-2.5 py-1 text-sm font-semibold text-success-300">
                <span aria-hidden>✓</span> {c.a}
              </p>
            </motion.div>
          ))}
        </div>

        <div>
          <p className="display text-5xl text-ink-50 xl:text-6xl">
            Every streak <span className="gradient-text">starts</span> with one answer.
          </p>
        </div>
      </div>
    </div>
  );
}

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}

export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="relative flex flex-col px-5 py-6 sm:px-10 lg:px-16">
        <div className="flex items-center justify-between">
          <Logo />
          <Link href="/" className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-500 transition-colors hover:text-ink-200">
            ← Home
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-12">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          >
            <h1 className="display text-5xl text-ink-50 sm:text-6xl">{title}</h1>
            <p className="mt-4 text-ink-400">{subtitle}</p>
          </motion.div>
          <motion.div
            className="mt-9"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          >
            {children}
          </motion.div>
          <motion.p
            className="mt-8 text-center text-sm text-ink-400"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
          >
            {footer}
          </motion.p>
        </div>
      </div>
      <Showcase />
    </div>
  );
}

export function FormAlert({ message }: { message: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, height: 0, y: -6 }}
      animate={{ opacity: 1, height: 'auto', y: 0 }}
      role="alert"
      className="overflow-hidden"
    >
      <div className="flex items-start gap-2.5 rounded-xl border border-error-500/30 bg-error-500/10 px-4 py-3 text-sm font-medium text-error-300">
        <span aria-hidden className="mt-px">⚠</span>
        <span>{message}</span>
      </div>
    </motion.div>
  );
}

export function EyeToggle({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="pointer-events-auto -mr-1 rounded-md p-1 text-ink-500 transition-colors hover:text-ink-100"
      aria-label={shown ? 'Hide password' : 'Show password'}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {shown ? (
          <>
            <path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.1A9.8 9.8 0 0112 5c5 0 8.5 4.5 9.5 7a12 12 0 01-2.5 3.5M6.2 6.2A12 12 0 002.5 12c1 2.5 4.500 7 9.500 7a9.700 9.700 0 004.200-.900" />
          </>
        ) : (
          <>
            <path d="M2.500 12C3.500 9.500 7 5 12 5s8.500 4.500 9.500 7c-1 2.500-4.500 7-9.500 7s-8.500-4.500-9.500-7z" />
            <circle cx="12" cy="12" r="3" />
          </>
        )}
      </svg>
    </button>
  );
}
