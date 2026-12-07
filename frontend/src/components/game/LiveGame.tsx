'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { clsx } from 'clsx';
import { useGame } from '@/hooks/useGame';
import { useGameStore } from '@/stores/gameStore';
import { Button } from '@/components/ui/Button';
import { GameQuestion, QuestionResult, GamePlayer } from '@/types/game';
import { Avatar, FlameIcon } from './stage';
import { CountUp, fireConfetti } from '@/components/fx';
import {
  CheckIcon,
  ChevronUpIcon,
  ClockIcon,
  TrophyIcon,
  UserGroupIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';

interface LiveGameProps {
  roomId: string;
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** Render any correct-answer shape as readable text. */
function formatAnswer(v: any): string {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'boolean') return v ? 'True' : 'False';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (Array.isArray(v)) return v.map(formatAnswer).join(', ');
  if (typeof v === 'object' && 'value' in v) return formatAnswer((v as any).value);
  return JSON.stringify(v);
}

/* ------------------------------------------------------------------ HUD */

function ProgressSegments({ index, total }: { index: number; total: number }) {
  if (total <= 0) return null;
  if (total > 24) {
    return (
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
        <motion.div
          className="h-full rounded-full bg-volt-400"
          animate={{ width: `${((index + 1) / total) * 100}%` }}
          transition={{ type: 'spring', stiffness: 120, damping: 20 }}
        />
      </div>
    );
  }
  return (
    <div className="flex gap-1" aria-hidden>
      {Array.from({ length: total }).map((_, i) => (
        <span key={i} className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
          <motion.span
            className="absolute inset-0 rounded-full bg-volt-400"
            initial={false}
            animate={{ scaleX: i < index ? 1 : i === index ? 0.5 : 0, opacity: i === index ? 0.7 : 1 }}
            style={{ originX: 0 }}
            transition={{ type: 'spring', stiffness: 200, damping: 24 }}
          />
        </span>
      ))}
    </div>
  );
}

function QuestionTimer({ timeRemaining, totalTime }: { timeRemaining: number; totalTime: number }) {
  const percentage = totalTime > 0 ? Math.max(0, Math.min(100, (timeRemaining / totalTime) * 100)) : 0;
  const seconds = Math.ceil(Math.max(0, timeRemaining) / 1000);
  const urgent = seconds <= 5 && seconds > 0;
  const low = percentage <= 30;

  return (
    <div className="flex items-center gap-4">
      <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-white/[0.07]" role="timer" aria-label={`${seconds} seconds remaining`}>
        <div
          className={clsx(
            'absolute inset-y-0 left-0 rounded-full transition-[width,background-color] duration-200 ease-linear',
            low ? 'bg-error-500 shadow-[0_0_16px_rgba(255,90,95,0.6)]' : 'bg-volt-400 shadow-[0_0_16px_rgba(214,255,58,0.45)]',
            urgent && 'animate-pulse'
          )}
          style={{ width: `${percentage}%` }}
        />
        {/* tick marks */}
        <div aria-hidden className="absolute inset-0 flex justify-between px-[10%]">
          {[1, 2, 3, 4].map((i) => (
            <span key={i} className="w-px bg-ink-950/60" />
          ))}
        </div>
      </div>
      <div className={clsx('flex w-16 items-center justify-end gap-1.5', low ? 'text-error-400' : 'text-ink-50')}>
        <ClockIcon className="h-4 w-4 opacity-60" />
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={seconds}
            initial={{ y: -10, opacity: 0, scale: urgent ? 1.4 : 1 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 10, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="num text-3xl font-bold leading-none"
            aria-hidden
          >
            {seconds}
          </motion.span>
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- Question */

function AnsweredMeter({ answered, total }: { answered: number; total: number }) {
  const cap = Math.max(total, 1);
  return (
    <div className="flex items-center gap-3" aria-live="polite">
      <div className="flex gap-1">
        {Array.from({ length: Math.min(cap, 12) }).map((_, i) => (
          <motion.span
            key={i}
            initial={false}
            animate={{ scale: i < answered ? 1 : 0.7, backgroundColor: i < answered ? '#d6ff3a' : 'rgba(255,255,255,0.12)' }}
            transition={{ type: 'spring', stiffness: 500, damping: 20 }}
            className="h-2 w-2 rounded-full"
          />
        ))}
      </div>
      <span className="num text-xs text-ink-400">
        {answered} of {total} answered
      </span>
    </div>
  );
}

function OptionTile({
  index,
  label,
  selected,
  locked,
  disabled,
  onClick,
}: {
  index: number;
  label: React.ReactNode;
  selected: boolean;
  locked: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <motion.button
      type="button"
      layout
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: disabled && !selected ? 0.45 : 1, y: selected && !locked ? -3 : 0 }}
      transition={{ type: 'spring', stiffness: 380, damping: 26, delay: index * 0.05 }}
      whileTap={disabled ? undefined : { scale: 0.975 }}
      whileHover={disabled ? undefined : { y: -3 }}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      className={clsx(
        'group relative flex w-full items-center gap-4 overflow-hidden rounded-2xl p-4 text-left ring-1 transition-colors duration-200 sm:p-5',
        locked && selected
          ? 'bg-volt-400 text-ink-950 ring-volt-400 shadow-[0_0_0_4px_rgba(214,255,58,0.15)]'
          : selected
            ? 'bg-volt-400/[0.1] text-ink-50 ring-volt-400/70 shadow-[0_10px_40px_-14px_rgba(214,255,58,0.5)]'
            : 'bg-ink-900 text-ink-50 ring-white/[0.08] hover:ring-white/25',
        disabled && 'cursor-not-allowed'
      )}
    >
      <span
        className={clsx(
          'keycap !h-10 !min-w-[2.5rem] !text-sm',
          locked && selected && '!border-ink-950/20 !bg-ink-950 !text-volt-400',
          selected && !locked && '!border-volt-400/60 !bg-volt-400 !text-ink-950'
        )}
      >
        {LETTERS[index] ?? index + 1}
      </span>
      <span className="min-w-0 flex-1 text-base font-semibold leading-snug sm:text-lg">{label}</span>
      <AnimatePresence>
        {locked && selected && (
          <motion.span
            initial={{ scale: 0, rotate: -30 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 600, damping: 16 }}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-ink-950 text-volt-400"
          >
            <CheckIcon className="h-4 w-4 stroke-[3]" />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

function QuestionDisplay({
  question,
  onAnswerSelect,
  onSubmit,
  selectedAnswer,
  hasAnswered,
  timeRemaining,
}: {
  question: GameQuestion;
  onAnswerSelect: (answer: any) => void;
  onSubmit: () => void;
  selectedAnswer: any;
  hasAnswered: boolean;
  timeRemaining: number;
}) {
  const canAnswer = timeRemaining > 0 && !hasAnswered;

  const mcOptions: any[] | null =
    question.questionType === 'MULTIPLE_CHOICE' && question.options?.options ? question.options.options : null;

  // Keyboard: A-D / 1-4 select, T/F for true-false, Enter locks in
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA');
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'Enter') {
        if (selectedAnswer !== null && selectedAnswer !== undefined && selectedAnswer !== '' && canAnswer) {
          e.preventDefault();
          onSubmit();
        }
        return;
      }
      if (typing || !canAnswer) return;

      const k = e.key.toLowerCase();
      if (mcOptions) {
        const idx = LETTERS.findIndex((l) => l.toLowerCase() === k);
        const num = /^[1-9]$/.test(k) ? parseInt(k, 10) - 1 : -1;
        const i = idx >= 0 ? idx : num;
        const opt = i >= 0 ? mcOptions[i] : undefined;
        if (opt !== undefined) onAnswerSelect(opt.value || opt);
      } else if (question.questionType === 'TRUE_FALSE') {
        if (k === 't' || k === 'a' || k === '1') onAnswerSelect(true);
        if (k === 'f' || k === 'b' || k === '2') onAnswerSelect(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mcOptions, question.questionType, canAnswer, selectedAnswer, onAnswerSelect, onSubmit]);

  const renderOptions = () => {
    if (mcOptions) {
      return (
        <div className="grid gap-3 md:grid-cols-2">
          {mcOptions.map((option: any, index: number) => {
            const isSelected = selectedAnswer === option.value || selectedAnswer === option;
            return (
              <OptionTile
                key={index}
                index={index}
                label={option.label || option.text || option}
                selected={isSelected}
                locked={hasAnswered}
                disabled={!canAnswer}
                onClick={() => canAnswer && onAnswerSelect(option.value || option)}
              />
            );
          })}
        </div>
      );
    }

    if (question.questionType === 'TRUE_FALSE') {
      return (
        <div className="grid grid-cols-2 gap-3">
          {[
            { value: true, label: 'True', key: 'T' },
            { value: false, label: 'False', key: 'F' },
          ].map((option, i) => {
            const isSelected = selectedAnswer === option.value;
            return (
              <OptionTile
                key={option.label}
                index={i}
                label={<span className="font-display text-2xl font-extrabold">{option.label}</span>}
                selected={isSelected}
                locked={hasAnswered}
                disabled={!canAnswer}
                onClick={() => canAnswer && onAnswerSelect(option.value)}
              />
            );
          })}
        </div>
      );
    }

    if (question.questionType === 'TEXT_INPUT') {
      return (
        <input
          type="text"
          autoFocus
          value={selectedAnswer || ''}
          onChange={(e) => canAnswer && onAnswerSelect(e.target.value)}
          disabled={!canAnswer}
          placeholder="Type your answer…"
          aria-label="Your answer"
          className="w-full rounded-2xl border-0 bg-ink-900 px-5 py-5 font-display text-2xl font-bold text-ink-50 placeholder-ink-600 ring-1 ring-white/10 transition focus:outline-none focus:ring-2 focus:ring-volt-400 disabled:opacity-50"
        />
      );
    }

    return null;
  };

  return (
    <motion.section
      key={question.id}
      initial={{ opacity: 0, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -40 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      aria-label="Question"
    >
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <span className="rounded-lg bg-volt-400 px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-widest text-ink-950">
          Q{question.questionIndex + 1}
        </span>
        <span className="rounded-lg bg-white/[0.06] px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-widest text-ink-300">
          {question.points} pts
        </span>
        {question.categories && question.categories.length > 0 && (
          <span className="rounded-lg bg-white/[0.06] px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-widest text-ink-300">
            {question.categories[0]?.name}
          </span>
        )}
        <span className="ml-auto hidden items-center gap-1.5 text-ink-400 sm:flex">
          <UserGroupIcon className="h-4 w-4" />
          <AnsweredMeter answered={question.answeredCount} total={question.totalPlayers} />
        </span>
      </div>

      <h2 className="mb-8 font-display text-3xl font-extrabold leading-[1.1] tracking-tight text-ink-50 text-balance sm:mb-10 sm:text-5xl">
        {question.questionText}
      </h2>

      {renderOptions()}

      <div className="mt-6 sm:hidden">
        <AnsweredMeter answered={question.answeredCount} total={question.totalPlayers} />
      </div>

      <div className="mt-6 min-h-[3.5rem]" aria-live="polite">
        <AnimatePresence mode="wait">
          {hasAnswered && (
            <motion.p
              key="locked"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-volt-400"
            >
              <span className="h-2 w-2 animate-pulse rounded-full bg-volt-400" />
              Locked in. Waiting for the others…
            </motion.p>
          )}
          {!hasAnswered && timeRemaining <= 0 && (
            <motion.p
              key="up"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-error-400"
            >
              <XMarkIcon className="h-4 w-4" /> Time&apos;s up
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </motion.section>
  );
}

/* -------------------------------------------------------------- Reveal */

function QuestionResults({ result, currentPlayer }: { result: QuestionResult; currentPlayer: GamePlayer | null }) {
  const myResult = result.playerResults.find((pr) => pr.userId === currentPlayer?.userId);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (myResult?.isCorrect) {
      fireConfetti({ y: window.innerHeight * 0.35, count: 60, power: 13, colors: ['#d6ff3a', '#3ddc97', '#f6f5f0'] });
    }
    // fire once per revealed question
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result.questionId]);

  const tone = !myResult ? 'idle' : myResult.isCorrect ? 'right' : 'wrong';
  const sorted = [...result.playerResults].sort((a, b) => {
    if (a.isCorrect !== b.isCorrect) return a.isCorrect ? -1 : 1;
    return a.timeTaken - b.timeTaken;
  });

  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      aria-label="Question results"
      aria-live="polite"
    >
      {/* Verdict */}
      <motion.div
        initial={reduce ? false : { scale: 0.85, opacity: 0 }}
        animate={
          tone === 'wrong' && !reduce
            ? { scale: 1, opacity: 1, x: [0, -10, 10, -8, 8, -4, 4, 0] }
            : { scale: 1, opacity: 1 }
        }
        transition={{ type: 'spring', stiffness: 300, damping: 18 }}
        className={clsx(
          'relative overflow-hidden rounded-3xl p-6 ring-1 sm:p-8',
          tone === 'right' && 'bg-success-400/10 ring-success-400/40',
          tone === 'wrong' && 'bg-error-500/10 ring-error-500/40',
          tone === 'idle' && 'bg-ink-900 ring-white/10'
        )}
      >
        {tone === 'right' && (
          <motion.div
            aria-hidden
            initial={{ opacity: 0.9 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.9 }}
            className="absolute inset-0 bg-success-400/30"
          />
        )}
        <div className="relative flex flex-wrap items-center gap-5">
          <motion.span
            initial={{ scale: 0, rotate: -45 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 14, delay: 0.1 }}
            className={clsx(
              'flex h-16 w-16 items-center justify-center rounded-2xl',
              tone === 'right' ? 'bg-success-400 text-ink-950' : tone === 'wrong' ? 'bg-error-500 text-ink-950' : 'bg-ink-700 text-ink-300'
            )}
          >
            {tone === 'right' ? <CheckIcon className="h-9 w-9 stroke-[3]" /> : tone === 'wrong' ? <XMarkIcon className="h-9 w-9 stroke-[3]" /> : <ClockIcon className="h-8 w-8" />}
          </motion.span>
          <div>
            <p className="eyebrow">{tone === 'right' ? 'Nailed it' : tone === 'wrong' ? 'Not quite' : 'No answer'}</p>
            <h2 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
              {tone === 'right' ? 'Correct!' : tone === 'wrong' ? 'Incorrect' : "Time's up"}
            </h2>
          </div>
          {myResult && (
            <div className="ml-auto text-right">
              <p className={clsx('num text-4xl font-bold sm:text-5xl', myResult.isCorrect ? 'text-success-400' : 'text-ink-400')}>
                +<CountUp value={myResult.pointsEarned} duration={0.8} />
              </p>
              <p className="num text-xs text-ink-400">{(myResult.timeTaken / 1000).toFixed(1)}s</p>
            </div>
          )}
        </div>
      </motion.div>

      {/* Correct answer */}
      <div className="mt-4 rounded-3xl bg-ink-900 p-6 ring-1 ring-white/[0.07]">
        <p className="eyebrow mb-2 text-success-400">Correct answer</p>
        <p className="font-display text-2xl font-bold text-ink-50 sm:text-3xl">{formatAnswer(result.correctAnswer)}</p>
        {result.explanation && (
          <p className="mt-4 border-t border-white/[0.07] pt-4 text-sm leading-relaxed text-ink-300">{result.explanation}</p>
        )}
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {/* Breakdown */}
        {Object.keys(result.answerBreakdown).length > 0 && (
          <div className="rounded-3xl bg-ink-900 p-6 ring-1 ring-white/[0.07]">
            <p className="eyebrow mb-4">How the room answered</p>
            <ul className="space-y-3">
              {Object.entries(result.answerBreakdown).map(([answer, data], i) => (
                <li key={answer}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                    <span className={clsx('truncate font-medium', data.isCorrect ? 'text-success-300' : 'text-ink-200')}>{answer}</span>
                    <span className="num text-xs text-ink-400">{data.percentage.toFixed(0)}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                    <motion.div
                      className={clsx('h-full rounded-full', data.isCorrect ? 'bg-success-400' : 'bg-ink-500')}
                      initial={{ width: 0 }}
                      animate={{ width: `${data.percentage}%` }}
                      transition={{ duration: 0.8, delay: 0.15 + i * 0.08, ease: [0.16, 1, 0.3, 1] }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Fastest */}
        {sorted.length > 0 && (
          <div className="rounded-3xl bg-ink-900 p-6 ring-1 ring-white/[0.07]">
            <p className="eyebrow mb-4">Fastest on this one</p>
            <ul className="space-y-1.5">
              {sorted.slice(0, 5).map((p, i) => {
                const me = p.userId === currentPlayer?.userId;
                return (
                  <motion.li
                    key={p.userId}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.2 + i * 0.07 }}
                    className={clsx('flex items-center gap-3 rounded-xl px-2.5 py-2', me && 'bg-white/[0.05]')}
                  >
                    <span className="num w-4 text-xs text-ink-500">{i + 1}</span>
                    <Avatar name={p.username} seed={p.userId} size={28} ring={false} />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink-100">
                      {p.username}
                      {me && <span className="ml-1.5 font-mono text-[10px] uppercase tracking-widest text-ink-500">you</span>}
                    </span>
                    {p.isCorrect ? <CheckIcon className="h-4 w-4 text-success-400" /> : <XMarkIcon className="h-4 w-4 text-error-400" />}
                    <span className="num w-14 text-right text-xs text-ink-400">+{p.pointsEarned}</span>
                  </motion.li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </motion.section>
  );
}

/* --------------------------------------------------------- Leaderboard */

type BoardEntry = {
  userId: string;
  username: string;
  score: number;
  rank: number;
  streak: number;
  correctAnswers: number;
  questionsAnswered: number;
};

function useBoardEntries(leaderboard: any[], players: GamePlayer[]): BoardEntry[] {
  return useMemo(() => {
    const rows: any[] =
      leaderboard.length > 0
        ? leaderboard.map((entry) => {
            const player = players.find((p) => p.userId === entry.userId);
            return {
              ...entry,
              username: entry.username || player?.username || 'Unknown',
              correctAnswers: entry.correctAnswers ?? player?.correctAnswers ?? 0,
              questionsAnswered: entry.questionsAnswered ?? player?.questionsAnswered ?? 0,
            };
          })
        : [...players].sort((a, b) => (b.score !== a.score ? b.score - a.score : a.averageTime - b.averageTime));
    return rows.map((r, i) => ({
      userId: r.userId,
      username: r.username,
      score: r.score || 0,
      rank: i + 1,
      streak: r.currentStreak || r.streak || 0,
      correctAnswers: r.correctAnswers || 0,
      questionsAnswered: r.questionsAnswered || 0,
    }));
  }, [leaderboard, players]);
}

function Leaderboard({ entries, meId, className }: { entries: BoardEntry[]; meId?: string | undefined; className?: string }) {
  // Remember last known ranks so we can flash ▲/▼ when positions change
  const prev = useRef<Record<string, number>>({});
  const [deltas, setDeltas] = useState<Record<string, number>>({});
  const signature = entries.map((e) => `${e.userId}:${e.rank}`).join('|');

  useEffect(() => {
    const next: Record<string, number> = {};
    let changed = false;
    for (const e of entries) {
      const before = prev.current[e.userId];
      if (before !== undefined && before !== e.rank) {
        next[e.userId] = before - e.rank; // positive = moved up
        changed = true;
      }
      prev.current[e.userId] = e.rank;
    }
    if (changed) {
      setDeltas(next);
      const t = setTimeout(() => setDeltas({}), 2600);
      return () => clearTimeout(t);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  return (
    <ol className={clsx('space-y-1.5', className)}>
      {entries.map((entry) => {
        const me = entry.userId === meId;
        const d = deltas[entry.userId] ?? 0;
        return (
          <motion.li
            key={entry.userId}
            layout
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className={clsx(
              'flex items-center gap-3 rounded-xl px-2.5 py-2 ring-1',
              me ? 'bg-volt-400/[0.08] ring-volt-400/30' : 'bg-white/[0.03] ring-transparent'
            )}
          >
            <span
              className={clsx(
                'num flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold',
                entry.rank === 1 ? 'bg-warning-300 text-ink-950' : entry.rank === 2 ? 'bg-ink-300 text-ink-950' : entry.rank === 3 ? 'bg-flame text-ink-950' : 'bg-white/[0.07] text-ink-400'
              )}
            >
              {entry.rank}
            </span>
            <Avatar name={entry.username} seed={entry.userId} size={30} ring={false} />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-ink-50">
                <span className="truncate">{entry.username}</span>
                {entry.streak > 1 && (
                  <span className="inline-flex shrink-0 items-center text-flame">
                    <FlameIcon className="h-3.5 w-3.5 animate-flicker" />
                    <span className="num text-[11px] font-bold">{entry.streak}</span>
                  </span>
                )}
              </p>
              <p className="num text-[10px] uppercase tracking-wider text-ink-500">
                {entry.correctAnswers}/{entry.questionsAnswered} correct
              </p>
            </div>
            <AnimatePresence>
              {d !== 0 && (
                <motion.span
                  initial={{ opacity: 0, y: d > 0 ? 6 : -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className={clsx('num text-[11px] font-bold', d > 0 ? 'text-success-400' : 'text-error-400')}
                >
                  {d > 0 ? '▲' : '▼'}
                  {Math.abs(d)}
                </motion.span>
              )}
            </AnimatePresence>
            <CountUp value={entry.score} duration={0.8} className="num text-sm font-bold text-ink-50" />
          </motion.li>
        );
      })}
    </ol>
  );
}

/* ----------------------------------------------------------------- Main */

export function LiveGame({ roomId }: LiveGameProps) {
  const { submitAnswer } = useGame();
  const {
    currentQuestion,
    timeRemaining,
    hasAnswered,
    selectedAnswer,
    showQuestionResults,
    questionResult,
    currentGame,
    currentPlayer,
    gameStatus,
    leaderboard,
  } = useGameStore();

  const questionStartTimeRef = useRef<number>(0);
  const prevQuestionIdRef = useRef<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  const entries = useBoardEntries(leaderboard, currentGame?.players || []);
  const me = entries.find((e) => e.userId === currentPlayer?.userId);
  const myStreak = me?.streak ?? currentPlayer?.currentStreak ?? 0;

  const handleAnswerSelect = (answer: any) => {
    // Allow answer changes until submission
    if (hasAnswered) {
      toast.error('Answer already submitted. Wait for the next question.');
      return;
    }
    useGameStore.setState({ selectedAnswer: answer });
  };

  const handleSubmitAnswer = async () => {
    if (!currentQuestion || selectedAnswer === null || selectedAnswer === undefined || hasAnswered || isSubmitting) return;

    const timeTaken = Date.now() - questionStartTimeRef.current;

    setIsSubmitting(true);
    try {
      // Immediately lock so the UI can't be changed mid-flight
      useGameStore.setState({ hasAnswered: true });
      await submitAnswer(currentQuestion.id, currentQuestion.questionIndex, selectedAnswer, timeTaken);
    } catch (error) {
      console.error('Failed to submit answer:', error);
      toast.error('Failed to submit answer');
      useGameStore.setState({ hasAnswered: false });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Auto-submit answer when time runs out
  useEffect(() => {
    if (timeRemaining <= 0 && selectedAnswer !== null && selectedAnswer !== undefined && !hasAnswered) {
      handleSubmitAnswer();
    }
  }, [timeRemaining, selectedAnswer, hasAnswered]);

  // Track question start time and reset per-question state. Keyed on the question id only:
  // depending on `hasAnswered` here would immediately un-lock an answer right after submitting.
  useEffect(() => {
    if (currentQuestion && gameStatus === 'IN_PROGRESS') {
      questionStartTimeRef.current = Date.now();
      setIsSubmitting(false);
      // Only un-lock when the question actually changed (not on first mount after a refresh,
      // where the restored answer lock must survive)
      const changed = prevQuestionIdRef.current !== undefined && prevQuestionIdRef.current !== currentQuestion.id;
      if (changed && useGameStore.getState().hasAnswered) {
        useGameStore.setState({ hasAnswered: false, selectedAnswer: null });
      }
      prevQuestionIdRef.current = currentQuestion.id;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQuestion?.id, gameStatus]);

  // Loading state
  if (!currentGame || (!currentQuestion && !questionResult)) {
    return (
      <div className="mx-auto flex min-h-[50vh] max-w-xl flex-col items-center justify-center gap-4 px-4">
        <div className="skeleton h-4 w-2/3" />
        <div className="skeleton h-4 w-full" />
        <div className="skeleton h-4 w-1/2" />
        <p className="eyebrow mt-4 animate-pulse">Loading question</p>
      </div>
    );
  }

  const total = currentGame.totalQuestions;
  const qIndex = currentQuestion?.questionIndex ?? questionResult?.questionIndex ?? 0;
  const canSubmit = selectedAnswer !== null && selectedAnswer !== undefined && selectedAnswer !== '' && !hasAnswered && timeRemaining > 0;
  const live = currentQuestion && gameStatus === 'IN_PROGRESS' && !showQuestionResults;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-36 pt-2 sm:px-6 lg:pb-10">
      {/* HUD */}
      <div className="mb-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <p className="eyebrow">
            Question <span className="text-ink-50">{qIndex + 1}</span> / {total}
          </p>
          <div className="flex items-center gap-4">
            <AnimatePresence>
              {myStreak > 1 && (
                <motion.span
                  key="streak"
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 18 }}
                  className="flex items-center gap-1 rounded-full bg-flame/15 px-2.5 py-1 text-flame ring-1 ring-flame/30"
                  title="Answer streak"
                >
                  <FlameIcon className="h-4 w-4 animate-flicker" />
                  <span className="num text-sm font-bold">{myStreak}</span>
                </motion.span>
              )}
            </AnimatePresence>
            <p className="num text-sm text-ink-400">
              <CountUp value={me?.score ?? currentPlayer?.score ?? 0} duration={0.8} className="text-lg font-bold text-ink-50" /> pts
            </p>
          </div>
        </div>
        <ProgressSegments index={qIndex} total={total} />
        {currentQuestion && gameStatus === 'IN_PROGRESS' && !showQuestionResults && (
          <QuestionTimer timeRemaining={timeRemaining} totalTime={currentQuestion.timeLimit} />
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <AnimatePresence mode="wait">
            {live && currentQuestion ? (
              <QuestionDisplay
                key={currentQuestion.id}
                question={currentQuestion}
                onAnswerSelect={handleAnswerSelect}
                onSubmit={handleSubmitAnswer}
                selectedAnswer={selectedAnswer}
                hasAnswered={hasAnswered}
                timeRemaining={timeRemaining}
              />
            ) : showQuestionResults && questionResult ? (
              <QuestionResults key={`result-${questionResult.questionId}`} result={questionResult} currentPlayer={currentPlayer} />
            ) : null}
          </AnimatePresence>

          {/* Lock-in */}
          <AnimatePresence>
            {live && canSubmit && (
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 16 }}
                className="fixed inset-x-0 bottom-[4.5rem] z-30 flex justify-center px-4 lg:static lg:mt-2 lg:justify-start lg:px-0"
              >
                <Button
                  onClick={handleSubmitAnswer}
                  size="lg"
                  className="w-full max-w-md font-display text-lg font-extrabold lg:w-auto lg:min-w-[16rem]"
                  disabled={isSubmitting}
                  isLoading={isSubmitting}
                  loadingText="Locking in…"
                  rightIcon={<kbd className="keycap !h-6 !min-w-[1.5rem] !border-ink-950/20 !bg-ink-950/10 !text-xs !text-ink-950 !shadow-none">⏎</kbd>}
                >
                  Lock in answer
                </Button>
              </motion.div>
            )}
          </AnimatePresence>

          {gameStatus === 'QUESTION_BREAK' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mt-6 flex items-center justify-center gap-3 rounded-2xl bg-white/[0.04] p-4 font-mono text-xs uppercase tracking-widest text-ink-300"
              role="status"
            >
              <span className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <motion.span
                    key={i}
                    className="h-1.5 w-1.5 rounded-full bg-volt-400"
                    animate={{ opacity: [0.2, 1, 0.2] }}
                    transition={{ repeat: Infinity, duration: 1.2, delay: i * 0.2 }}
                  />
                ))}
              </span>
              Next question loading
            </motion.div>
          )}

          {gameStatus === 'PAUSED' && (
            <div className="mt-6 rounded-2xl bg-warning-400/10 p-4 text-center font-mono text-xs uppercase tracking-widest text-warning-300 ring-1 ring-warning-400/30" role="status">
              Game paused by host
            </div>
          )}
        </div>

        {/* Desktop leaderboard */}
        <aside className="hidden lg:block">
          {entries.length > 0 && (
            <div className="sticky top-6 rounded-3xl bg-ink-900 p-4 ring-1 ring-white/[0.07]">
              <h3 className="mb-3 flex items-center gap-2 px-1">
                <TrophyIcon className="h-4 w-4 text-warning-300" />
                <span className="eyebrow !text-ink-200">Live standings</span>
              </h3>
              <Leaderboard entries={entries} meId={currentPlayer?.userId} className="max-h-[60vh] overflow-y-auto pr-0.5" />
            </div>
          )}
        </aside>
      </div>

      {/* Mobile leaderboard dock + bottom sheet */}
      {entries.length > 0 && (
        <div className="lg:hidden">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            aria-label="Open live standings"
            className="fixed inset-x-3 bottom-3 z-30 flex items-center gap-3 rounded-2xl bg-ink-800/95 px-4 py-3 shadow-lift ring-1 ring-white/10 backdrop-blur-xl pb-safe"
          >
            <TrophyIcon className="h-5 w-5 text-warning-300" />
            <span className="num text-sm font-bold text-ink-50">#{me?.rank ?? '–'}</span>
            <span className="num text-sm text-ink-400">
              <CountUp value={me?.score ?? 0} duration={0.6} /> pts
            </span>
            <span className="ml-auto flex items-center gap-1 font-mono text-[11px] uppercase tracking-widest text-ink-400">
              Standings <ChevronUpIcon className="h-4 w-4" />
            </span>
          </button>

          <AnimatePresence>
            {sheetOpen && (
              <motion.div className="fixed inset-0 z-50 flex items-end" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <div className="absolute inset-0 bg-ink-950/70 backdrop-blur-sm" onClick={() => setSheetOpen(false)} aria-hidden />
                <motion.div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Live standings"
                  className="relative max-h-[75vh] w-full overflow-y-auto rounded-t-3xl bg-ink-900 p-4 pb-8 ring-1 ring-white/10"
                  initial={{ y: '100%' }}
                  animate={{ y: 0 }}
                  exit={{ y: '100%' }}
                  transition={{ type: 'spring', stiffness: 380, damping: 36 }}
                  drag="y"
                  dragConstraints={{ top: 0, bottom: 0 }}
                  dragElastic={{ top: 0, bottom: 0.4 }}
                  onDragEnd={(_, info) => info.offset.y > 120 && setSheetOpen(false)}
                >
                  <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/20" aria-hidden />
                  <div className="mb-3 flex items-center justify-between px-1">
                    <h3 className="eyebrow !text-ink-200">Live standings</h3>
                    <button type="button" onClick={() => setSheetOpen(false)} aria-label="Close standings" className="rounded-lg p-1.5 text-ink-400 hover:bg-white/5">
                      <XMarkIcon className="h-5 w-5" />
                    </button>
                  </div>
                  <Leaderboard entries={entries} meId={currentPlayer?.userId} />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
