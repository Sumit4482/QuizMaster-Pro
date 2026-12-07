'use client';

import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { clsx } from 'clsx';
import { Button } from '@/components/ui/Button';
import { GameResult, GamePlayer, LeaderboardEntry } from '@/types/game';
import { Avatar, CrownIcon, FlameIcon } from './stage';
import { Backdrop, CountUp, fireCelebration } from '@/components/fx';
import { ArrowLeftIcon, ArrowPathIcon, ForwardIcon } from '@heroicons/react/24/outline';

interface GameResultsProps {
  result: GameResult;
  currentPlayer: GamePlayer | null;
  onLeaveGame: () => void;
  onPlayAgain?: () => void;
  onPlayNextQuiz?: () => void;
}

/* ---------------------------------------------------------------- Podium */

const PODIUM = {
  1: { h: 'h-44 sm:h-60', tone: 'from-warning-300/90 to-warning-500/30', text: 'text-warning-300', delay: 0.9 },
  2: { h: 'h-32 sm:h-44', tone: 'from-ink-200/80 to-ink-400/20', text: 'text-ink-200', delay: 0.55 },
  3: { h: 'h-24 sm:h-32', tone: 'from-flame/80 to-flame/20', text: 'text-flame', delay: 0.25 },
} as const;

function PodiumSlot({ entry, place, meId }: { entry: LeaderboardEntry | undefined; place: 1 | 2 | 3; meId?: string | undefined }) {
  const p = PODIUM[place];
  if (!entry) return <div className="flex-1" aria-hidden />;
  const me = entry.userId === meId;

  return (
    <div className="flex min-w-0 flex-1 flex-col items-center justify-end">
      <motion.div
        initial={{ opacity: 0, y: -30, scale: 0.7 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 16, delay: p.delay + 0.45 }}
        className="relative mb-3 flex flex-col items-center"
      >
        {place === 1 && (
          <motion.span
            initial={{ opacity: 0, y: -20, rotate: -25 }}
            animate={{ opacity: 1, y: 0, rotate: -8 }}
            transition={{ type: 'spring', stiffness: 300, damping: 12, delay: p.delay + 0.9 }}
            className="absolute -top-8 text-warning-300 drop-shadow-[0_0_14px_rgba(255,209,82,0.6)]"
          >
            <CrownIcon className="h-9 w-9" />
          </motion.span>
        )}
        <Avatar name={entry.username} seed={entry.userId} size={place === 1 ? 72 : 56} />
        <p className="mt-2 max-w-full truncate px-1 font-display text-base font-extrabold text-ink-50 sm:text-lg">
          {entry.username}
          {me && <span className="ml-1 font-mono text-[10px] uppercase tracking-widest text-ink-500">you</span>}
        </p>
        <p className={clsx('num text-lg font-bold', p.text)}>
          <CountUp value={entry.score} duration={1.4} />
        </p>
      </motion.div>

      <motion.div
        initial={{ scaleY: 0 }}
        animate={{ scaleY: 1 }}
        transition={{ type: 'spring', stiffness: 120, damping: 18, delay: p.delay }}
        style={{ originY: 1 }}
        className={clsx('relative w-full overflow-hidden rounded-t-2xl bg-gradient-to-b ring-1 ring-white/10', p.h, p.tone)}
      >
        <span className="absolute inset-x-0 top-3 text-center font-display text-5xl font-extrabold text-ink-950/80 sm:text-7xl">{place}</span>
      </motion.div>
    </div>
  );
}

/* -------------------------------------------------------------- Ranking */

