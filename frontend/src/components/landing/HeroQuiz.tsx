'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { clsx } from 'clsx';
import { CountUp } from '@/components/fx/CountUp';
import { fireCelebration, fireConfetti } from '@/components/fx/confetti';

interface DemoQuestion {
  q: string;
  options: string[];
  answer: number;
  topic: string;
}

const QUESTIONS: DemoQuestion[] = [
  { topic: 'Biology', q: 'What is the powerhouse of the cell?', options: ['Ribosome', 'Mitochondria', 'Nucleus', 'Golgi body'], answer: 1 },
  { topic: 'Chemistry', q: "Which element has the symbol 'Au'?", options: ['Silver', 'Argon', 'Gold', 'Aluminium'], answer: 2 },
  { topic: 'History', q: 'In which year did humans first land on the Moon?', options: ['1965', '1969', '1972', '1961'], answer: 1 },
  { topic: 'Geography', q: 'What is the capital of Australia?', options: ['Sydney', 'Melbourne', 'Canberra', 'Perth'], answer: 2 },
  { topic: 'Tech', q: 'Which language runs natively in every web browser?', options: ['Python', 'Rust', 'Java', 'JavaScript'], answer: 3 },
];
const SECONDS = 12;
const LETTERS = ['A', 'B', 'C', 'D'];

