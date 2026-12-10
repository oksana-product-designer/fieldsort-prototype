// Every number the prototype shows comes from here. The generators are seeded, so the same machine draws the same
// charts on every load, on the server and in the browser alike. All names are fictional.

import {POINTS, type RangeKey} from './time';

// ---------- Seeded random ----------

/** mulberry32: a small, fast, seedable generator. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const round = (v: number, digits: number) => Number(v.toFixed(digits));

// ---------- Metrics ----------

export type Metric = {
  key: string;
  /** Lowest and highest a reading may take. */
  min: number;
  max: number;
  /** How far one step may move, as a share of the range. */
  noise: number;
  /** The latest reading in the 24 h window. */
  last: number;
  digits: number;
};

export const METRICS = {
  power: {key: 'power', min: 28, max: 74, noise: 0.05, last: 51.3, digits: 2},
  beltSpeed: {key: 'beltSpeed', min: 2.6, max: 4.1, noise: 0.05, last: 3.387, digits: 3},
  beltUsage: {key: 'beltUsage', min: 22, max: 52, noise: 0.05, last: 36.34, digits: 2},
  missed: {key: 'missed', min: 2.8, max: 6.6, noise: 0.06, last: 4.617, digits: 3},
  rsPower: {key: 'rsPower', min: 30, max: 72, noise: 0.05, last: 51.3, digits: 2},
  m1Temp: {key: 'm1Temp', min: 44, max: 70, noise: 0.04, last: 53.62, digits: 2},
  m3Temp: {key: 'm3Temp', min: 42, max: 68, noise: 0.04, last: 52.4, digits: 2},
  m1Disk: {key: 'm1Disk', min: 46, max: 60, noise: 0.015, last: 52.108, digits: 3},
  m3Disk: {key: 'm3Disk', min: 36, max: 50, noise: 0.015, last: 42.7, digits: 2},
  m1Mem: {key: 'm1Mem', min: 210, max: 290, noise: 0.02, last: 249.36, digits: 2},
  m3Mem: {key: 'm3Mem', min: 210, max: 290, noise: 0.02, last: 251.02, digits: 2},
} satisfies Record<string, Metric>;

export type MetricKey = keyof typeof METRICS;

/** One step of the walk from `v`: gentle noise, pulled back toward the middle near the edges. */
export function stepMetric(metric: Metric, v: number, random: () => number) {
  const span = metric.max - metric.min;
  const mid = (metric.min + metric.max) / 2;
  const pull = (mid - v) / span * 0.08 * span;
  return round(clamp(v + (random() - 0.5) * 2 * metric.noise * span + pull, metric.min, metric.max), metric.digits);
}

/** A random walk of POINTS readings that ends on the metric's latest value. */
export function series(metric: Metric, range: RangeKey, seed: string) {
  const random = rng(hash(`${seed}:${metric.key}:${range}`));
  const values: number[] = [];
  let v = metric.min + random() * (metric.max - metric.min);
  for (let i = 0; i < POINTS; i++) { v = stepMetric(metric, v, random); values.push(v); }
  const shift = metric.last - values[values.length - 1];
  return values.map(value => round(clamp(value + shift, metric.min, metric.max), metric.digits)).map((value, i, all) => i === all.length - 1 ? metric.last : value);
}

export const LIMITS = {power: 78, temp: 78, disk: 72, memory: 82} as const;

// ---------- Modules ----------

export type ModuleId = 'm1' | 'm2' | 'm3';

export const MODULES: {id: ModuleId; name: string; short: string; role: 'Master' | 'Slave'; ageSec: number; disk: number; memoryGb: number; temp: number; stale: boolean}[] = [
  {id: 'm1', name: 'Module 1', short: 'M1', role: 'Master', ageSec: 5, disk: 52.108, memoryGb: 249.36, temp: 53.62, stale: false},
  {id: 'm2', name: 'Module 2', short: 'M2', role: 'Slave', ageSec: 86_400 + 1800, disk: 52.108, memoryGb: 249.36, temp: 81.9, stale: true},
  {id: 'm3', name: 'Module 3', short: 'M3', role: 'Slave', ageSec: 60, disk: 42.7, memoryGb: 251.02, temp: 52.4, stale: false},
];

