'use client';

import {useEffect, useMemo, useState} from 'react';
import {
  AIR_OUT, METRICS, MODULE_UPTIME, hash, hourlyMissed, rng, series, stepMetric,
  type Beat, type MetricKey, type ModuleId, type Uptime,
} from '@/lib/fieldsort/mockData';
import type {RangeKey} from '@/lib/fieldsort/time';

// The live simulation: every 4 s each live metric takes one more reading and the window drops its oldest, so the
// charts move and the big numbers update. A 1 s clock keeps every relative time counting.

export const TICK_MS = 4000;

const LIVE: MetricKey[] = ['power', 'beltSpeed', 'beltUsage', 'missed', 'rsPower', 'm1Temp', 'm3Temp', 'm1Disk', 'm3Disk', 'm1Mem', 'm3Mem'];

export type Feed = {
  values: Record<MetricKey, number[]>;
  /** Seconds since the page opened, for relative times that keep counting. */
  elapsed: number;
  /** Seconds since the last live reading. */
  sinceTick: number;
  ticks: number;
};

function initial(range: RangeKey, seed: string) {
  return Object.fromEntries(LIVE.map(key => [key, series(METRICS[key], range, seed)])) as Record<MetricKey, number[]>;
}

export function useLiveFeed(range: RangeKey, seed: string): Feed {
  const start = useMemo(() => initial(range, seed), [range, seed]);
  const [state, setState] = useState({range, seed, values: start, ticks: 0, lastTickAt: 0});
  const [elapsed, setElapsed] = useState(0);

  // A new range or machine starts a fresh window.
  if (state.range !== range || state.seed !== seed) setState({range, seed, values: start, ticks: 0, lastTickAt: elapsed});

  useEffect(() => {
    const opened = performance.now();
    const clock = setInterval(() => setElapsed(Math.floor((performance.now() - opened) / 1000)), 1000);
    return () => clearInterval(clock);
  }, []);

  useEffect(() => {
    const random = rng(7 + seed.length);
    const opened = performance.now();
    const tick = setInterval(() => {
      setState(prev => {
        const values = {...prev.values};
        for (const key of LIVE) {
          const list = prev.values[key];
          values[key] = [...list.slice(1), stepMetric(METRICS[key], list[list.length - 1], random)];
        }
        return {...prev, values, ticks: prev.ticks + 1, lastTickAt: Math.floor((performance.now() - opened) / 1000)};
      });
    }, TICK_MS);
    return () => clearInterval(tick);
  }, [range, seed]);

  return {values: state.values, elapsed, sinceTick: Math.max(0, elapsed - state.lastTickAt), ticks: state.ticks};
}

// ---------- The 24 h strips ----------

// The strips move at the 24 h charts' pace: each live reading is one half hour, so the half-hour strips take a new
// block every tick and the hourly ones every second tick. Each new block follows the one before it, so a run of
// downtime or an air outage lasts a few blocks and then clears. A tick's draws are seeded by its number, so a render
// that runs twice draws the same blocks.

export type LiveBlocks = {
  /** The machine's 24 hourly uptime blocks. */
  uptime: Uptime[];
  /** Compressed air, 48 half hours: true where it was out. */
  air: boolean[];
  modules: Record<ModuleId, Beat[]>;
  /** Missed pulses per hour; the last hour fills in as readings arrive. */
  missedHourly: number[];
};

const shift = <T,>(list: T[], next: T) => [...list.slice(1), next];

function nextUptime(last: Uptime, random: () => number): Uptime {
  if (last === 'none') return 'none';
  if (last === 'down') return random() < 0.55 ? 'running' : 'down';
  if (last === 'idle') return random() < 0.3 ? 'running' : 'idle';
  return random() < 0.06 ? 'down' : 'running';
}

function nextBeat(last: Beat, random: () => number): Beat {
  if (last === 'none') return 'none';
  if (last === 'gap') return random() < 0.55 ? 'ok' : 'gap';
  return random() < 0.04 ? 'gap' : 'ok';
}

function advance(blocks: LiveBlocks, tick: number, seed: string, missedNow: number): LiveBlocks {
  const random = rng(hash(`${seed}:tick:${tick}`));
  const lastOf = <T,>(list: T[]) => list[list.length - 1];
  const air = lastOf(blocks.air);
  const hourly = blocks.missedHourly;
  return {
    uptime: tick % 2 === 0 ? shift(blocks.uptime, nextUptime(lastOf(blocks.uptime), random)) : blocks.uptime,
    air: shift(blocks.air, air ? random() < 0.65 : random() < 0.08),
    modules: {
      m1: shift(blocks.modules.m1, nextBeat(lastOf(blocks.modules.m1), random)),
      m2: shift(blocks.modules.m2, nextBeat(lastOf(blocks.modules.m2), random)),
      m3: shift(blocks.modules.m3, nextBeat(lastOf(blocks.modules.m3), random)),
    },
    missedHourly: tick % 2 === 0
      ? shift(hourly, Number(missedNow.toFixed(2)))
      : [...hourly.slice(0, -1), Number(((lastOf(hourly) + missedNow) / 2).toFixed(2))],
  };
}

/** The 24 h strips, moved on by every live reading. A new range restarts the readings but keeps the strips. */
export function useLiveBlocks(feed: Feed, seed: string, uptime: Uptime[]): LiveBlocks {
  const missed = feed.values.missed;
  const start = (): LiveBlocks => ({uptime, air: AIR_OUT, modules: MODULE_UPTIME, missedHourly: hourlyMissed(seed)});
  const [state, setState] = useState(() => ({seed, ticks: feed.ticks, blocks: start()}));
  if (state.seed !== seed) {
    setState({seed, ticks: feed.ticks, blocks: start()});
  } else if (state.ticks !== feed.ticks) {
    let blocks = state.blocks;
    for (let t = state.ticks + 1; t <= feed.ticks; t++) blocks = advance(blocks, t, seed, missed[missed.length - 1]);
    setState({seed, ticks: feed.ticks, blocks});
  }
  return state.blocks;
}