/** A real, playable question card: the landing page itself is the first demo of the product. */
export function HeroQuiz() {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null); // -1 = timed out
  const [left, setLeft] = useState(SECONDS);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [done, setDone] = useState(false);
  const tileRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const q = QUESTIONS[idx] as DemoQuestion;
  const locked = picked !== null;

  const choose = useCallback(
    (i: number) => {
      if (picked !== null || done) return;
      setPicked(i);
      if (i === q.answer) {
        const el = tileRefs.current[i];
        const r = el?.getBoundingClientRect();
        fireConfetti({ x: r ? r.left + r.width / 2 : undefined, y: r ? r.top + r.height / 2 : undefined, count: 46, power: 11 });
        setScore((s) => s + 100 + Math.round(left * 10) + streak * 25);
        setStreak((s) => s + 1);
        setCorrect((c) => c + 1);
      } else {
        setStreak(0);
      }
    },
    [picked, done, q.answer, left, streak]
  );

  // countdown
  useEffect(() => {
    if (locked || done) return;
    const t = setInterval(() => setLeft((l) => Math.max(0, +(l - 0.1).toFixed(1))), 100);
    return () => clearInterval(t);
  }, [locked, done, idx]);
  useEffect(() => {
    if (left <= 0 && picked === null && !done) {
      setPicked(-1);
      setStreak(0);
    }
  }, [left, picked, done]);

  // advance after reveal
  useEffect(() => {
    if (picked === null) return;
    const t = setTimeout(() => {
      if (idx === QUESTIONS.length - 1) {
        setDone(true);
      } else {
        setIdx((n) => n + 1);
        setPicked(null);
        setLeft(SECONDS);
      }
    }, 1500);
    return () => clearTimeout(t);
  }, [picked, idx]);

  useEffect(() => {
    if (done && correct >= 4) fireCelebration();
  }, [done, correct]);

  // keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return;
      const k = e.key.toLowerCase();
      const i = ['a', 'b', 'c', 'd'].indexOf(k) >= 0 ? ['a', 'b', 'c', 'd'].indexOf(k) : ['1', '2', '3', '4'].indexOf(k);
      if (i >= 0) choose(i);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [choose]);

  const restart = () => {
    setIdx(0);
    setPicked(null);
    setLeft(SECONDS);
    setScore(0);
    setStreak(0);
    setCorrect(0);
    setDone(false);
  };

  const urgent = left <= 4 && !locked;
  const R = 20;
  const C = 2 * Math.PI * R;

  return (
    <div className="relative mx-auto w-full max-w-[460px]">
      {/* glow behind card */}
      <div aria-hidden className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-volt-400/[0.07] blur-3xl" />

      <div className="relative overflow-hidden rounded-[1.75rem] bg-ink-900 p-5 shadow-lift sm:p-6">
        {/* header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping-slow rounded-full bg-volt-400" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-volt-400" />
            </span>
            <span className="eyebrow !text-volt-400">Try it · live</span>
          </div>
          <div className="flex items-center gap-4">
            <AnimatePresence>
              {streak > 1 && (
                <motion.span
                  key="streak"
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0, opacity: 0 }}
                  className="flex items-center gap-1 font-mono text-xs font-bold text-flame"
                >
                  <span className="animate-flicker inline-block">🔥</span>x{streak}
                </motion.span>
              )}
            </AnimatePresence>
            <span className="num text-sm font-semibold text-ink-50">
              <CountUp value={score} />
              <span className="ml-1 text-ink-500">pts</span>
            </span>
          </div>
        </div>

        {/* progress segments */}
        <div className="mt-4 flex gap-1.5" aria-hidden>
          {QUESTIONS.map((_, i) => (
            <span key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
              <motion.span
                className="block h-full rounded-full bg-volt-400"
                initial={false}
                animate={{ width: i < idx || (i === idx && locked) || done ? '100%' : i === idx ? '35%' : '0%' }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              />
            </span>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {!done ? (
            <motion.div
              key={idx}
              initial={{ opacity: 0, x: 36, filter: 'blur(6px)' }}
              animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, x: -36, filter: 'blur(6px)' }}
              transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className="mt-6 flex items-start justify-between gap-4">
                <div>
                  <span className="eyebrow">{q.topic} · {idx + 1}/{QUESTIONS.length}</span>
                  <h3 className="mt-2 font-display text-2xl font-bold leading-[1.1] tracking-tight text-ink-50 sm:text-[1.7rem]">{q.q}</h3>
                </div>
                {/* timer ring */}
                <div className="relative h-14 w-14 shrink-0" role="timer" aria-label={`${Math.ceil(left)} seconds left`}>
                  <svg viewBox="0 0 48 48" className="h-full w-full -rotate-90">
                    <circle cx="24" cy="24" r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="4" />
                    <circle
                      cx="24"
                      cy="24"
                      r={R}
                      fill="none"
                      stroke={urgent ? '#ff5a5f' : '#d6ff3a'}
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeDasharray={C}
                      strokeDashoffset={C * (1 - left / SECONDS)}
                      style={{ transition: 'stroke-dashoffset 0.1s linear, stroke 0.2s' }}
                    />
                  </svg>
                  <span className={clsx('num absolute inset-0 flex items-center justify-center text-sm font-bold', urgent ? 'animate-pulse text-error-400' : 'text-ink-50')}>
                    {Math.ceil(left)}
                  </span>
                </div>
              </div>

              <div className="mt-5 grid gap-2.5">
                {q.options.map((opt, i) => {
                  const isRight = locked && i === q.answer;
                  const isWrong = locked && picked === i && i !== q.answer;
                  return (
                    <motion.button
                      key={opt}
                      ref={(el) => {
                        tileRefs.current[i] = el;
                      }}
                      type="button"
                      onClick={() => choose(i)}
                      disabled={locked}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: locked && !isRight && !isWrong ? 0.4 : 1, y: 0 }}
                      transition={{ delay: 0.06 * i + 0.1, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                      whileHover={locked ? undefined : { y: -2 }}
                      whileTap={locked ? undefined : { scale: 0.985 }}
                      className={clsx(
                        'group relative flex w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-left text-[15px] font-medium transition-colors duration-200',
                        !locked && 'border-white/10 bg-ink-800/70 text-ink-100 hover:border-volt-400/60 hover:bg-ink-800',
                        isRight && 'border-success-400 bg-success-400/15 text-success-200',
                        isWrong && 'animate-shake border-error-500 bg-error-500/10 text-error-300',
                        locked && !isRight && !isWrong && 'border-white/5 bg-ink-800/40 text-ink-400'
                      )}
                    >
                      <span
                        className={clsx(
                          'keycap shrink-0 transition-colors',
                          !locked && 'group-hover:border-volt-400/50 group-hover:text-volt-300',
                          isRight && '!border-success-400 !bg-success-400 !text-ink-950',
                          isWrong && '!border-error-500 !bg-error-500 !text-ink-950'
                        )}
                      >
                        {isRight ? '✓' : isWrong ? '✕' : LETTERS[i]}
                      </span>
                      <span className="flex-1">{opt}</span>
                    </motion.button>
                  );
                })}
              </div>

              <p className="mt-4 hidden text-center font-mono text-[11px] uppercase tracking-widest text-ink-500 sm:block">
                press <span className="text-ink-300">A</span> <span className="text-ink-300">B</span> <span className="text-ink-300">C</span> <span className="text-ink-300">D</span> to answer
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="done"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="py-8 text-center"
            >
              <span className="eyebrow">Round complete</span>
              <div className="num mt-3 font-display text-7xl font-extrabold leading-none tracking-tightest text-volt-400">
                <CountUp value={score} />
              </div>
              <p className="mt-3 text-ink-300">
                {correct} of {QUESTIONS.length} correct.{' '}
                {correct === QUESTIONS.length ? 'Flawless.' : correct >= 3 ? 'Sharp.' : 'Warming up.'}
              </p>
              <button type="button" onClick={restart} className="btn-outline mt-6">
                Play again
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