/** Module 2's last readings, from before the window: shown in the tooltip as stale. */
export const M2_LAST = {temp: 81.9, disk: 52.1};

/** Total memory per module, for the free-memory meter. */
export const MEMORY_TOTAL_GB = 512;

export type Beat = 'ok' | 'gap' | 'none';

/** 48 half-hour blocks per module, oldest first. */
/** Each computing module's uptime in half hours: running (ok), down (gap) or no data. */
export const MODULE_UPTIME: Record<ModuleId, Beat[]> = {
  m1: Array.from({length: 48}, (_, i) => (i === 17 ? 'gap' : 'ok')),
  m2: Array.from({length: 48}, () => 'none'),
  m3: Array.from({length: 48}, (_, i) => (i === 30 || i === 31 ? 'gap' : 'ok')),
};

// ---------- Compressed air ----------

/** Outages in the 24 h window, as minutes before now: 22:00 to 23:00, 09:00 to 09:30, and the last hour. */
const AIR_OUTAGES: {from: number; to: number}[] = [
  {from: 16.5 * 60, to: 15.5 * 60},
  {from: 5.5 * 60, to: 5 * 60},
  {from: 60, to: 0},
];

/** The window as 48 half hours, oldest first: true where the air was out for any part of it. */
export const AIR_OUT: boolean[] = Array.from({length: 48}, (_, i) => AIR_OUTAGES.some(o => (48 - i) * 30 > o.to && (47 - i) * 30 < o.from));

// ---------- Missed pulses, hourly ----------

export function hourlyMissed(seed: string) {
  const random = rng(hash(`${seed}:hourly`));
  const raw = Array.from({length: 24}, () => 3.6 + random() * 2.2);
  const avg = raw.reduce((a, b) => a + b, 0) / raw.length;
  // Settle the hours on the spec's average of 4.71%.
  return raw.map(v => round(v + (4.71 - avg), 2));
}

// ---------- Machines ----------

export type Uptime = 'running' | 'idle' | 'down' | 'none';
export type MachineState = 'Active' | 'Maintenance' | 'Inactive';
export type MachineType = 'Sorting Line' | 'Quality Grader' | 'Divider';

export type Machine = {
  objectNo: string;
  serialNo: string | null;
  customer: string | null;
  type: MachineType;
  location: string;
  country: string;
  uptime: Uptime[];
  state: MachineState;
  children?: Machine[];
  /** A child row: customer and location are its parent's. */
  inherited?: boolean;
};

/** The base day: running 15:00 to 22:00, idle to 09:00, running since. Index 0 is 15:00 yesterday. */
function uptime(downs: number[] | 'none' = []): Uptime[] {
  if (downs === 'none') return Array.from({length: 24}, () => 'none');
  return Array.from({length: 24}, (_, i) => (downs.includes(i) ? 'down' : i <= 6 || i >= 18 ? 'running' : 'idle'));
}

export const runningHours = (blocks: Uptime[]) => blocks.filter(b => b === 'running').length;
export const hasUptime = (blocks: Uptime[]) => blocks.some(b => b !== 'none');

const countryOf = (location: string) => location.split(', ')[1];

function unit(objectNo: string, serialNo: string, type: 'Quality Grader' | 'Divider', location: string, downs: number[] | 'none', state: MachineState): Machine {
  return {objectNo, serialNo, customer: null, type, location, country: countryOf(location), uptime: uptime(downs), state, inherited: true};
}

function grader(objectNo: string, serialNo: string, parent: {location: string}, downs: number[]): Machine {
  return unit(objectNo, serialNo, 'Quality Grader', parent.location, downs, 'Active');
}

