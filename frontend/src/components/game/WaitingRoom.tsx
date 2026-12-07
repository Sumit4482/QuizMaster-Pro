'use client';

import React, { forwardRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { clsx } from 'clsx';
import { useGame } from '@/hooks/useGame';
import { useGameStore } from '@/stores/gameStore';
import { useSocket } from '@/hooks/useSocketSingleton';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/Button';
import { StartGameModal } from './StartGameModal';
import { GameStartingScreen } from './GameStartingScreen';
import { Avatar, CrownIcon } from './stage';
import { CountUp } from '@/components/fx';
import { GamePlayer } from '@/types/game';
import { clearRoomSession } from '@/utils/roomSession';
import toast from 'react-hot-toast';
import {
  ArrowLeftIcon,
  CheckIcon,
  ClipboardDocumentIcon,
  LinkIcon,
  PlayIcon,
  UserPlusIcon,
} from '@heroicons/react/24/outline';

interface WaitingRoomProps {
  roomId: string;
  roomName: string;
  roomCode: string;
  players: GamePlayer[];
  isHost: boolean;
  maxPlayers?: number;
}

/* ------------------------------------------------------------ Room code hero */

function RoomCodeHero({ code, waiting }: { code: string; waiting: boolean }) {
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  const copy = async (what: 'code' | 'link') => {
    const text = what === 'code' ? code : `${window.location.origin}/room/${code}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      toast.error('Copy failed. Select the code manually.');
    }
  };

  return (
    <div className="relative flex flex-col items-center text-center">
      {/* Ambient pulse while the room is still empty */}
      {waiting && (
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-[3.5rem] -z-10 h-40 w-40 -translate-x-1/2 -translate-y-1/2 sm:top-16">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="absolute inset-0 animate-ping-slow rounded-full border border-volt-400/30"
              style={{ animationDelay: `${i * 0.8}s` }}
            />
          ))}
        </div>
      )}

      <p className="eyebrow mb-4">Room code</p>

      <button
        type="button"
        onClick={() => copy('code')}
        aria-label={`Room code ${code.split('').join(' ')}. Click to copy`}
        className="group relative flex gap-1.5 rounded-3xl p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-volt-400 sm:gap-2.5"
      >
        {code.split('').map((ch, i) => (
          <motion.span
            key={i}
            initial={{ opacity: 0, y: 28, scale: 0.6, rotate: -6 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 18, delay: 0.08 * i + 0.1 }}
            className="flex h-[4.25rem] w-[3rem] items-center justify-center rounded-2xl bg-ink-800 font-mono text-4xl font-bold text-volt-400 shadow-[0_5px_0_0_#000,inset_0_1px_0_rgba(255,255,255,0.08)] ring-1 ring-white/10 transition-transform duration-200 group-hover:-translate-y-0.5 group-active:translate-y-1 sm:h-24 sm:w-[4.25rem] sm:text-6xl"
          >
            {ch}
          </motion.span>
        ))}
      </button>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <Button variant="secondary" size="sm" onClick={() => copy('code')} aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            {copied === 'code' ? (
              <motion.span key="ok" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} className="inline-flex items-center gap-2 text-volt-400">
                <CheckIcon className="h-4 w-4" /> Copied
              </motion.span>
            ) : (
              <motion.span key="cp" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="inline-flex items-center gap-2">
                <ClipboardDocumentIcon className="h-4 w-4" /> Copy code
              </motion.span>
            )}
          </AnimatePresence>
        </Button>
        <Button variant="outline" size="sm" onClick={() => copy('link')}>
          {copied === 'link' ? (
            <span className="inline-flex items-center gap-2 text-volt-400">
              <CheckIcon className="h-4 w-4" /> Link copied
            </span>
          ) : (
            <span className="inline-flex items-center gap-2">
              <LinkIcon className="h-4 w-4" /> Share invite link
            </span>
          )}
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- Player tile */

const PlayerTile = forwardRef<HTMLLIElement, { player: GamePlayer; isCurrentUser: boolean }>(function PlayerTile({ player, isCurrentUser }, ref) {
  const ready = player.status === 'READY';
  return (
    <motion.li
      ref={ref}
      layout
      initial={{ opacity: 0, scale: 0.8, y: 16 }}
      animate={{ opacity: player.isOnline ? 1 : 0.45, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.2 } }}
      transition={{ type: 'spring', stiffness: 400, damping: 28 }}
      className={clsx(
        'relative flex items-center gap-3 rounded-2xl p-3 pr-4 ring-1 transition-colors duration-300',
        ready ? 'bg-volt-400/[0.07] ring-volt-400/40' : 'bg-ink-900 ring-white/[0.07]',
        isCurrentUser && !ready && 'ring-white/25'
      )}
    >
      <div className="relative">
        <Avatar name={player.username} seed={player.userId} size={48} />
        {player.isHost && (
          <span className="absolute -right-1.5 -top-2 rotate-12 text-warning-300 drop-shadow" title="Host">
            <CrownIcon className="h-5 w-5" />
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-base font-bold text-ink-50">
          {player.username}
          {isCurrentUser && <span className="ml-1.5 font-mono text-[10px] font-medium uppercase tracking-widest text-ink-500">you</span>}
        </p>
        <p className={clsx('font-mono text-[11px] uppercase tracking-widest', ready ? 'text-volt-400' : 'text-ink-500')}>
          {!player.isOnline ? 'Offline' : ready ? 'Ready' : player.isHost ? 'Host · not ready' : 'Not ready'}
          {player.latency !== undefined && player.latency > 0 && player.isOnline && (
            <span className="ml-2 text-ink-600">{player.latency}ms</span>
          )}
        </p>
      </div>

      <AnimatePresence initial={false}>
        {ready && (
          <motion.span
            key="check"
            initial={{ scale: 0, rotate: -40 }}
            animate={{ scale: 1, rotate: 0 }}
            exit={{ scale: 0 }}
            transition={{ type: 'spring', stiffness: 600, damping: 16 }}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-volt-400 text-ink-950"
            aria-label="Ready"
          >
            <CheckIcon className="h-4 w-4 stroke-[3]" />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.li>
  );
});

const EmptySlot = forwardRef<HTMLLIElement, { index: number }>(function EmptySlot({ index }, ref) {
  return (
    <motion.li
      ref={ref}
      layout
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="flex items-center gap-3 rounded-2xl border border-dashed border-white/10 p-3 pr-4"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.03]">
        <UserPlusIcon className="h-5 w-5 animate-pulse text-ink-600" style={{ animationDelay: `${index * 0.3}s` }} />
      </div>
      <p className="font-mono text-[11px] uppercase tracking-widest text-ink-600">Waiting for player</p>
    </motion.li>
  );
});

/* ---------------------------------------------------------------- Ready bar */

function ReadyMeter({ ready, total }: { ready: number; total: number }) {
  const segments = Math.max(total, 1);
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="eyebrow">Ready check</span>
        <span className="num text-sm text-ink-300">
          <CountUp value={ready} duration={0.4} className="font-bold text-ink-50" />
          <span className="text-ink-500"> / {total}</span>
        </span>
      </div>
      <div className="flex gap-1" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={ready} aria-label="Players ready">
        {Array.from({ length: segments }).map((_, i) => (
          <motion.span
            key={i}
            initial={false}
            animate={{ backgroundColor: i < ready ? '#d6ff3a' : 'rgba(255,255,255,0.08)', scaleY: i < ready ? 1.15 : 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 28, delay: i * 0.03 }}
            className="h-2 flex-1 rounded-full"
            style={{ boxShadow: i < ready ? '0 0 12px rgba(214,255,58,0.45)' : undefined }}
          />
        ))}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- Main view */

export function WaitingRoom({ roomId, roomName, roomCode, players, isHost, maxPlayers = 20 }: WaitingRoomProps) {
  const router = useRouter();
  const { socket, connectionStatus } = useSocket();
  const { setPlayerReady } = useGame();
  const { user } = useAuth();
  const currentPlayer = useGameStore((state) => state.currentPlayer);
  const gameStatus = useGameStore((state) => state.gameStatus);
  const [showStartModal, setShowStartModal] = useState(false);
  const [isSettingReady, setIsSettingReady] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [isGeneratingAI] = useState(false);

  const onlinePlayers = players.filter((p) => p.isOnline);
  const readyPlayers = players.filter((p) => p.status === 'READY');
  const allPlayersReady = onlinePlayers.length > 0 && readyPlayers.length === onlinePlayers.length;
  const canStartGame = onlinePlayers.length >= 2 && isHost && allPlayersReady;

  // Get the current user's status from the room data (most reliable source)
  const currentUserInRoom = user ? players.find((p) => p.userId === user.id) : null;
  const currentUserStatus = currentUserInRoom?.status || currentPlayer?.status || 'WAITING';
  const iAmReady = currentUserStatus === 'READY';

  const handleReadyToggle = async () => {
    if (!user) return;
    setIsSettingReady(true);
    try {
      const newReadyState = currentUserStatus !== 'READY';
      await setPlayerReady(roomId, newReadyState);
    } catch (error) {
      console.error('Failed to toggle ready status:', error);
    } finally {
      setIsSettingReady(false);
    }
  };

  const handleStartGame = () => {
    if (!canStartGame) return;
    setShowStartModal(true);
  };

  const handleLeaveRoom = async () => {
    if (isLeaving) return;
    setIsLeaving(true);
    try {
      if (socket && connectionStatus.isConnected) {
        const response = await new Promise<any>((resolve, reject) => {
          const timeout = setTimeout(() => reject(new Error('Leave room timeout')), 5000);
          socket.emit('room:leave', { roomId }, (response: any) => {
            clearTimeout(timeout);
            resolve(response);
          });
        });
        if (!response.success) console.warn('Socket leave failed:', response.error);
      }
      clearRoomSession();
      router.push('/dashboard');
    } catch (err) {
      console.error('Failed to leave room:', err);
      router.push('/dashboard');
    } finally {
      setIsLeaving(false);
    }
  };

  if (gameStatus === 'STARTING') {
    return <GameStartingScreen roomId={roomId} />;
  }

  if (isGeneratingAI) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
        <div className="skeleton mb-6 h-3 w-48" />
        <h2 className="font-display text-3xl font-extrabold">Writing your questions…</h2>
        <p className="mt-2 text-ink-400">AI is drafting a custom quiz. This takes a few seconds.</p>
      </div>
    );
  }

  // One contextual line instead of a stack of coloured alert boxes
  const hint = (() => {
    const waitingOn = onlinePlayers.length - readyPlayers.length;
    if (onlinePlayers.length < 2) return { tone: 'idle', text: `Need ${2 - onlinePlayers.length} more player${onlinePlayers.length === 1 ? '' : 's'}. Share the code to get things moving.` };
    if (allPlayersReady) return { tone: 'go', text: isHost ? 'Everyone is ready. Hit start when you are.' : 'Everyone is ready. Waiting for the host to start.' };
    if (!iAmReady) return { tone: 'nudge', text: 'Tap "I\'m ready" so the host knows you are good to go.' };
    return { tone: 'wait', text: `You are ready. Waiting on ${waitingOn} more player${waitingOn === 1 ? '' : 's'}.` };
  })();

  const emptySlots = Math.max(0, Math.min(maxPlayers - players.length, players.length < 4 ? 4 - players.length : 2));

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-4 sm:px-6 sm:pt-8">
      {/* Hero */}
      <section className="mb-10 sm:mb-14">
        <p className="eyebrow mb-1 text-center text-volt-400">{roomName}</p>
        <RoomCodeHero code={roomCode} waiting={onlinePlayers.length < 2} />
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {/* Roster */}
        <section aria-labelledby="roster-title" className="min-w-0">
          <div className="mb-4 flex items-end justify-between">
            <h2 id="roster-title" className="font-display text-2xl font-extrabold tracking-tight">
              The lineup
            </h2>
            <span className="num text-sm text-ink-400">
              <CountUp value={onlinePlayers.length} duration={0.4} className="font-bold text-ink-50" /> / {maxPlayers}
            </span>
          </div>

          <ul className="grid gap-3 sm:grid-cols-2">
            <AnimatePresence mode="popLayout" initial={false}>
              {players.map((player) => (
                <PlayerTile
                  key={player.userId}
                  player={player}
                  isCurrentUser={player.userId === currentPlayer?.userId || player.userId === user?.id}
                />
              ))}
              {Array.from({ length: emptySlots }).map((_, i) => (
                <EmptySlot key={`empty-${i}`} index={i} />
              ))}
            </AnimatePresence>
          </ul>
        </section>

        {/* Control deck */}
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-3xl bg-ink-900 p-5 ring-1 ring-white/[0.07]">
            <ReadyMeter ready={readyPlayers.length} total={Math.max(onlinePlayers.length, 1)} />

            <p
              aria-live="polite"
              className={clsx(
                'mt-5 rounded-xl px-3.5 py-3 text-sm leading-snug',
                hint.tone === 'go' ? 'bg-volt-400/10 text-volt-300' : 'bg-white/[0.04] text-ink-300'
              )}
            >
              {hint.text}
            </p>

            <div className="mt-5 space-y-3">
              {user && (
                <Button
                  onClick={handleReadyToggle}
                  disabled={isSettingReady}
                  variant={iAmReady ? 'secondary' : 'outline'}
                  size="lg"
                  className="w-full"
                >
                  {iAmReady ? <CheckIcon className="h-5 w-5 text-volt-400" /> : null}
                  {isSettingReady ? 'Updating…' : iAmReady ? "You're ready (tap to undo)" : "I'm ready"}
                </Button>
              )}

              {isHost && (
                <motion.div animate={canStartGame ? { scale: [1, 1.025, 1] } : {}} transition={{ repeat: Infinity, duration: 1.6 }}>
                  <Button
                    onClick={handleStartGame}
                    disabled={!canStartGame}
                    variant="primary"
                    size="lg"
                    className="w-full !py-5 font-display text-lg font-extrabold"
                    leftIcon={<PlayIcon className="h-5 w-5" />}
                  >
                    Start game
                  </Button>
                </motion.div>
              )}
              {isHost && !canStartGame && (
                <p className="text-center font-mono text-[11px] uppercase tracking-widest text-ink-500">
                  {onlinePlayers.length < 2 ? 'Needs 2+ players' : `${onlinePlayers.length - readyPlayers.length} not ready`}
                </p>
              )}
            </div>

            <div className="mt-5 border-t border-white/[0.07] pt-4">
              <Button
                onClick={handleLeaveRoom}
                variant="ghost"
                size="sm"
                disabled={isLeaving}
                className="w-full !text-error-400 hover:!bg-error-500/10"
                leftIcon={<ArrowLeftIcon className="h-4 w-4" />}
              >
                {isLeaving ? 'Leaving…' : 'Leave room'}
              </Button>
            </div>
          </div>

          <ol className="mt-4 space-y-2.5 px-1 text-sm text-ink-400">
            {[
              'Share the code. Friends join from the dashboard.',
              'Everyone hits ready.',
              isHost ? 'You pick topic and difficulty, then start.' : 'Host picks the quiz, then it starts.',
              'Only correct answers score. Faster ones earn bonus points.',
            ].map((t, i) => (
              <li key={i} className="flex gap-3">
                <span className="num mt-px text-xs font-semibold text-ink-600">0{i + 1}</span>
                <span>{t}</span>
              </li>
            ))}
          </ol>
        </aside>
      </div>

      <StartGameModal
        isOpen={showStartModal}
        onClose={() => setShowStartModal(false)}
        roomId={roomId}
        playerCount={onlinePlayers.length}
      />
    </div>
  );
}
