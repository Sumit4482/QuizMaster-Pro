'use client';

import React from 'react';
import { clsx } from 'clsx';
import { Button } from './Button';
import { LoadingSpinner } from './LoadingSpinner';
import { Spotlight } from '@/components/fx';
import { SPINNER_ON_VOLT } from '@/components/game/stage';
import { ArrowRightIcon, LockClosedIcon } from '@heroicons/react/24/outline';

export type RoomStatus = 'WAITING' | 'IN_PROGRESS' | 'FINISHED' | 'PAUSED';

export interface RoomData {
  id: string;
  code: string;
  name: string;
  currentPlayers: number;
  maxPlayers: number;
  isPrivate: boolean;
  hasPassword: boolean;
  status: RoomStatus;
  createdAt: string;
  gameType?: string;
}

interface RoomCardProps {
  room: RoomData;
  onJoin?: (room: RoomData) => void;
  isJoining?: boolean;
  className?: string;
}

const STATUS = {
  WAITING: { label: 'Open', dot: 'bg-success-400', text: 'text-success-400', live: true },
  IN_PROGRESS: { label: 'Playing', dot: 'bg-volt-400', text: 'text-volt-400', live: true },
  PAUSED: { label: 'Paused', dot: 'bg-warning-300', text: 'text-warning-300', live: false },
  FINISHED: { label: 'Finished', dot: 'bg-ink-500', text: 'text-ink-500', live: false },
} as const;

function formatTimeAgo(dateString: string) {
  const diffInMinutes = Math.floor((Date.now() - new Date(dateString).getTime()) / 60000);
  if (diffInMinutes < 1) return 'just now';
  if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `${diffInHours}h ago`;
  return `${Math.floor(diffInHours / 24)}d ago`;
}

export function RoomCard({ room, onJoin, isJoining = false, className = '' }: RoomCardProps) {
  const status = STATUS[room.status] ?? STATUS.FINISHED;
  const isFull = room.currentPlayers >= room.maxPlayers;
  const canJoin = room.status === 'WAITING' && !isFull;
  const joinText = canJoin
    ? 'Join room'
    : isFull && room.status === 'WAITING'
      ? 'Room full'
      : room.status === 'IN_PROGRESS'
        ? 'In progress'
        : room.status === 'PAUSED'
          ? 'Paused'
          : 'Ended';

  // One pip per seat up to 12; beyond that fall back to a bar
  const pips = Math.min(room.maxPlayers, 12);
  const filled = Math.min(room.currentPlayers, pips);

  return (
    <Spotlight
      className={clsx(
        'group relative flex flex-col overflow-hidden rounded-3xl bg-ink-900 p-5 ring-1 ring-white/[0.07] transition-[transform,box-shadow] duration-300 ease-out hover:-translate-y-1 hover:ring-white/20',
        !canJoin && 'opacity-80',
        className
      )}
    >
      {/* ticket notches */}
      <span aria-hidden className="absolute -left-2 top-[4.6rem] h-4 w-4 rounded-full bg-ink-950 ring-1 ring-white/[0.07]" />
      <span aria-hidden className="absolute -right-2 top-[4.6rem] h-4 w-4 rounded-full bg-ink-950 ring-1 ring-white/[0.07]" />

      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-display text-xl font-extrabold tracking-tight text-ink-50">{room.name}</h3>
          <p className="num mt-1 text-sm font-bold tracking-[0.25em] text-volt-400">{room.code}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {(room.isPrivate || room.hasPassword) && (
            <span title={room.hasPassword ? 'Password required' : 'Private room'} className="rounded-lg bg-warning-400/10 p-1.5 text-warning-300">
              <LockClosedIcon className="h-3.5 w-3.5" />
            </span>
          )}
          <span className={clsx('flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-widest', status.text)}>
            <span className="relative flex h-2 w-2">
              {status.live && <span className={clsx('absolute inline-flex h-full w-full animate-ping-slow rounded-full opacity-60', status.dot)} />}
              <span className={clsx('relative inline-flex h-2 w-2 rounded-full', status.dot)} />
            </span>
            {status.label}
          </span>
        </div>
      </div>

      <div className="my-3 border-t border-dashed border-white/10" />

      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">Players</p>
          <div className="flex items-center gap-1" aria-label={`${room.currentPlayers} of ${room.maxPlayers} players`}>
            {Array.from({ length: pips }).map((_, i) => (
              <span
                key={i}
                className={clsx('h-2.5 w-2.5 rounded-full transition-colors', i < filled ? (isFull ? 'bg-error-500' : 'bg-volt-400') : 'bg-white/10')}
              />
            ))}
          </div>
        </div>
        <div className="text-right">
          <p className="num text-2xl font-bold leading-none text-ink-50">
            {room.currentPlayers}
            <span className="text-ink-500">/{room.maxPlayers}</span>
          </p>
          <p className="num mt-1 text-[11px] uppercase tracking-wider text-ink-500">
            {formatTimeAgo(room.createdAt)}
            {room.gameType ? ` · ${room.gameType}` : ''}
          </p>
        </div>
      </div>

      <Button
        onClick={() => onJoin?.(room)}
        disabled={!canJoin || isJoining}
        className="mt-auto w-full"
        variant={canJoin ? 'primary' : 'secondary'}
        rightIcon={canJoin && !isJoining ? <ArrowRightIcon className="h-4 w-4" /> : undefined}
      >
        {isJoining ? <LoadingSpinner size="sm" className={SPINNER_ON_VOLT} /> : joinText}
      </Button>
    </Spotlight>
  );
}

export default RoomCard;
