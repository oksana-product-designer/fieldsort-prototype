// The prototype's clock. "Now" is fixed, so the server and the browser render the same labels and every load looks
// the same. Times are minutes from that moment; formatting reads them as UTC so no time zone can shift them.

/** Today 14:30, the moment the data is "live" at. */
export const NOW = Date.UTC(2026, 11, 9, 14, 30);
const DAY_MS = 86_400_000;

export type RangeKey = '1h' | '24h' | '7d' | '30d';

export const RANGES: Record<RangeKey, {label: string; stepMin: number}> = {
  '1h': {label: '1 h', stepMin: 1.25},
  '24h': {label: '24 h', stepMin: 30},
  '7d': {label: '7 d', stepMin: 210},
  '30d': {label: '30 d', stepMin: 900},
};

/** Points in every series: 49, so the window has both its ends. */
export const POINTS = 49;

const pad = (n: number) => String(n).padStart(2, '0');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** The time of point `index` in a window ending now. */
export function pointTime(range: RangeKey, index: number, points = POINTS) {
  return NOW - (points - 1 - index) * RANGES[range].stepMin * 60_000;
}

export function clock(ms: number) {
  const d = new Date(ms);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

function dayOf(ms: number) {
  return Math.floor(ms / DAY_MS);
}

/** The tooltip header: "Today 08:30", "Yesterday 21:00", "Mon 14:30" or "Nov 12". */
export function pointHeader(range: RangeKey, index: number, points = POINTS) {
  const t = pointTime(range, index, points);
  const d = new Date(t);
  const ago = dayOf(NOW) - dayOf(t);
  if (range === '30d') return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
  if (ago === 0) return `Today ${clock(t)}`;
  if (ago === 1) return `Yesterday ${clock(t)}`;
  return `${DAYS[d.getUTCDay()]} ${clock(t)}`;
}

/** The x axis: which points carry a label, and what each says. The last always says Now. */
export function axisTicks(range: RangeKey, points = POINTS): {index: number; label: string}[] {
  const last = points - 1;
  // 24 h reads on the hour: 15:00, 21:00, 03:00, 09:00, Now.
  const first = range === '24h' ? 1 : 0;
  const out: {index: number; label: string}[] = [];
  for (let i = first; i < last - 6; i += 12) {
    const t = pointTime(range, i, points);
    const d = new Date(t);
    // 7 d ticks fall 42 h apart, so each says its hour too; 30 d ticks are a week apart and need only the date.
    const day = `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
    const label = range === '30d' ? day : range === '7d' ? `${day} ${clock(t)}` : clock(t);
    out.push({index: i, label});
  }
  out.push({index: last, label: 'Now'});
  return out;
}

/**
 * Relative to now: "Just now", "1 min ago", "2 h ago" up to 24 h, then "1 day ago". Takes an age in seconds.
 */
export function relativeTime(ageSec: number) {
  if (ageSec < 60) return 'Just now';
  const min = Math.floor(ageSec / 60);
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h ago`;
  const days = Math.floor(h / 24);
  return `${days} ${days === 1 ? 'day' : 'days'} ago`;
}

/** Hour block i of the 24 h strip: block 0 starts 15:00 yesterday, block 23 is the current hour. */
export function hourBlockLabel(i: number) {
  const start = (15 + i) % 24;
  const end = (start + 1) % 24;
  return i === 23 ? `${pad(start)}:00 to now` : `${pad(start)}:00 to ${pad(end)}:00`;
}

/** Half-hour block i of 48, ending now. */
export function halfHourBlockLabel(i: number) {
  const start = NOW - (48 - i) * 30 * 60_000;
  return i === 47 ? `${clock(start)} to now` : `${clock(start)} to ${clock(start + 30 * 60_000)}`;
}
