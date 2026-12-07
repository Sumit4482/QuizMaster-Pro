'use client';

import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { CountUp } from '@/components/fx/CountUp';
import { stagger } from '@/components/fx/Reveal';
import { quizApi } from '@/utils/quizApi';
import {
  UserStatisticsResponse,
  QuizSessionSummary,
  formatPercentage,
  formatTime,
  getSessionStatusLabel,
  calculateScoreGrade,
  getAchievementIcon,
  getAchievementName,
} from '@/types/quiz';

interface QuizDashboardProps {
  onStartNewQuiz?: () => void;
  onViewSession?: (sessionId: string) => void;
}

const panel = 'rounded-3xl bg-ink-900 p-6 ring-1 ring-white/[0.07] sm:p-7';

const statusTone = (status: string) =>
  status === 'COMPLETED' ? 'bg-success-400/15 text-success-300' : status === 'ABANDONED' || status === 'EXPIRED' ? 'bg-error-500/15 text-error-300' : 'bg-volt-400/15 text-volt-300';

const gradeTone = (g: string) =>
  g === 'A' ? 'text-success-400' : g === 'B' ? 'text-volt-400' : g === 'C' ? 'text-warning-400' : g === 'D' ? 'text-flame' : 'text-error-400';

function Chip({ className = '', children }: { className?: string; children: React.ReactNode }) {
  return <span className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${className}`}>{children}</span>;
}

function Bar({ label, value, tone = 'volt' }: { label: string; value: number; tone?: 'volt' | 'mint' | 'amber' }) {
  const bg = tone === 'mint' ? 'bg-success-400' : tone === 'amber' ? 'bg-warning-400' : 'bg-volt-400';
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="text-ink-300">{label}</span>
        <span className="num font-semibold text-ink-50">{formatPercentage(value)}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
        <motion.div
          className={`h-full rounded-full ${bg}`}
          initial={{ width: 0 }}
          animate={{ width: `${Math.min(Math.max(value, 0), 100)}%` }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>
    </div>
  );
}

export const QuizDashboard: React.FC<QuizDashboardProps> = ({
  onStartNewQuiz,
  onViewSession,
}) => {
  const [statistics, setStatistics] = useState<UserStatisticsResponse | null>(null);
  const [recentSessions, setRecentSessions] = useState<QuizSessionSummary[]>([]);
  const [quizHistory, setQuizHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'history'>('overview');

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);

      const [statsResponse, sessionsResponse, historyResponse] = await Promise.all([
        quizApi.statistics.getUserStatistics(),
        quizApi.sessions.getUserSessions({ limit: 5 }),
        quizApi.results.getQuizHistory({ limit: 10 }),
      ]);

      setStatistics(statsResponse);
      setRecentSessions(sessionsResponse.sessions);
      setQuizHistory(historyResponse.results);
    } catch (err: any) {
      console.error('❌ Dashboard loading error:', err);
      setError(err.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const renderOverview = () => {
    if (!statistics) return null;
    const xpInLevel = statistics.experiencePoints % 1000;

    return (
      <motion.div variants={stagger.container(0.07)} initial="hidden" animate="show" className="space-y-4">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            { label: 'Quizzes completed', node: <CountUp value={statistics.totalQuizzesCompleted} /> },
            { label: 'Overall accuracy', node: <CountUp value={statistics.overallAccuracy} format={(n) => `${n.toFixed(1)}%`} /> },
            { label: 'Best score', node: <CountUp value={statistics.bestScore} /> },
            { label: 'Day streak', node: <CountUp value={statistics.currentStreak} /> },
          ].map((t) => (
            <motion.div key={t.label} variants={stagger.item} className="rounded-2xl bg-ink-900 p-5 ring-1 ring-white/[0.07]">
              <p className="eyebrow">{t.label}</p>
              <p className="num mt-3 font-display text-4xl font-extrabold leading-none tracking-tightest text-ink-50">{t.node}</p>
            </motion.div>
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-5">
          <motion.div variants={stagger.item} className={`${panel} lg:col-span-3`}>
            <p className="eyebrow">Performance</p>
            <div className="mt-5 space-y-5">
              <Bar label="Completion rate" value={statistics.completionRate} />
              <Bar label="Accuracy" value={statistics.overallAccuracy} tone="mint" />
            </div>
            <div className="mt-7 grid grid-cols-2 gap-4 border-t border-white/[0.07] pt-6">
              <div>
                <p className="num font-display text-3xl font-extrabold text-ink-50">{statistics.totalQuestionsAnswered}</p>
                <p className="eyebrow mt-1">Questions answered</p>
              </div>
              <div>
                <p className="num font-display text-3xl font-extrabold text-ink-50">{formatTime(statistics.totalTimeSpent)}</p>
                <p className="eyebrow mt-1">Time spent</p>
              </div>
            </div>
          </motion.div>

          <motion.div variants={stagger.item} className={`${panel} relative overflow-hidden lg:col-span-2`}>
            <div aria-hidden className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-volt-400/10 blur-3xl" />
            <p className="eyebrow">Level</p>
            <p className="num mt-3 font-display text-7xl font-extrabold leading-none tracking-tightest text-volt-400">{statistics.level}</p>
            <div className="mt-6 h-2 overflow-hidden rounded-full bg-white/[0.07]">
              <motion.div
                className="h-full rounded-full bg-volt-400 shadow-[0_0_14px_rgba(214,255,58,0.6)]"
                initial={{ width: 0 }}
                animate={{ width: `${(xpInLevel / 1000) * 100}%` }}
                transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>
            <p className="num mt-3 text-xs text-ink-400">{statistics.experiencePoints} XP · {1000 - xpInLevel} to level {statistics.level + 1}</p>
          </motion.div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <motion.div variants={stagger.item} className={panel}>
            <p className="eyebrow !text-success-400">Strongest</p>
            <div className="mt-5 space-y-5">
              {statistics.strongestCategories.length > 0 ? (
                statistics.strongestCategories.slice(0, 3).map((c) => <Bar key={c.categoryId} label={c.categoryName} value={c.accuracyRate} tone="mint" />)
              ) : (
                <p className="text-sm text-ink-400">Complete more quizzes to reveal your strongest topics.</p>
              )}
            </div>
          </motion.div>
          <motion.div variants={stagger.item} className={panel}>
            <p className="eyebrow !text-warning-400">Needs work</p>
            <div className="mt-5 space-y-5">
              {statistics.weakestCategories.length > 0 ? (
                statistics.weakestCategories.slice(0, 3).map((c) => <Bar key={c.categoryId} label={c.categoryName} value={c.accuracyRate} tone="amber" />)
              ) : (
                <p className="text-sm text-ink-400">Keep playing to find where to improve.</p>
              )}
            </div>
          </motion.div>
        </div>

        {recentSessions.length > 0 && (
          <motion.div variants={stagger.item} className={panel}>
            <div className="flex items-center justify-between">
              <p className="eyebrow">Recent sessions</p>
              <button type="button" onClick={() => setActiveTab('history')} className="btn-ghost !px-3 !py-1.5 text-[13px]">View all</button>
            </div>
            <ul className="mt-4 divide-y divide-white/[0.06]">
              {recentSessions.map((session) => (
                <li key={session.id}>
                  <button
                    type="button"
                    onClick={() => onViewSession?.(session.id)}
                    className="group -mx-3 flex w-[calc(100%+1.5rem)] items-center justify-between gap-4 rounded-xl px-3 py-3.5 text-left transition-colors hover:bg-white/[0.04]"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-semibold text-ink-50">{session.title || 'Untitled quiz'}</span>
                        <Chip className={statusTone(session.status)}>{getSessionStatusLabel(session.status)}</Chip>
                      </div>
                      <p className="num mt-1 text-xs text-ink-400">
                        {session.correctAnswers}/{session.totalQuestions} correct · {session.totalScore} pts · {formatPercentage(session.progressPercentage, 0)} done
                      </p>
                    </div>
                    <span className="num shrink-0 text-xs text-ink-500">{new Date(session.updatedAt).toLocaleDateString()}</span>
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </motion.div>
    );
  };

  const renderHistory = () => {
    if (!quizHistory || quizHistory.length === 0) {
      return (
        <div className="rounded-3xl border border-dashed border-white/10 px-6 py-16 text-center">
          <p className="display text-4xl text-ink-50">No history yet.</p>
          <p className="mx-auto mt-3 max-w-sm text-ink-400">Finish a quiz and it shows up here with your grade and achievements.</p>
          <button type="button" onClick={onStartNewQuiz} className="btn-primary mt-7">Start your first quiz</button>
        </div>
      );
    }

    return (
      <motion.ul variants={stagger.container(0.05)} initial="hidden" animate="show" className="space-y-3">
        {quizHistory.map((result, index) => {
          const grade = calculateScoreGrade(result.scorePercentage);
          return (
            <motion.li key={result.sessionId ?? index} variants={stagger.item}>
              <button
                type="button"
                onClick={() => onViewSession?.(result.sessionId)}
                className="group flex w-full items-center gap-5 rounded-2xl bg-ink-900 p-5 text-left ring-1 ring-white/[0.07] transition-all hover:-translate-y-0.5 hover:ring-white/20"
              >
                <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/[0.05] font-display text-3xl font-extrabold ${gradeTone(grade.grade)}`}>
                  {grade.grade}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink-50">{result.title || 'Untitled quiz'}</p>
                  <p className="num mt-1 text-xs text-ink-400">
                    {result.correctAnswers}/{result.totalQuestions} correct · {result.totalScore} pts · {formatPercentage(result.accuracyRate)} accuracy
                  </p>
                  {result.achievements?.length > 0 && (
                    <div className="mt-2 flex items-center gap-1">
                      {result.achievements.slice(0, 3).map((a: any, i: number) => (
                        <span key={i} className="text-base" title={getAchievementName(a)}>{getAchievementIcon(a)}</span>
                      ))}
                      {result.achievements.length > 3 && <span className="text-xs text-ink-500">+{result.achievements.length - 3}</span>}
                    </div>
                  )}
                </div>
                <div className="text-right">
                  <p className={`num font-display text-3xl font-extrabold ${gradeTone(grade.grade)}`}>{Math.round(result.scorePercentage)}%</p>
                  <p className="num text-xs text-ink-500">{new Date(result.completedAt).toLocaleDateString()}</p>
                </div>
              </button>
            </motion.li>
          );
        })}
      </motion.ul>
    );
  };

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-28 !rounded-2xl" />)}
        </div>
        <div className="skeleton h-56 !rounded-3xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="rounded-3xl border border-error-500/30 bg-error-500/10 p-8 text-center">
        <p className="font-semibold text-error-300">Couldn’t load your stats</p>
        <p className="mt-1 text-sm text-ink-400">{error}</p>
        <button type="button" onClick={loadDashboardData} className="btn-primary mt-5">Retry</button>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="relative inline-flex gap-1 rounded-xl bg-ink-900 p-1 ring-1 ring-white/[0.07]">
          {(['overview', 'history'] as const).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`relative z-10 rounded-lg px-4 py-1.5 text-sm font-semibold capitalize transition-colors ${activeTab === id ? 'text-ink-50' : 'text-ink-400 hover:text-ink-100'}`}
            >
              {activeTab === id && (
                <motion.span layoutId="stats-tab" className="absolute inset-0 -z-10 rounded-lg bg-ink-700" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />
              )}
              {id}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={loadDashboardData} className="btn-ghost !px-3 !py-2 text-[13px]">Refresh</button>
          <button type="button" onClick={onStartNewQuiz} className="btn-primary !py-2 text-[13px]">Start new quiz</button>
        </div>
      </div>

      {activeTab === 'overview' ? renderOverview() : renderHistory()}
    </div>
  );
};
