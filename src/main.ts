// Neon Harbour — entry point. Phaser config + scene boot.
import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { GameScene } from './scenes/GameScene';
import { SummaryScene } from './scenes/SummaryScene';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  width: 960,
  height: 600,
  backgroundColor: '#0b0e1a',
  physics: {
    default: 'arcade',
    arcade: {
      debug: false,
      fps: 60,
    },
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [BootScene, MenuScene, GameScene, SummaryScene],
};

const game = new Phaser.Game(config);

// Exposed for automated smoke tests / debugging (read-only handle).
(window as unknown as { __neonHarbour?: Phaser.Game }).__neonHarbour = game;
