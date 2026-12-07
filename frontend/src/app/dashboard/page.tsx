'use client';

import React, { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth, useRequireAuth } from '@/hooks/useAuth';
import { useSocketContext, ConnectionStatus } from '@/contexts/SocketContext';
import { motion, AnimatePresence } from 'framer-motion';
import { Backdrop, CountUp, Logo, Spotlight, stagger } from '@/components/fx';
import { LoadingPage } from '@/components/ui/Loading';
import { QuizDashboard } from '@/components/quiz/QuizDashboard';
import { RoomList } from '@/components/rooms/RoomList';
import { CreateRoomModal } from '@/components/rooms/CreateRoomModal';
import { QuickJoin } from '@/components/rooms/QuickJoin';
import { clearRoomSession } from '@/utils/roomSession';
import { quizApi } from '@/utils/quizApi';
import { UserStatisticsResponse } from '@/types/quiz';

const TABS = [
  { id: 'overview' as const, label: 'Play' },
  { id: 'rooms' as const, label: 'Multiplayer' },
  { id: 'quiz' as const, label: 'My stats' },
];

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Burning the midnight oil' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

function Ring({ pct, size = 44 }: { pct: number; size?: number }) {
  const r = 18;
  const c = 2 * Math.PI * r;
  const tone = pct >= 80 ? '#3ddc97' : pct >= 50 ? '#d6ff3a' : '#ff5a5f';
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 44 44" className="h-full w-full -rotate-90">
        <circle cx="22" cy="22" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="4" />
        <motion.circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          stroke={tone}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.min(pct, 100) / 100) }}
          transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <span className="num absolute inset-0 flex items-center justify-center text-[11px] font-bold text-ink-50">{Math.round(pct)}</span>
    </div>
  );
}

function StatTile({ label, value, loading, suffix }: { label: string; value: number; loading: boolean; suffix?: string }) {
  return (
    <div className="rounded-2xl bg-ink-900 p-5 ring-1 ring-white/[0.07]">
      <p className="eyebrow">{label}</p>
      <p className="num mt-3 font-display text-4xl font-extrabold leading-none tracking-tightest text-ink-50">
        {loading ? <span className="skeleton inline-block h-9 w-14 align-middle" /> : (
          <>
            <CountUp value={value} />
            {suffix && <span className="ml-0.5 text-xl text-ink-500">{suffix}</span>}
          </>
        )}
      </p>
    </div>
  );
}

function Arrow() {
  return (
    <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 15L15 5M7 5h8v8" />
    </svg>
  );
}