function FinalLeaderboard({ leaderboard, currentPlayer }: { leaderboard: LeaderboardEntry[]; currentPlayer: GamePlayer | null }) {
  const maxScore = Math.max(1, ...leaderboard.map((e) => e.score));
  return (
    <section aria-labelledby="final-ranking" className="rounded-3xl bg-ink-900 p-4 ring-1 ring-white/[0.07] sm:p-6">
      <h2 id="final-ranking" className="eyebrow mb-4 px-1">
        Final ranking
      </h2>
      <ol className="space-y-2">
        {leaderboard.map((entry, index) => {
          const me = entry.userId === currentPlayer?.userId;
          return (
            <motion.li
              key={entry.userId}
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: Math.min(index * 0.06, 0.5), duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className={clsx('relative overflow-hidden rounded-2xl p-3 ring-1 sm:p-4', me ? 'bg-volt-400/[0.07] ring-volt-400/40' : 'bg-white/[0.03] ring-transparent')}
            >
              {/* score bar */}
              <motion.div
                aria-hidden
                className="absolute inset-y-0 left-0 bg-white/[0.04]"
                initial={{ width: 0 }}
                whileInView={{ width: `${(entry.score / maxScore) * 100}%` }}
                viewport={{ once: true }}
                transition={{ duration: 1.1, delay: 0.2 + index * 0.05, ease: [0.16, 1, 0.3, 1] }}
              />
              <div className="relative flex items-center gap-3 sm:gap-4">
                <span className={clsx('num w-7 text-center text-lg font-bold', entry.rank === 1 ? 'text-warning-300' : entry.rank === 2 ? 'text-ink-200' : entry.rank === 3 ? 'text-flame' : 'text-ink-500')}>
                  {entry.rank}
                </span>
                <Avatar name={entry.username} seed={entry.userId} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 truncate font-display text-base font-bold text-ink-50">
                    <span className="truncate">{entry.username}</span>
                    {me && <span className="font-mono text-[10px] font-medium uppercase tracking-widest text-ink-500">you</span>}
                  </p>
                  <p className="num flex flex-wrap gap-x-3 text-[11px] uppercase tracking-wider text-ink-500">
                    <span>{entry.accuracy.toFixed(0)}% acc</span>
                    <span>{(entry.averageTime / 1000).toFixed(1)}s avg</span>
                    {entry.streak > 1 && (
                      <span className="inline-flex items-center gap-0.5 text-flame">
                        <FlameIcon className="h-3 w-3" />
                        {entry.streak}
                      </span>
                    )}
                  </p>
                </div>
                <div className="text-right">
                  <p className="num text-xl font-bold text-ink-50 sm:text-2xl">
                    <CountUp value={entry.score} duration={1.2} />
                  </p>
                  <p className="num text-[10px] uppercase tracking-wider text-ink-500">{entry.questionsAnswered} answered</p>
                </div>
              </div>
            </motion.li>
          );
        })}
      </ol>
    </section>
  );
}

/* ----------------------------------------------------------------- Stats */

function StatTile({ label, value, suffix = '', decimals = 0, accent }: { label: string; value: number; suffix?: string; decimals?: number; accent?: boolean }) {
  return (
    <div className={clsx('rounded-2xl p-4 ring-1', accent ? 'bg-volt-400/[0.08] ring-volt-400/30' : 'bg-white/[0.03] ring-white/[0.06]')}>
      <p className={clsx('num text-3xl font-bold', accent ? 'text-volt-400' : 'text-ink-50')}>
        <CountUp value={value} duration={1.2} format={(n) => `${n.toFixed(decimals)}${suffix}`} />
      </p>
      <p className="eyebrow mt-1">{label}</p>
    </div>
  );
}

function GameStats({ result, currentPlayer }: { result: GameResult; currentPlayer: GamePlayer | null }) {
  const myEntry = result.finalLeaderboard.find((entry) => entry.userId === currentPlayer?.userId);
  const gameStats = result.gameStats;

  return (
    <section className="rounded-3xl bg-ink-900 p-5 ring-1 ring-white/[0.07]">
      {myEntry && (
        <>
          <h3 className="eyebrow mb-3 text-volt-400">Your game</h3>
          <div className="grid grid-cols-2 gap-3">
            <StatTile label="Rank" value={myEntry.rank} accent />
            <StatTile label="Points" value={myEntry.score} />
            <StatTile label="Accuracy" value={myEntry.accuracy} suffix="%" decimals={0} />
            <StatTile label="Avg time" value={myEntry.averageTime / 1000} suffix="s" decimals={1} />
          </div>
          <div className="my-5 h-px bg-white/[0.07]" />
        </>
      )}
      <h3 className="eyebrow mb-3">The whole room</h3>
      <div className="grid grid-cols-3 gap-3">
        <StatTile label="Accuracy" value={gameStats.accuracy} suffix="%" />
        <StatTile label="Avg reply" value={gameStats.averageResponseTime / 1000} suffix="s" decimals={1} />
        <StatTile label="Finished" value={gameStats.completionRate} suffix="%" />
      </div>
    </section>
  );
}

