// Prompt + JSON contract for the LLM mission generator.
// The serverless proxy (api/generate-job.ts) sends this to Gemini 2.5 Flash
// and validates the reply against the schema below. Anything invalid falls
// back to the hand-written generator — the game never waits on the LLM.

import type { Job } from './types';
import type { NpcPersona } from '../data/npcs';

export const JOB_JSON_SCHEMA = {
  type: 'object',
  properties: {
    item: { type: 'string' },
    twist: { type: 'string' },
    dialogue: { type: 'string' },
    payout: { type: 'number' },
    timeLimit: { type: 'number' },
    fragile: { type: 'boolean' },
    pickupLandmarkId: { type: 'string' },
    dropoffLandmarkId: { type: 'string' },
  },
  required: ['item', 'twist', 'dialogue', 'payout', 'timeLimit', 'fragile', 'pickupLandmarkId', 'dropoffLandmarkId'],
} as const;

/** Landmark ids the model is allowed to use (keeps jobs inside the real map). */
export const ALLOWED_LANDMARK_IDS = [
  'dock-gate', 'fish-hall', 'crane-yard', 'ferry-pier',
  'noodle-alley', 'lantern-square', 'spice-stall', 'tea-house',
  'weld-shop', 'parts-depot', 'old-factory', 'scrap-yard',
  'gull-park', 'seaview-flats', 'library', 'clinic',
  'central-plaza', 'harbour-bridge',
];

export function buildJobPrompt(npc: NpcPersona, difficulty: 1 | 2 | 3, fondness: number, districtName: string): string {
  const relationship =
    fondness >= 70
      ? 'You are a REGULAR customer who loves Dash and trusts them completely.'
      : fondness <= 25
        ? 'You are annoyed with Dash because of past late or damaged deliveries. Be snarky but still give them the job.'
        : 'You are a casual customer who has used Dash a few times.';
  const difficultyNote =
    difficulty === 1
      ? 'Easy job: short distance, generous time, simple item.'
      : difficulty === 2
        ? 'Medium job: medium distance, tighter time, a fun twist.'
        : 'Hard job: long distance across the city, tight time, a tricky twist.';
  return [
    'You are writing a delivery mission for a top-down courier game set in Neon Harbour, a fictional neon port city.',
    `Customer: ${npc.name}, a ${npc.job}. Personality: ${npc.personality}`,
    `Relationship with the courier (Dash): ${relationship}`,
    `The customer is in the ${districtName} district. ${difficultyNote}`,
    'Invent ONE delivery job. Rules:',
    '- The item must be something this character would plausibly send (food, medicine, parts, books, flowers, documents, equipment).',
    '- The twist is one short complication, in character (fragile cargo, a rival courier, a road closure, "do not let the harbour inspector see you", a secret gift, rain).',
    '- The dialogue is ONE line the customer says to Dash when handing over the parcel, in character, under 140 characters.',
    '- payout is an integer between 20 and 120 credits, higher for harder jobs.',
    '- timeLimit is an integer number of seconds between 45 and 150, tighter for harder jobs.',
    '- fragile is true only if the item can break or spoil.',
    `- pickupLandmarkId and dropoffLandmarkId must be two DIFFERENT ids from this list: ${ALLOWED_LANDMARK_IDS.join(', ')}.`,
    'Reply with ONLY a JSON object matching this schema, no other text:',
    JSON.stringify(JOB_JSON_SCHEMA),
  ].join('\n');
}

/** Validate raw LLM output; returns a complete Job or null. */
export function parseJobJson(
  raw: unknown,
  npc: NpcPersona,
  difficulty: 1 | 2 | 3,
  resolveLandmark: (id: string) => { label: string; x: number; y: number } | null,
  makeId: () => string,
): Job | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const str = (v: unknown): string | null => (typeof v === 'string' && v.trim().length > 0 ? v.trim() : null);
  const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const item = str(o.item);
  const twist = str(o.twist);
  const dialogue = str(o.dialogue);
  const pickupId = str(o.pickupLandmarkId);
  const dropoffId = str(o.dropoffLandmarkId);
  const payout = num(o.payout);
  const timeLimit = num(o.timeLimit);
  if (!item || !twist || !dialogue || !pickupId || !dropoffId || payout === null || timeLimit === null) return null;
  if (pickupId === dropoffId) return null;
  const pickup = resolveLandmark(pickupId);
  const dropoff = resolveLandmark(dropoffId);
  if (!pickup || !dropoff) return null;
  return {
    id: makeId(),
    customerId: npc.id,
    customerName: npc.name,
    persona: npc.job,
    item,
    twist,
    dialogue: dialogue.slice(0, 160),
    pickup: { landmarkId: pickupId, label: pickup.label, x: pickup.x, y: pickup.y },
    dropoff: { landmarkId: dropoffId, label: dropoff.label, x: dropoff.x, y: dropoff.y },
    payout: Math.max(15, Math.min(150, Math.round(payout))),
    timeLimit: Math.max(40, Math.min(180, Math.round(timeLimit))),
    difficulty,
    fragile: o.fragile === true,
    source: 'llm',
  };
}