function DashboardPageContent() {
  const { user, logout, isLoading } = useAuth();
  const { connectionStatus } = useSocketContext();
  const router = useRouter();
  const searchParams = useSearchParams();
  
  // Require authentication for this page
  const { isAuthenticated, isInitialized } = useRequireAuth();
  
  const [activeTab, setActiveTab] = useState<'overview' | 'quiz' | 'rooms' | 'admin'>(() => {
    return (searchParams?.get('tab') as any) || 'overview';
  });

  // Room modal state
  const [showCreateRoomModal, setShowCreateRoomModal] = useState(false);
  
  // User statistics state
  const [userStats, setUserStats] = useState<UserStatisticsResponse | null>(null);
  const [recentQuizzes, setRecentQuizzes] = useState<any[]>([]);
  const [statsLoading, setStatsLoading] = useState(true);

  // Load user statistics and recent activity
  const loadUserStats = async () => {
    try {
      setStatsLoading(true);
      
      const [stats, history] = await Promise.all([
        quizApi.statistics.getUserStatistics(),
        quizApi.results.getQuizHistory({ limit: 3 })
      ]);
      
      console.log('📊 Loaded user stats for play tab:', stats);
      console.log('📜 Loaded recent quizzes for play tab:', history);
      
      setUserStats(stats);
      setRecentQuizzes(history.results || []);
    } catch (error) {
      console.error('❌ Failed to load user stats:', error);
    } finally {
      setStatsLoading(false);
    }
  };

  // Clear room session when reaching dashboard (user manually navigated here)
  useEffect(() => {
    clearRoomSession();
    loadUserStats();
  }, []);

  // Show loading while checking authentication
  if (!isInitialized || isLoading || !isAuthenticated) {
    return <LoadingPage message="Loading dashboard..." />;
  }

  const handleLogout = async () => {
    await logout();
  };

  const handleStartNewQuiz = () => {
    router.push('/quiz');
  };

  const handleViewSession = (sessionId: string) => {
    router.push(`/quiz?session=${sessionId}&action=results`);
  };

  const handleTabChange = (tab: 'overview' | 'quiz' | 'rooms' | 'admin') => {
    setActiveTab(tab);
    router.replace(`/dashboard?tab=${tab}`);
  };

  // Room handlers
  const handleRoomJoined = (room: any) => {
    console.log('Joined room:', room);
    // Navigate to the room page using room code
    router.push(`/room/${room.code}`);
  };

  const handleRoomCreated = (room: any) => {
    console.log('Created room:', room);
    setShowCreateRoomModal(false);
    // Navigate to the newly created room using room code
    router.push(`/room/${room.code}`);
  };

  const displayName = user?.firstName || user?.username || 'player';
  const isStaff = user?.role === 'ADMIN' || user?.role === 'HOST';
  const tabs = isStaff ? [...TABS, { id: 'admin' as const, label: 'Admin' }] : TABS;

  return (
    <div className="relative min-h-screen">
      <Backdrop />

      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-ink-950/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Logo />
          <div className="flex items-center gap-3">
            <ConnectionStatus className="hidden sm:flex" />
            <div className="hidden text-right md:block">
              <p className="text-sm font-semibold leading-tight text-ink-50">
                {user?.firstName && user?.lastName ? `${user.firstName} ${user.lastName}` : user?.username}
              </p>
              <p className="font-mono text-[10px] uppercase tracking-widest text-ink-500">{user?.role}</p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-volt-400 font-display text-sm font-extrabold text-ink-950" aria-hidden>
              {displayName.charAt(0).toUpperCase()}
            </span>
            <button type="button" onClick={handleLogout} className="btn-ghost !px-3 !py-1.5 text-[13px]">Sign out</button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-24 pt-10 sm:px-6 lg:px-8">
        {/* Greeting */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-wrap items-end justify-between gap-4"
        >
          <div className="min-w-0">
            <p className="eyebrow">{greeting()}</p>
            <h1 className="display mt-2 break-words text-5xl text-ink-50 sm:text-7xl">
              {displayName}<span className="text-volt-400">.</span>
            </h1>
          </div>
          {userStats && (
            <div className="flex items-center gap-4 rounded-2xl bg-ink-900 px-5 py-3 ring-1 ring-white/[0.07]">
              <div>
                <p className="eyebrow">Level</p>
                <p className="num font-display text-3xl font-extrabold leading-none text-volt-400">{userStats.level ?? 1}</p>
              </div>
              <span className="h-9 w-px bg-white/10" />
              <div>
                <p className="eyebrow">XP</p>
                <p className="num font-display text-3xl font-extrabold leading-none text-ink-50"><CountUp value={userStats.experiencePoints ?? 0} /></p>
              </div>
            </div>
          )}
        </motion.div>

        {/* Tabs */}
        <nav className="-mx-4 mt-9 overflow-x-auto px-4 sm:mx-0 sm:px-0" aria-label="Dashboard sections">
          <div className="relative inline-flex gap-1 rounded-2xl bg-ink-900 p-1 ring-1 ring-white/[0.07]">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                aria-current={activeTab === tab.id ? 'page' : undefined}
                className={`relative z-10 whitespace-nowrap rounded-xl px-5 py-2 text-sm font-semibold transition-colors ${activeTab === tab.id ? 'text-ink-950' : 'text-ink-300 hover:text-ink-50'}`}
              >
                {activeTab === tab.id && (
                  <motion.span
                    layoutId="dash-tab"
                    className="absolute inset-0 -z-10 rounded-xl bg-volt-400"
                    transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                  />
                )}
                {tab.label}
              </button>
            ))}
          </div>
        </nav>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="mt-8"
          >
            {activeTab === 'quiz' && <QuizDashboard onStartNewQuiz={handleStartNewQuiz} onViewSession={handleViewSession} />}

            {activeTab === 'overview' && (
              <motion.div variants={stagger.container(0.08)} initial="hidden" animate="show" className="space-y-4">
                {/* Mode cards */}
                <div className="grid gap-4 lg:grid-cols-5">
                  <motion.div variants={stagger.item} className="lg:col-span-3">
                    <button
                      type="button"
                      onClick={handleStartNewQuiz}
                      className="group relative flex h-full min-h-[280px] w-full flex-col justify-between overflow-hidden rounded-3xl bg-volt-400 p-7 text-left text-ink-950 shadow-[0_6px_0_0_#7f9a0f] transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[0_10px_0_0_#7f9a0f] active:translate-y-1 active:shadow-[0_1px_0_0_#7f9a0f] sm:p-9"
                    >
                      <div aria-hidden className="absolute -right-10 -top-10 h-64 w-64 rounded-full bg-white/30 blur-2xl transition-transform duration-700 group-hover:scale-125" />
                      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_0%_100%,rgba(11,11,10,0.14),transparent_55%)]" />
                      <div className="relative flex items-start justify-between">
                        <span className="rounded-full bg-ink-950 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-volt-400">Solo</span>
                        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-ink-950 text-volt-400 transition-transform duration-300 ease-spring group-hover:rotate-45">
                          <Arrow />
                        </span>
                      </div>
                      <div className="relative">
                        <h2 className="display text-6xl sm:text-7xl">Play now.</h2>
                        <p className="mt-3 max-w-sm font-medium text-ink-900/75">Pick topics or go random. Beat the clock, climb the board.</p>
                      </div>
                    </button>
                  </motion.div>

                  <motion.div variants={stagger.item} className="lg:col-span-2">
                    <Spotlight className="h-full rounded-3xl">
                      <button
                        type="button"
                        onClick={() => handleTabChange('rooms')}
                        className="group relative flex h-full min-h-[280px] w-full flex-col justify-between rounded-3xl bg-ink-900 p-7 text-left ring-1 ring-white/[0.08] transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:ring-white/20 sm:p-9"
                      >
                        <div className="flex items-start justify-between">
                          <span className="flex items-center gap-2 rounded-full bg-white/[0.06] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-ink-200">
                            <span className={`h-1.5 w-1.5 rounded-full ${connectionStatus.isConnected ? 'bg-success-400' : 'animate-pulse bg-warning-400'}`} />
                            {connectionStatus.isConnected ? 'Live' : 'Connecting'}
                          </span>
                          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/[0.07] text-ink-50 transition-all duration-300 ease-spring group-hover:rotate-45 group-hover:bg-volt-400 group-hover:text-ink-950">
                            <Arrow />
                          </span>
                        </div>
                        <div>
                          <h2 className="display text-5xl text-ink-50 sm:text-6xl">Rooms.</h2>
                          <p className="mt-3 max-w-xs text-ink-300">Host a room or jump into one with a code. Everyone answers at once.</p>
                        </div>
                      </button>
                    </Spotlight>
                  </motion.div>
                </div>

                {/* Stats */}
                <motion.div variants={stagger.item} className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  <StatTile label="Quizzes taken" value={userStats?.totalQuizzesCompleted || 0} loading={statsLoading} />
                  <StatTile label="Average score" value={Math.round(userStats?.averageScore || 0)} loading={statsLoading} />
                  <StatTile label="Best streak" value={userStats?.longestStreak || 0} loading={statsLoading} />
                  <StatTile label="Perfect scores" value={userStats?.perfectQuizzes || 0} loading={statsLoading} />
                </motion.div>

                {/* Recent activity */}
                <motion.div variants={stagger.item} className="rounded-3xl bg-ink-900 p-6 ring-1 ring-white/[0.07] sm:p-8">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="eyebrow">Recent activity</p>
                      <h3 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink-50">Last rounds</h3>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={loadUserStats} disabled={statsLoading} className="btn-ghost !px-3 !py-1.5 text-[13px]">
                        {statsLoading ? 'Refreshing…' : 'Refresh'}
                      </button>
                      {recentQuizzes.length > 0 && (
                        <button type="button" onClick={() => handleTabChange('quiz')} className="btn-outline !px-3 !py-1.5 text-[13px]">All history</button>
                      )}
                    </div>
                  </div>

                  {recentQuizzes.length > 0 ? (
                    <ul className="mt-6 divide-y divide-white/[0.06]">
                      {recentQuizzes.map((quiz, index) => (
                        <li key={quiz.sessionId ?? index}>
                          <button
                            type="button"
                            onClick={() => handleViewSession(quiz.sessionId)}
                            className="group -mx-3 flex w-[calc(100%+1.5rem)] items-center gap-4 rounded-xl px-3 py-4 text-left transition-colors hover:bg-white/[0.04]"
                          >
                            <Ring pct={quiz.scorePercentage} />
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-semibold text-ink-50">{quiz.title || 'Untitled quiz'}</p>
                              <p className="num mt-0.5 text-xs text-ink-400">
                                {quiz.correctAnswers}/{quiz.totalQuestions} correct · {quiz.totalScore} pts · {new Date(quiz.completedAt).toLocaleDateString()}
                              </p>
                            </div>
                            <span className="text-ink-500 transition-all group-hover:translate-x-1 group-hover:text-volt-400" aria-hidden>→</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="mt-6 rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center">
                      <p className="display text-3xl text-ink-50">Nothing yet.</p>
                      <p className="mx-auto mt-2 max-w-sm text-ink-400">Your first round starts the streak. It takes about two minutes.</p>
                      <button type="button" onClick={handleStartNewQuiz} className="btn-primary mt-6">Play your first quiz</button>
                    </div>
                  )}
                </motion.div>
              </motion.div>
            )}

            {activeTab === 'rooms' && (
              <div className="space-y-6">
                <div className="grid gap-6 md:grid-cols-2">
                  <QuickJoin onRoomJoined={handleRoomJoined} />
                  <div className="flex flex-col justify-between rounded-2xl bg-ink-900 p-6 ring-1 ring-white/[0.07]">
                    <div>
                      <p className="eyebrow !text-volt-400">Host</p>
                      <h3 className="mt-2 font-display text-3xl font-extrabold tracking-tighter text-ink-50">Create a room</h3>
                      <p className="mt-2 text-sm text-ink-400">Set the topic, share the code, and start when everyone is in.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowCreateRoomModal(true)}
                      disabled={!connectionStatus.isConnected}
                      className="btn-primary mt-6 w-full"
                    >
                      {connectionStatus.isConnected ? 'Create new room' : 'Connecting…'}
                    </button>
                  </div>
                </div>

                {!connectionStatus.isConnected && (
                  <div role="status" className="flex items-start gap-3 rounded-2xl border border-warning-400/30 bg-warning-400/10 p-4">
                    <span className="mt-1 h-2 w-2 shrink-0 animate-pulse rounded-full bg-warning-400" />
                    <div>
                      <h4 className="text-sm font-semibold text-warning-300">Connection required</h4>
                      <p className="mt-1 text-sm text-ink-300">
                        {connectionStatus.error
                          ? `Connection failed: ${connectionStatus.error}`
                          : connectionStatus.isReconnecting
                            ? 'Reconnecting to enable multiplayer…'
                            : 'Connecting to enable multiplayer…'}
                      </p>
                    </div>
                  </div>
                )}

                {connectionStatus.isConnected && <RoomList onJoinRoom={handleRoomJoined} />}
              </div>
            )}

            {activeTab === 'admin' && isStaff && (
              <div className="grid gap-4 md:grid-cols-2">
                {[
                  { href: '/admin/questions', title: 'Questions', text: 'Create, edit and publish questions for your quizzes.' },
                  { href: '/admin/categories', title: 'Categories', text: 'Organise questions into categories and subcategories.' },
                ].map((c) => (
                  <Spotlight key={c.href} className="rounded-3xl">
                    <Link
                      href={c.href}
                      className="group flex min-h-[200px] flex-col justify-between rounded-3xl bg-ink-900 p-7 ring-1 ring-white/[0.07] transition-all hover:-translate-y-1 hover:ring-white/20"
                    >
                      <div className="flex items-start justify-between">
                        <span className="eyebrow">Manage</span>
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.07] transition-all duration-300 ease-spring group-hover:rotate-45 group-hover:bg-volt-400 group-hover:text-ink-950"><Arrow /></span>
                      </div>
                      <div>
                        <h3 className="display text-4xl text-ink-50">{c.title}</h3>
                        <p className="mt-2 text-sm text-ink-400">{c.text}</p>
                      </div>
                    </Link>
                  </Spotlight>
                ))}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <CreateRoomModal
        isOpen={showCreateRoomModal}
        onClose={() => setShowCreateRoomModal(false)}
        onRoomCreated={handleRoomCreated}
      />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center"><div className="h-10 w-10 animate-spin rounded-full border-4 border-white/10 border-t-volt-400" /></div>}>
      <DashboardPageContent />
    </Suspense>
  );
}
