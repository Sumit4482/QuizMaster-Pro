'use client';

import React, { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRightIcon,
  CheckIcon,
  XMarkIcon,
  ForwardIcon,
  ChevronDownIcon,
  ShareIcon,
  ArrowPathIcon,
  Squares2X2Icon,
} from '@heroicons/react/24/solid';
import { Button } from '@/components/ui/Button';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Backdrop, CountUp, Logo, fireCelebration, stagger } from '@/components/fx';
import {
  useQuizResults,
  useQuizActions,
  useQuizSession,
  useQuizLoading,
  useQuizError,
} from '@/stores/quizStore';
import {
  CategoryPerformance,
  DifficultyPerformance,
  QuestionTypePerformance,
  QuestionResult,
  formatPercentage,
  formatTime,
  getQuestionTypeLabel,
  getAchievementIcon,
  getAchievementName,
} from '@/types/quiz';
import { DifficultyPill, MetaPill, ErrorNote } from './quizUi';

interface QuizResultsProps {
  sessionId: string;
  onRetakeQuiz?: () => void;
  onNewQuiz?: () => void;
  onViewHistory?: () => void;
  onDashboard?: () => void;
}

type Tab = 'overview' | 'categories' | 'questions';

const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'categories', label: 'Performance' },
  { id: 'questions', label: 'Review' },
];

function grade(pct: number): { title: string; line: string } {
  if (pct >= 100) return { title: 'Flawless.', line: 'Not a single slip. Take a bow.' };
  if (pct >= 90) return { title: 'Brilliant.', line: 'You barely broke a sweat.' };
  if (pct >= 75) return { title: 'Sharp.', line: 'Solid run. A little more and it is perfect.' };
  if (pct >= 50) return { title: 'Warming up.', line: 'Good base. Review the misses and go again.' };
  return { title: 'Round one.', line: 'Everyone starts here. The review below is your cheat sheet.' };
}

const tone = (pct: number) => (pct >= 80 ? 'bg-success-400' : pct >= 60 ? 'bg-volt-400' : pct >= 40 ? 'bg-warning-400' : 'bg-error-500');

