// Client for the LLM mission generator. One POST to /api/generate-job,
// 6-second timeout, one retry, strict JSON validation. Any failure —
// network, timeout, bad JSON, server error — resolves to the deterministic
// fallback generator, so gameplay NEVER blocks on the LLM.
import { NPCS, npcById } from '../data/npcs';
import { LANDMARKS, landmarkById } from '../data/districts';
import { pick, uid } from '../utils/rng';
import { buildJobPrompt, parseJobJson } from './prompts';
import { makeFallbackBoard } from './fallbackJobs';
import type { Job } from './types';

export type AiStatus = 'online' | 'offline' | 'checking';

const ENDPOINT = '/api/generate-job';
const TIMEOUT_MS = 6000;

async function postJson(body: unknown, timeoutMs: number): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as unknown;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

/** Ask the LLM for one job. Returns null on any failure. */
export async function requestLlmJob(
  npcId: string,
  difficulty: 1 | 2 | 3,
  fondness: number,
  districtName: string,
): Promise<Job | null> {
  const npc = npcById(npcId);
  const prompt = buildJobPrompt(npc, difficulty, fondness, districtName);
  const raw = await postJson({ prompt, npcId, difficulty }, TIMEOUT_MS);
  if (!raw) return null;
  const data = raw as { job?: unknown };
  return parseJobJson(
    data.job ?? raw,
    npc,
    difficulty,
    (id) => {
      const l = LANDMARKS.find((x) => x.id === id);
      return l ? { label: l.name, x: l.x, y: l.y } : null;
    },
    () => uid('job'),
  );
}

/**
 * Generate a 3-job board. Tries the LLM for each slot (in parallel, one
 * attempt each); every slot that fails gets a deterministic fallback job.
 * Returns the board plus how many jobs actually came from the LLM.
 */
export async function generateJobBoard(
  rng: () => number,
  fondnessByNpc: (npcId: string) => number,
): Promise<{ jobs: Job[]; llmCount: number; status: AiStatus }> {
  const slots: Array<{ npcId: string; difficulty: 1 | 2 | 3 }> = [];
  const shuffled = [...NPCS].sort(() => rng() - 0.5);
  const difficulties: Array<1 | 2 | 3> = [1, 2, 3];
  for (let i = 0; i < 3; i++) {
    slots.push({ npcId: shuffled[i].id, difficulty: difficulties[i] });
  }
  const results = await Promise.all(
    slots.map(async (slot) => {
      const npc = npcById(slot.npcId);
      const district = npc.district;
      return requestLlmJob(slot.npcId, slot.difficulty, fondnessByNpc(slot.npcId), district);
    }),
  );
  const fallbackBoard = makeFallbackBoard(rng);
  const jobs: Job[] = [];
  let llmCount = 0;
  for (let i = 0; i < 3; i++) {
    const llmJob = results[i];
    if (llmJob) {
      jobs.push(llmJob);
      llmCount++;
    } else {
      jobs.push(fallbackBoard[i]);
    }
  }
  return { jobs, llmCount, status: llmCount > 0 ? 'online' : 'offline' };
}

/** Quick health check used on the menu screen. */
export async function checkAiStatus(): Promise<AiStatus> {
  const npc = pick(Math.random, NPCS);
  const job = await requestLlmJob(npc.id, 1, 50, npc.district);
  return job ? 'online' : 'offline';
}

export { landmarkById };
