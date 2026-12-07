'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { useRoom } from '@/contexts/SocketContext';
import { Button } from '@/components/ui/Button';
import { RoomCard, type RoomData } from '@/components/ui/RoomCard';
import { stagger } from '@/components/fx';
import { ArrowPathIcon, MagnifyingGlassIcon, UserGroupIcon } from '@heroicons/react/24/outline';

interface RoomListProps {
  onJoinRoom?: (room: RoomData) => void;
}

export function RoomList({ onJoinRoom }: RoomListProps) {
  const router = useRouter();
  const { getRooms, joinRoom, on, off } = useRoom();
  const [rooms, setRooms] = useState<RoomData[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [joiningRoom, setJoiningRoom] = useState<string | null>(null);

  // Load rooms with optional refresh
  const loadRooms = async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const roomList = await getRooms(20);
      setRooms(roomList);
    } catch (error) {
      console.error('Failed to load rooms:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Handle joining a room
  const handleJoinRoom = async (room: RoomData) => {
    if (joiningRoom) return;

    setJoiningRoom(room.id);
    try {
      let password: string | undefined;

      // Prompt for password if room is password protected
      if (room.hasPassword) {
        const promptResult = window.prompt(`Enter password for room "${room.name}":`);
        password = promptResult || undefined;
        if (!password) {
          return; // User cancelled
        }
      }

      const joinedRoom = await joinRoom(room.code, password);

      router.push(`/room/${room.code}`);

      onJoinRoom?.(joinedRoom);
    } catch (error) {
      console.error('Failed to join room:', error);
    } finally {
      setJoiningRoom(null);
    }
  };

  const handleRefresh = () => {
    loadRooms(true);
  };

  // Filter rooms based on search
  const filteredRooms = rooms.filter(
    (room) =>
      room.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      room.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Set up real-time room updates
  useEffect(() => {
    const handleRoomsUpdated = (data: any) => {
      if (data.type === 'created') {
        setRooms((prev) => [data.room, ...prev]);
      } else if (data.type === 'updated') {
        setRooms((prev) => prev.map((room) => (room.id === data.room.id ? { ...room, ...data.room } : room)));
      } else if (data.type === 'deleted') {
        setRooms((prev) => prev.filter((room) => room.id !== data.room.id));
      }
    };

    on('rooms:updated', handleRoomsUpdated);

    return () => {
      off('rooms:updated', handleRoomsUpdated);
    };
  }, [on, off]);

  // Load rooms on mount
  useEffect(() => {
    loadRooms();
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2 flex items-center gap-2 text-volt-400">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping-slow rounded-full bg-volt-400 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-volt-400" />
            </span>
            Live lobby
          </p>
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink-50 sm:text-4xl">Open rooms</h2>
          <p className="mt-1 text-sm text-ink-400">Drop into a public game. The list updates as rooms open and fill.</p>
        </div>
        <Button
          onClick={handleRefresh}
          disabled={loading || refreshing}
          variant="outline"
          size="sm"
          leftIcon={<ArrowPathIcon className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />}
        >
          {refreshing ? 'Refreshing' : 'Refresh'}
        </Button>
      </div>

      {/* Search */}
      <div className="relative">
        <MagnifyingGlassIcon className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-500" />
        <input
          type="search"
          aria-label="Search rooms"
          placeholder="Search by room name or code"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="form-input !rounded-2xl !py-3.5 !pl-12"
        />
      </div>

      {/* Loading skeletons */}
      {loading && !refreshing && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3" aria-busy>
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-52 rounded-3xl" style={{ animationDelay: `${i * 0.15}s` }} />
          ))}
        </div>
      )}

      {!loading && (
        <>
          {filteredRooms.length === 0 && (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="rounded-3xl border border-dashed border-white/10 px-6 py-16 text-center">
              <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/[0.04]">
                <UserGroupIcon className="h-7 w-7 text-ink-500" />
              </span>
              <h3 className="font-display text-2xl font-bold text-ink-50">
                {searchTerm ? 'Nothing matches that' : 'The lobby is quiet'}
              </h3>
              <p className="mx-auto mt-2 max-w-sm text-sm text-ink-400">
                {searchTerm ? 'Try a different name or code.' : 'Be the first. Create a room and send friends the code.'}
              </p>
              {searchTerm && (
                <Button onClick={() => setSearchTerm('')} variant="outline" size="sm" className="mt-6">
                  Clear search
                </Button>
              )}
            </motion.div>
          )}

          {filteredRooms.length > 0 && (
            <>
              <motion.div
                variants={stagger.container(0.06)}
                initial="hidden"
                animate="show"
                className="grid gap-4 md:grid-cols-2 lg:grid-cols-3"
              >
                <AnimatePresence mode="popLayout">
                  {filteredRooms.map((room) => (
                    <motion.div key={room.id} layout variants={stagger.item} exit={{ opacity: 0, scale: 0.92 }}>
                      <RoomCard room={room} onJoin={handleJoinRoom} isJoining={joiningRoom === room.id} className="h-full" />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </motion.div>

              <p className="num text-center text-xs text-ink-500">
                {filteredRooms.length} of {rooms.length} rooms{searchTerm && ` matching “${searchTerm}”`}
              </p>
            </>
          )}
        </>
      )}
    </div>
  );
}
