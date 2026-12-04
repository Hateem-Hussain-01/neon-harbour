// MenuScene — title screen, how-to-play, AI status, best shift, leaderboard.
import Phaser from 'phaser';
import { checkAiStatus } from '../ai/client';
import type { AiStatus } from '../ai/client';
import { Reputation } from '../systems/reputation';
import { SynthAudio } from '../utils/audio';

export class MenuScene extends Phaser.Scene {
  private audio = new SynthAudio();
  private aiStatus: AiStatus = 'checking';

  constructor() {
    super('Menu');
  }

  create(): void {
    const { width: W, height: H } = this.scale;
    const cx = W / 2;
    const rep = new Reputation();

    // Neon backdrop: gradient-ish bands + animated glow dots.
    this.add.rectangle(0, 0, W, H, 0x0b0e1a).setOrigin(0);
    const band = this.add.graphics();
    band.fillStyle(0x131a33, 1);
    band.fillRect(0, H * 0.28, W, 3);
    band.fillStyle(0xff2d78, 0.8);
    band.fillRect(0, H * 0.28, W, 2);
    band.fillStyle(0x00e5ff, 0.8);
    band.fillRect(0, H * 0.72, W, 2);

    this.add
      .text(cx, H * 0.14, 'NEON HARBOUR', {
        fontFamily: 'monospace',
        fontSize: '54px',
        fontStyle: 'bold',
        color: '#00e5ff',
      })
      .setOrigin(0.5);
    this.add
      .text(cx, H * 0.22, 'AI Courier of the Living City', {
        fontFamily: 'monospace',
        fontSize: '22px',
        color: '#ff2d78',
      })
      .setOrigin(0.5);

    this.add
      .text(
        cx,
        H * 0.38,
        'You are Dash, a courier on a battered scooter.\nPick a job, ride the neon streets, deliver before the clock runs out.\nEvery customer remembers you — deliver well and they tip and return.\nDrive reckless and the harbour police will remember you too.',
        { fontFamily: 'monospace', fontSize: '16px', color: '#d7dce8', align: 'center', lineSpacing: 8 },
      )
      .setOrigin(0.5);

    this.add
      .text(
        cx,
        H * 0.52,
        'DRIVE  WASD / Arrows      BOOST  Shift      PAUSE  P      MUTE  M\nPICK A JOB  1 / 2 / 3 or click      TOUCH  on-screen buttons on mobile',
        { fontFamily: 'monospace', fontSize: '15px', color: '#ffd166', align: 'center', lineSpacing: 6 },
      )
      .setOrigin(0.5);

    const aiText = this.add
      .text(cx, H * 0.6, 'AI missions: checking…', { fontFamily: 'monospace', fontSize: '15px', color: '#9aa3b8' })
      .setOrigin(0.5);
    void checkAiStatus().then((status) => {
      this.aiStatus = status;
      if (status === 'online') {
        aiText.setText('AI missions: ONLINE — new jobs written live by Gemini 2.5 Flash');
        aiText.setColor('#7cfc00');
      } else {
        aiText.setText('AI missions: OFFLINE — playing with hand-written fallback jobs (fully playable)');
        aiText.setColor('#ffd166');
      }
    });

    const startBtn = this.add
      .text(cx, H * 0.7, ' ▶  START SHIFT ', {
        fontFamily: 'monospace',
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#0b0e1a',
        backgroundColor: '#00e5ff',
        padding: { x: 22, y: 12 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    startBtn.on('pointerover', () => startBtn.setBackgroundColor('#ff2d78').setColor('#ffffff'));
    startBtn.on('pointerout', () => startBtn.setBackgroundColor('#00e5ff').setColor('#0b0e1a'));
    startBtn.on('pointerdown', () => {
      this.audio.unlock();
      this.audio.click();
      this.scene.start('Game');
    });
    this.input.keyboard?.on('keydown-ENTER', () => {
      this.audio.unlock();
      this.scene.start('Game');
    });

    const best = rep.save;
    const board = rep.leaderboard();
    const stats = [
      `Best shift: $${best.bestShiftCash}   •   Shifts played: ${best.shiftsPlayed}   •   Deliveries: ${best.deliveries}   •   Perfect: ${best.perfect}`,
      board.length > 0
        ? `Top shifts: ${board.map((e, i) => `#${i + 1} $${e.cash} (${e.deliveries} del.)`).join('   ')}`
        : 'No shifts yet — the harbour is waiting.',
    ].join('\n');
    this.add
      .text(cx, H * 0.82, stats, { fontFamily: 'monospace', fontSize: '14px', color: '#9aa3b8', align: 'center', lineSpacing: 6 })
      .setOrigin(0.5);

    this.add
      .text(cx, H * 0.93, 'Original game — no real places, no borrowed assets. Built for the Starfield Labs Ultimate AI Game Hackathon.', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#5a6278',
      })
      .setOrigin(0.5);

    // Little animated scooter crossing the top of the menu.
    const scooter = this.add.image(-40, H * 0.06, 'scooter').setAngle(90).setScale(1.2);
    this.tweens.add({ targets: scooter, x: W + 40, duration: 9000, repeat: -1, delay: 1000 });
    void this.aiStatus;
  }
}
