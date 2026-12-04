// Shared job model — produced either by the LLM (via /api/generate-job)
// or by the deterministic fallback generator. The game never cares which.
export interface JobPoint {
  landmarkId: string;
  label: string;
  x: number;
  y: number;
}

export interface Job {
  id: string;
  customerId: string;
  customerName: string;
  persona: string;
  item: string;
  twist: string;
  dialogue: string;
  pickup: JobPoint;
  dropoff: JobPoint;
  payout: number;
  timeLimit: number; // seconds
  difficulty: 1 | 2 | 3;
  fragile: boolean;
  source: 'llm' | 'fallback';
}

export type JobOutcome = 'perfect' | 'late' | 'damaged';

export interface NpcMemory {
  deliveries: number;
  perfect: number;
  late: number;
  damaged: number;
  /** 0..100 — how much this customer likes Dash. */
  fondness: number;
  blacklisted: boolean;
  regular: boolean;
  lastOutcome: JobOutcome | null;
}
