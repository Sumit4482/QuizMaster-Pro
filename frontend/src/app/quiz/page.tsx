'use client';

import React, { Suspense, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { QuizSetup } from '@/components/quiz/QuizSetup';
import { QuizGameplay } from '@/components/quiz/QuizGameplay';
import { QuizResults } from '@/components/quiz/QuizResults';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import toast from 'react-hot-toast';
import { AnimatePresence, motion } from 'framer-motion';
import { Backdrop } from '@/components/fx';
import { 
  useQuizStore, 
  useQuizGamePhase, 
  useQuizSession, 
  useQuizActions, 
  useQuizLoading,
  useQuizError 
} from '@/stores/quizStore';

function QuizPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  
  const gamePhase = useQuizGamePhase();
  const session = useQuizSession();
  const isLoading = useQuizLoading();
  const error = useQuizError();
  const { loadSession, resumeSession, setGamePhase, resetQuizState } = useQuizActions();

  const sessionId = searchParams?.get('session');
  const action = searchParams?.get('action'); // 'new', 'continue', 'results'

  // Handle URL parameters and initialize quiz state
  useEffect(() => {
    const initializeQuiz = async () => {
      if (sessionId) {
        try {
          await loadSession(sessionId);
          
          // Determine phase based on session status and URL action
          const currentSession = useQuizStore.getState().session;
          if (currentSession) {
            if (action === 'results' || currentSession.status === 'COMPLETED') {
              setGamePhase('results');
            } else if (currentSession.status === 'IN_PROGRESS') {
              setGamePhase('playing');
            } else if (currentSession.status === 'PAUSED') {
              setGamePhase('paused');
            } else if (currentSession.status === 'CREATED') {
              setGamePhase('setup');
            }
          }
        } catch (err) {
          console.error('Failed to load session:', err);
          // Redirect to setup if session can't be loaded
          setGamePhase('setup');
          router.replace('/quiz');
        }
      } else {
        // No session ID, start with setup
        setGamePhase('setup');
      }
    };

    initializeQuiz();
  }, [sessionId, action, loadSession, setGamePhase, router]);

  // Handle session creation from setup
  const handleSessionCreated = (newSessionId: string) => {
    // Update URL with session ID
    router.push(`/quiz?session=${newSessionId}`);
    setGamePhase('setup'); // Stay in setup phase until user explicitly starts
  };

  // Handle quiz start
  const handleQuizStart = () => {
    setGamePhase('playing');
  };

  // Handle quiz completion
  const handleQuizComplete = () => {
    setGamePhase('results');
    // Update URL to reflect results view
    if (session) {
      router.push(`/quiz?session=${session.id}&action=results`);
    }
  };

  // Handle quiz pause
  const handleQuizPause = () => {
    setGamePhase('paused');
  };

  // Handle quiz resume
  const handleQuizResume = async () => {
    // The overlay button must resume the server session too, otherwise it stays PAUSED
    const current = useQuizStore.getState().session;
    if (current?.status === 'PAUSED') {
      try {
        await resumeSession(current.id);
      } catch {
        toast.error('Could not resume. Try again.');
        return;
      }
    }
    setGamePhase('playing');
  };

  // Handle go to dashboard
  const handleGoToDashboard = () => {
    router.push('/dashboard');
  };

  // Handle retake quiz
  const handleRetakeQuiz = () => {
    if (session) {
      // Create new session with same configuration
      resetQuizState();
      setGamePhase('setup');
      router.push('/quiz');
    }
  };

  // Handle new quiz
  const handleNewQuiz = () => {
    resetQuizState();
    setGamePhase('setup');
    router.push('/quiz');
  };

  // Handle view history
  const handleViewHistory = () => {
    router.push('/dashboard?tab=history');
  };

  // Loading state
  if (isLoading && !session) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center gap-4">
        <Backdrop />
        <LoadingSpinner size="lg" />
        <div className="eyebrow animate-pulse">Loading quiz</div>
      </div>
    );
  }

  // Error state
  if (error && gamePhase !== 'setup') {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
        <Backdrop />
        <div className="eyebrow text-error-400">Something broke</div>
        <h1 className="display max-w-xl text-4xl sm:text-5xl">We lost the thread.</h1>
        <p role="alert" className="max-w-md text-ink-300">{error}</p>
        <div className="flex gap-3">
          <button onClick={() => window.location.reload()} className="btn-primary px-5 py-2.5">
            Retry
          </button>
          <button onClick={handleNewQuiz} className="btn-secondary px-5 py-2.5">
            New quiz
          </button>
        </div>
      </div>
    );
  }

  // Render appropriate component based on game phase
  return (
    <div className="min-h-screen bg-ink-950">
      {gamePhase === 'setup' && (
        <QuizSetup onSessionCreated={handleSessionCreated} />
      )}

      {(gamePhase === 'playing' || gamePhase === 'paused') && session && (
        <div className="relative">
          <AnimatePresence>
            {gamePhase === 'paused' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/80 px-4 backdrop-blur-2xl"
                role="dialog"
                aria-modal="true"
                aria-labelledby="paused-title"
              >
                <motion.div
                  initial={{ opacity: 0, y: 30, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 20, scale: 0.96 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 24 }}
                  className="w-full max-w-md rounded-3xl bg-ink-900 p-8 text-center shadow-lift ring-1 ring-white/10"
                >
                  <div className="eyebrow mb-3 text-warning-400">Clock stopped</div>
                  <h2 id="paused-title" className="display text-6xl">Paused.</h2>
                  <p className="mx-auto mt-4 max-w-xs text-ink-300">
                    Your progress is saved. Take a breather and pick up where you left off.
                  </p>
                  <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                    <button onClick={handleQuizResume} className="btn-primary flex-1 py-3">
                      Resume quiz
                    </button>
                    <button onClick={handleNewQuiz} className="btn-secondary flex-1 py-3">
                      Exit quiz
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          <QuizGameplay
            sessionId={session.id}
            onQuizComplete={handleQuizComplete}
            onPause={handleQuizPause}
            onResume={handleQuizResume}
          />
        </div>
      )}

      {(gamePhase === 'results' || gamePhase === 'completed') && session && (
        <QuizResults
          sessionId={session.id}
          onRetakeQuiz={handleRetakeQuiz}
          onNewQuiz={handleNewQuiz}
          onViewHistory={handleViewHistory}
          onDashboard={handleGoToDashboard}
        />
      )}
    </div>
  );
}

export default function QuizPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <LoadingSpinner size="lg" />
        </div>
      }
    >
      <QuizPageContent />
    </Suspense>
  );
}
