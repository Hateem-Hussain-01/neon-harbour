// Job lifecycle: board -> accepted -> picked up -> delivered.
// Pure state machine — the scene renders it, this module owns the rules.
import type { Job, JobOutcome } from '../ai/types';

export type JobPhase = 'board' | 'to-pickup' | 'to-dropoff' | 'done';

export interface ActiveJobState {
  job: Job;
  phase: JobPhase;
  timeLeft: number;
  crashesWhileCarrying: number;
  pickedUpAt: number;
}

export class JobManager {
  board: Job[] = [];
  active: ActiveJobState | null = null;

  setBoard(jobs: Job[]): void {
    this.board = jobs;
    this.active = null;
  }

  accept(index: number, nowSeconds: number): ActiveJobState | null {
    const job = this.board[index];
    if (!job) return null;
    this.active = { job, phase: 'to-pickup', timeLeft: job.timeLimit, crashesWhileCarrying: 0, pickedUpAt: nowSeconds };
    this.board = [];
    return this.active;
  }

  markPickedUp(): void {
    if (!this.active) return;
    this.active.phase = 'to-dropoff';
  }

  /** Tick the timer; returns 'expired' when time runs out. */
  tick(dt: number): 'ok' | 'expired' {
    if (!this.active) return 'ok';
    this.active.timeLeft -= dt;
    if (this.active.timeLeft <= 0) {
      this.active.timeLeft = 0;
      return 'expired';
    }
    return 'ok';
  }

  /** Complete the delivery. Returns payout info + outcome rating. */
  complete(): { payout: number; outcome: JobOutcome; timeBonus: number } | null {
    if (!this.active || this.active.phase !== 'to-dropoff') return null;
    const a = this.active;
    const timeBonus = Math.round(a.timeLeft * 0.5);
    const payout = a.job.payout + timeBonus;
    let outcome: JobOutcome = 'perfect';
    if (a.crashesWhileCarrying >= 3 || a.job.fragile && a.crashesWhileCarrying >= 1) outcome = 'damaged';
    else if (a.timeLeft < a.job.timeLimit * 0.15) outcome = 'late';
    this.active = null;
    return { payout, outcome, timeBonus };
  }

  fail(): Job | null {
    if (!this.active) return null;
    const job = this.active.job;
    this.active = null;
    return job;
  }
}
