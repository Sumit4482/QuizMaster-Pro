'use client';

import React, { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { clsx } from 'clsx';
import { useRoom } from '@/contexts/SocketContext';
import { Button } from '@/components/ui/Button';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { SPINNER_ON_VOLT } from '@/components/game/stage';
import { ArrowRightIcon } from '@heroicons/react/24/outline';

interface QuickJoinProps {
  onRoomJoined?: (room: any) => void;
  className?: string;
}

const CODE_LENGTH = 6;

export function QuickJoin({ onRoomJoined, className = '' }: QuickJoinProps) {
  const router = useRouter();
  const { joinRoom } = useRoom();
  const inputRef = useRef<HTMLInputElement>(null);
  const [roomCode, setRoomCode] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState('');

  const handleRoomCodeChange = (value: string) => {
    // Convert to uppercase and limit to 6 characters
    const formattedCode = value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);
    setRoomCode(formattedCode);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!roomCode || roomCode.trim().length === 0) {
      setError('Please enter a room code');
      return;
    }

    if (roomCode.length !== CODE_LENGTH) {
      setError('Room code must be exactly 6 characters long');
      return;
    }

    if (showPassword && !password.trim()) {
      setError('Password is required for this room');
      return;
    }

    setIsJoining(true);
    setError('');

    try {
      const room = await joinRoom(roomCode.toUpperCase(), password.trim() || undefined);

      router.push(`/room/${roomCode.toUpperCase()}`);

      onRoomJoined?.(room);

      setRoomCode('');
      setPassword('');
      setShowPassword(false);
    } catch (error: any) {
      console.error('Failed to join room:', error);

      const errorMessage = error.message || 'Failed to join room';

      if (errorMessage.includes('PASSWORD_REQUIRED') || errorMessage.includes('password') && !showPassword) {
        setShowPassword(true);
        setError('This room requires a password. Please enter it below.');
      } else if (errorMessage.includes('INVALID_PASSWORD') || (errorMessage.includes('password') && showPassword)) {
        setError('Incorrect password. Please check with the room host.');
      } else if (errorMessage.includes('ROOM_NOT_FOUND') || errorMessage.includes('not found')) {
        setError('Room not found. Please check the room code.');
      } else if (errorMessage.includes('ROOM_FULL') || errorMessage.includes('full')) {
        setError('This room is full. Please try another room.');
      } else if (errorMessage.includes('ROOM_FINISHED') || errorMessage.includes('finished')) {
        setError('This room has already finished.');
      } else if (errorMessage.includes('timeout') || errorMessage.includes('connection')) {
        setError('Connection timeout. Please check your internet and try again.');
      } else {
        setError(errorMessage);
      }
    } finally {
      setIsJoining(false);
    }
  };

  const isFormValid = roomCode.length === CODE_LENGTH && (!showPassword || password.trim());

  return (
    <div className={clsx('rounded-3xl bg-ink-900 p-5 ring-1 ring-white/[0.07] sm:p-6', className)}>
      <p className="eyebrow mb-2 text-volt-400">Got a code?</p>
      <h3 className="font-display text-2xl font-extrabold tracking-tight text-ink-50">Join a room</h3>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        {/* Six code tiles driven by one real input (so paste, autofill and mobile keyboards all work) */}
        <div className="relative" onClick={() => inputRef.current?.focus()}>
          <div className="grid grid-cols-6 gap-1.5 sm:gap-2" aria-hidden>
            {Array.from({ length: CODE_LENGTH }).map((_, i) => {
              const ch = roomCode[i];
              const active = focused && i === Math.min(roomCode.length, CODE_LENGTH - 1);
              return (
                <div
                  key={i}
                  className={clsx(
                    'relative flex h-14 items-center justify-center rounded-xl bg-ink-950/70 font-mono text-2xl font-bold ring-1 transition-all duration-150 sm:h-16 sm:text-3xl',
                    ch ? 'text-volt-400 ring-white/20' : 'text-ink-700 ring-white/[0.08]',
                    active && 'ring-2 ring-volt-400 shadow-[0_0_24px_-6px_rgba(214,255,58,0.6)]'
                  )}
                >
                  <AnimatePresence mode="popLayout" initial={false}>
                    {ch ? (
                      <motion.span
                        key={ch + i}
                        initial={{ y: -14, opacity: 0, scale: 0.7 }}
                        animate={{ y: 0, opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.7 }}
                        transition={{ type: 'spring', stiffness: 600, damping: 24 }}
                      >
                        {ch}
                      </motion.span>
                    ) : active ? (
                      <motion.span key="caret" className="h-7 w-0.5 bg-volt-400" animate={{ opacity: [1, 0, 1] }} transition={{ repeat: Infinity, duration: 1 }} />
                    ) : (
                      <span key="dot">·</span>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
          <input
            ref={inputRef}
            type="text"
            value={roomCode}
            onChange={(e) => handleRoomCodeChange(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            aria-label="Room code, 6 characters"
            maxLength={CODE_LENGTH}
            disabled={isJoining}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            inputMode="text"
            className="absolute inset-0 h-full w-full cursor-text opacity-0"
          />
        </div>

        <AnimatePresence initial={false}>
          {showPassword && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <label htmlFor="quickjoin-password" className="form-label mb-2">
                Room password
              </label>
              <input
                id="quickjoin-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Ask the host"
                disabled={isJoining}
                maxLength={100}
                className="form-input"
                autoFocus
              />
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {error && (
            <motion.p
              role="alert"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0, x: [0, -6, 6, -4, 4, 0] }}
              exit={{ opacity: 0 }}
              className="rounded-xl bg-error-500/10 px-3.5 py-2.5 text-sm text-error-300 ring-1 ring-error-500/25"
            >
              {error}
            </motion.p>
          )}
        </AnimatePresence>

        <Button
          type="submit"
          disabled={!isFormValid || isJoining}
          className="w-full"
          size="lg"
          rightIcon={isJoining ? undefined : <ArrowRightIcon className="h-4 w-4" />}
        >
          {isJoining ? <LoadingSpinner size="sm" className={SPINNER_ON_VOLT} /> : 'Join room'}
        </Button>
      </form>

      <p className="mt-4 text-xs text-ink-500">Codes are not case sensitive. Private rooms ask for a password.</p>
    </div>
  );
}
