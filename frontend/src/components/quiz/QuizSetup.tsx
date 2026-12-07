'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, BoltIcon } from '@heroicons/react/24/solid';
import { Button } from '@/components/ui/Button';
import { Backdrop, Logo, Spotlight, stagger } from '@/components/fx';
import { useQuizStore, useQuizActions, useQuizSetupForm, useQuizLoading, useQuizError } from '@/stores/quizStore';
import { categoryApi } from '@/utils/questionApi';
import { QuizSetupFormData, QuizCategory, DifficultyLevel } from '@/types/quiz';
import { Segmented } from './Segmented';
import { ErrorNote } from './quizUi';

interface QuizSetupProps {
  onSessionCreated?: (sessionId: string) => void;
}

type Mix = 'mixed' | 'easy' | 'medium' | 'hard';

const MIX_LEVELS: Record<Mix, DifficultyLevel[]> = {
  mixed: [1, 2, 3],
  easy: [1],
  medium: [2],
  hard: [3],
};
const MIX_LABEL: Record<Mix, string> = { mixed: 'Mixed', easy: 'Easy', medium: 'Medium', hard: 'Hard' };

export const QuizSetup: React.FC<QuizSetupProps> = ({ onSessionCreated }) => {
  const setupForm = useQuizSetupForm();
  const isLoading = useQuizLoading();
  const error = useQuizError();
  const session = useQuizStore((state) => state.session);
  const { createSession, startSession, updateSetupForm, resetSetupForm } = useQuizActions();

  const [categories, setCategories] = useState<QuizCategory[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [categoryError, setCategoryError] = useState<string | null>(null);

  // Round options (defaults match the previous fixed setup: 10 questions, mixed, 30s)
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [mix, setMix] = useState<Mix>('mixed');
  const [seconds, setSeconds] = useState<number>(30);

  // Load categories on component mount
  useEffect(() => {
    const loadCategories = async () => {
      try {
        setLoadingCategories(true);
        setCategoryError(null);

        const response = await categoryApi.getAll();
        const categoriesWithCount = response.map((cat) => ({
          id: cat.id,
          name: cat.name,
          slug: cat.slug,
          description: cat.description || '',
          icon: cat.icon || '',
          color: cat.color || '#0ea5e9',
          questionCount: 0, // Will be updated when we have real data
        }));

        setCategories(categoriesWithCount);
      } catch (err) {
        setCategoryError('Failed to load categories');
        console.error('Error loading categories:', err);
      } finally {
        setLoadingCategories(false);
      }
    };

    loadCategories();
  }, []);

  const handleInputChange = (field: keyof QuizSetupFormData, value: any) => {
    updateSetupForm({ [field]: value });
  };

  const handleCategoryToggle = (categoryId: string) => {
    const currentCategories = setupForm.selectedCategories;
    const isSelected = currentCategories.includes(categoryId);

    const newCategories = isSelected
      ? currentCategories.filter((id) => id !== categoryId)
      : [...currentCategories, categoryId];

    handleInputChange('selectedCategories', newCategories);
  };

  const handleSelectAllCategories = () => {
    handleInputChange('selectedCategories', categories.map((cat) => cat.id));
  };

  const handleDeselectAllCategories = () => {
    handleInputChange('selectedCategories', []);
  };

  const handleSubmit = async (e?: React.FormEvent, categoryIdsOverride?: string[]) => {
    if (e?.preventDefault) {
      e.preventDefault();
    }

    // Override lets "Surprise Me" start immediately without waiting for state to flush
    const selectedIds = categoryIdsOverride ?? setupForm.selectedCategories;

    if (selectedIds.length === 0) {
      toast.error('Please select at least one category');
      return;
    }

    try {
      await createSession({
        totalQuestions: questionCount,
        categoryIds: selectedIds,
        difficultyLevels: MIX_LEVELS[mix],
        questionTypes: ['MULTIPLE_CHOICE', 'TRUE_FALSE'], // Popular question types
        shuffleQuestions: true, // Always shuffle for variety
        allowPause: true, // Always allow pause
        showExplanations: true, // Always show explanations for learning
        timePerQuestion: seconds,
        title:
          selectedIds.length === categories.length
            ? 'Random Mix Quiz'
            : `${categories.filter((c) => selectedIds.includes(c.id)).map((c) => c.name).join(' & ')} Quiz`,
      });

      // Session will be available in the store after creation
      const created = useQuizStore.getState().session;
      if (created) {
        onSessionCreated?.(created.id);
      }
    } catch (err) {
      console.error('Failed to create quiz session:', err);
    }
  };

  const handleStartQuiz = async () => {
    if (!session) return;

    try {
      await startSession(session.id);
    } catch (err) {
      console.error('Failed to start quiz session:', err);
    }
  };

  const handleSurprise = () => {
    const allCategoryIds = categories.map((cat) => cat.id);
    handleInputChange('selectedCategories', allCategoryIds);
    handleSubmit(undefined, allCategoryIds);
  };

  const TopBar = (
    <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
      <Logo href="/dashboard" />
      <Link
        href="/dashboard"
        className="group inline-flex items-center gap-2 rounded-lg px-3 py-2 font-mono text-xs uppercase tracking-widest text-ink-400 transition-colors hover:text-ink-50"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
        Dashboard
      </Link>
    </header>
  );

  // ---------- Loading ----------
  if (loadingCategories) {
    return (
      <div className="relative min-h-screen">
        <Backdrop />
        {TopBar}
        <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6" aria-busy="true" aria-label="Loading quiz setup">
          <div className="skeleton mb-3 h-4 w-24" />
          <div className="skeleton mb-10 h-16 w-3/4 max-w-xl" />
          <div className="skeleton mb-8 h-36 w-full rounded-3xl" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="skeleton h-36 rounded-2xl" style={{ animationDelay: `${i * 80}ms` }} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ---------- Session created: confirm + launch ----------
  if (session && session.status === 'CREATED') {
    const selectedCategoryNames = categories
      .filter((cat) => session.categoryIds.includes(cat.id))
      .map((cat) => cat.name)
      .slice(0, 3)
      .join(', ');

    return (
      <div className="relative flex min-h-screen flex-col">
        <Backdrop intense />
        {TopBar}
        <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 pb-16 sm:px-6">
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="relative overflow-hidden rounded-3xl bg-ink-900 p-6 text-center ring-1 ring-white/10 sm:p-10"
          >
            <div className="pointer-events-none absolute -top-24 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-volt-400/20 blur-3xl" />
            <div className="relative">
              <div className="eyebrow mb-4 flex items-center justify-center gap-2 text-volt-400">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping-slow rounded-full bg-volt-400" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-volt-400" />
                </span>
                Round locked in
              </div>
              <h1 className="display text-5xl sm:text-6xl">Ready when you are.</h1>
              <p className="mx-auto mt-5 max-w-md text-balance text-lg text-ink-300">
                <span className="num font-semibold text-ink-50">{session.totalQuestions}</span> questions on{' '}
                <span className="text-ink-50">{selectedCategoryNames || 'your selected topics'}</span>.
              </p>

              <dl className="mt-8 grid grid-cols-3 gap-2 text-left sm:gap-3">
                {[
                  { k: 'Per question', v: session.timePerQuestion ? `${session.timePerQuestion}s` : '∞' },
                  { k: 'Pauseable', v: session.allowPause ? 'Yes' : 'No' },
                  { k: 'Explanations', v: session.showExplanations ? 'On' : 'Off' },
                ].map((s) => (
                  <div key={s.k} className="rounded-xl bg-ink-950/60 p-3 ring-1 ring-white/[0.06] sm:p-4">
                    <dt className="eyebrow !text-[10px]">{s.k}</dt>
                    <dd className="num mt-1 text-xl font-bold text-ink-50 sm:text-2xl">{s.v}</dd>
                  </div>
                ))}
              </dl>

              <div className="mt-8 flex flex-col gap-3">
                <Button
                  type="button"
                  size="lg"
                  onClick={handleStartQuiz}
                  disabled={isLoading}
                  isLoading={isLoading}
                  loadingText="Starting…"
                  rightIcon={<ArrowRightIcon className="h-5 w-5" />}
                  className="w-full !py-4 text-lg"
                >
                  Start the quiz
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    resetSetupForm();
                    // Reset session state to go back to setup
                    useQuizStore.setState({ session: null });
                  }}
                  disabled={isLoading}
                  leftIcon={<ArrowLeftIcon className="h-4 w-4" />}
                  className="w-full"
                >
                  Choose different topics
                </Button>
              </div>

              {error && <div className="mt-4"><ErrorNote>{error}</ErrorNote></div>}
            </div>
          </motion.div>
        </main>
      </div>
    );
  }

  const selectedCount = setupForm.selectedCategories.length;
  const allSelected = selectedCount === categories.length && categories.length > 0;

  return (
    <div className="relative min-h-screen pb-40">
      <Backdrop />
      {TopBar}

      <motion.main
        variants={stagger.container(0.08)}
        initial="hidden"
        animate="show"
        className="mx-auto max-w-6xl px-4 sm:px-6"
      >
        {/* Heading */}
        <motion.div variants={stagger.item} className="max-w-3xl pt-4 sm:pt-8">
          <div className="eyebrow mb-4 text-volt-400">New game · Solo</div>
          <h1 className="display text-[clamp(2.75rem,8vw,5.5rem)]">
            Pick your <span className="gradient-text">arena.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-ink-300">
            Choose the topics, set the pressure, and go. Every answer is timed and explained.
          </p>
        </motion.div>

        {(error || categoryError) && (
          <motion.div variants={stagger.item} className="mt-6 max-w-3xl">
            <ErrorNote>{error || categoryError}</ErrorNote>
          </motion.div>
        )}

        {/* Surprise me */}
        <motion.div variants={stagger.item} className="mt-10">
          <Spotlight className="rounded-3xl">
            <motion.button
              type="button"
              onClick={handleSurprise}
              disabled={isLoading || categories.length === 0}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.985 }}
              transition={{ type: 'spring', stiffness: 400, damping: 28 }}
              className="group relative flex w-full items-center gap-5 overflow-hidden rounded-3xl bg-volt-400 p-5 text-left text-ink-950 shadow-[0_6px_0_0_#7f9a0f,0_30px_60px_-24px_rgba(214,255,58,0.5)] disabled:opacity-50 sm:gap-8 sm:p-8"
            >
              {/* Giant ghost die */}
              <svg
                aria-hidden
                viewBox="0 0 64 64"
                className="pointer-events-none absolute -right-6 -top-8 h-48 w-48 rotate-12 text-ink-950/10 transition-transform duration-700 ease-spring group-hover:rotate-[24deg] group-hover:scale-110 sm:-right-2 sm:h-64 sm:w-64"
              >
                <rect x="6" y="6" width="52" height="52" rx="14" fill="currentColor" />
                {[[20, 20], [44, 20], [32, 32], [20, 44], [44, 44]].map(([cx, cy]) => (
                  <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="4.5" fill="#d6ff3a" />
                ))}
              </svg>
              <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-ink-950 text-volt-400 transition-transform duration-500 ease-spring group-hover:rotate-[-12deg] sm:h-16 sm:w-16">
                <BoltIcon className="h-7 w-7 sm:h-8 sm:w-8" />
              </div>
              <div className="relative min-w-0 flex-1">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] opacity-70">Fastest way in</div>
                <div className="display mt-1 text-3xl sm:text-5xl">Surprise me</div>
                <p className="mt-1 max-w-md text-sm font-medium opacity-75 sm:text-base">
                  A random mix from every category. One tap, instant start.
                </p>
              </div>
              <ArrowRightIcon className="relative hidden h-8 w-8 shrink-0 transition-transform duration-300 group-hover:translate-x-1.5 sm:block" />
            </motion.button>
          </Spotlight>
        </motion.div>

        {/* Round settings */}
        <motion.section variants={stagger.item} aria-label="Round settings" className="mt-10 grid gap-5 rounded-2xl bg-ink-900/70 p-5 ring-1 ring-white/[0.07] backdrop-blur sm:grid-cols-3 sm:p-6">
          <Segmented
            label="Questions"
            value={questionCount}
            onChange={setQuestionCount}
            options={[
              { value: 5, label: '5' },
              { value: 10, label: '10' },
              { value: 15, label: '15' },
            ]}
          />
          <Segmented
            label="Difficulty"
            value={mix}
            onChange={setMix}
            options={(Object.keys(MIX_LABEL) as Mix[]).map((m) => ({ value: m, label: MIX_LABEL[m] }))}
          />
          <Segmented
            label="Time / question"
            value={seconds}
            onChange={setSeconds}
            options={[
              { value: 15, label: '15s' },
              { value: 30, label: '30s' },
              { value: 45, label: '45s' },
            ]}
          />
        </motion.section>

        {/* Categories */}
        <motion.section variants={stagger.item} className="mt-14" aria-labelledby="topics-heading">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="eyebrow mb-2">Or choose your own</div>
              <h2 id="topics-heading" className="display text-3xl sm:text-4xl">Topics</h2>
            </div>
            {categories.length > 0 && (
              <div className="flex gap-1 font-mono text-xs uppercase tracking-widest">
                <button
                  type="button"
                  onClick={handleSelectAllCategories}
                  disabled={allSelected}
                  className="rounded-lg px-3 py-2 text-ink-300 transition-colors hover:bg-white/5 hover:text-ink-50 disabled:opacity-30"
                >
                  Select all
                </button>
                <button
                  type="button"
                  onClick={handleDeselectAllCategories}
                  disabled={selectedCount === 0}
                  className="rounded-lg px-3 py-2 text-ink-300 transition-colors hover:bg-white/5 hover:text-ink-50 disabled:opacity-30"
                >
                  Clear
                </button>
              </div>
            )}
          </div>

          {categories.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 p-10 text-center text-ink-400">
              No topics available yet.
            </div>
          ) : (
            <motion.div
              variants={stagger.container(0.04)}
              initial="hidden"
              animate="show"
              className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4"
              role="group"
              aria-label="Quiz topics"
            >
              {categories.map((category) => {
                const selected = setupForm.selectedCategories.includes(category.id);
                return (
                  <motion.button
                    key={category.id}
                    type="button"
                    variants={stagger.item}
                    onClick={() => handleCategoryToggle(category.id)}
                    aria-pressed={selected}
                    whileHover={{ y: -4 }}
                    whileTap={{ scale: 0.96 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                    className={
                      'group relative flex min-h-[9.5rem] flex-col items-start overflow-hidden rounded-2xl p-4 text-left ring-1 transition-colors duration-300 sm:p-5 ' +
                      (selected
                        ? 'bg-volt-400/[0.08] ring-2 ring-volt-400'
                        : 'bg-ink-900 ring-white/[0.07] hover:ring-white/25')
                    }
                  >
                    <AnimatePresence>
                      {selected && (
                        <motion.span
                          initial={{ scale: 0, rotate: -90 }}
                          animate={{ scale: 1, rotate: 0 }}
                          exit={{ scale: 0 }}
                          transition={{ type: 'spring', stiffness: 600, damping: 22 }}
                          className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-volt-400 text-ink-950"
                        >
                          <CheckIcon className="h-4 w-4" />
                        </motion.span>
                      )}
                    </AnimatePresence>
                    <span
                      className="text-4xl transition-transform duration-300 ease-spring group-hover:scale-110 group-hover:-rotate-6"
                      aria-hidden
                    >
                      {category.icon || '📚'}
                    </span>
                    <span className="mt-auto pt-4">
                      <span className="block font-display text-lg font-bold leading-tight tracking-tight text-ink-50">
                        {category.name}
                      </span>
                      {category.description && (
                        <span className="mt-1 line-clamp-2 block text-xs text-ink-400">{category.description}</span>
                      )}
                    </span>
                  </motion.button>
                );
              })}
            </motion.div>
          )}
        </motion.section>
      </motion.main>

      {/* Floating launch bar */}
      <AnimatePresence>
        {selectedCount > 0 && (
          <motion.div
            initial={{ y: 120, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 120, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            className="pb-safe fixed inset-x-0 bottom-0 z-40 px-3 sm:px-6"
          >
            <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 rounded-2xl bg-ink-800/90 p-3 pl-5 shadow-lift ring-1 ring-white/10 backdrop-blur-xl">
              <div className="min-w-0">
                <div className="num truncate text-sm font-semibold text-ink-50">
                  {selectedCount} {selectedCount === 1 ? 'topic' : 'topics'}
                </div>
                <div className="truncate font-mono text-[11px] uppercase tracking-wider text-ink-400">
                  {questionCount} Qs · {MIX_LABEL[mix]} · {seconds}s
                </div>
              </div>
              <Button
                onClick={() => handleSubmit()}
                disabled={isLoading}
                isLoading={isLoading}
                loadingText="Building…"
                size="lg"
                rightIcon={<ArrowRightIcon className="h-5 w-5" />}
                className="shrink-0 !px-5 sm:!px-8"
              >
                Start quiz
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