/**
 * The machines in a sorting line, one to four, Quality Graders and Dividers, the same every visit. They follow the
 * line: none run on an inactive line, and on a line in maintenance the first is the one being serviced.
 */
function units(objectNo: string, location: string, lineDowns: number[] | 'none', lineState: MachineState): Machine[] {
  const random = rng(hash(`${objectNo}:units`));
  const count = 1 + Math.floor(random() * 4);
  return Array.from({length: count}, (_, i) => {
    const type = i === 0 || random() < 0.6 ? 'Quality Grader' : 'Divider';
    const unitNo = String(10000000 + Math.floor(random() * 89999999));
    const serialNo = String(100000 + Math.floor(random() * 899999));
    if (lineState === 'Inactive') return unit(unitNo, serialNo, type, location, 'none', 'Inactive');
    if (lineState === 'Maintenance' && i === 0) return unit(unitNo, serialNo, type, location, lineDowns, 'Maintenance');
    const downs = random() < 0.3 ? [Math.floor(random() * 24)] : [];
    return unit(unitNo, serialNo, type, location, downs, 'Active');
  });
}

function machine(objectNo: string, customer: string | null, location: string, downs: number[] | 'none', state: MachineState, children?: Machine[]): Machine {
  return {
    objectNo, serialNo: null, customer, type: 'Sorting Line', location, country: countryOf(location), uptime: uptime(downs), state,
    children: children ?? units(objectNo, location, downs, state),
  };
}

const SUNNY = '24680, Portugal, Lisbon, 90 Avenida da Liberdade';
const FLORENCE = '98765, Italy, Florence, 78 Via Roma';

const LISTED: Machine[] = [
  // The machine page's line: its Quality Grader and its Divider, the reject separator.
  machine('24681357', 'Rooted in Nature Enterprises', FLORENCE, [21], 'Active', [
    unit('24681358', '612047', 'Quality Grader', FLORENCE, [21], 'Active'),
    unit('24681359', '612048', 'Divider', FLORENCE, [], 'Active'),
  ]),
  machine('13579246', 'Green Harvest Innovations', '54321, Germany, Berlin, 12 Hauptstraße', [20, 21, 22, 23], 'Maintenance'),
  machine('12345679', null, '45678, Spain, Madrid, 23 Calle Mayor', 'none', 'Inactive'),
  machine('98765432', 'Sunny Fields Agriculture', SUNNY, [3], 'Active', [
    grader('10293847', '987654', {location: SUNNY}, []),
    grader('56473829', '456789', {location: SUNNY}, [23]),
  ]),
  machine('87654321', 'Harvest Moon AgriTech', '10234, France, Lyon, 45 Rue de la Liberté', [], 'Active'),
  machine('31415926', 'Fresh Crop Solutions', '13579, Norway, Oslo, 78 Karl Johans gate', [2], 'Active'),
  machine('12345678', 'Earthly Delights Farming', '32109, Netherlands, Amsterdam, 9 Keizersgracht', [], 'Active'),
  machine('27182818', "Nature's Bounty Growers", '65432, Sweden, Stockholm, 34 Drottninggatan', [], 'Active'),
  machine('16180339', 'Verdant Valley Farms', '87654, Belgium, Brussels, 56 Avenue Louise', [22, 23], 'Active'),
];

