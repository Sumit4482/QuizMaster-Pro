'use client';

import React, { useState, useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useGameStore } from '@/stores/gameStore';
import { Backdrop } from '@/components/fx';

interface GameStartingScreenProps {
  roomId: string;
}

export function GameStartingScreen({ roomId }: GameStartingScreenProps) {
  const [countdown, setCountdown] = useState(5); // Extra headroom so AI games can load
  const [isReady, setIsReady] = useState(false);
  const [loadingPhase, setLoadingPhase] = useState<'preparing' | 'ai_generating' | 'starting' | 'ready'>('preparing');
  const { currentGame, gameStatus } = useGameStore();
  const reduce = useReducedMotion();

  // Detect if this is an AI game
  const isAIGame = currentGame?.config?.useAI || false;
  const aiTopic = currentGame?.config?.aiTopic;

  // Loading phase management for better UX
  useEffect(() => {
    let phaseTimer: NodeJS.Timeout | undefined;

    if (countdown > 0) {
      if (isAIGame && loadingPhase === 'preparing') {
        setLoadingPhase('ai_generating');
        phaseTimer = setTimeout(() => setLoadingPhase('starting'), 2000);
      } else if (!isAIGame && loadingPhase === 'preparing') {
        setLoadingPhase('starting');
      }

      const timer = setTimeout(() => setCountdown((prev) => prev - 1), 1000);

      return () => {
        clearTimeout(timer);
        if (phaseTimer) clearTimeout(phaseTimer);
      };
    } else {
      setLoadingPhase('ready');
      setIsReady(true);
    }

    return undefined;
  }, [countdown, isAIGame, loadingPhase]);

  // Auto-transition effect - if game status changes to IN_PROGRESS, we're ready
  useEffect(() => {
    if (gameStatus === 'IN_PROGRESS') {
      setIsReady(true);
      setCountdown(0);
      setLoadingPhase('ready');
    }
  }, [gameStatus]);

  const showNumber = countdown > 0 && loadingPhase === 'starting';
  const showAI = loadingPhase === 'ai_generating';
  const showGo = isReady || loadingPhase === 'ready';

  const caption = showAI
    ? aiTopic
      ? `Writing questions about “${aiTopic}”`
      : 'Writing your questions'
    : showGo
      ? 'Loading first question'
      : 'Get ready';

  return (
    <div className="relative isolate flex min-h-[calc(100vh-8rem)] flex-col items-center justify-center overflow-hidden px-4 py-10 text-center">
      <Backdrop intense />

      {/* Radial pulse rings */}
      {!reduce && (
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 -z-0 h-[22rem] w-[22rem] -translate-x-1/2 -translate-y-[60%]">
          {[0, 1, 2, 3].map((i) => (
            <motion.span
              key={`${countdown}-${i}`}
              className="absolute inset-0 rounded-full border border-volt-400/40"
              initial={{ scale: 0.35, opacity: 0.7 }}
              animate={{ scale: 2.4, opacity: 0 }}
              transition={{ duration: 1.8, delay: i * 0.28, ease: 'easeOut' }}
            />
          ))}
        </div>
      )}

      <p className="eyebrow relative z-10 mb-3 text-volt-400">{isAIGame ? 'AI quiz' : 'Library quiz'}</p>

      <div className="relative z-10 flex h-56 items-center justify-center sm:h-72" aria-live="assertive" aria-atomic>
        <AnimatePresence mode="wait">
          {showAI && (
            <motion.div key="ai" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.1 }} className="w-72 space-y-3">
              <div className="skeleton h-4 w-full" />
              <div className="skeleton h-4 w-5/6" />
              <div className="skeleton h-4 w-2/3" />
              <div className="mt-5 grid grid-cols-2 gap-2">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="skeleton h-10" style={{ animationDelay: `${i * 0.15}s` }} />
                ))}
              </div>
            </motion.div>
          )}

          {showNumber && (
            <motion.span
              key={countdown}
              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 2.2, filter: 'blur(18px)' }}
              animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.55, filter: 'blur(14px)' }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="display gradient-text select-none text-[11rem] leading-none sm:text-[16rem]"
            >
              {countdown}
            </motion.span>
          )}

          {!showAI && !showNumber && showGo && (
            <motion.span
              key="go"
              initial={{ opacity: 0, scale: 0.4, rotate: -8 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 14 }}
              className="display select-none text-[8rem] text-volt-400 sm:text-[12rem]"
            >
              GO
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <p className="relative z-10 mt-2 font-display text-xl font-bold text-ink-100 sm:text-2xl">{caption}</p>

      {currentGame && (
        <motion.dl
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="relative z-10 mt-10 grid grid-cols-3 divide-x divide-white/10 rounded-2xl bg-ink-900/70 ring-1 ring-white/[0.07] backdrop-blur"
        >
          {[
            { k: 'Questions', v: currentGame.totalQuestions },
            { k: 'Players', v: currentGame.playerCount },
            { k: 'First up', v: `#${currentGame.currentQuestionIndex + 1}` },
          ].map((s) => (
            <div key={s.k} className="px-6 py-4 sm:px-10">
              <dd className="num text-3xl font-bold text-ink-50">{s.v}</dd>
              <dt className="eyebrow mt-1">{s.k}</dt>
            </div>
          ))}
        </motion.dl>
      )}

      <p className="relative z-10 mt-8 max-w-sm text-sm text-ink-500">
        Only correct answers score. Faster correct answers earn bonus points.
      </p>
    </div>
  );
}
