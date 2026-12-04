// NPC memory + reputation + local leaderboard.
// Persisted in localStorage — the "living city" that remembers the player
// across sessions: regulars tip more, blacklisted customers refuse jobs,
// greetings change with the relationship.
import { NPCS, npcById } from '../data/npcs';
import type { JobOutcome, NpcMemory } from '../ai/types';

const MEMORY_KEY = 'neon-harbour-npc-memory-v1';
const SAVE_KEY = 'neon-harbour-save-v1';
const LEADERBOARD_KEY = 'neon-harbour-leaderboard-v1';

export interface PlayerSave {
  cash: number;
  reputation: number; // 0..100
  deliveries: number;
  perfect: number;
  bestShiftCash: number;
  shiftsPlayed: number;
}

export interface LeaderboardEntry {
  cash: number;
  deliveries: number;
  perfect: number;
  date: string;
}

const DEFAULT_MEMORY: NpcMemory = {
  deliveries: 0,
  perfect: 0,
  late: 0,
  damaged: 0,
  fondness: 50,
  blacklisted: false,
  regular: false,
  lastOutcome: null,
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as T) };
  } catch {
    return fallback;
  }
}

export class Reputation {
  private memory: Record<string, NpcMemory> = {};
  save: PlayerSave;

  constructor() {
    try {
      const raw = localStorage.getItem(MEMORY_KEY);
      this.memory = raw ? (JSON.parse(raw) as Record<string, NpcMemory>) : {};
    } catch {
      this.memory = {};
    }
    this.save = loadJson<PlayerSave>(SAVE_KEY, {
      cash: 0,
      reputation: 50,
      deliveries: 0,
      perfect: 0,
      bestShiftCash: 0,
      shiftsPlayed: 0,
    });
  }

  private persist(): void {
    try {
      localStorage.setItem(MEMORY_KEY, JSON.stringify(this.memory));
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
    } catch {
      /* storage unavailable — memory still works for this session */
    }
  }

  memoryOf(npcId: string): NpcMemory {
    if (!this.memory[npcId]) this.memory[npcId] = { ...DEFAULT_MEMORY };
    return this.memory[npcId];
  }

  fondnessOf(npcId: string): number {
    return this.memoryOf(npcId).fondness;
  }

  /** Greeting line that reflects the relationship. */
  greeting(npcId: string): string {
    const npc = npcById(npcId);
    const m = this.memoryOf(npcId);
    if (m.blacklisted) return npc.greetBlacklisted;
    if (m.regular) return npc.greetRegular;
    return npc.greetFirst;
  }

  /** Tip multiplier: regulars tip up to +50%, blacklisted customers pay no tip. */
  tipMultiplier(npcId: string): number {
    const m = this.memoryOf(npcId);
    if (m.blacklisted) return 0;
    if (m.regular) return 1.5;
    return 1 + Math.max(0, m.fondness - 50) / 100;
  }

  /** Record a delivery outcome and update fondness / regular / blacklist. */
  recordDelivery(npcId: string, outcome: JobOutcome): { tipBonus: number; becameRegular: boolean; becameBlacklisted: boolean } {
    const m = this.memoryOf(npcId);
    m.deliveries += 1;
    m.lastOutcome = outcome;
    let becameRegular = false;
    let becameBlacklisted = false;
    if (outcome === 'perfect') {
      m.perfect += 1;
      m.fondness = Math.min(100, m.fondness + 12);
      this.save.perfect += 1;
    } else if (outcome === 'late') {
      m.late += 1;
      m.fondness = Math.max(0, m.fondness - 15);
    } else {
      m.damaged += 1;
      m.fondness = Math.max(0, m.fondness - 20);
    }
    if (!m.regular && m.perfect >= 3 && m.fondness >= 70) {
      m.regular = true;
      becameRegular = true;
    }
    if (!m.blacklisted && (m.late + m.damaged >= 3 || m.fondness <= 10)) {
      m.blacklisted = true;
      becameBlacklisted = true;
    }
    this.save.deliveries += 1;
    this.persist();
    return { tipBonus: 0, becameRegular, becameBlacklisted };
  }

  addCash(amount: number): void {
    this.save.cash += amount;
    this.persist();
  }

  changeReputation(delta: number): void {
    this.save.reputation = Math.max(0, Math.min(100, this.save.reputation + delta));
    this.persist();
  }

  finishShift(shiftCash: number): void {
    this.save.shiftsPlayed += 1;
    this.save.bestShiftCash = Math.max(this.save.bestShiftCash, shiftCash);
    this.persist();
    try {
      const board: LeaderboardEntry[] = JSON.parse(localStorage.getItem(LEADERBOARD_KEY) ?? '[]') as LeaderboardEntry[];
      board.push({
        cash: shiftCash,
        deliveries: this.save.deliveries,
        perfect: this.save.perfect,
        date: new Date().toISOString().slice(0, 10),
      });
      board.sort((a, b) => b.cash - a.cash);
      localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(board.slice(0, 5)));
    } catch {
      /* ignore */
    }
  }

  leaderboard(): LeaderboardEntry[] {
    try {
      return JSON.parse(localStorage.getItem(LEADERBOARD_KEY) ?? '[]') as LeaderboardEntry[];
    } catch {
      return [];
    }
  }

  /** NPCs whose jobs should appear on the board (blacklisted ones refuse). */
  availableNpcs(): typeof NPCS {
    return NPCS.filter((n) => !this.memoryOf(n.id).blacklisted);
  }

  resetAll(): void {
    this.memory = {};
    this.save = { cash: 0, reputation: 50, deliveries: 0, perfect: 0, bestShiftCash: 0, shiftsPlayed: 0 };
    this.persist();
  }
}
