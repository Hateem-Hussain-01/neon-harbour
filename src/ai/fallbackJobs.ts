// Deterministic hand-written fallback jobs. The game is FULLY playable with
// zero API calls: when the LLM proxy is unavailable, slow, or returns bad
// JSON, jobs come from these templates with randomised NPCs and landmarks.
// 12 templates x 8 NPCs x 18 landmarks = plenty of variety for a shift.

import { LANDMARKS, landmarkById } from '../data/districts';
import { NPCS, npcById } from '../data/npcs';
import { pick, rangeInt } from '../utils/rng';
import type { Job } from './types';
import { uid } from '../utils/rng';

interface FallbackTemplate {
  item: string;
  twist: string;
  dialogue: string;
  payout: [number, number];
  timeLimit: [number, number];
  fragile: boolean;
  difficulty: 1 | 2 | 3;
}

const TEMPLATES: FallbackTemplate[] = [
  { item: 'Hot noodle order', twist: 'Fragile — the broth must not spill. No hard bumps!', dialogue: 'Hot, fresh, and the customer is already hungry. Fly, Dash!', payout: [30, 45], timeLimit: [60, 80], fragile: true, difficulty: 1 },
  { item: 'Sealed medicine parcel', twist: 'Keep it upright and do not break the seal.', dialogue: 'This one matters. A patient is waiting on the other end.', payout: [45, 60], timeLimit: [70, 95], fragile: true, difficulty: 1 },
  { item: 'First-edition novel', twist: 'Worth more than your scooter. Do not dog-ear it.', dialogue: 'A reader is waiting. Books are patient — readers are not.', payout: [40, 55], timeLimit: [70, 90], fragile: true, difficulty: 1 },
  { item: 'Fresh fish crate', twist: 'Ice is melting — the smell gets worse every minute.', dialogue: 'Straight from the boats. Do not stop to admire the view!', payout: [35, 50], timeLimit: [55, 75], fragile: true, difficulty: 2 },
  { item: 'Spare engine part', twist: 'A whole workshop line is down waiting for this.', dialogue: 'Part. Now. Every minute costs me money.', payout: [55, 75], timeLimit: [80, 105], fragile: false, difficulty: 2 },
  { item: 'Bouquet of roses', twist: 'A proposal tonight — petals must arrive perfect.', dialogue: 'Ride like the wind, but soft as rain. Love depends on it.', payout: [50, 70], timeLimit: [75, 100], fragile: true, difficulty: 2 },
  { item: 'Speaker stack for the club', twist: 'The crowd is already bouncing. A rival courier is after this job too.', dialogue: 'Yo! Get these to the club and the night is yours!', payout: [60, 85], timeLimit: [85, 110], fragile: false, difficulty: 2 },
  { item: 'Official harbour documents', twist: 'Do not let the harbour inspector see you speeding.', dialogue: 'Official business. The harbour office is waiting — no detours.', payout: [45, 65], timeLimit: [70, 95], fragile: false, difficulty: 2 },
  { item: 'Catering for a dock party', twist: 'Three crates, one scooter, and the tide waits for no one.', dialogue: 'Feed fifty hungry dock workers? Easy for you, Dash.', payout: [70, 95], timeLimit: [95, 125], fragile: false, difficulty: 3 },
  { item: 'Rare spice delivery', twist: 'The market closes soon and the buyer will not wait.', dialogue: 'These spices crossed an ocean. Do not let them miss the market.', payout: [65, 90], timeLimit: [90, 120], fragile: false, difficulty: 3 },
  { item: 'Antique lantern set', twist: 'Glass, old as the harbour itself. One bump and it is history.', dialogue: 'Handle these like they are made of moonlight. Because they are.', payout: [80, 110], timeLimit: [100, 135], fragile: true, difficulty: 3 },
  { item: 'Emergency clinic supplies', twist: 'Cross-town run — the clinic is counting on you.', dialogue: 'Please hurry. Someone at the clinic really needs this.', payout: [75, 100], timeLimit: [95, 130], fragile: true, difficulty: 3 },
];

/** Build one fallback job. Difficulty biases template choice; NPC is random. */
export function makeFallbackJob(rng: () => number, difficulty: 1 | 2 | 3, preferredNpcId?: string): Job {
  const pool = TEMPLATES.filter((t) => t.difficulty === difficulty);
  const template = pick(rng, pool.length > 0 ? pool : TEMPLATES);
  const npc = preferredNpcId ? npcById(preferredNpcId) : pick(rng, NPCS);
  const pickup = pick(rng, LANDMARKS);
  let dropoff = pick(rng, LANDMARKS);
  let guard = 0;
  while (dropoff.id === pickup.id && guard++ < 20) dropoff = pick(rng, LANDMARKS);
  return {
    id: uid('job'),
    customerId: npc.id,
    customerName: npc.name,
    persona: npc.job,
    item: template.item,
    twist: template.twist,
    dialogue: template.dialogue,
    pickup: { landmarkId: pickup.id, label: pickup.name, x: pickup.x, y: pickup.y },
    dropoff: { landmarkId: dropoff.id, label: dropoff.name, x: dropoff.x, y: dropoff.y },
    payout: rangeInt(rng, template.payout[0], template.payout[1]),
    timeLimit: rangeInt(rng, template.timeLimit[0], template.timeLimit[1]),
    difficulty: template.difficulty,
    fragile: template.fragile,
    source: 'fallback',
  };
}

/** Build a board of 3 jobs with mixed difficulties. */
export function makeFallbackBoard(rng: () => number): Job[] {
  const used = new Set<string>();
  const jobs: Job[] = [];
  for (const difficulty of [1, 2, 3] as const) {
    let job = makeFallbackJob(rng, difficulty);
    let guard = 0;
    while (used.has(job.customerId) && guard++ < 10) job = makeFallbackJob(rng, difficulty);
    used.add(job.customerId);
    jobs.push(job);
  }
  return jobs;
}

export { landmarkById };