// The rest of the 143 lines, generated from fictional parts so later pages have rows.
const FIRST = ['Golden', 'Riverbend', 'Oakfield', 'Clearwater', 'Meadow', 'Stonebridge', 'Highland', 'Willow', 'Northfield', 'Copper Hill', 'Lindgren', 'Brookside'];
const SECOND = ['Produce', 'Growers', 'Farms', 'Agri Group', 'Harvest Co.', 'Root Crops', 'Fresh Foods', 'Cooperative'];
const PLACES: [string, string, string[]][] = [
  ['Italy', 'Verona', ['Via Mazzini', 'Corso Porta Nuova']],
  ['Germany', 'Hamburg', ['Mönckebergstraße', 'Jungfernstieg']],
  ['Spain', 'Valencia', ['Calle de Colón', 'Avenida del Puerto']],
  ['Portugal', 'Porto', ['Rua de Santa Catarina', 'Avenida dos Aliados']],
  ['France', 'Nantes', ['Rue Crébillon', 'Quai de la Fosse']],
  ['Norway', 'Bergen', ['Strandgaten', 'Torgallmenningen']],
  ['Netherlands', 'Utrecht', ['Oudegracht', 'Biltstraat']],
  ['Sweden', 'Malmö', ['Södergatan', 'Amiralsgatan']],
  ['Belgium', 'Ghent', ['Veldstraat', 'Korenmarkt']],
];

function generated(count: number): Machine[] {
  const random = rng(1993);
  return Array.from({length: count}, (_, i) => {
    const [country, city, streets] = PLACES[Math.floor(random() * PLACES.length)];
    const location = `${10000 + Math.floor(random() * 89999)}, ${country}, ${city}, ${1 + Math.floor(random() * 120)} ${streets[Math.floor(random() * streets.length)]}`;
    const customer = random() < 0.06 ? null : `${FIRST[Math.floor(random() * FIRST.length)]} ${SECOND[Math.floor(random() * SECOND.length)]}`;
    const roll = random();
    const state: MachineState = roll < 0.08 ? 'Maintenance' : roll < 0.13 ? 'Inactive' : 'Active';
    const downs = state === 'Inactive' ? 'none' : state === 'Maintenance' ? [20, 21, 22, 23] : random() < 0.5 ? [] : [Math.floor(random() * 24)];
    return machine(String(30000000 + Math.floor(random() * 59999999)), customer, location, downs, state);
  });
}

/** Every sorting line, page 1's nine first, then the generated rest: 143 in all. */
export const MACHINES: Machine[] = [...LISTED, ...generated(143 - LISTED.length)];

export const COUNTRIES = [...new Set(MACHINES.map(m => m.country))].sort();

/** Every customer a sorting line can be assigned to. */
export const CUSTOMERS = [...new Set(MACHINES.flatMap(m => (m.customer ? [m.customer] : [])))].sort();

export function findMachine(objectNo: string): {machine: Machine; parent?: Machine} | null {
  for (const m of MACHINES) {
    if (m.objectNo === objectNo) return {machine: m};
    const child = m.children?.find(c => c.objectNo === objectNo);
    if (child) return {machine: child, parent: m};
  }
  return null;
}

// ---------- Machine page ----------

export const ABOUT = {
  delivery: 'October 15, 2023',
  warranty: 'October 15, 2023 – October 15, 2025',
  warrantyLeft: '64 days left',
};

/** A sorting line's general facts, as the spec gives them; the same for every line. */
export const LINE_ABOUT = {
  lastMaintenance: 'October 15, 2023',
  maintenanceAge: '1y 2m 15d ago',
  cropType: 'Potato',
  software: '1.2.31',
};

/** Seconds since a line last reported: ten hours for an inactive line, under a minute otherwise. */
export const lineReportAge = (line: Machine) => (line.state === 'Inactive' ? 10 * 3600 : hash(line.objectNo) % 50);

export const NOTIFICATIONS = 4;

export const ACCOUNT = {name: 'Daniel Robberts', company: 'Rooted in Nature Enterprises'};

export const SUPPORT = {phone: '+31 (0)111 23 00 02', email: 'service@fieldsort.example'};

/** The machine's photo: one of two shots of its type, the same one every visit. */
export function machinePhoto(machine: Machine) {
  // A sorting line shows its divider, the line's largest machine.
  const kind = machine.type === 'Quality Grader' ? 'quality-grader' : 'sorting-line';
  return `/machines/${kind}-${(hash(machine.objectNo) % 2) + 1}.webp`;
}
