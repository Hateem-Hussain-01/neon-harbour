// GameScene — the city, the scooter, the loop.
// Drive → pick up → deliver → get paid → next job. Police heat, NPC memory,
// AI-written jobs, AI director, day/night, minimap, touch controls.
import Phaser from 'phaser';
import { buildCity, spawnTrafficCar, updateTraffic } from '../systems/city';
import type { CityRefs } from '../systems/city';
import { JobManager } from '../systems/jobs';
import { HeatDirector } from '../systems/heat';
import { Reputation } from '../systems/reputation';
import { generateJobBoard } from '../ai/client';
import type { AiStatus } from '../ai/client';
import { makeFallbackBoard } from '../ai/fallbackJobs';
import { SynthAudio } from '../utils/audio';
import { mulberry32 } from '../utils/rng';
import { WORLD_H, WORLD_W } from '../data/districts';
import type { Job } from '../ai/types';

const SHIFT_LENGTH = 300; // 5-minute shift
const MAX_SPEED = 340;
const BOOST_SPEED = 480;
const ACCEL = 460;
const BOOST_ACCEL = 760;
const TURN_RATE = 2.9;

interface ShiftStats {
  cash: number;
  deliveries: number;
  perfect: number;
  late: number;
  damaged: number;
  bestStreak: number;
}