function QuestionBreakdown({ questionResults }: { questionResults: any[] }) {
  return (
    <section className="rounded-3xl bg-ink-900 p-5 ring-1 ring-white/[0.07]">
      <h3 className="eyebrow mb-4">Question by question</h3>
      <ul className="max-h-72 space-y-3 overflow-y-auto pr-1">
        {questionResults.map((q, index) => (
          <li key={q.questionId}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3">
              <span className="num text-xs text-ink-300">Q{index + 1}</span>
              <span className="num text-[11px] text-ink-500">
                fastest {(q.fastestAnswer / 1000).toFixed(1)}s · slowest {(q.slowestAnswer / 1000).toFixed(1)}s
              </span>
              <span className="num text-xs font-bold text-ink-50">{q.correctAnswerRate.toFixed(0)}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
              <motion.div
                className={clsx('h-full rounded-full', q.correctAnswerRate >= 60 ? 'bg-success-400' : q.correctAnswerRate >= 30 ? 'bg-warning-400' : 'bg-error-500')}
                initial={{ width: 0 }}
                whileInView={{ width: `${q.correctAnswerRate}%` }}
                viewport={{ once: true }}
                transition={{ duration: 0.9, delay: index * 0.05, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ Page */

export function GameResults({ result, currentPlayer, onLeaveGame, onPlayAgain, onPlayNextQuiz }: GameResultsProps) {
  const myEntry = result.finalLeaderboard.find((entry) => entry.userId === currentPlayer?.userId);
  const duration = Math.max(1, Math.round(result.totalDuration / 1000 / 60)); // minutes
  const top = result.finalLeaderboard.slice(0, 3);

  // Cannons for anyone on the podium. fireConfetti is a no-op under reduced motion.
  useEffect(() => {
    if (myEntry && myEntry.rank <= 3) {
      const t = setTimeout(fireCelebration, 1500);
      return () => clearTimeout(t);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const headline = !myEntry || result.finalLeaderboard[0]?.score === 0 ? 'Game over' : myEntry.rank === 1 ? 'You won.' : myEntry.rank <= 3 ? `You took #${myEntry.rank}.` : `You finished #${myEntry.rank}.`;

  return (
    <div className="relative isolate mx-auto max-w-6xl px-4 pb-28 pt-4 sm:px-6 sm:pt-8">
      <Backdrop intense />

      <header className="mb-10 text-center">
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="eyebrow mb-3 text-volt-400">
          Full time · {result.questionCount} questions · {result.playerCount} players · {duration} min
        </motion.p>
        <motion.h1
          initial={{ opacity: 0, y: 30, filter: 'blur(10px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          className="display text-6xl text-ink-50 sm:text-8xl"
        >
          {headline}
        </motion.h1>
      </header>

      {/* Podium: 2 · 1 · 3 */}
      {top.length > 0 && (
        <div className="mx-auto mb-14 flex max-w-2xl items-end gap-2 sm:gap-4" aria-label="Podium">
          <PodiumSlot entry={top[1]} place={2} meId={currentPlayer?.userId} />
          <PodiumSlot entry={top[0]} place={1} meId={currentPlayer?.userId} />
          <PodiumSlot entry={top[2]} place={3} meId={currentPlayer?.userId} />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <FinalLeaderboard leaderboard={result.finalLeaderboard} currentPlayer={currentPlayer} />
        <div className="space-y-6">
          <GameStats result={result} currentPlayer={currentPlayer} />
          <QuestionBreakdown questionResults={result.questionResults} />
        </div>
      </div>

      {/* Actions */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.07] bg-ink-950/85 px-4 py-3 pb-safe backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-3 sm:justify-end">
          <Button onClick={onLeaveGame} variant="ghost" leftIcon={<ArrowLeftIcon className="h-4 w-4" />}>
            Leave room
          </Button>
          {onPlayNextQuiz && (
            <Button onClick={onPlayNextQuiz} variant="secondary" leftIcon={<ForwardIcon className="h-4 w-4" />}>
              Play next quiz
            </Button>
          )}
          {onPlayAgain && (
            <Button onClick={onPlayAgain} variant="primary" leftIcon={<ArrowPathIcon className="h-4 w-4" />}>
              Play same quiz again
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