/** Animated horizontal bar. */
function Bar({ value, className }: { value: number; className?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className={`h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07] ${className ?? ''}`}>
      <motion.div
        className={`h-full rounded-full ${tone(v)}`}
        initial={{ width: 0 }}
        animate={{ width: `${v}%` }}
        transition={{ duration: 1, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
      />
    </div>
  );
}

/** SVG accuracy ring that draws itself. */
function Ring({ value }: { value: number }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="relative h-44 w-44 shrink-0 sm:h-56 sm:w-56">
      <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90" aria-hidden>
        <circle cx="100" cy="100" r="86" fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="14" />
        <motion.circle
          cx="100"
          cy="100"
          r="86"
          fill="none"
          stroke={v >= 60 ? '#d6ff3a' : '#ffbe2e'}
          strokeWidth="14"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: v / 100 }}
          transition={{ duration: 1.6, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
          style={{ filter: 'drop-shadow(0 0 10px rgba(214,255,58,0.5))' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className="num text-5xl font-bold text-ink-50 sm:text-6xl">
          <CountUp value={v} duration={1.6} format={(n) => `${Math.round(n)}`} />
          <span className="text-2xl text-ink-400 sm:text-3xl">%</span>
        </div>
        <div className="eyebrow mt-1">Score</div>
      </div>
    </div>
  );
}

export const QuizResults: React.FC<QuizResultsProps> = ({
  sessionId,
  onRetakeQuiz,
  onNewQuiz,
  onViewHistory,
  onDashboard,
}) => {
  const results = useQuizResults();
  const session = useQuizSession();
  const isLoading = useQuizLoading();
  const error = useQuizError();
  const { loadResults, loadUserStatistics } = useQuizActions();

  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [showDetailedQuestions, setShowDetailedQuestions] = useState(false);
  const [openRow, setOpenRow] = useState<string | null>(null);
  const celebrated = useRef(false);

  // Load results on component mount
  useEffect(() => {
    const loadQuizResults = async () => {
      try {
        await loadResults(sessionId);
        await loadUserStatistics();
      } catch (err) {
        console.error('Failed to load quiz results:', err);
      }
    };

    if (sessionId) {
      loadQuizResults();
    }
  }, [sessionId, loadResults, loadUserStatistics]);

  // Confetti once for a strong result
  useEffect(() => {
    if (!results || celebrated.current) return;
    celebrated.current = true;
    if (results.scorePercentage >= 80) {
      const t = setTimeout(fireCelebration, 700);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [results]);

  const handleShare = () => {
    if (!results) return;
    const text = `I scored ${results.totalScore}/${results.maxPossibleScore} (${formatPercentage(results.scorePercentage)}) on QuizMaster Pro!`;
    if (navigator.share) {
      navigator.share({ title: 'Quiz Results', text, url: window.location.href }).catch(() => undefined);
    } else {
      navigator.clipboard.writeText(`${text} ${window.location.href}`);
      toast.success('Results copied to clipboard');
    }
  };

  const TopBar = (
    <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-5 sm:px-6">
      <Logo href="/dashboard" />
      <button
        type="button"
        onClick={onDashboard}
        className="rounded-lg px-3 py-2 font-mono text-xs uppercase tracking-widest text-ink-400 transition-colors hover:text-ink-50"
      >
        Dashboard
      </button>
    </header>
  );

  const renderOverview = () => {
    if (!results || !session) return null;

    const stats = [
      { k: 'Correct', v: results.correctAnswers, c: 'text-success-400' },
      { k: 'Missed', v: results.incorrectAnswers, c: 'text-error-400' },
      { k: 'Skipped', v: results.skippedQuestions, c: 'text-warning-400' },
      { k: 'Best streak', v: results.streakCount, c: 'text-flame' },
    ];

    return (
      <div className="space-y-6">
        <motion.div variants={stagger.container(0.07)} initial="hidden" animate="show" className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {stats.map((s) => (
            <motion.div key={s.k} variants={stagger.item} className="rounded-2xl bg-ink-900 p-5 ring-1 ring-white/[0.07]">
              <div className={`num text-5xl font-bold ${s.c}`}>
                <CountUp value={s.v} />
              </div>
              <div className="eyebrow mt-2">{s.k}</div>
            </motion.div>
          ))}
        </motion.div>

        <motion.div variants={stagger.container(0.08, 0.2)} initial="hidden" animate="show" className="grid gap-3 md:grid-cols-3">
          {[
            { k: 'Accuracy', right: formatPercentage(results.accuracyRate), bar: results.accuracyRate },
            { k: 'Time efficiency', right: `${results.timeEfficiency.toFixed(2)} pts/s`, bar: Math.min(100, results.timeEfficiency * 10) },
            { k: 'Avg. per question', right: formatTime(Math.floor(results.averageTimePerQuestion)), bar: null },
          ].map((m) => (
            <motion.div key={m.k} variants={stagger.item} className="rounded-2xl bg-ink-900 p-5 ring-1 ring-white/[0.07]">
              <div className="flex items-baseline justify-between gap-2">
                <span className="eyebrow">{m.k}</span>
                <span className="num text-lg font-bold text-ink-50">{m.right}</span>
              </div>
              {m.bar !== null && <Bar value={m.bar} className="mt-4" />}
            </motion.div>
          ))}
        </motion.div>

        {results.achievements.length > 0 && (
          <div>
            <div className="eyebrow mb-3 text-volt-400">Unlocked</div>
            <motion.div variants={stagger.container(0.08, 0.4)} initial="hidden" animate="show" className="flex flex-wrap gap-2">
              {results.achievements.map((a, i) => (
                <motion.span
                  key={i}
                  variants={{ hidden: { opacity: 0, scale: 0.6 }, show: { opacity: 1, scale: 1, transition: { type: 'spring', stiffness: 500, damping: 18 } } }}
                  className="inline-flex items-center gap-2 rounded-full bg-volt-400/10 px-4 py-2 text-sm font-semibold text-volt-300 ring-1 ring-volt-400/30"
                >
                  <span aria-hidden>{getAchievementIcon(a)}</span>
                  {getAchievementName(a)}
                </motion.span>
              ))}
            </motion.div>
          </div>
        )}
      </div>
    );
  };

  const renderCategoryPerformance = () => {
    if (!results) return null;

    return (
      <div className="space-y-8">
        {results.categoryStats.length > 0 && (
          <section>
            <h3 className="eyebrow mb-3">By category</h3>
            <motion.div variants={stagger.container(0.06)} initial="hidden" animate="show" className="grid gap-3 md:grid-cols-2">
              {results.categoryStats.map((category: CategoryPerformance, index) => (
                <motion.div key={index} variants={stagger.item} className="rounded-2xl bg-ink-900 p-5 ring-1 ring-white/[0.07]">
                  <div className="flex items-start justify-between gap-3">
                    <h4 className="font-display text-lg font-bold">{category.categoryName}</h4>
                    <span className="num text-lg font-bold text-ink-50">{formatPercentage(category.accuracyRate, 0)}</span>
                  </div>
                  <Bar value={category.accuracyRate} className="my-3" />
                  <div className="flex justify-between font-mono text-[11px] uppercase tracking-wider text-ink-400">
                    <span>{category.questionsCorrect}/{category.questionsTotal} correct</span>
                    <span>{formatTime(Math.floor(category.averageTime))} avg</span>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          </section>
        )}

        {results.difficultyStats.length > 0 && (
          <section>
            <h3 className="eyebrow mb-3">By difficulty</h3>
            <motion.div variants={stagger.container(0.06)} initial="hidden" animate="show" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {results.difficultyStats.map((difficulty: DifficultyPerformance, index) => (
                <motion.div key={index} variants={stagger.item} className="rounded-2xl bg-ink-900 p-5 ring-1 ring-white/[0.07]">
                  <div className="flex items-center justify-between">
                    <DifficultyPill level={difficulty.difficultyLevel} />
                    <span className="num font-bold">{formatPercentage(difficulty.accuracyRate, 0)}</span>
                  </div>
                  <Bar value={difficulty.accuracyRate} className="my-3" />
                  <div className="font-mono text-[11px] uppercase tracking-wider text-ink-400">
                    {difficulty.questionsCorrect}/{difficulty.questionsTotal} correct
                  </div>
                </motion.div>
              ))}
            </motion.div>
          </section>
        )}

        {results.questionTypeStats.length > 0 && (
          <section>
            <h3 className="eyebrow mb-3">By format</h3>
            <motion.div variants={stagger.container(0.06)} initial="hidden" animate="show" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {results.questionTypeStats.map((type: QuestionTypePerformance, index) => (
                <motion.div key={index} variants={stagger.item} className="rounded-2xl bg-ink-900 p-5 ring-1 ring-white/[0.07]">
                  <div className="flex items-baseline justify-between">
                    <h4 className="font-display text-lg font-bold">{getQuestionTypeLabel(type.questionType)}</h4>
                    <span className="num font-bold text-volt-400">{formatPercentage(type.accuracyRate, 0)}</span>
                  </div>
                  <Bar value={type.accuracyRate} className="my-3" />
                  <div className="font-mono text-[11px] uppercase tracking-wider text-ink-400">
                    {type.questionsCorrect}/{type.questionsTotal} correct
                  </div>
                </motion.div>
              ))}
            </motion.div>
          </section>
        )}
      </div>
    );
  };

  const renderQuestionReview = () => {
    if (!results) return null;

    const filteredQuestions = showDetailedQuestions
      ? results.questionResults
      : results.questionResults.filter((q: QuestionResult) => !q.isCorrect || q.skipped);

    return (
      <div>
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="text-sm text-ink-400">
            {showDetailedQuestions ? `All ${results.questionResults.length} questions` : 'Questions you missed or skipped'}
          </p>
          <button
            type="button"
            role="switch"
            aria-checked={showDetailedQuestions}
            onClick={() => setShowDetailedQuestions((v) => !v)}
            className="flex items-center gap-2.5 font-mono text-xs uppercase tracking-widest text-ink-300"
          >
            Show all
            <span className={`relative h-5 w-9 rounded-full transition-colors duration-300 ${showDetailedQuestions ? 'bg-volt-400' : 'bg-ink-600'}`}>
              <motion.span
                layout
                transition={{ type: 'spring', stiffness: 600, damping: 32 }}
                className={`absolute top-0.5 h-4 w-4 rounded-full bg-ink-950 ${showDetailedQuestions ? 'right-0.5' : 'left-0.5'}`}
              />
            </span>
          </button>
        </div>

        {filteredQuestions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-success-400/30 bg-success-400/5 p-10 text-center">
            <div className="display text-3xl text-success-400">Clean sheet.</div>
            <p className="mt-2 text-ink-300">{showDetailedQuestions ? 'No questions to display.' : 'Every question answered correctly.'}</p>
          </div>
        ) : (
          <motion.ul variants={stagger.container(0.04)} initial="hidden" animate="show" className="space-y-2">
            {filteredQuestions.map((question: QuestionResult, index) => {
              const key = `${question.questionId}-${index}`;
              const open = openRow === key;
              const state = question.isCorrect ? 'ok' : question.skipped ? 'skip' : 'bad';
              const color = state === 'ok' ? 'text-success-400' : state === 'skip' ? 'text-warning-400' : 'text-error-400';
              const bg = state === 'ok' ? 'bg-success-400/15' : state === 'skip' ? 'bg-warning-400/15' : 'bg-error-500/15';
              return (
                <motion.li key={key} variants={stagger.item} layout className="overflow-hidden rounded-2xl bg-ink-900 ring-1 ring-white/[0.07]">
                  <button
                    type="button"
                    onClick={() => setOpenRow(open ? null : key)}
                    aria-expanded={open}
                    className="flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-white/[0.02] sm:gap-4 sm:p-5"
                  >
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${bg} ${color}`}>
                      {state === 'ok' ? <CheckIcon className="h-5 w-5" /> : state === 'skip' ? <ForwardIcon className="h-5 w-5" /> : <XMarkIcon className="h-5 w-5" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-ink-50">{question.questionText}</span>
                      <span className="mt-0.5 block truncate font-mono text-[11px] uppercase tracking-wider text-ink-500">
                        {question.categoryName} · {formatTime(question.timeTaken)}
                      </span>
                    </span>
                    <span className={`num shrink-0 text-sm font-bold ${question.pointsEarned > 0 ? 'text-volt-400' : 'text-ink-500'}`}>+{question.pointsEarned}</span>
                    <ChevronDownIcon className={`h-4 w-4 shrink-0 text-ink-500 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
                  </button>

                  <AnimatePresence initial={false}>
                    {open && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                      >
                        <div className="space-y-4 border-t border-white/[0.06] p-4 sm:p-5">
                          <div className="flex flex-wrap gap-2">
                            <DifficultyPill level={question.difficultyLevel} />
                            <MetaPill>{getQuestionTypeLabel(question.questionType)}</MetaPill>
                            {question.hintsUsed > 0 && <MetaPill>{question.hintsUsed} hint{question.hintsUsed > 1 ? 's' : ''}</MetaPill>}
                          </div>
                          <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                              <div className="eyebrow mb-1">Your answer</div>
                              <div className={`font-semibold ${color}`}>{question.skipped ? 'Skipped' : String(question.userAnswer)}</div>
                            </div>
                            {!question.isCorrect && (
                              <div>
                                <div className="eyebrow mb-1">Correct answer</div>
                                <div className="font-semibold text-success-400">{String(question.correctAnswer)}</div>
                              </div>
                            )}
                          </div>
                          {question.explanation && (
                            <p className="rounded-xl bg-white/[0.04] p-4 text-sm text-ink-300">{question.explanation}</p>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.li>
              );
            })}
          </motion.ul>
        )}
      </div>
    );
  };

  if (isLoading || !results) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center gap-4">
        <Backdrop />
        <LoadingSpinner size="lg" />
        <div className="eyebrow animate-pulse">Tallying your score</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center gap-5 px-6">
        <Backdrop />
        <div className="max-w-md"><ErrorNote>{error}</ErrorNote></div>
        <Button onClick={() => window.location.reload()}>Retry</Button>
      </div>
    );
  }

  const g = grade(results.scorePercentage);

  return (
    <div className="relative min-h-screen pb-16">
      <Backdrop intense={results.scorePercentage >= 80} />
      {TopBar}

      <main className="mx-auto max-w-5xl px-4 sm:px-6">
        {/* Hero */}
        <section className="grid items-center gap-8 pb-10 pt-4 sm:pt-10 md:grid-cols-[1fr_auto] md:gap-14">
          <div>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }} className="eyebrow mb-4 text-volt-400">
              Results · {session?.title || 'Quiz'} · {new Date(results.completedAt).toLocaleDateString()}
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: 30, filter: 'blur(12px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              className="display text-[clamp(3.5rem,13vw,8.5rem)]"
            >
              {g.title}
            </motion.h1>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mt-5 max-w-md text-lg text-ink-300">
              {g.line}
            </motion.p>

            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }} className="mt-8 flex items-baseline gap-3">
              <span className="num text-6xl font-bold text-ink-50 sm:text-7xl">
                <CountUp value={results.totalScore} duration={1.6} />
              </span>
              <span className="num text-2xl text-ink-500">/ {results.maxPossibleScore.toLocaleString()}</span>
              <span className="eyebrow">pts</span>
            </motion.div>
            <div className="mt-2 font-mono text-xs uppercase tracking-wider text-ink-400">
              {formatPercentage(results.accuracyRate, 0)} accuracy · {formatTime(results.totalTimeTaken)} total
            </div>
          </div>

          <motion.div initial={{ opacity: 0, scale: 0.8, rotate: -20 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 120, damping: 16, delay: 0.2 }} className="mx-auto md:mx-0">
            <Ring value={results.scorePercentage} />
          </motion.div>
        </section>

        {/* Primary actions */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }} className="mb-12 flex flex-wrap gap-3">
          <Button size="lg" onClick={onNewQuiz} rightIcon={<ArrowRightIcon className="h-5 w-5" />}>
            Play again
          </Button>
          <Button size="lg" variant="secondary" onClick={onRetakeQuiz} leftIcon={<ArrowPathIcon className="h-5 w-5" />}>
            Retake
          </Button>
          <Button size="lg" variant="outline" onClick={onDashboard} leftIcon={<Squares2X2Icon className="h-5 w-5" />}>
            Dashboard
          </Button>
        </motion.div>

        {/* Tabs */}
        <div role="tablist" aria-label="Results sections" className="mb-6 flex gap-1 overflow-x-auto border-b border-white/[0.07]">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`relative whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold uppercase tracking-widest transition-colors ${active ? 'text-ink-50' : 'text-ink-500 hover:text-ink-200'}`}
              >
                {tab.label}
                {active && (
                  <motion.span layoutId="results-tab" className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-volt-400" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />
                )}
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            role="tabpanel"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
          >
            {activeTab === 'overview' && renderOverview()}
            {activeTab === 'categories' && renderCategoryPerformance()}
            {activeTab === 'questions' && renderQuestionReview()}
          </motion.div>
        </AnimatePresence>

        {/* Secondary actions */}
        <div className="mt-12 flex flex-wrap items-center justify-center gap-2 border-t border-white/[0.06] pt-8">
          <Button variant="ghost" onClick={onViewHistory}>View history</Button>
          <Button variant="ghost" onClick={handleShare} leftIcon={<ShareIcon className="h-4 w-4" />}>Share result</Button>
        </div>
      </main>
    </div>
  );
};
