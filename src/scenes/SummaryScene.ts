// SummaryScene — shift results, stats, local leaderboard, play again.
import Phaser from 'phaser';
import { Reputation } from '../systems/reputation';
import { SynthAudio } from '../utils/audio';

interface SummaryData {
  stats: { cash: number; deliveries: number; perfect: number; late: number; damaged: number; bestStreak: number };
  shiftCash: number;
  llmJobs: number;
  reputation: number;
}

export class SummaryScene extends Phaser.Scene {
  private audio = new SynthAudio();

  constructor() {
    super('Summary');
  }

  create(data: SummaryData): void {
    const { width: W, height: H } = this.scale;
    const cx = W / 2;
    const rep = new Reputation();
    const s = data.stats;

    this.add.rectangle(0, 0, W, H, 0x0b0e1a).setOrigin(0);
    this.add
      .text(cx, 70, 'SHIFT COMPLETE', { fontFamily: 'monospace', fontSize: '40px', fontStyle: 'bold', color: '#00e5ff' })
      .setOrigin(0.5);

    const grade =
      s.perfect >= 5 ? 'S — Harbour Legend!' : s.perfect >= 3 ? 'A — Top Courier' : s.deliveries >= 3 ? 'B — Solid Shift' : s.deliveries >= 1 ? 'C — Learning the Streets' : 'D — The Harbour Waits';
    this.add
      .text(cx, 120, grade, { fontFamily: 'monospace', fontSize: '22px', color: '#ffd166' })
      .setOrigin(0.5);

    const lines = [
      `Cash earned this shift:  $${data.shiftCash}`,
      `Deliveries completed:  ${s.deliveries}   •   Perfect: ${s.perfect}   •   Late: ${s.late}   •   Damaged: ${s.damaged}`,
      `Best perfect streak:  ${s.bestStreak}`,
      `Reputation:  ${data.reputation}/100`,
      `AI-written jobs this shift:  ${data.llmJobs}`,
      `Lifetime cash:  $${rep.save.cash}   •   Best shift ever: $${rep.save.bestShiftCash}`,
    ];
    this.add
      .text(cx, 190, lines.join('\n'), { fontFamily: 'monospace', fontSize: '17px', color: '#d7dce8', align: 'center', lineSpacing: 12 })
      .setOrigin(0.5, 0);

    const board = rep.leaderboard();
    if (board.length > 0) {
      this.add
        .text(cx, 392, 'TOP SHIFTS (this device)', { fontFamily: 'monospace', fontSize: '15px', fontStyle: 'bold', color: '#7cfc00' })
        .setOrigin(0.5);
      this.add
        .text(
          cx,
          420,
          board.map((e, i) => `#${i + 1}  $${e.cash}  —  ${e.deliveries} deliveries, ${e.perfect} perfect  (${e.date})`).join('\n'),
          { fontFamily: 'monospace', fontSize: '14px', color: '#9aa3b8', align: 'center', lineSpacing: 6 },
        )
        .setOrigin(0.5, 0);
    }

    const again = this.add
      .text(cx, H - 120, ' ▶  ANOTHER SHIFT ', { fontFamily: 'monospace', fontSize: '24px', fontStyle: 'bold', color: '#0b0e1a', backgroundColor: '#00e5ff', padding: { x: 20, y: 10 } })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    again.on('pointerover', () => again.setBackgroundColor('#ff2d78').setColor('#ffffff'));
    again.on('pointerout', () => again.setBackgroundColor('#00e5ff').setColor('#0b0e1a'));
    again.on('pointerdown', () => {
      this.audio.unlock();
      this.audio.click();
      this.scene.start('Game');
    });
    const menu = this.add
      .text(cx, H - 60, ' MENU ', { fontFamily: 'monospace', fontSize: '18px', color: '#ffffff', backgroundColor: '#1c2138', padding: { x: 16, y: 8 } })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    menu.on('pointerdown', () => this.scene.start('Menu'));
    this.input.keyboard?.on('keydown-ENTER', () => this.scene.start('Game'));
  }
}