export class GameScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private city!: CityRefs;
  private jobs = new JobManager();
  private heat = new HeatDirector();
  private rep = new Reputation();
  private audio = new SynthAudio();
  private rng = mulberry32((Date.now() % 2147483647) | 1);

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyW!: Phaser.Input.Keyboard.Key;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyS!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyShift!: Phaser.Input.Keyboard.Key;

  private shiftLeft = SHIFT_LENGTH;
  private elapsed = 0;
  private shiftCash = 0;
  private stats: ShiftStats = { cash: 0, deliveries: 0, perfect: 0, late: 0, damaged: 0, bestStreak: 0 };
  private streak = 0;
  private boost = 100;
  private stunnedUntil = 0;
  private lastCrashAt = -10;
  private lastTickSecond = -1;
  private lastSirenAt = -10;
  private lastNearMissAt = -10;
  private boardOpen = false;
  private paused = false;
  private aiStatus: AiStatus = 'offline';
  private llmJobsThisShift = 0;
  private speedScalar = 0;

  // Touch state.
  private touch = { left: false, right: false, gas: false, brake: false, boost: false };

  // HUD + world objects.
  private hudCash!: Phaser.GameObjects.Text;
  private hudRep!: Phaser.GameObjects.Text;
  private hudHeatBar!: Phaser.GameObjects.Rectangle;
  private hudHeatLabel!: Phaser.GameObjects.Text;
  private hudShift!: Phaser.GameObjects.Text;
  private hudJob!: Phaser.GameObjects.Text;
  private hudSpeed!: Phaser.GameObjects.Text;
  private hudBoostBar!: Phaser.GameObjects.Rectangle;
  private hudMsg!: Phaser.GameObjects.Text;
  private minimap!: Phaser.GameObjects.Graphics;
  private minimapBox!: Phaser.GameObjects.Rectangle;
  private nightOverlay!: Phaser.GameObjects.Rectangle;
  private markerPickup: Phaser.GameObjects.Image | null = null;
  private markerDropoff: Phaser.GameObjects.Image | null = null;
  private markerLabel: Phaser.GameObjects.Text | null = null;
  private arrow!: Phaser.GameObjects.Image;
  private arrowText!: Phaser.GameObjects.Text;
  // Board / pause UI objects are added DIRECTLY to the scene (each with
  // setScrollFactor(0)), never inside a Container: interactive objects in
  // a scrollFactor-0 container miss hit tests once the camera scrolls,
  // so mouse clicks on job cards / the refresh button never arrived.
  private boardObjects: Phaser.GameObjects.GameObject[] = [];
  private boardSubtitle: Phaser.GameObjects.Text | null = null;
  private pauseObjects: Phaser.GameObjects.GameObject[] = [];
  private skidEmitter!: Phaser.GameObjects.Particles.ParticleEmitter;
  private trafficTimer = 0;
  private minimapTimer = 0;
  private msgTimer = 0;

  constructor() {
    super('Game');
  }

  create(): void {
    const W = this.scale.width;
    const H = this.scale.height;
    this.shiftLeft = SHIFT_LENGTH;
    this.elapsed = 0;
    this.shiftCash = 0;
    this.stats = { cash: 0, deliveries: 0, perfect: 0, late: 0, damaged: 0, bestStreak: 0 };
    this.streak = 0;
    this.boost = 100;
    this.boardOpen = false;
    this.paused = false;

    this.audio.unlock();
    this.city = buildCity(this);

    // Player scooter at Central Plaza intersection (on the road, facing east).
    this.player = this.physics.add.sprite(1400, 1400, 'scooter');
    this.player.setAngle(90);
    this.player.setCollideWorldBounds(true);
    this.player.setDepth(10);
    this.player.setDrag(0, 0);
    this.physics.world.setBounds(0, 0, WORLD_W, WORLD_H);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.cameras.main.setBounds(0, 0, WORLD_W, WORLD_H);
    this.cameras.main.setZoom(1);

    // Collisions.
    this.physics.add.collider(this.player, this.city.buildings, () => this.onCrash(false));
    this.physics.add.overlap(this.player, this.city.traffic, (_p, t) => this.onTrafficHit(t as Phaser.Physics.Arcade.Sprite));
    this.physics.add.overlap(this.player, this.city.police, () => this.onPoliceTouch());

    // Input.
    const kb = this.input.keyboard;
    if (kb) {
      this.cursors = kb.createCursorKeys();
      this.keyW = kb.addKey('W');
      this.keyA = kb.addKey('A');
      this.keyS = kb.addKey('S');
      this.keyD = kb.addKey('D');
      this.keyShift = kb.addKey('SHIFT');
      kb.on('keydown-P', () => this.togglePause());
      kb.on('keydown-M', () => this.toggleMute());
      kb.on('keydown-ESC', () => this.togglePause());
      kb.on('keydown-ONE', () => this.acceptJob(0));
      kb.on('keydown-TWO', () => this.acceptJob(1));
      kb.on('keydown-THREE', () => this.acceptJob(2));
    }

    // Night overlay (day -> dusk -> night across the shift).
    this.nightOverlay = this.add.rectangle(0, 0, W, H, 0x060818, 0).setOrigin(0).setScrollFactor(0).setDepth(900);

    // HUD.
    const hudStyle: Phaser.Types.GameObjects.Text.TextStyle = { fontFamily: 'monospace', fontSize: '16px', color: '#ffffff' };
    this.hudCash = this.add.text(12, 10, '', hudStyle).setScrollFactor(0).setDepth(1000);
    this.hudRep = this.add.text(12, 34, '', hudStyle).setScrollFactor(0).setDepth(1000);
    this.hudShift = this.add.text(W - 12, 10, '', hudStyle).setOrigin(1, 0).setScrollFactor(0).setDepth(1000);
    this.hudJob = this.add.text(W - 12, 34, '', hudStyle).setOrigin(1, 0).setScrollFactor(0).setDepth(1000);
    this.hudSpeed = this.add.text(12, H - 30, '', hudStyle).setScrollFactor(0).setDepth(1000);
    this.hudHeatLabel = this.add.text(12, 58, 'HEAT', { fontFamily: 'monospace', fontSize: '13px', color: '#ff6b6b' }).setScrollFactor(0).setDepth(1000);
    this.add.rectangle(60, 66, 150, 10, 0x1c2138).setOrigin(0, 0.5).setScrollFactor(0).setDepth(1000);
    this.hudHeatBar = this.add.rectangle(60, 66, 0, 10, 0xff2d55).setOrigin(0, 0.5).setScrollFactor(0).setDepth(1000);
    this.add.rectangle(12, H - 52, 150, 8, 0x1c2138).setOrigin(0, 0.5).setScrollFactor(0).setDepth(1000);
    this.hudBoostBar = this.add.rectangle(12, H - 52, 150, 8, 0x00e5ff).setOrigin(0, 0.5).setScrollFactor(0).setDepth(1000);
    this.add.text(168, H - 60, 'BOOST', { fontFamily: 'monospace', fontSize: '11px', color: '#00e5ff' }).setScrollFactor(0).setDepth(1000);
    this.hudMsg = this.add
      .text(W / 2, H - 64, '', { fontFamily: 'monospace', fontSize: '15px', color: '#ffd166', backgroundColor: '#0b0e1acc', padding: { x: 10, y: 6 }, align: 'center' })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(1000);

    // Minimap (bottom-right).
    this.minimapBox = this.add.rectangle(W - 200, H - 160, 190, 150, 0x0b0e1a, 0.85).setOrigin(0, 0).setScrollFactor(0).setDepth(1000);
    this.minimapBox.setStrokeStyle(2, 0x3a4368);
    this.minimap = this.add.graphics().setScrollFactor(0).setDepth(1001);

    // Target arrow above the scooter.
    this.arrow = this.add.image(0, 0, 'arrow-yellow').setDepth(11).setScale(0.9).setVisible(false);
    this.arrowText = this.add.text(0, 0, '', { fontFamily: 'monospace', fontSize: '13px', color: '#ffffff', backgroundColor: '#0b0e1a99', padding: { x: 4, y: 2 } }).setOrigin(0.5).setDepth(11).setVisible(false);

    // Particles for skids / delivery confetti.
    this.skidEmitter = this.add.particles(0, 0, 'dot', {
      speed: 30,
      lifespan: 350,
      scale: { start: 0.7, end: 0 },
      tint: 0x9aa3b8,
      emitting: false,
    });

    // Touch controls on touch devices.
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) this.buildTouchControls(W, H);

    this.showMessage('Shift started — pick a job from the board!', 4);
    this.openJobBoard(true);
  }

  // ------------------------------------------------------------------ input

  private steerInput(): number {
    let s = 0;
    if (this.cursors?.left.isDown || this.keyA?.isDown || this.touch.left) s -= 1;
    if (this.cursors?.right.isDown || this.keyD?.isDown || this.touch.right) s += 1;
    return s;
  }

  private gasInput(): boolean {
    return Boolean(this.cursors?.up.isDown || this.keyW?.isDown || this.touch.gas);
  }

  private brakeInput(): boolean {
    return Boolean(this.cursors?.down.isDown || this.keyS?.isDown || this.touch.brake);
  }

  private boostInput(): boolean {
    return Boolean(this.keyShift?.isDown || this.touch.boost);
  }

  private buildTouchControls(W: number, H: number): void {
    const style: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'monospace',
      fontSize: '30px',
      color: '#ffffff',
      backgroundColor: '#1c2138cc',
      padding: { x: 16, y: 10 },
    };
    const mk = (x: number, y: number, label: string, set: (v: boolean) => void): void => {
      const btn = this.add.text(x, y, label, style).setOrigin(0.5).setScrollFactor(0).setDepth(1002).setInteractive();
      btn.on('pointerdown', () => set(true));
      btn.on('pointerup', () => set(false));
      btn.on('pointerout', () => set(false));
    };
    mk(70, H - 120, '◀', (v) => (this.touch.left = v));
    mk(160, H - 120, '▶', (v) => (this.touch.right = v));
    mk(W - 160, H - 120, '▲ GAS', (v) => (this.touch.gas = v));
    mk(W - 70, H - 120, '▼ BRK', (v) => (this.touch.brake = v));
    mk(W - 115, H - 190, 'BOOST', (v) => (this.touch.boost = v));
  }

  // ------------------------------------------------------------------ loop

  update(_time: number, deltaMs: number): void {
    if (this.paused) return;
    const dt = Math.min(deltaMs / 1000, 0.05);
    const now = this.elapsed;

    // Shift clock.
    this.elapsed += dt;
    this.shiftLeft = Math.max(0, SHIFT_LENGTH - this.elapsed);
    if (this.shiftLeft <= 0) {
      this.endShift();
      return;
    }

    const stunned = now < this.stunnedUntil;
    if (!this.boardOpen && !stunned) this.drive(dt);
    else this.player.setVelocity(this.player.body!.velocity.x * 0.9, this.player.body!.velocity.y * 0.9);

    // Job timer.
    if (this.jobs.active) {
      if (this.jobs.tick(dt) === 'expired') this.failActiveJob('Time ran out — the customer cancelled.');
      const t = this.jobs.active.timeLeft;
      if (t <= 10 && Math.floor(t) !== this.lastTickSecond) {
        this.lastTickSecond = Math.floor(t);
        this.audio.tick();
      }
    }

    // Heat director.
    const speedRatio = Math.abs(this.speedScalar) / BOOST_SPEED;
    this.heat.update(dt, now, speedRatio);
    this.updateTraffic(dt);
    this.updatePolice(dt, now);
    updateTraffic(this.city.traffic);

    // Markers + arrow.
    this.updateMarkers();
    this.updateArrow();

    // Day -> night.
    const progress = this.elapsed / SHIFT_LENGTH;
    this.nightOverlay.setAlpha(0.04 + progress * 0.22);

    // Engine hum.
    this.audio.setEngine(speedRatio, this.boostInput() && this.gasInput());

    // Message fade.
    if (this.msgTimer > 0) {
      this.msgTimer -= dt;
      if (this.msgTimer <= 0) this.hudMsg.setText('');
    }

    // Minimap refresh.
    this.minimapTimer += dt;
    if (this.minimapTimer > 0.2) {
      this.minimapTimer = 0;
      this.drawMinimap();
    }

    this.updateHud();
  }

  private drive(dt: number): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const angleRad = Phaser.Math.DegToRad(this.player.angle);
    const fwd = new Phaser.Math.Vector2(Math.sin(angleRad), -Math.cos(angleRad));
    const right = new Phaser.Math.Vector2(-fwd.y, fwd.x);

    const vel = new Phaser.Math.Vector2(body.velocity.x, body.velocity.y);
    const fSpeed = vel.dot(fwd);
    const lSpeed = vel.dot(right);

    // Steering — sharper at speed, none when stationary.
    const steer = this.steerInput();
    const steerFactor = Phaser.Math.Clamp(Math.abs(fSpeed) / 140, 0, 1) * Math.sign(fSpeed || 1);
    this.player.angle += steer * TURN_RATE * steerFactor * dt * (180 / Math.PI) * 0.6;

    const boosting = this.boostInput() && this.gasInput() && this.boost > 5;
    const maxFwd = boosting ? BOOST_SPEED : MAX_SPEED;
    let newF = fSpeed;
    if (this.gasInput()) {
      newF += (boosting ? BOOST_ACCEL : ACCEL) * dt;
      if (boosting) this.boost = Math.max(0, this.boost - 42 * dt);
    } else if (this.brakeInput()) {
      newF -= (fSpeed > 20 ? 620 : 260) * dt;
    } else {
      newF -= newF * 0.9 * dt; // rolling drag
    }
    newF = Phaser.Math.Clamp(newF, -130, maxFwd);
    if (!this.gasInput() && !boosting) this.boost = Math.min(100, this.boost + 14 * dt);

    // Kill most lateral slide (arcade grip).
    const newL = lSpeed * Math.max(0, 1 - 9 * dt);
    const angleRad2 = Phaser.Math.DegToRad(this.player.angle);
    const fwd2 = new Phaser.Math.Vector2(Math.sin(angleRad2), -Math.cos(angleRad2));
    const right2 = new Phaser.Math.Vector2(-fwd2.y, fwd2.x);
    const newVel = fwd2.clone().scale(newF).add(right2.clone().scale(newL));
    this.player.setVelocity(newVel.x, newVel.y);
    this.speedScalar = newF;

    // Skid particles when steering hard at speed.
    if (Math.abs(steer) > 0 && Math.abs(fSpeed) > 200 && Math.random() < 0.3) {
      this.skidEmitter.emitParticleAt(this.player.x, this.player.y, 1);
    }
  }

  // ------------------------------------------------------------------ crashes / police

  private onCrash(_hitPolice: boolean): void {
    const now = this.elapsed;
    if (now - this.lastCrashAt < 0.8) return;
    if (Math.abs(this.speedScalar) < 120) return; // gentle bump — no penalty
    this.lastCrashAt = now;
    this.heat.crash(now, _hitPolice);
    this.audio.crash();
    this.cameras.main.shake(140, 0.008);
    this.speedScalar *= -0.25;
    if (this.jobs.active) this.jobs.active.crashesWhileCarrying += 1;
    this.showMessage('CRASH! Heat rising — drive clean to cool down.', 2);
  }

  private onTrafficHit(car: Phaser.Physics.Arcade.Sprite): void {
    const now = this.elapsed;
    if (now - this.lastCrashAt < 0.8) return;
    if (Math.abs(this.speedScalar) < 100) return;
    this.lastCrashAt = now;
    this.heat.crash(now);
    this.audio.crash();
    this.cameras.main.shake(160, 0.01);
    this.speedScalar *= -0.3;
    car.setVelocity(0, 0);
    car.setData('stalledUntil', now + 1.2);
    if (this.jobs.active) this.jobs.active.crashesWhileCarrying += 1;
    this.showMessage('You hit traffic! Heat rising.', 2);
  }

  private onPoliceTouch(): void {
    const now = this.elapsed;
    if (this.heat.wantedLevel === 0) return;
    if (now < this.stunnedUntil + 1) return;
    // Busted!
    const fine = Math.min(60, 20 + this.heat.wantedLevel * 15);
    this.rep.addCash(-fine);
    this.shiftCash = Math.max(0, this.shiftCash - fine);
    this.heat.busted();
    this.stunnedUntil = now + 2;
    this.player.setVelocity(0, 0);
    this.audio.busted();
    this.cameras.main.flash(200, 255, 45, 85);
    this.showMessage(`BUSTED! Harbour police fined you $${fine}.`, 3);
  }

  private updateTraffic(dt: number): void {
    this.trafficTimer += dt;
    const director = this.heat.director(this.rep.save.reputation, this.stats.deliveries);
    // Un-stall cars.
    for (const obj of this.city.traffic.getChildren()) {
      const car = obj as Phaser.Physics.Arcade.Sprite;
      const stalledUntil = (car.getData('stalledUntil') as number | undefined) ?? 0;
      if (stalledUntil > 0 && this.elapsed > stalledUntil) {
        car.setData('stalledUntil', 0);
        const horizontal = car.getData('horizontal') as boolean;
        const speed = car.getData('baseSpeed') as number;
        if (horizontal) car.setVelocityX(car.x < WORLD_W / 2 ? speed : -speed);
        else car.setVelocityY(car.y < WORLD_H / 2 ? speed : -speed);
      }
      // Remove cars far from the player.
      if (Phaser.Math.Distance.Between(car.x, car.y, this.player.x, this.player.y) > 1600) car.destroy();
      // Near-miss heat.
      const d = Phaser.Math.Distance.Between(car.x, car.y, this.player.x, this.player.y);
      if (d < 64 && Math.abs(this.speedScalar) > 200 && this.elapsed - this.lastNearMissAt > 2) {
        this.lastNearMissAt = this.elapsed;
        this.heat.nearMiss();
      }
    }
    if (this.trafficTimer > 0.9) {
      this.trafficTimer = 0;
      if (this.city.traffic.getLength() < director.trafficTarget) {
        const car = spawnTrafficCar(this.city.traffic, this.rng);
        if (car && Phaser.Math.Distance.Between(car.x, car.y, this.player.x, this.player.y) < 420) car.destroy();
      }
    }
  }

  private updatePolice(dt: number, now: number): void {
    const director = this.heat.director(this.rep.save.reputation, this.stats.deliveries);
    // Siren.
    if (this.city.police.getLength() > 0 && now - this.lastSirenAt > 2.6) {
      this.lastSirenAt = now;
      this.audio.siren();
    }
    // Spawn.
    if (this.city.police.getLength() < director.policeTarget && Math.random() < dt * 0.7) {
      const angle = Math.random() * Math.PI * 2;
      const x = Phaser.Math.Clamp(this.player.x + Math.cos(angle) * 650, 60, WORLD_W - 60);
      const y = Phaser.Math.Clamp(this.player.y + Math.sin(angle) * 650, 60, WORLD_H - 60);
      const cop = this.city.police.create(x, y, 'police') as Phaser.Physics.Arcade.Sprite;
      cop.setDepth(9);
      this.showMessage('Harbour police are on your tail!', 2);
    }
    // Chase + despawn.
    for (const obj of [...this.city.police.getChildren()]) {
      const cop = obj as Phaser.Physics.Arcade.Sprite;
      const d = Phaser.Math.Distance.Between(cop.x, cop.y, this.player.x, this.player.y);
      if (director.policeTarget === 0 || d > 1500) {
        cop.destroy();
        continue;
      }
      const speed = 195 + director.wantedLevel * 22;
      const ang = Math.atan2(this.player.y - cop.y, this.player.x - cop.x);
      cop.setVelocity(Math.cos(ang) * speed, Math.sin(ang) * speed);
      cop.setAngle(Phaser.Math.RadToDeg(ang) + 90);
    }
  }

  // ------------------------------------------------------------------ jobs

  private async openJobBoard(first = false): Promise<void> {
    this.boardOpen = true;
    this.physics.world.pause();
    this.audio.setEngine(0, false);
    this.clearMarkers();
    this.buildBoardSkeleton('AI is writing new jobs…');
    try {
      const { jobs, llmCount, status } = await generateJobBoard(this.rng, (id) => this.rep.fondnessOf(id));
      this.aiStatus = status;
      this.llmJobsThisShift += llmCount;
      // Don't show blacklisted customers' jobs.
      const available = this.rep.availableNpcs().map((n) => n.id);
      const filtered = jobs.filter((j) => available.includes(j.customerId));
      this.jobs.setBoard(filtered.length > 0 ? filtered : makeFallbackBoard(this.rng));
      this.renderBoard();
    } catch {
      this.jobs.setBoard(makeFallbackBoard(this.rng));
      this.aiStatus = 'offline';
      this.renderBoard();
    }
    void first;
  }

  private buildBoardSkeleton(subtitle: string): void {
    this.destroyBoard();
    const W = this.scale.width;
    const H = this.scale.height;
    this.boardObjects.push(
      this.add.rectangle(0, 0, W, H, 0x0b0e1a, 0.82).setOrigin(0).setScrollFactor(0).setDepth(1100),
      this.add.text(W / 2, 56, 'JOB BOARD — NEON HARBOUR', { fontFamily: 'monospace', fontSize: '26px', fontStyle: 'bold', color: '#00e5ff' }).setOrigin(0.5).setScrollFactor(0).setDepth(1100),
    );
    this.boardSubtitle = this.add.text(W / 2, 92, subtitle, { fontFamily: 'monospace', fontSize: '15px', color: '#ffd166' }).setOrigin(0.5).setScrollFactor(0).setDepth(1100);
    this.boardObjects.push(this.boardSubtitle);
  }

  private renderBoard(): void {
    if (this.boardObjects.length === 0) return;
    this.boardSubtitle?.setText('Pick a job — the city is waiting. Customers remember how you treat them.');
    const W = this.scale.width;
    const H = this.scale.height;
    const jobs = this.jobs.board;
    const cardW = Math.min(860, W - 80);
    const cardH = 96;
    const startY = 140;
    jobs.forEach((job, i) => {
      const y = startY + i * (cardH + 14);
      const bg = this.add.rectangle(W / 2, y + cardH / 2, cardW, cardH, 0x131a33, 0.95).setStrokeStyle(2, job.difficulty === 3 ? 0xff2d78 : job.difficulty === 2 ? 0xffd166 : 0x00e5ff).setScrollFactor(0).setDepth(1100);
      const badge = job.source === 'llm' ? '✦ AI-WRITTEN' : 'OFFLINE JOB';
      const badgeColor = job.source === 'llm' ? '#7cfc00' : '#9aa3b8';
      const title = this.add.text(W / 2 - cardW / 2 + 16, y + 10, `[${i + 1}]  ${job.customerName} — ${job.persona}`, { fontFamily: 'monospace', fontSize: '17px', fontStyle: 'bold', color: '#ffffff' }).setScrollFactor(0).setDepth(1100);
      const item = this.add.text(W / 2 - cardW / 2 + 16, y + 36, `${job.item}  •  ${job.pickup.label} → ${job.dropoff.label}`, { fontFamily: 'monospace', fontSize: '14px', color: '#d7dce8' }).setScrollFactor(0).setDepth(1100);
      const twist = this.add.text(W / 2 - cardW / 2 + 16, y + 60, `${job.twist}`, { fontFamily: 'monospace', fontSize: '13px', color: '#ffd166' }).setScrollFactor(0).setDepth(1100);
      const meta = this.add.text(W / 2 + cardW / 2 - 16, y + 10, `$${job.payout}   ⏱ ${job.timeLimit}s`, { fontFamily: 'monospace', fontSize: '16px', fontStyle: 'bold', color: '#7cfc00' }).setOrigin(1, 0).setScrollFactor(0).setDepth(1100);
      const badgeText = this.add.text(W / 2 + cardW / 2 - 16, y + 38, badge, { fontFamily: 'monospace', fontSize: '12px', color: badgeColor }).setOrigin(1, 0).setScrollFactor(0).setDepth(1100);
      const diff = this.add.text(W / 2 + cardW / 2 - 16, y + 60, '★'.repeat(job.difficulty) + '☆'.repeat(3 - job.difficulty), { fontFamily: 'monospace', fontSize: '14px', color: '#ff2d78' }).setOrigin(1, 0).setScrollFactor(0).setDepth(1100);
      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerover', () => bg.setFillStyle(0x1c2547, 0.98));
      bg.on('pointerout', () => bg.setFillStyle(0x131a33, 0.95));
      bg.on('pointerdown', () => this.acceptJob(i));
      this.boardObjects.push(bg, title, item, twist, meta, badgeText, diff);
    });
    const statusY = startY + jobs.length * (cardH + 14) + 16;
    const aiLine =
      this.aiStatus === 'online'
        ? '✦ Missions written live by Gemini 2.5 Flash — press R for fresh AI jobs'
        : 'AI offline — hand-written fallback jobs (the game is fully playable without the API)';
    this.boardObjects.push(
      this.add.text(W / 2, statusY, aiLine, { fontFamily: 'monospace', fontSize: '13px', color: '#9aa3b8' }).setOrigin(0.5).setScrollFactor(0).setDepth(1100),
      this.add.text(W / 2, H - 40, 'Click a job or press 1 / 2 / 3   •   Customers remember you: regulars tip more, blacklisted ones refuse jobs', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#5a6278',
      }).setOrigin(0.5).setScrollFactor(0).setDepth(1100),
    );
    // Refresh button.
    const refresh = this.add
      .text(W / 2, statusY + 30, ' ↻  NEW JOBS (AI) ', { fontFamily: 'monospace', fontSize: '16px', color: '#0b0e1a', backgroundColor: '#ffd166', padding: { x: 12, y: 8 } })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(1100)
      .setInteractive({ useHandCursor: true });
    refresh.on('pointerdown', () => {
      this.audio.click();
      void this.openJobBoard();
    });
    this.boardObjects.push(refresh);
  }

  private destroyBoard(): void {
    for (const obj of this.boardObjects) obj.destroy();
    this.boardObjects = [];
    this.boardSubtitle = null;
  }

  private acceptJob(index: number): void {
    if (!this.boardOpen) return;
    const active = this.jobs.accept(index, this.elapsed);
    if (!active) return;
    this.lastCompletedJob = active.job;
    this.audio.pickup();
    this.destroyBoard();
    this.boardOpen = false;
    this.physics.world.resume();
    const job = active.job;
    this.showMessage(`"${job.dialogue}" — ${job.customerName}`, 5);
    this.placeMarkers();
  }

  private placeMarkers(): void {
    this.clearMarkers();
    const active = this.jobs.active;
    if (!active) return;
    this.markerPickup = this.add.image(active.job.pickup.x, active.job.pickup.y, 'ring-yellow').setDepth(5);
    this.tweens.add({ targets: this.markerPickup, scale: { from: 1, to: 1.35 }, duration: 600, yoyo: true, repeat: -1 });
    this.markerLabel = this.add
      .text(active.job.pickup.x, active.job.pickup.y - 52, `PICK UP — ${active.job.pickup.label}`, {
        fontFamily: 'monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffd166',
        backgroundColor: '#0b0e1acc',
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0.5)
      .setDepth(5);
  }

  private clearMarkers(): void {
    this.markerPickup?.destroy();
    this.markerDropoff?.destroy();
    this.markerLabel?.destroy();
    this.markerPickup = null;
    this.markerDropoff = null;
    this.markerLabel = null;
    this.arrow.setVisible(false);
    this.arrowText.setVisible(false);
  }

  private updateMarkers(): void {
    const active = this.jobs.active;
    if (!active) return;
    if (active.phase === 'to-pickup') {
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, active.job.pickup.x, active.job.pickup.y);
      if (dist < 85) {
        this.jobs.markPickedUp();
        this.audio.pickup();
        this.markerPickup?.destroy();
        this.markerPickup = null;
        this.markerDropoff = this.add.image(active.job.dropoff.x, active.job.dropoff.y, 'ring-green').setDepth(5);
        this.tweens.add({ targets: this.markerDropoff, scale: { from: 1, to: 1.35 }, duration: 600, yoyo: true, repeat: -1 });
        this.markerLabel?.setText(`DELIVER — ${active.job.dropoff.label}`);
        this.markerLabel?.setPosition(active.job.dropoff.x, active.job.dropoff.y - 52);
        this.markerLabel?.setColor('#7cfc00');
        this.showMessage(`Picked up: ${active.job.item}. ${active.job.twist}`, 4);
      }
    } else if (active.phase === 'to-dropoff') {
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, active.job.dropoff.x, active.job.dropoff.y);
      if (dist < 85) this.completeDelivery();
    }
  }

  private updateArrow(): void {
    const active = this.jobs.active;
    if (!active || this.boardOpen) {
      this.arrow.setVisible(false);
      this.arrowText.setVisible(false);
      return;
    }
    const target = active.phase === 'to-pickup' ? active.job.pickup : active.job.dropoff;
    const dist = Math.round(Phaser.Math.Distance.Between(this.player.x, this.player.y, target.x, target.y) / 10);
    const ang = Math.atan2(target.y - this.player.y, target.x - this.player.x);
    this.arrow.setVisible(true);
    this.arrowText.setVisible(true);
    this.arrow.setPosition(this.player.x + Math.cos(ang) * 55, this.player.y + Math.sin(ang) * 55);
    this.arrow.setAngle(Phaser.Math.RadToDeg(ang) + 90);
    this.arrow.setTexture(active.phase === 'to-pickup' ? 'arrow-yellow' : 'arrow-green');
    this.arrowText.setPosition(this.player.x + Math.cos(ang) * 55, this.player.y + Math.sin(ang) * 55 - 28);
    this.arrowText.setText(`${dist}m`);
  }

  private completeDelivery(): void {
    const result = this.jobs.complete();
    if (!result) return;
    // The job that was active before completion — kept for NPC memory.
    const last = this.lastCompletedJob;
    this.audio.deliver();
    this.cameras.main.flash(120, 124, 252, 0);
    // Confetti at the player (one-shot burst).
    const confetti = this.add.particles(this.player.x, this.player.y, 'dot', {
      speed: { min: 60, max: 220 },
      lifespan: 700,
      scale: { start: 1, end: 0 },
      tint: [0x00e5ff, 0xff2d78, 0xffd166, 0x7cfc00],
      emitting: false,
      gravityY: 120,
    });
    confetti.explode(24);
    this.clearMarkers();
    this.stats.deliveries += 1;
    if (result.outcome === 'perfect') {
      this.stats.perfect += 1;
      this.streak += 1;
      this.stats.bestStreak = Math.max(this.stats.bestStreak, this.streak);
    } else {
      this.streak = 0;
      if (result.outcome === 'late') this.stats.late += 1;
      else this.stats.damaged += 1;
    }
    // NPC memory + tip.
    let tip = 0;
    let extra = '';
    if (last) {
      const mem = this.rep.recordDelivery(last.customerId, result.outcome);
      tip = Math.round(result.payout * 0.2 * this.rep.tipMultiplier(last.customerId));
      if (mem.becameRegular) extra = ` ${last.customerName} is now a REGULAR — premium jobs + bigger tips!`;
      if (mem.becameBlacklisted) extra = ` ${last.customerName} BLACKLISTED you. Ouch.`;
      this.rep.changeReputation(result.outcome === 'perfect' ? 6 : result.outcome === 'late' ? -6 : -8);
    }
    const total = result.payout + tip;
    this.rep.addCash(total);
    this.shiftCash += total;
    this.stats.cash += total;
    this.heat.goodDeed();
    const outcomeText =
      result.outcome === 'perfect' ? 'PERFECT DELIVERY!' : result.outcome === 'late' ? 'Late delivery.' : 'Damaged delivery.';
    this.showMessage(`${outcomeText} +$${total} ($${result.payout} + $${tip} tip, time bonus $${result.timeBonus}).${extra}`, 4);
    // Next board after a breather.
    this.time.delayedCall(1600, () => {
      if (this.shiftLeft > 5) void this.openJobBoard();
      else this.endShift();
    });
  }

  /** The job that was active before completion — kept for NPC memory. */
  private lastCompletedJob: Job | null = null;

  private failActiveJob(reason: string): void {
    const failed = this.jobs.fail();
    if (failed) {
      this.lastCompletedJob = failed;
      this.rep.recordDelivery(failed.customerId, 'late');
      this.rep.changeReputation(-6);
      this.streak = 0;
    }
    this.clearMarkers();
    this.audio.busted();
    this.showMessage(reason, 3);
    this.time.delayedCall(1200, () => {
      if (this.shiftLeft > 5) void this.openJobBoard();
      else this.endShift();
    });
  }

  // ------------------------------------------------------------------ HUD / misc

  private updateHud(): void {
    this.hudCash.setText(`CASH  $${this.rep.save.cash}  (shift $${this.shiftCash})`);
    const stars = Math.round(this.rep.save.reputation / 20);
    this.hudRep.setText(`REP  ${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}  ${this.rep.save.reputation}  •  DELIVERIES ${this.stats.deliveries}`);
    const mm = Math.floor(this.shiftLeft / 60);
    const ss = Math.floor(this.shiftLeft % 60).toString().padStart(2, '0');
    this.hudShift.setText(`SHIFT  ${mm}:${ss}`);
    this.hudShift.setColor(this.shiftLeft < 30 ? '#ff2d55' : '#ffffff');
    if (this.jobs.active) {
      const t = Math.ceil(this.jobs.active.timeLeft);
      const j = this.jobs.active.job;
      this.hudJob.setText(`${j.item} → ${j.dropoff.label}   ⏱ ${t}s`);
      this.hudJob.setColor(t < 15 ? '#ff2d55' : '#7cfc00');
    } else {
      this.hudJob.setText(this.boardOpen ? 'Choose a job' : '');
      this.hudJob.setColor('#ffffff');
    }
    const kmh = Math.round(Math.abs(this.speedScalar) * 0.55);
    this.hudSpeed.setText(`${kmh} km/h`);
    this.hudHeatBar.width = (this.heat.heat / 100) * 150;
    this.hudHeatBar.setFillStyle(this.heat.wantedLevel >= 2 ? 0xff2d55 : this.heat.wantedLevel === 1 ? 0xffa500 : 0xffd166);
    this.hudHeatLabel.setText(`HEAT ${this.heat.wantedLevel > 0 ? '★'.repeat(this.heat.wantedLevel) : ''}`);
    this.hudBoostBar.width = (this.boost / 100) * 150;
  }

  private drawMinimap(): void {
    const g = this.minimap;
    const ox = this.scale.width - 200;
    const oy = this.scale.height - 160;
    const sx = 190 / WORLD_W;
    const sy = 150 / WORLD_H;
    g.clear();
    g.fillStyle(0x1c2138, 0.9);
    g.fillRect(ox, oy, 190, 150);
    // Roads.
    g.fillStyle(0x3a4368, 1);
    for (let x = 200; x < WORLD_W; x += 400) g.fillRect(ox + x * sx - 2, oy, 4, 150);
    for (let y = 200; y < WORLD_H; y += 400) g.fillRect(ox, oy + y * sy - 2, 190, 4);
    // Target.
    const active = this.jobs.active;
    if (active) {
      const t = active.phase === 'to-pickup' ? active.job.pickup : active.job.dropoff;
      g.fillStyle(active.phase === 'to-pickup' ? 0xffd166 : 0x7cfc00, 1);
      g.fillCircle(ox + t.x * sx, oy + t.y * sy, 5);
    }
    // Police.
    g.fillStyle(0xff2d55, 1);
    for (const obj of this.city.police.getChildren()) {
      const c = obj as Phaser.Physics.Arcade.Sprite;
      g.fillCircle(ox + c.x * sx, oy + c.y * sy, 3);
    }
    // Player.
    g.fillStyle(0x00e5ff, 1);
    g.fillCircle(ox + this.player.x * sx, oy + this.player.y * sy, 4);
  }

  private showMessage(text: string, seconds: number): void {
    this.hudMsg.setText(text);
    this.msgTimer = seconds;
  }

  private togglePause(): void {
    if (this.boardOpen) return;
    this.paused = !this.paused;
    if (this.paused) {
      this.physics.world.pause();
      this.audio.setEngine(0, false);
      const W = this.scale.width;
      const H = this.scale.height;
      // Direct scene objects with scrollFactor(0) — same container hit-test
      // bug as the job board (see boardObjects note above).
      this.pauseObjects.push(
        this.add.rectangle(0, 0, W, H, 0x0b0e1a, 0.8).setOrigin(0).setScrollFactor(0).setDepth(1200),
        this.add.text(W / 2, H / 2 - 60, 'PAUSED', { fontFamily: 'monospace', fontSize: '34px', fontStyle: 'bold', color: '#00e5ff' }).setOrigin(0.5).setScrollFactor(0).setDepth(1200),
      );
      const resume = this.add.text(W / 2, H / 2, ' ▶  RESUME ', { fontFamily: 'monospace', fontSize: '20px', color: '#0b0e1a', backgroundColor: '#00e5ff', padding: { x: 16, y: 8 } }).setOrigin(0.5).setScrollFactor(0).setDepth(1200).setInteractive({ useHandCursor: true });
      resume.on('pointerdown', () => this.togglePause());
      const restart = this.add.text(W / 2, H / 2 + 50, ' ↻  RESTART SHIFT ', { fontFamily: 'monospace', fontSize: '20px', color: '#ffffff', backgroundColor: '#1c2138', padding: { x: 16, y: 8 } }).setOrigin(0.5).setScrollFactor(0).setDepth(1200).setInteractive({ useHandCursor: true });
      restart.on('pointerdown', () => this.scene.restart());
      const menu = this.add.text(W / 2, H / 2 + 100, ' MENU ', { fontFamily: 'monospace', fontSize: '20px', color: '#ffffff', backgroundColor: '#1c2138', padding: { x: 16, y: 8 } }).setOrigin(0.5).setScrollFactor(0).setDepth(1200).setInteractive({ useHandCursor: true });
      menu.on('pointerdown', () => this.scene.start('Menu'));
      this.pauseObjects.push(resume, restart, menu);
    } else {
      for (const obj of this.pauseObjects) obj.destroy();
      this.pauseObjects = [];
      this.physics.world.resume();
    }
  }

  private toggleMute(): void {
    const muted = this.audio.toggleMute();
    this.showMessage(muted ? 'Sound muted (M to unmute)' : 'Sound on', 2);
  }

  private endShift(): void {
    this.physics.world.pause();
    this.audio.setEngine(0, false);
    this.rep.finishShift(this.shiftCash);
    this.scene.start('Summary', {
      stats: this.stats,
      shiftCash: this.shiftCash,
      llmJobs: this.llmJobsThisShift,
      reputation: this.rep.save.reputation,
    });
  }
}
