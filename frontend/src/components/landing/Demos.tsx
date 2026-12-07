'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { clsx } from 'clsx';

/* ---------- Live leaderboard: rows swap places with layout animation ---------- */
const PLAYERS = [
  { name: 'Ava', hue: '#d6ff3a' },
  { name: 'Kenji', hue: '#8b7cff' },
  { name: 'Mara', hue: '#ff7a1a' },
  { name: 'You', hue: '#3ddc97' },
  { name: 'Leo', hue: '#ff5a5f' },
];

export function LeaderboardDemo() {
  const [scores, setScores] = useState([1840, 1760, 1610, 1520, 1390]);

  useEffect(() => {
    const t = setInterval(() => {
      setScores((prev) => prev.map((s) => s + Math.floor(Math.random() * 260)));
    }, 1800);
    return () => clearInterval(t);
  }, []);

  const rows = PLAYERS.map((p, i) => ({ ...p, score: scores[i] ?? 0 })).sort((a, b) => b.score - a.score);

  return (
    <LayoutGroup>
      <ul className="space-y-2" aria-label="Example live leaderboard">
        {rows.map((r, rank) => (
          <motion.li
            key={r.name}
            layout
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className={clsx(
              'flex items-center gap-3 rounded-xl px-3 py-2.5',
              r.name === 'You' ? 'bg-volt-400/10 ring-1 ring-volt-400/40' : 'bg-white/[0.04]'
            )}
          >
            <span className="num w-5 text-center text-xs text-ink-500">{rank + 1}</span>
            <span
              className="flex h-7 w-7 items-center justify-center rounded-full font-display text-xs font-extrabold text-ink-950"
              style={{ background: r.hue }}
            >
              {r.name[0]}
            </span>
            <span className="flex-1 text-sm font-semibold text-ink-100">{r.name}</span>
            <span className="num text-sm font-semibold text-ink-50">{r.score.toLocaleString()}</span>
          </motion.li>
        ))}
      </ul>
    </LayoutGroup>
  );
}

/* ---------- AI: types a topic, then "writes" questions ---------- */
const TOPICS = [
  { topic: '90s hip-hop', qs: ['Which group released "The Low End Theory"?', 'Who produced Nas’s "Illmatic" opener?'] },
  { topic: 'The Roman Empire', qs: ['Who was the first Roman emperor?', 'Which year did the Western empire fall?'] },
  { topic: 'Quantum computing', qs: ['What is a qubit?', 'What does superposition allow?'] },
];

export function AiDemo() {
  const [ti, setTi] = useState(0);
  const [chars, setChars] = useState(0);
  const [phase, setPhase] = useState<'typing' | 'writing'>('typing');
  const current = TOPICS[ti] as (typeof TOPICS)[number];

  useEffect(() => {
    if (phase === 'typing') {
      if (chars < current.topic.length) {
        const t = setTimeout(() => setChars((c) => c + 1), 70);
        return () => clearTimeout(t);
      }
      const t = setTimeout(() => setPhase('writing'), 350);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => {
      setTi((n) => (n + 1) % TOPICS.length);
      setChars(0);
      setPhase('typing');
    }, 3400);
    return () => clearTimeout(t);
  }, [phase, chars, current.topic.length]);

  return (
    <div>
      <div className="flex items-center gap-2 rounded-xl bg-ink-800 px-3.5 py-3 ring-1 ring-white/10">
        <span className="eyebrow !text-volt-400">Topic</span>
        <span className="font-mono text-sm text-ink-50">
          {current.topic.slice(0, chars)}
          <span className="ml-px inline-block h-4 w-[2px] translate-y-0.5 animate-pulse bg-volt-400" />
        </span>
      </div>
      <div className="mt-3 min-h-[92px] space-y-2">
        <AnimatePresence mode="popLayout">
          {phase === 'writing' &&
            current.qs.map((q, i) => (
              <motion.div
                key={`${ti}-${i}`}
                initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0 }}
                transition={{ delay: i * 0.25, duration: 0.45 }}
                className="rounded-lg bg-white/[0.04] px-3 py-2 text-[13px] leading-snug text-ink-200"
              >
                <span className="num mr-2 text-volt-400">Q{i + 1}</span>
                {q}
              </motion.div>
            ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ---------- Accuracy ring + streak (solo card) ---------- */
export function StatsDemo() {
  const R = 34;
  const C = 2 * Math.PI * R;
  return (
    <div className="flex items-center gap-5">
      <div className="relative h-24 w-24 shrink-0">
        <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90">
          <circle cx="40" cy="40" r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="7" />
          <motion.circle
            cx="40"
            cy="40"
            r={R}
            fill="none"
            stroke="#d6ff3a"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={C}
            initial={{ strokeDashoffset: C }}
            whileInView={{ strokeDashoffset: C * 0.14 }}
            viewport={{ once: true }}
            transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
          />
        </svg>
        <span className="num absolute inset-0 flex items-center justify-center font-display text-2xl font-extrabold text-ink-50">86%</span>
      </div>
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-sm text-ink-200">
          <span className="animate-flicker inline-block">🔥</span>
          <span className="num font-semibold">7</span> day streak
        </div>
        <div className="flex gap-1">
          {[1, 1, 1, 0, 1, 1, 1].map((d, i) => (
            <span key={i} className={clsx('h-5 w-2.5 rounded-sm', d ? 'bg-volt-400' : 'bg-white/10')} />
          ))}
        </div>
      </div>
    </div>
  );
}
