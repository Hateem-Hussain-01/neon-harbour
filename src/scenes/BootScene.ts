// BootScene — generates every texture in the game with code.
// Original pixel art only: no downloaded images, no third-party assets.
//
// NOTE: colours are BAKED into the textures (one solid texture per colour)
// instead of using setTint. The Canvas renderer (Phaser's fallback when
// WebGL is unavailable) ignores tint, so baked colours keep the city
// looking right on every machine.
import Phaser from 'phaser';
import { DISTRICTS } from '../data/districts';

function carTexture(scene: Phaser.Scene, key: string, body: number, roof: number, lightBar: boolean): void {
  const g = scene.make.graphics({ x: 0, y: 0 });
  // Body (top-down, facing up).
  g.fillStyle(0x0a0a12, 1);
  g.fillRoundedRect(2, 2, 28, 52, 8);
  g.fillStyle(body, 1);
  g.fillRoundedRect(4, 4, 24, 48, 7);
  // Windshield + rear window.
  g.fillStyle(0x9fd8ff, 0.9);
  g.fillRoundedRect(7, 12, 18, 9, 3);
  g.fillStyle(0x1a2436, 0.9);
  g.fillRoundedRect(7, 36, 18, 8, 3);
  // Roof.
  g.fillStyle(roof, 1);
  g.fillRoundedRect(7, 23, 18, 11, 3);
  // Headlights / taillights.
  g.fillStyle(0xfff6b0, 1);
  g.fillRect(5, 4, 6, 3);
  g.fillRect(21, 4, 6, 3);
  g.fillStyle(0xff3b30, 1);
  g.fillRect(5, 49, 6, 3);
  g.fillRect(21, 49, 6, 3);
  if (lightBar) {
    g.fillStyle(0xff2d55, 1);
    g.fillRect(6, 24, 8, 4);
    g.fillStyle(0x2d7bff, 1);
    g.fillRect(18, 24, 8, 4);
  }
  g.generateTexture(key, 32, 56);
  g.destroy();
}

function ringTexture(scene: Phaser.Scene, key: string, color: number): void {
  const m = scene.make.graphics({ x: 0, y: 0 });
  m.lineStyle(6, color, 1);
  m.strokeCircle(32, 32, 26);
  m.lineStyle(2, color, 0.6);
  m.strokeCircle(32, 32, 18);
  m.generateTexture(key, 64, 64);
  m.destroy();
}

function arrowTexture(scene: Phaser.Scene, key: string, color: number): void {
  const a = scene.make.graphics({ x: 0, y: 0 });
  a.fillStyle(color, 1);
  a.fillTriangle(16, 2, 30, 26, 2, 26);
  a.fillRect(11, 24, 10, 8);
  a.generateTexture(key, 32, 34);
  a.destroy();
}

/** Solid colour texture key used by the city builder for a palette colour. */
export function buildingTextureKey(color: number): string {
  return `bld-${color.toString(16).padStart(6, '0')}`;
}

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    // 1x1 white pixel — only for shapes that are already the right colour.
    const px = this.make.graphics({ x: 0, y: 0 });
    px.fillStyle(0xffffff, 1);
    px.fillRect(0, 0, 1, 1);
    px.generateTexture('px', 1, 1);
    px.destroy();

    // One baked solid texture per district palette colour (buildings).
    const colours = new Set<number>();
    for (const d of DISTRICTS) for (const c of d.palette) colours.add(c);
    for (const color of colours) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(color, 1);
      g.fillRect(0, 0, 8, 8);
      g.generateTexture(buildingTextureKey(color), 8, 8);
      g.destroy();
    }

    // Scooter (top-down, facing up): rider + body + wheels.
    const s = this.make.graphics({ x: 0, y: 0 });
    s.fillStyle(0x11131c, 1);
    s.fillCircle(16, 6, 5); // front wheel
    s.fillCircle(16, 50, 5); // rear wheel
    s.fillStyle(0x00e5ff, 1);
    s.fillRoundedRect(9, 12, 14, 30, 6); // body
    s.fillStyle(0xff2d78, 1);
    s.fillRoundedRect(11, 26, 10, 12, 4); // seat
    s.fillStyle(0xffd166, 1);
    s.fillCircle(16, 16, 4); // headlight
    s.fillStyle(0xf5c99b, 1);
    s.fillCircle(16, 30, 5); // rider helmet
    s.fillStyle(0x2a4d6e, 1);
    s.fillCircle(16, 30, 5).fillStyle(0xffffff, 0.9);
    s.fillCircle(16, 30, 2);
    s.generateTexture('scooter', 32, 56);
    s.destroy();

    carTexture(this, 'car-blue', 0x2d6cdf, 0x1c3f7d, false);
    carTexture(this, 'car-pink', 0xe14b8a, 0x7d1c4d, false);
    carTexture(this, 'car-green', 0x2fae5f, 0x14532d, false);
    carTexture(this, 'car-orange', 0xe07b2d, 0x7d3c1c, false);
    carTexture(this, 'taxi', 0xf2c230, 0x8a6d1c, false);
    carTexture(this, 'police', 0xe8ecf4, 0x1c2f4d, true);

    // Pulsing ring markers (baked colours: yellow = pickup, green = drop-off).
    ringTexture(this, 'ring-yellow', 0xffd166);
    ringTexture(this, 'ring-green', 0x7cfc00);

    // Soft particle dot.
    const d = this.make.graphics({ x: 0, y: 0 });
    d.fillStyle(0xffffff, 1);
    d.fillCircle(8, 8, 8);
    d.generateTexture('dot', 16, 16);
    d.destroy();

    // Direction arrows (baked colours).
    arrowTexture(this, 'arrow-yellow', 0xffd166);
    arrowTexture(this, 'arrow-green', 0x7cfc00);

    this.scene.start('Menu');
  }
}
