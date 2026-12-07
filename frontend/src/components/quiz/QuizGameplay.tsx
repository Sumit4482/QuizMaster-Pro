'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import toast from 'react-hot-toast';
import { AnimatePresence, motion } from 'framer-motion';
import {
  PauseIcon,
  PlayIcon,
  ForwardIcon,
  LightBulbIcon,
  CheckIcon,
  XMarkIcon,
  ArrowRightIcon,
} from '@heroicons/react/24/solid';
import { Button } from '@/components/ui/Button';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Backdrop, CountUp, LogoMark, fireConfetti } from '@/components/fx';
import {
  useQuizSession,
  useCurrentQuestion,
  useQuizActions,
  useQuizStore,
  useQuizLoading,
  useQuizError,
} from '@/stores/quizStore';
import { useTimer } from '@/hooks/useTimer';
import { getQuestionTypeLabel } from '@/types/quiz';
import { DifficultyPill, MetaPill, ErrorNote } from './quizUi';

interface QuizGameplayProps {
  sessionId: string;
  onQuizComplete?: () => void;
  onPause?: () => void;
  onResume?: () => void;
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

const norm = (v: unknown) => String(v ?? '').trim().toLowerCase();

export const QuizGameplay: React.FC<QuizGameplayProps> = ({
  sessionId,
  onQuizComplete,
  onPause,
  onResume,
}) => {
  const session = useQuizSession();
  const currentQuestion = useCurrentQuestion();
  const isLoading = useQuizLoading();
  const error = useQuizError();
  const lastSubmittedAnswer = useQuizStore((state) => state.lastSubmittedAnswer);
  const userAnswers = useQuizStore((state) => state.userAnswers);
  const {
    loadSession,
    loadCurrentQuestion,
    startSession,
    pauseSession,
    resumeSession,
    submitAnswer,
  } = useQuizActions();

  const [selectedAnswer, setSelectedAnswer] = useState<any>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [isResuming, setIsResuming] = useState(false);

  const tileRefs = useRef<Record<string, HTMLElement | null>>({});
  const feedbackRef = useRef<HTMLDivElement | null>(null);

  // Load session and current question on mount
  useEffect(() => {
    const initializeQuiz = async () => {
      try {
        await loadSession(sessionId);
        const currentSession = useQuizStore.getState().session;

        if (currentSession?.status === 'CREATED') {
          await startSession(sessionId);
        }

        await loadCurrentQuestion();
      } catch (err) {
        console.error('Failed to initialize quiz:', err);
      }
    };

    initializeQuiz();
  }, [sessionId, loadSession, startSession, loadCurrentQuestion]);

  // Timer for questions with time limits
  const questionTimer = useTimer({
    duration: session?.timePerQuestion || 30,
    onComplete: handleTimeUp,
    onWarning: () => {
      /* visual warning is driven by timeRemaining below */
    },
  });

  // Restart the clock whenever the session returns to IN_PROGRESS (resume button here or the pause overlay)
  useEffect(() => {
    if (session?.status === 'IN_PROGRESS') questionTimer.resume();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.status]);

  // New question on screen: clear per-question UI state
  useEffect(() => {
    setSelectedAnswer(null);
    setShowFeedback(false);
    setHintsUsed(0);
    setShowHint(false);
  }, [currentQuestion?.id]);

  // Start timer when question loads
  useEffect(() => {
    if (currentQuestion && session?.timePerQuestion) {
      questionTimer.reset();
      questionTimer.start(session.timePerQuestion);
    }
    return () => {
      // Clean up timer when component unmounts or question changes
      questionTimer.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQuestion?.id, session?.timePerQuestion]);

  function handleTimeUp() {
    // The timer keeps the onComplete it was started with, i.e. a stale render's closure (showFeedback still true
    // from the previous question, empty selection...). Always run the latest version instead.
    timeUpRef.current();
  }

  const locked = showFeedback || isSubmitting || isResuming;

  const getOptions = (): string[] => {
    if (!currentQuestion?.options) return [];
    const raw = Array.isArray(currentQuestion.options)
      ? currentQuestion.options
      : currentQuestion.options.options || [];
    return raw.map((o: any) => (typeof o === 'string' ? o : o?.text ?? String(o)));
  };

  const handleMultipleChoiceSelect = (optionIndex: number) => {
    if (locked) return;

    // Get the actual option text instead of just the index
    if (currentQuestion?.options) {
      const options = getOptions();
      setSelectedAnswer(options[optionIndex]);
    } else {
      setSelectedAnswer(optionIndex);
    }
  };

  const handleTrueFalseSelect = (value: boolean) => {
    if (locked) return;
    setSelectedAnswer(value);
  };

  const handleTextInputChange = (value: string) => {
    if (locked) return;
    setSelectedAnswer(value);
  };

  // Synchronous lock: state-based guards are stale between two events in the same tick (Enter + click, timer + key)
  const submittingRef = useRef(false);
  const timeUpRef = useRef<() => void>(() => {});

  const handleSubmitAnswer = async (isSkipped = false, forcedTimeTaken?: number) => {
    if (!currentQuestion || !session || isSubmitting || isResuming || showFeedback || submittingRef.current) return;

    if (!isSkipped && selectedAnswer === null) {
      toast.error('Pick an answer first');
      return;
    }

    // Extra safety check: if session is paused, don't allow submission
    if (session.status === 'PAUSED') {
      console.warn('Cannot submit answer: session is paused');
      return;
    }

    submittingRef.current = true;
    try {
      setIsSubmitting(true);
      // Time spent comes from this component's clock (pause-aware), not the store's separate timer
      const limit = session.timePerQuestion || 0;
      const timeTaken = forcedTimeTaken !== undefined ? forcedTimeTaken : limit
        ? Math.min(limit, Math.max(0, Math.round(limit - questionTimer.timeRemaining)))
        : undefined;
      questionTimer.stop();

      await submitAnswer({
        questionId: currentQuestion.id,
        timeTaken,
        userAnswer: isSkipped ? null : selectedAnswer,
        hintsUsed,
        skipped: isSkipped,
      });

      // Feedback stays up until the store swaps in the next question; the reset lives in the
      // currentQuestion?.id effect below, so no timer here can unlock a stale question.
      setShowFeedback(true);
    } catch (err) {
      console.error('Failed to submit answer:', err);
      toast.error('Answer not saved. Syncing with the server…');
      setSelectedAnswer(null);
      // Re-sync: the server may already have recorded this answer (duplicate submit)
      loadSession(sessionId).catch(() => {});
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  // Time ran out: lock in whatever is selected, otherwise skip, then the store moves on to the next question
  timeUpRef.current = () => {
    if (!currentQuestion || isSubmitting || isResuming || showFeedback) return;
    const hasSelection = selectedAnswer !== null && selectedAnswer !== '';
    handleSubmitAnswer(!hasSelection, session?.timePerQuestion || undefined);
  };

  const handlePause = async () => {
    if (!session || session.status !== 'IN_PROGRESS') return;

    try {
      questionTimer.pause();
      await pauseSession(sessionId);
      onPause?.();
    } catch (err) {
      console.error('Failed to pause quiz:', err);
      // Resume the timer if pause failed
      questionTimer.resume();
      toast.error('Could not pause the quiz. Try again.');
    }
  };

  const handleResume = async () => {
    if (!session || session.status !== 'PAUSED' || isResuming) return;

    try {
      setIsResuming(true);
      await resumeSession(sessionId);

      // Wait a brief moment for the state to update and then verify
      await new Promise((resolve) => setTimeout(resolve, 100));

      // Verify the session was resumed successfully
      const updatedSession = useQuizStore.getState().session;
      if (updatedSession?.status === 'IN_PROGRESS') {
        questionTimer.resume();
        onResume?.();
      } else {
        throw new Error('Session failed to resume properly');
      }
    } catch (err) {
      console.error('Failed to resume quiz:', err);
      toast.error('Could not resume. Refresh the page and try again.');
    } finally {
      setIsResuming(false);
    }
  };

  const handleUseHint = () => {
    if (currentQuestion?.hints && hintsUsed < (currentQuestion.hints as string[]).length) {
      setHintsUsed(hintsUsed + 1);
      setShowHint(true);
    }
  };

  // ---- Keyboard: A–D / 1–4 choose, T/F for true-false, Enter locks in ----
  const kbRef = useRef({ handleMultipleChoiceSelect, handleTrueFalseSelect, handleSubmitAnswer, selectedAnswer, locked });
  kbRef.current = { handleMultipleChoiceSelect, handleTrueFalseSelect, handleSubmitAnswer, selectedAnswer, locked };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = kbRef.current;
      if (k.locked || !currentQuestion || session?.status !== 'IN_PROGRESS') return;

      const key = e.key.toLowerCase();
      if (currentQuestion.questionType === 'MULTIPLE_CHOICE') {
        const idx = /^[1-6]$/.test(key) ? Number(key) - 1 : 'abcdef'.indexOf(key);
        if (idx >= 0 && idx < getOptions().length && key.length === 1) {
          e.preventDefault();
          k.handleMultipleChoiceSelect(idx);
          return;
        }
      }
      if (currentQuestion.questionType === 'TRUE_FALSE') {
        if (key === 't' || key === '1') { e.preventDefault(); k.handleTrueFalseSelect(true); return; }
        if (key === 'f' || key === '2') { e.preventDefault(); k.handleTrueFalseSelect(false); return; }
      }
      if (key === 'enter' && k.selectedAnswer !== null) {
        e.preventDefault();
        k.handleSubmitAnswer(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQuestion?.id, currentQuestion?.questionType, session?.status]);

  // On short screens the feedback panel opens under the floating action bar: bring it into view
  useEffect(() => {
    if (!showFeedback) return;
    const id = window.setTimeout(() => {
      const el = feedbackRef.current;
      if (!el) return;
      const bottom = el.getBoundingClientRect().bottom;
      if (bottom > window.innerHeight - 110) {
        window.scrollBy({ top: bottom - window.innerHeight + 140, behavior: 'smooth' });
      }
    }, 500);
    return () => window.clearTimeout(id);
  }, [showFeedback]);

  // ---- Correct answer: confetti from the chosen tile ----
  useEffect(() => {
    if (!showFeedback || !lastSubmittedAnswer?.isCorrect) return;
    const key = String(selectedAnswer);
    const el = tileRefs.current[key];
    if (el) {
      const r = el.getBoundingClientRect();
      fireConfetti({ x: r.left + r.width / 2, y: r.top + r.height / 2, count: 46, power: 11, spread: Math.PI * 1.2 });
    } else {
      fireConfetti({ count: 46, power: 11 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showFeedback]);

  // Consecutive correct answers ending at the latest
  const streak = useMemo(() => {
    let s = 0;
    for (let i = userAnswers.length - 1; i >= 0; i--) {
      if (userAnswers[i]?.isCorrect) s++;
      else break;
    }
    return s;
  }, [userAnswers]);

  if (isLoading || !session) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center gap-4">
        <Backdrop />
        <LoadingSpinner size="lg" />
        <div className="eyebrow animate-pulse">Loading quiz</div>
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

  if (!currentQuestion) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center gap-5 px-6 text-center">
        <Backdrop intense />
        <div className="eyebrow text-volt-400">Final whistle</div>
        <h1 className="display text-5xl sm:text-6xl">Quiz complete.</h1>
        <Button size="lg" onClick={onQuizComplete} rightIcon={<ArrowRightIcon className="h-5 w-5" />}>
          See results
        </Button>
      </div>
    );
  }

  const total = session.totalQuestions;
  const displayIndex = showFeedback ? Math.max(0, session.questionsAnswered - 1) : session.currentQuestionIndex;
  const duration = session.timePerQuestion || 0;
  const remaining = questionTimer.timeRemaining;
  const timerPct = duration ? Math.max(0, Math.min(100, (remaining / duration) * 100)) : 100;
  const urgent = !!duration && remaining <= 5 && !showFeedback;
  const warn = !!duration && remaining <= 10 && !urgent;
  const options = getOptions();
  const correctAnswerText = lastSubmittedAnswer?.correctAnswer;
  const wasCorrect = !!lastSubmittedAnswer?.isCorrect;
  const skipped = showFeedback && selectedAnswer === null;
  const paused = session.status === 'PAUSED';

  // Tile state for MC / TF
  const tileState = (answer: unknown, isTrueFalse = false): 'idle' | 'selected' | 'correct' | 'wrong' | 'dim' => {
    if (!showFeedback) return selectedAnswer !== null && selectedAnswer === answer ? 'selected' : 'idle';
    const isChosen = selectedAnswer !== null && selectedAnswer === answer;
    const isRight = correctAnswerText !== undefined && correctAnswerText !== null
      ? norm(answer) === norm(correctAnswerText)
      : wasCorrect && isChosen;
    if (isRight) return 'correct';
    if (isChosen) return 'wrong';
    void isTrueFalse;
    return 'dim';
  };

  const tileClass = (state: ReturnType<typeof tileState>) =>
    ({
      idle: 'bg-ink-900 ring-1 ring-white/10 hover:ring-white/30',
      selected: 'bg-volt-400/10 ring-2 ring-volt-400 shadow-[0_0_40px_-12px_rgba(214,255,58,0.55)]',
      correct: 'bg-success-400/15 ring-2 ring-success-400 shadow-[0_0_44px_-10px_rgba(61,220,151,0.6)] animate-pop',
      wrong: 'bg-error-500/15 ring-2 ring-error-500 animate-shake',
      dim: 'bg-ink-900 ring-1 ring-white/5 opacity-40',
    })[state];

  const keyClass = (state: ReturnType<typeof tileState>) =>
    ({
      idle: '',
      selected: '!border-volt-400 !bg-volt-400 !text-ink-950',
      correct: '!border-success-400 !bg-success-400 !text-ink-950',
      wrong: '!border-error-500 !bg-error-500 !text-ink-950',
      dim: '',
    })[state];

  const hints = (currentQuestion.hints as string[] | undefined) || [];

  const renderMultipleChoice = () => (
    <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="Answer options">
      {options.map((optionText, index) => {
        const state = tileState(optionText);
        return (
          <motion.button
            key={`${currentQuestion.id}-${index}`}
            ref={(el) => { tileRefs.current[optionText] = el; }}
            type="button"
            onClick={() => handleMultipleChoiceSelect(index)}
            disabled={locked}
            aria-pressed={state === 'selected'}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: state === 'dim' ? 0.4 : 1, y: 0 }}
            transition={{ delay: 0.12 + index * 0.06, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            whileHover={locked ? undefined : { y: -3 }}
            whileTap={locked ? undefined : { scale: 0.975 }}
            className={`group relative flex items-center gap-4 rounded-2xl p-4 text-left transition-[background-color,box-shadow] duration-300 disabled:cursor-default sm:p-5 ${tileClass(state)}`}
          >
            <span className={`keycap shrink-0 transition-colors duration-200 ${keyClass(state)}`}>
              {state === 'correct' ? <CheckIcon className="h-4 w-4" /> : state === 'wrong' ? <XMarkIcon className="h-4 w-4" /> : LETTERS[index]}
            </span>
            <span className="min-w-0 flex-1 text-base font-semibold leading-snug text-ink-50 sm:text-lg">{optionText}</span>
          </motion.button>
        );
      })}
    </div>
  );

  const renderTrueFalse = () => (
    <div className="grid grid-cols-2 gap-3 sm:gap-4" role="group" aria-label="True or false">
      {[true, false].map((val, i) => {
        const state = tileState(val, true);
        return (
          <motion.button
            key={String(val)}
            ref={(el) => { tileRefs.current[String(val)] = el; }}
            type="button"
            onClick={() => handleTrueFalseSelect(val)}
            disabled={locked}
            aria-pressed={state === 'selected'}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: state === 'dim' ? 0.4 : 1, y: 0 }}
            transition={{ delay: 0.12 + i * 0.08, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            whileHover={locked ? undefined : { y: -4 }}
            whileTap={locked ? undefined : { scale: 0.97 }}
            className={`group relative flex min-h-[9rem] flex-col items-center justify-center gap-2 rounded-3xl p-6 transition-[background-color,box-shadow] duration-300 disabled:cursor-default sm:min-h-[12rem] ${tileClass(state)}`}
          >
            <span
              className={`display text-6xl sm:text-8xl ${
                state === 'correct' ? 'text-success-400' : state === 'wrong' ? 'text-error-400' : val ? 'text-success-400' : 'text-error-400'
              }`}
              aria-hidden
            >
              {val ? '✓' : '✗'}
            </span>
            <span className="display text-3xl sm:text-4xl">{val ? 'True' : 'False'}</span>
            <span className={`keycap absolute left-3 top-3 ${keyClass(state)}`}>{val ? 'T' : 'F'}</span>
          </motion.button>
        );
      })}
    </div>
  );

  const renderTextInput = () => (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
      <label htmlFor="quiz-text-answer" className="sr-only">Your answer</label>
      <input
        id="quiz-text-answer"
        type="text"
        autoFocus
        autoComplete="off"
        value={selectedAnswer || ''}
        onChange={(e) => handleTextInputChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && selectedAnswer) { e.preventDefault(); handleSubmitAnswer(false); }
        }}
        disabled={locked}
        placeholder="Type your answer…"
        className={`w-full border-0 border-b-2 bg-transparent px-1 py-4 font-display text-3xl font-bold tracking-tight text-ink-50 placeholder-ink-600 outline-none transition-colors duration-300 focus:ring-0 sm:text-5xl ${
          showFeedback ? (wasCorrect ? 'border-success-400 text-success-400' : 'border-error-500 text-error-400 animate-shake') : 'border-ink-600 focus:border-volt-400'
        }`}
      />
    </motion.div>
  );

  const renderQuestion = () => {
    switch (currentQuestion.questionType) {
      case 'MULTIPLE_CHOICE':
        return renderMultipleChoice();
      case 'TRUE_FALSE':
        return renderTrueFalse();
      case 'TEXT_INPUT':
        return renderTextInput();
      default:
        return <div className="text-ink-400">Unsupported question type</div>;
    }
  };

  const scoring = lastSubmittedAnswer?.scoring;
  const advanceSeconds = session.showExplanations ? 3 : 1.5;

  return (
    <div className="relative flex min-h-screen flex-col">
      <Backdrop />

      {/* ---------- HUD ---------- */}
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-ink-950/80 backdrop-blur-xl">
        {/* Draining timer */}
        {duration > 0 && (
          <div className="h-1 w-full bg-white/[0.06]" role="progressbar" aria-label="Time remaining" aria-valuemin={0} aria-valuemax={duration} aria-valuenow={remaining}>
            <div
              className={`h-full ${urgent ? 'animate-pulse bg-error-500 shadow-[0_0_16px_rgba(255,90,95,0.8)]' : warn ? 'bg-warning-400' : 'bg-volt-400 shadow-[0_0_14px_rgba(214,255,58,0.6)]'}`}
              style={{ width: `${timerPct}%`, transition: 'width 1s linear, background-color .3s' }}
            />
          </div>
        )}

        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-3 sm:gap-5 sm:px-6">
          <LogoMark className="hidden h-7 w-7 shrink-0 sm:block" />

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="eyebrow !text-ink-300">
                Q <span className="num text-ink-50">{String(displayIndex + 1).padStart(2, '0')}</span>
                <span className="text-ink-600"> / {String(total).padStart(2, '0')}</span>
              </span>
              {paused && <span className="rounded bg-warning-400/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-warning-400">Paused</span>}
              <span className="hidden truncate text-xs text-ink-500 sm:inline">{session.title || 'Quiz'}</span>
            </div>
            {/* Segment tracker */}
            <div className="mt-2 flex gap-1" aria-hidden>
              {Array.from({ length: total }).map((_, i) => {
                let cls = 'bg-white/10';
                if (i < displayIndex || (i === displayIndex && showFeedback)) {
                  const ok = i === displayIndex ? wasCorrect : userAnswers[i]?.isCorrect;
                  cls = ok === true ? 'bg-success-400' : ok === false ? 'bg-error-500' : 'bg-volt-400/60';
                } else if (i === displayIndex) {
                  cls = 'bg-volt-400';
                }
                return (
                  <motion.span
                    key={i}
                    layout
                    animate={{ scaleY: i === displayIndex ? 1.6 : 1 }}
                    className={`h-1 flex-1 origin-center rounded-full transition-colors duration-500 ${cls}`}
                  />
                );
              })}
            </div>
          </div>

          {/* Streak */}
          <AnimatePresence>
            {streak >= 2 && (
              <motion.div
                key={streak}
                initial={{ scale: 0.4, opacity: 0, y: 8 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.6, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 500, damping: 20 }}
                className="flex items-center gap-1 rounded-full bg-flame/15 px-2.5 py-1 text-flame ring-1 ring-flame/30"
                title={`${streak} correct in a row`}
              >
                <span className="animate-flicker text-base leading-none" aria-hidden>🔥</span>
                <span className="num text-sm font-bold">{streak}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Score */}
          <div className="relative text-right">
            <div className="eyebrow !text-[10px]">Score</div>
            <div className="num text-xl font-bold leading-none text-volt-400 sm:text-2xl">
              <CountUp value={session.totalScore} duration={0.7} />
            </div>
            <AnimatePresence>
              {showFeedback && wasCorrect && lastSubmittedAnswer && (
                <motion.span
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: -18 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.5 }}
                  className="num pointer-events-none absolute right-0 top-0 text-sm font-bold text-success-400"
                >
                  +{lastSubmittedAnswer.pointsEarned}
                </motion.span>
              )}
            </AnimatePresence>
          </div>

          {/* Timer digits */}
          {duration > 0 && (
            <div
              className={`num w-[3.2rem] shrink-0 text-right text-3xl font-bold leading-none sm:w-16 sm:text-4xl ${
                urgent ? 'animate-pulse text-error-400' : warn ? 'text-warning-400' : 'text-ink-50'
              }`}
              aria-hidden
            >
              {String(Math.max(0, Math.ceil(remaining))).padStart(2, '0')}
            </div>
          )}
        </div>
      </header>

      {/* ---------- Stage ---------- */}
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pb-44 pt-8 sm:px-6 sm:pt-12">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={currentQuestion.id}
            initial={{ opacity: 0, x: 70, filter: 'blur(10px)' }}
            animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, x: -70, filter: 'blur(10px)' }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="mb-5 flex flex-wrap items-center gap-2">
              <DifficultyPill level={currentQuestion.difficultyLevel} />
              <MetaPill>{getQuestionTypeLabel(currentQuestion.questionType)}</MetaPill>
              <MetaPill className="!text-volt-400">{currentQuestion.points} pts</MetaPill>
              {currentQuestion.categories?.[0] && <MetaPill>{currentQuestion.categories[0].name}</MetaPill>}
            </div>

            <h1 className="display mb-8 text-balance text-[clamp(1.9rem,5.2vw,3.4rem)] !leading-[1.02] sm:mb-10">
              {currentQuestion.questionText}
            </h1>

            {renderQuestion()}
          </motion.div>
        </AnimatePresence>

        {/* Hint */}
        {!showFeedback && hints.length > 0 && hintsUsed < hints.length && (
          <div className="mt-6">
            <button
              type="button"
              onClick={handleUseHint}
              disabled={locked}
              className="inline-flex items-center gap-2 rounded-lg px-3 py-2 font-mono text-xs uppercase tracking-widest text-warning-400 transition-colors hover:bg-warning-400/10 disabled:opacity-40"
            >
              <LightBulbIcon className="h-4 w-4" />
              Use a hint · {hints.length - hintsUsed} left
            </button>
          </div>
        )}
        <AnimatePresence>
          {!showFeedback && showHint && hintsUsed > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-3 overflow-hidden"
            >
              <div className="flex gap-3 rounded-xl border border-warning-400/25 bg-warning-400/10 p-4 text-warning-200">
                <LightBulbIcon className="mt-0.5 h-5 w-5 shrink-0 text-warning-400" />
                <p>{hints[hintsUsed - 1]}</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ---------- Feedback ---------- */}
        <div ref={feedbackRef} aria-live="polite" aria-atomic="true">
          <AnimatePresence>
            {showFeedback && lastSubmittedAnswer && (
              <motion.div
                initial={{ opacity: 0, y: 24, height: 0 }}
                animate={{ opacity: 1, y: 0, height: 'auto' }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="mt-8 overflow-hidden"
              >
                <div
                  className={`relative overflow-hidden rounded-2xl p-5 ring-1 sm:p-6 ${
                    wasCorrect ? 'bg-success-400/10 ring-success-400/40' : skipped ? 'bg-warning-400/10 ring-warning-400/30' : 'bg-error-500/10 ring-error-500/40'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <span
                      className={`display text-3xl sm:text-4xl ${wasCorrect ? 'text-success-400' : skipped ? 'text-warning-400' : 'text-error-400'}`}
                    >
                      {wasCorrect ? 'Correct.' : skipped ? 'Skipped.' : 'Not quite.'}
                    </span>
                    <span className="num rounded-md bg-ink-950/60 px-2 py-1 text-sm font-bold text-ink-50">
                      +{lastSubmittedAnswer.pointsEarned} pts
                    </span>
                    {scoring && (
                      <span className="flex flex-wrap gap-1.5 font-mono text-[11px] uppercase tracking-wider text-ink-400">
                        {scoring.timeBonus > 0 && <span>speed +{scoring.timeBonus}</span>}
                        {scoring.streakBonus > 0 && <span>streak +{scoring.streakBonus}</span>}
                        {scoring.difficultyBonus > 0 && <span>level +{scoring.difficultyBonus}</span>}
                      </span>
                    )}
                  </div>

                  {!wasCorrect && correctAnswerText !== undefined && correctAnswerText !== null && (
                    <p className="mt-3 text-ink-200">
                      <span className="eyebrow mr-2">Answer</span>
                      <span className="font-semibold text-success-400">{String(correctAnswerText)}</span>
                    </p>
                  )}

                  {lastSubmittedAnswer.explanation && (
                    <p className="mt-3 max-w-2xl text-ink-300">{lastSubmittedAnswer.explanation}</p>
                  )}

                  {/* Auto-advance countdown */}
                  <div className="mt-5 h-0.5 w-full overflow-hidden rounded-full bg-white/10">
                    <motion.div
                      initial={{ width: '100%' }}
                      animate={{ width: '0%' }}
                      transition={{ duration: advanceSeconds, ease: 'linear' }}
                      className={`h-full ${wasCorrect ? 'bg-success-400' : 'bg-ink-300'}`}
                    />
                  </div>
                  <div className="eyebrow mt-2 !text-[10px]">Next question loading…</div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* ---------- Action bar ---------- */}
      <div className="pb-safe fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-ink-950 via-ink-950/90 to-transparent px-3 pt-10 sm:px-6">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 rounded-2xl bg-ink-800/90 p-2 shadow-lift ring-1 ring-white/10 backdrop-blur-xl">
          <div className="flex items-center gap-1">
            {session.allowPause && session.status === 'IN_PROGRESS' && (
              <Button variant="ghost" size="sm" onClick={handlePause} disabled={isSubmitting || showFeedback || isResuming} leftIcon={<PauseIcon className="h-4 w-4" />} aria-label="Pause quiz">
                <span className="hidden sm:inline">Pause</span>
              </Button>
            )}
            {paused && (
              <Button variant="secondary" size="sm" onClick={handleResume} disabled={isSubmitting || isResuming} leftIcon={<PlayIcon className="h-4 w-4" />}>
                {isResuming ? 'Resuming…' : 'Resume'}
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={() => handleSubmitAnswer(true)} disabled={isSubmitting || showFeedback || isResuming || paused} leftIcon={<ForwardIcon className="h-4 w-4" />}>
              Skip
            </Button>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-ink-500 md:flex">
              {currentQuestion.questionType === 'MULTIPLE_CHOICE' && <><span className="keycap !h-6 !min-w-[1.5rem] !text-[10px]">A–D</span> choose</>}
              {currentQuestion.questionType === 'TRUE_FALSE' && <><span className="keycap !h-6 !min-w-[1.5rem] !text-[10px]">T/F</span> choose</>}
              <span className="keycap !h-6 !min-w-[1.5rem] !text-[10px]">↵</span> lock in
            </span>
            <Button
              onClick={() => handleSubmitAnswer(false)}
              disabled={isSubmitting || showFeedback || selectedAnswer === null || selectedAnswer === '' || isResuming || paused}
              isLoading={isSubmitting}
              loadingText="Locking…"
              rightIcon={<ArrowRightIcon className="h-4 w-4" />}
              className="!px-6"
            >
              Lock in
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
