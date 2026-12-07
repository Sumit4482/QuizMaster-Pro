'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useAuth } from '@/hooks/useAuth';
import { LoadingPage } from '@/components/ui/Loading';
import { Backdrop, Logo, Marquee, Reveal, Spotlight, stagger } from '@/components/fx';
import { HeroQuiz } from '@/components/landing/HeroQuiz';
import { AiDemo, LeaderboardDemo, StatsDemo } from '@/components/landing/Demos';

const TOPICS = ['Science', 'History', 'Geography', 'Movies', 'Music', 'Sports', 'Technology', 'Literature', 'Art', 'Food & Drink', 'Space', 'Nature', 'Mythology', 'Gaming'];

const STEPS = [
  { n: '01', title: 'Pick your arena', text: 'Solo run against the clock, or open a room and send the code.' },
  { n: '02', title: 'Choose the topic', text: 'Pull from the library or type anything and let AI write the questions.' },
  { n: '03', title: 'Climb the board', text: 'Only correct answers score, and faster ones score more. The leaderboard moves live.' },
];

const HEADLINE = ['Outthink', 'the', 'room.'];

function Arrow() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 10h12M11 5l5 5-5 5" />
    </svg>
  );
}

export default function HomePage() {
  const { user, isAuthenticated, isLoading, isInitialized } = useAuth();

  if (!isInitialized || isLoading) {
    return <LoadingPage message="Loading QuizMaster Pro..." />;
  }

  const primaryHref = isAuthenticated ? '/dashboard' : '/auth/register';

  return (
    <div className="relative overflow-x-clip">
      {/* ───────── Nav ───────── */}
      <header className="sticky top-0 z-40">
        <div className="mx-auto mt-3 flex h-14 max-w-6xl items-center justify-between rounded-2xl border border-white/[0.07] bg-ink-950/70 px-3 pl-4 shadow-lift backdrop-blur-xl sm:mt-4 sm:px-4 lg:max-w-7xl">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Sections">
            {[['Modes', '#modes'], ['How it works', '#how']].map(([label, href]) => (
              <a key={href} href={href} className="rounded-lg px-3 py-1.5 text-sm font-medium text-ink-300 transition-colors hover:bg-white/5 hover:text-ink-50">
                {label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <>
                <span className="mr-1 hidden text-sm text-ink-400 sm:inline">{user?.firstName || user?.username}</span>
                <Link href="/dashboard" className="btn-primary !py-2 text-[13px]">Dashboard</Link>
              </>
            ) : (
              <>
                <Link href="/auth/login" className="btn-ghost hidden !py-2 text-[13px] sm:inline-flex">Sign in</Link>
                <Link href="/auth/register" className="btn-primary !py-2 text-[13px]">Get started</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* ───────── Hero ───────── */}
        <section className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 pb-20 pt-14 sm:px-6 sm:pt-20 lg:grid-cols-[1.15fr_1fr] lg:gap-10 lg:px-8 lg:pb-32 lg:pt-28">
          <Backdrop intense />

          <div>
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-ink-900/80 py-1 pl-1 pr-3.5"
            >
              <span className="rounded-full bg-volt-400 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-ink-950">New</span>
              <span className="text-[13px] font-medium text-ink-200">AI writes quizzes on any topic</span>
            </motion.div>

            <h1 className="display mt-7 text-[clamp(3.4rem,10.5vw,8.5rem)] text-ink-50">
              {HEADLINE.map((w, i) => (
                <span key={w} className="mr-[0.22em] inline-block overflow-hidden pb-[0.08em] align-bottom">
                  <motion.span
                    className={i === 2 ? 'gradient-text inline-block' : 'inline-block'}
                    initial={{ y: '110%', rotate: 4 }}
                    animate={{ y: 0, rotate: 0 }}
                    transition={{ duration: 0.9, delay: 0.15 + i * 0.12, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {w}
                  </motion.span>
                </span>
              ))}
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="mt-7 max-w-xl text-lg leading-relaxed text-ink-300 sm:text-xl"
            >
              Real-time quiz battles with friends, AI-written questions on anything, and a scoreboard that never lies.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.75, ease: [0.16, 1, 0.3, 1] }}
              className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center"
            >
              <Link href={primaryHref} className="btn-primary group !rounded-2xl !px-7 !py-4 text-base">
                {isAuthenticated ? 'Go to dashboard' : 'Start playing free'}
                <Arrow />
              </Link>
              {!isAuthenticated && (
                <Link href="/auth/login" className="btn-outline !rounded-2xl !px-7 !py-4 text-base">Sign in</Link>
              )}
            </motion.div>
            <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.18em] text-ink-500">Try the live card → it’s real, not a screenshot</p>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 40, rotate: 2 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            transition={{ duration: 1, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
          >
            <HeroQuiz />
          </motion.div>
        </section>

        {/* ───────── Ticker ───────── */}
        <section aria-label="Topics" className="border-y border-white/[0.07] bg-ink-900/40 py-5">
          <Marquee
            items={TOPICS.map((t) => (
              <span key={t} className="flex items-center gap-10 font-display text-3xl font-extrabold tracking-tighter text-ink-600 sm:text-4xl">
                {t}
                <span className="text-volt-400/70">✦</span>
              </span>
            ))}
          />
        </section>

        {/* ───────── Modes (bento) ───────── */}
        <section id="modes" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-24 sm:px-6 lg:px-8 lg:py-32">
          <Reveal>
            <span className="eyebrow">Modes</span>
            <h2 className="display mt-3 max-w-3xl text-5xl text-ink-50 sm:text-6xl lg:text-7xl">
              One game. <span className="text-ink-500">Three ways to lose sleep.</span>
            </h2>
          </Reveal>

          <motion.div
            variants={stagger.container(0.1)}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: '-80px' }}
            className="mt-14 grid gap-4 lg:grid-cols-6"
          >
            <motion.div variants={stagger.item} className="lg:col-span-4">
              <Spotlight className="h-full overflow-hidden rounded-3xl bg-ink-900 p-6 ring-1 ring-white/[0.07] sm:p-8">
                <div className="grid h-full gap-8 sm:grid-cols-2 sm:items-center">
                  <div>
                    <span className="eyebrow !text-volt-400">Multiplayer rooms</span>
                    <h3 className="mt-3 font-display text-3xl font-extrabold leading-none tracking-tighter text-ink-50 sm:text-4xl">Race your friends. Live.</h3>
                    <p className="mt-4 max-w-sm text-ink-300">Create a room, share the six-letter code, and everyone answers at once. Faster answers score more and the board reshuffles in real time.</p>
                  </div>
                  <LeaderboardDemo />
                </div>
              </Spotlight>
            </motion.div>

            <motion.div variants={stagger.item} className="lg:col-span-2">
              <Spotlight className="h-full rounded-3xl bg-ink-900 p-6 ring-1 ring-white/[0.07] sm:p-8">
                <span className="eyebrow !text-volt-400">AI quizzes</span>
                <h3 className="mt-3 font-display text-3xl font-extrabold leading-none tracking-tighter text-ink-50">Any topic. Seconds.</h3>
                <div className="mt-6">
                  <AiDemo />
                </div>
              </Spotlight>
            </motion.div>

            <motion.div variants={stagger.item} className="lg:col-span-2">
              <Spotlight className="h-full rounded-3xl bg-ink-900 p-6 ring-1 ring-white/[0.07] sm:p-8">
                <span className="eyebrow !text-volt-400">Solo practice</span>
                <h3 className="mt-3 font-display text-3xl font-extrabold leading-none tracking-tighter text-ink-50">Know where you’re weak.</h3>
                <div className="mt-6">
                  <StatsDemo />
                </div>
              </Spotlight>
            </motion.div>

            <motion.div variants={stagger.item} className="lg:col-span-4">
              <Spotlight className="h-full overflow-hidden rounded-3xl bg-ink-900 p-6 ring-1 ring-white/[0.07] sm:p-8">
                <span className="eyebrow !text-volt-400">Question library</span>
                <h3 className="mt-3 max-w-md font-display text-3xl font-extrabold leading-none tracking-tighter text-ink-50 sm:text-4xl">Curated by humans. Extended by AI.</h3>
                <p className="mt-4 max-w-md text-ink-300">Browse by category, filter by difficulty, or manage your own question sets from the admin panel.</p>
                <div className="mt-7 space-y-3">
                  <Marquee
                    items={['Easy', 'Medium', 'Hard', 'Expert', 'Multiple choice', 'True / False', 'Text input'].map((t) => (
                      <span key={t} className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-1.5 font-mono text-xs uppercase tracking-wider text-ink-200">{t}</span>
                    ))}
                  />
                  <Marquee
                    reverse
                    items={['Explanations', 'Time bonus', 'Hints', 'Shuffle', 'Tags', 'Categories'].map((t) => (
                      <span key={t} className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-1.5 font-mono text-xs uppercase tracking-wider text-ink-400">{t}</span>
                    ))}
                  />
                </div>
              </Spotlight>
            </motion.div>
          </motion.div>
        </section>

        {/* ───────── How it works ───────── */}
        <section id="how" className="mx-auto max-w-7xl scroll-mt-24 px-4 pb-24 sm:px-6 lg:px-8 lg:pb-32">
          <Reveal>
            <span className="eyebrow">How it works</span>
            <h2 className="display mt-3 text-5xl text-ink-50 sm:text-6xl lg:text-7xl">Three steps. Zero setup.</h2>
          </Reveal>
          <ol className="mt-14 grid gap-px overflow-hidden rounded-3xl bg-white/[0.07] md:grid-cols-3">
            {STEPS.map((s, i) => (
              <Reveal key={s.n} delay={i * 0.1} className="bg-ink-950 p-8 sm:p-10">
                <li className="list-none">
                  <span className="text-stroke font-display text-8xl font-extrabold leading-none tracking-tightest">{s.n}</span>
                  <h3 className="mt-8 font-display text-2xl font-bold tracking-tight text-ink-50">{s.title}</h3>
                  <p className="mt-3 text-ink-300">{s.text}</p>
                </li>
              </Reveal>
            ))}
          </ol>
        </section>

        {/* ───────── CTA ───────── */}
        <section className="px-4 pb-24 sm:px-6 lg:px-8 lg:pb-32">
          <Reveal className="relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-volt-400 px-6 py-16 text-center sm:px-12 sm:py-24">
            <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_20%_120%,rgba(11,11,10,0.16),transparent_55%),radial-gradient(circle_at_90%_-20%,rgba(255,255,255,0.45),transparent_50%)]" />
            <h2 className="display relative text-[clamp(3rem,9vw,7.5rem)] text-ink-950">Your move.</h2>
            <p className="relative mx-auto mt-5 max-w-md text-lg font-medium text-ink-900/80">
              {isAuthenticated ? 'Jump back in — your next round is waiting.' : 'Free account in under a minute. First question is on us.'}
            </p>
            <Link
              href={primaryHref}
              className="group relative mt-9 inline-flex items-center gap-2 rounded-2xl bg-ink-950 px-8 py-4 text-base font-bold text-volt-400 shadow-[0_5px_0_0_#000] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_1px_0_0_#000]"
            >
              {isAuthenticated ? 'Open dashboard' : 'Create free account'}
              <Arrow />
            </Link>
          </Reveal>
        </section>
      </main>

      <footer className="border-t border-white/[0.07]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row sm:px-6 lg:px-8">
          <Logo />
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-500">© {new Date().getFullYear()} QuizMaster Pro</p>
        </div>
      </footer>
    </div>
  );
}
