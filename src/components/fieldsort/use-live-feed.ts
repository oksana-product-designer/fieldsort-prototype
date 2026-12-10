'use client';

import {useEffect, useMemo, useState} from 'react';
import {METRICS, rng, series, stepMetric, type MetricKey} from '@/lib/fieldsort/mockData';
import type {RangeKey} from '@/lib/fieldsort/time';

// The live simulation: every 4 s each live metric takes one more reading and the window drops its oldest, so the
// charts move and the big numbers update. A 1 s clock keeps every relative time counting.

export const TICK_MS = 4000;

const LIVE: MetricKey[] = ['power', 'beltSpeed', 'beltUsage', 'missed', 'rsPower', 'm1Temp', 'm3Temp', 'm1Disk', 'm3Disk'];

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
