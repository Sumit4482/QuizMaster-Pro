import Link from 'next/link';
import { clsx } from 'clsx';

/** Mark: a Q whose tail is a bolt. Reads as "quiz" and "fast". */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={clsx('h-8 w-8', className)} aria-hidden>
      <rect width="32" height="32" rx="9" fill="#d6ff3a" />
      <circle cx="15" cy="15" r="7" fill="none" stroke="#0b0b0a" strokeWidth="3.4" />
      <path d="M17 17.5 25 25.5" stroke="#0b0b0a" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M15.8 10.4 12.9 15.6h3.2l-1.3 3.4" fill="none" stroke="#0b0b0a" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ href = '/', className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={clsx('group inline-flex items-center gap-2.5', className)} aria-label="QuizMaster Pro home">
      <LogoMark className="transition-transform duration-300 ease-spring group-hover:-rotate-6 group-hover:scale-110" />
      <span className="font-display text-xl font-extrabold tracking-tighter text-ink-50">
        quizmaster
        <span className="ml-1.5 rounded-md bg-ink-800 px-1.5 py-0.5 align-middle font-mono text-[10px] font-semibold uppercase tracking-widest text-volt-400">
          pro
        </span>
      </span>
    </Link>
  );
}
