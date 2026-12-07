'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useGame } from '@/hooks/useGame';
import { useGameStore } from '@/stores/gameStore';
import { useSocket } from '@/hooks/useSocketSingleton';
import { useAuth } from '@/hooks/useAuth';
import { WaitingRoom } from './WaitingRoom';
import { LiveGame } from './LiveGame';
import { GameResults } from './GameResults';
import { GameStartingScreen } from './GameStartingScreen';
import { AnimatePresence, motion } from 'framer-motion';
import { Backdrop, LogoMark } from '@/components/fx';
import { Button } from '@/components/ui/Button';
import { GameStatus, GamePlayer, PlayerStatus } from '@/types/game';
import { Room } from '@/types/room';
import { clearRoomSession } from '@/utils/roomSession';
import { toast } from 'react-hot-toast';
import {
  ExclamationTriangleIcon,
  ArrowLeftIcon
} from '@heroicons/react/24/outline';

interface GameProps {
  room: Room;
}

export function Game({ room }: GameProps) {
  const router = useRouter();
  const { socket, connectionStatus } = useSocket();
  const { leaveGame, getGameState } = useGame();
  const { user } = useAuth();
  
  const {
    currentGame,
    gameStatus,
    isInGame,
    currentPlayer,
    isHost,
    isLoading,
    error,
    gameEnd
  } = useGameStore();
  
  const [isLeaving, setIsLeaving] = useState(false);
  const [showError, setShowError] = useState(false);

  // Initialize game state when component mounts
  useEffect(() => {
    if (socket && connectionStatus.isConnected && room.id) {
      // Check if there's an active game in this room
      if (room.status === 'IN_PROGRESS' && room.quizId) {
        // Try to join existing game
        getGameState(room.id);
      }
    }
  }, [socket, connectionStatus.isConnected, room.id, room.status, room.quizId, getGameState]);

  // Initialize current player from room participants if not set
  useEffect(() => {
    if (user?.id && room.participants && !currentPlayer) {
      const players = roomPlayersToGamePlayers(room.participants);
      const myPlayer = players.find(p => p.userId === user.id);
      if (myPlayer) {
        useGameStore.getState().actions.setCurrentPlayer(myPlayer);
        console.log('🎮 Initialized current player from room:', myPlayer.username, myPlayer.isHost ? '(HOST)' : '(PLAYER)');
      }
    }
  }, [user?.id, room.participants, currentPlayer]);

  // Handle connection issues
  useEffect(() => {
    if (!connectionStatus.isConnected && isInGame) {
      setShowError(true);
    } else {
      setShowError(false);
    }
  }, [connectionStatus.isConnected, isInGame]);

  // Auto-hide error after 5 seconds
  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => {
        useGameStore.getState().actions.setError(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
    return () => {}; // Return empty cleanup function if no error
  }, [error]);

  const handleLeaveGame = async () => {
    if (isLeaving) return;
    
    setIsLeaving(true);
    try {
      // First try to leave via socket
      if (socket && connectionStatus.isConnected) {
        const response = await new Promise<any>((resolve, reject) => {
          const timeout = setTimeout(() => {
            reject(new Error('Leave room timeout'));
          }, 5000);

          socket.emit('room:leave', { roomId: room.id }, (response: any) => {
            clearTimeout(timeout);
            resolve(response);
          });
        });

        if (!response.success) {
          console.warn('Socket leave failed:', response.error);
        }
      }

      // Also try game leave if there's an active game
      if (currentGame) {
        await leaveGame(room.id);
      }
      
      // Clear room session and navigate to dashboard
      clearRoomSession();
      router.push('/dashboard');
    } catch (err) {
      console.error('Failed to leave room/game:', err);
      // Still navigate away even if leaving failed
      router.push('/dashboard');
    } finally {
      setIsLeaving(false);
    }
  };

  const handlePlayAgain = () => {
    // Reset game state and show waiting room
    useGameStore.getState().actions.clearGame();
    // The waiting room will be shown automatically
  };

  const handlePlayNextQuiz = () => {
    // Clear current game state but keep the room active
    useGameStore.getState().actions.clearGame();
    // Navigate back to waiting room where players can start a new quiz
    toast.success('Ready for next quiz! Configure new settings in the waiting room.');
  };

  // Convert room participants to game players format
  const roomPlayersToGamePlayers = (participants: Map<string, any> | Record<string, any> | undefined): GamePlayer[] => {
    if (!participants) {
      console.log('⚠️ No participants provided to roomPlayersToGamePlayers');
      return [];
    }

    // Handle both Map and Object formats (Socket.io serialization converts Maps to Objects)
    let participantValues: any[];
    if (participants instanceof Map) {
      participantValues = Array.from(participants.values());
    } else if (typeof participants === 'object') {
      participantValues = Object.values(participants);
    } else {
      console.log('⚠️ Invalid participants format:', typeof participants);
      return [];
    }

    console.log('🎮 Converting participants to game players:', {
      count: participantValues.length,
      participants: participantValues.map(p => ({ id: p.userId, username: p.username, role: p.role, isOnline: p.isOnline }))
    });

    const gamePlayers = participantValues
      .filter(participant => {
        // Ensure participant has required fields
        if (!participant.userId || !participant.username) {
          console.warn('⚠️ Invalid participant data:', participant);
          return false;
        }
        return true;
      })
      .map((participant, index) => ({
        userId: participant.userId,
        username: participant.username,
        socketId: participant.socketId || '',
        status: (participant.isReady ? 'READY' : 'WAITING') as PlayerStatus,
        joinedAt: participant.joinedAt ? new Date(participant.joinedAt) : new Date(),
        score: 0,
        rank: index + 1,
        accuracy: 0,
        averageResponseTime: 0,
        totalTimeTaken: 0,
        averageTime: 0,
        currentStreak: 0,
        bestStreak: 0,
        questionsAnswered: 0,
        correctAnswers: 0,
        answers: new Map(),
        timeBonuses: 0,
        streakBonuses: 0,
        hintsUsed: 0,
        latency: 0,
        lastPing: new Date(),
        isHost: participant.role === 'HOST',
        isOnline: Boolean(participant.isOnline),
        canAnswer: true,
        canChat: true,
        lastActivity: participant.lastActivity ? new Date(participant.lastActivity) : new Date()
      }));

    console.log('✅ Converted to game players:', {
      count: gamePlayers.length,
      players: gamePlayers.map(p => ({ id: p.userId, username: p.username, isHost: p.isHost, isOnline: p.isOnline }))
    });

    return gamePlayers;
  };

  // Error state
  if (!connectionStatus.isConnected && !currentGame) {
    return (
      <div className="relative isolate mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-6 text-center">
        <Backdrop />
        <span className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-error-500/10 ring-1 ring-error-500/30">
          <ExclamationTriangleIcon className="h-8 w-8 text-error-400" />
        </span>
        <h2 className="font-display text-4xl font-extrabold tracking-tight">Signal lost</h2>
        <p className="mb-8 mt-3 text-ink-400">You&apos;ve been disconnected from the game. Check your connection and jump back in.</p>
        <Button onClick={() => window.location.reload()} variant="primary" size="lg">
          Reconnect
        </Button>
      </div>
    );
  }

  // Loading state
  if (isLoading && !currentGame) {
    return <StageLoading text="Loading game" />;
  }

  // Which "screen" are we on? Drives the cross-fade between them.
  const stageKey =
    gameStatus === 'FINISHED' && gameEnd
      ? 'results'
      : currentGame && (gameStatus === 'IN_PROGRESS' || gameStatus === 'QUESTION_BREAK' || gameStatus === 'PAUSED')
        ? 'live'
        : gameStatus === 'STARTING'
          ? 'starting'
          : 'lobby';

  // Render based on game status
  const renderGameContent = () => {
    // Safety check - if no room data, show loading
    if (!room) {
      return <StageLoading text="Loading room" />;
    }

    // Game finished - show results
    if (gameStatus === 'FINISHED' && gameEnd) {
      return (
        <GameResults
          result={gameEnd.finalResults}
          currentPlayer={currentPlayer}
          onLeaveGame={handleLeaveGame}
          onPlayNextQuiz={handlePlayNextQuiz}
          {...(isHost ? { onPlayAgain: handlePlayAgain } : {})}
        />
      );
    }

    // Active game - show live game interface
    if (currentGame && (gameStatus === 'IN_PROGRESS' || gameStatus === 'QUESTION_BREAK' || gameStatus === 'PAUSED')) {
      return <LiveGame roomId={room.id} />;
    }

    // Game starting - show countdown and preparation screen
    if (gameStatus === 'STARTING') {
      return <GameStartingScreen roomId={room.id} />;
    }

    // Default to waiting room
    console.log('🏠 Rendering waiting room - Current state:', {
      gameStatus,
      hasCurrentGame: !!currentGame,
      isInGame,
      roomStatus: room.status,
      roomId: room.id
    });
    
    console.log('🎯 About to convert participants to players:', {
      hasCurrentGame: !!currentGame,
      roomParticipants: room.participants,
      participantsSize: room.participants instanceof Map ? room.participants.size : 
                      typeof room.participants === 'object' ? Object.keys(room.participants).length : 'unknown',
      participantsType: room.participants instanceof Map ? 'Map' : typeof room.participants
    });
    
    const players = currentGame ? currentGame.players : roomPlayersToGamePlayers(room.participants);
    
    console.log('✅ Players after conversion:', {
      playersCount: players.length,
      players: players.map(p => ({ id: p.userId, username: p.username, isHost: p.isHost, isOnline: p.isOnline }))
    });
    
    // Debug: Check if creator is properly showing up
    if (players.length === 0) {
      console.log('⚠️ No players in UI - Room data:', {
        participantsSize: room.participants instanceof Map ? room.participants.size : 
                        typeof room.participants === 'object' ? Object.keys(room.participants).length : 'unknown',
        participantsType: room.participants instanceof Map ? 'Map' : typeof room.participants,
        currentPlayers: room.currentPlayers,
        roomId: room.id,
        roomCode: room.code,
        rawParticipants: room.participants
      });
    }

    // Set current player if not already set in game store
    if (!currentPlayer && players.length > 0) {
      const myPlayer = players.find(p => p.userId === user?.id);
      if (myPlayer) {
        useGameStore.getState().actions.setCurrentPlayer(myPlayer);
        console.log('🔧 Setting current player from room participants:', myPlayer.username);
      }
    }
    
    return (
      <WaitingRoom
        roomId={room.id}
        roomName={room.name}
        roomCode={room.code}
        players={players}
        isHost={players.some(p => p.userId === user?.id && p.isHost)}
        maxPlayers={room.maxPlayers}
      />
    );
  };

  return (
    <div className="relative isolate min-h-screen">
      <Backdrop />

      {/* Top bar */}
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-ink-950/75 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <LogoMark className="hidden h-7 w-7 sm:block" />
            <Button
              onClick={handleLeaveGame}
              variant="ghost"
              size="sm"
              disabled={isLeaving}
              className="!text-ink-300 hover:!text-error-400"
              leftIcon={<ArrowLeftIcon className="h-4 w-4" />}
            >
              {isLeaving ? 'Leaving…' : 'Leave'}
            </Button>
            <span className="hidden h-5 w-px bg-white/10 sm:block" />
            <span className="eyebrow hidden sm:inline">Room</span>
            <span className="num rounded-md bg-ink-800 px-2 py-1 text-sm font-bold tracking-[0.2em] text-volt-400">{room.code}</span>
          </div>

          <div className="flex items-center gap-4">
            {currentGame && (
              <span className="eyebrow hidden sm:inline">{gameStatus.replace('_', ' ')}</span>
            )}
            <span className="flex items-center gap-2" role="status" aria-live="polite">
              <span className="relative flex h-2 w-2">
                {connectionStatus.isConnected && <span className="absolute inline-flex h-full w-full animate-ping-slow rounded-full bg-success-400 opacity-60" />}
                <span className={`relative inline-flex h-2 w-2 rounded-full ${connectionStatus.isConnected ? 'bg-success-400' : 'bg-error-500'}`} />
              </span>
              <span className={`font-mono text-[11px] uppercase tracking-widest ${connectionStatus.isConnected ? 'text-ink-400' : 'text-error-400'}`}>
                {connectionStatus.isConnected ? 'Live' : 'Offline'}
              </span>
            </span>
          </div>
        </div>
      </header>

      {/* Error banner */}
      <AnimatePresence>
        {(error || showError) && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-b border-error-500/30 bg-error-500/10"
            role="alert"
          >
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
              <div className="flex items-center gap-2.5">
                <ExclamationTriangleIcon className="h-5 w-5 shrink-0 text-error-400" />
                <span className="text-sm text-error-300">{error || 'Connection issues detected. Some features may not work properly.'}</span>
              </div>
              {error && (
                <button
                  onClick={() => useGameStore.getState().actions.setError(null)}
                  className="rounded-md px-2 py-1 text-error-300 hover:bg-error-500/10"
                  aria-label="Dismiss error"
                >
                  ✕
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main content: cross-fade between lobby / countdown / live / results */}
      <main className="py-4 sm:py-6">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={stageKey}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          >
            {renderGameContent()}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}

function StageLoading({ text }: { text: string }) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-sm flex-col items-center justify-center gap-4 px-6">
      <div className="skeleton h-3 w-full" />
      <div className="skeleton h-3 w-4/5" />
      <p className="eyebrow mt-2 animate-pulse">{text}</p>
    </div>
  );
}
