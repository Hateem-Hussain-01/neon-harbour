// Police heat + the AI Director.
// Heat rises with reckless driving (crashes, hitting traffic, speeding into
// police) and decays with clean driving. The director scales the city's
// pressure to the player's skill: the better you do, the more traffic and
// police the city throws at you — rubber-banding without cheating.

export interface DirectorState {
  heat: number; // 0..100
  wantedLevel: 0 | 1 | 2 | 3;
  trafficTarget: number;
  policeTarget: number;
  cleanStreakSeconds: number;
}

export class HeatDirector {
  heat = 0;
  private cleanTimer = 0;
  private lastCrashAt = -999;

  get wantedLevel(): 0 | 1 | 2 | 3 {
    if (this.heat >= 75) return 3;
    if (this.heat >= 50) return 2;
    if (this.heat >= 25) return 1;
    return 0;
  }

  /** Call every frame with dt in seconds. */
  update(dt: number, nowSeconds: number, speedRatio: number): void {
    // Clean driving decays heat.
    if (nowSeconds - this.lastCrashAt > 5) {
      this.cleanTimer += dt;
      if (this.cleanTimer > 1) {
        this.heat = Math.max(0, this.heat - dt * 1.6);
        this.cleanTimer = 0;
      }
    } else {
      this.cleanTimer = 0;
    }
    // Speeding flat-out on a straight road while already warm draws eyes.
    if (speedRatio > 0.95 && this.heat > 20) {
      this.heat = Math.min(100, this.heat + dt * 0.8);
    }
  }

  crash(nowSeconds: number, hitPolice = false): void {
    this.lastCrashAt = nowSeconds;
    this.heat = Math.min(100, this.heat + (hitPolice ? 22 : 12));
  }

  nearMiss(): void {
    this.heat = Math.min(100, this.heat + 2);
  }

  busted(): void {
    this.heat = Math.max(0, this.heat - 45);
  }

  goodDeed(): void {
    this.heat = Math.max(0, this.heat - 4);
  }

  /**
   * AI Director: how much pressure the city should apply right now.
   * Traffic and police scale with the player's reputation and deliveries —
   * a famous courier gets a busier, more watched city.
   */
  director(reputation: number, deliveries: number): DirectorState {
    const skill = Math.min(1, reputation / 100 + deliveries * 0.03);
    const trafficTarget = Math.round(10 + skill * 10 + this.wantedLevel * 2);
    const policeTarget = this.wantedLevel === 0 ? 0 : this.wantedLevel === 1 ? 1 : this.wantedLevel === 2 ? 2 : 3;
    return {
      heat: this.heat,
      wantedLevel: this.wantedLevel,
      trafficTarget,
      policeTarget,
      cleanStreakSeconds: this.cleanTimer,
    };
  }
}
