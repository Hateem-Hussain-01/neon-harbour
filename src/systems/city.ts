// City construction: roads, buildings, parks, traffic and police.
// Everything is drawn with code-generated textures — no external art.
// World: 3200 x 2400, roads on a 400px grid, buildings fill the blocks.

import Phaser from 'phaser';
import { DISTRICTS, ROAD_SPACING, ROAD_WIDTH, WORLD_H, WORLD_W, districtAt } from '../data/districts';
import { buildingTextureKey } from '../scenes/BootScene';
import { mulberry32, range } from '../utils/rng';

export interface CityRefs {
  buildings: Phaser.Physics.Arcade.StaticGroup;
  traffic: Phaser.Physics.Arcade.Group;
  police: Phaser.Physics.Arcade.Group;
  decor: Phaser.GameObjects.Graphics;
}

export const ROAD_XS: number[] = [];
export const ROAD_YS: number[] = [];
for (let x = ROAD_SPACING / 2; x < WORLD_W; x += ROAD_SPACING) ROAD_XS.push(x);
for (let y = ROAD_SPACING / 2; y < WORLD_H; y += ROAD_SPACING) ROAD_YS.push(y);

export function isOnRoad(x: number, y: number): boolean {
  const onV = ROAD_XS.some((rx) => Math.abs(x - rx) < ROAD_WIDTH / 2);
  const onH = ROAD_YS.some((ry) => Math.abs(y - ry) < ROAD_WIDTH / 2);
  return onV || onH;
}

export function buildCity(scene: Phaser.Scene): CityRefs {
  const rng = mulberry32(20261204);
  const g = scene.add.graphics();
  // Ground: dark asphalt base.
  g.fillStyle(0x0d1020, 1);
  g.fillRect(0, 0, WORLD_W, WORLD_H);

  // District tint bands.
  for (const d of DISTRICTS) {
    g.fillStyle(0x11142a, 0.6);
    g.fillRect(d.cx - 800, d.cy - 600, 1600, 1200);
  }

  // Roads.
  g.fillStyle(0x1c2138, 1);
  for (const x of ROAD_XS) g.fillRect(x - ROAD_WIDTH / 2, 0, ROAD_WIDTH, WORLD_H);
  for (const y of ROAD_YS) g.fillRect(0, y - ROAD_WIDTH / 2, WORLD_W, ROAD_WIDTH);

  // Road centre dashes (neon-ish).
  g.fillStyle(0x3a4368, 1);
  for (const x of ROAD_XS) {
    for (let y = 0; y < WORLD_H; y += 80) g.fillRect(x - 3, y, 6, 36);
  }
  for (const y of ROAD_YS) {
    for (let x = 0; x < WORLD_W; x += 80) g.fillRect(x, y - 3, 36, 6);
  }

  // Crosswalk stripes at intersections.
  g.fillStyle(0x8a93b8, 0.5);
  for (const x of ROAD_XS) {
    for (const y of ROAD_YS) {
      for (let i = -2; i <= 2; i++) {
        g.fillRect(x - 55 + i * 22, y - ROAD_WIDTH / 2 + 8, 12, 18);
        g.fillRect(x - 55 + i * 22, y + ROAD_WIDTH / 2 - 26, 12, 18);
      }
    }
  }

  // Buildings fill each block between roads.
  const buildings = scene.physics.add.staticGroup();
  const blockW = ROAD_SPACING - ROAD_WIDTH;
  for (let bx = 0; bx < ROAD_XS.length - 1; bx++) {
    for (let by = 0; by < ROAD_YS.length - 1; by++) {
      const x0 = ROAD_XS[bx] + ROAD_WIDTH / 2 + 14;
      const y0 = ROAD_YS[by] + ROAD_WIDTH / 2 + 14;
      const cx = x0 + blockW / 2 - 14;
      const cy = y0 + blockW / 2 - 14;
      const district = districtAt(cx, cy);
      // 1–4 buildings per block, with a small park chance.
      if (rng() < 0.12) {
        // Park: green block, no collision.
        g.fillStyle(0x14301f, 1);
        g.fillRect(x0, y0, blockW - 28, blockW - 28);
        g.fillStyle(0x1f4d2e, 1);
        for (let i = 0; i < 5; i++) {
          g.fillCircle(x0 + range(rng, 30, blockW - 60), y0 + range(rng, 30, blockW - 60), range(rng, 10, 18));
        }
        continue;
      }
      const cols = rng() < 0.5 ? 1 : 2;
      const rows = rng() < 0.5 ? 1 : 2;
      const bw = (blockW - 28) / cols - 10;
      const bh = (blockW - 28) / rows - 10;
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const bx0 = x0 + i * (bw + 10);
          const by0 = y0 + j * (bh + 10);
          const color = district.palette[Math.floor(rng() * district.palette.length)];
          const b = buildings.create(bx0 + bw / 2, by0 + bh / 2, buildingTextureKey(color)) as Phaser.Physics.Arcade.Image;
          b.setDisplaySize(bw, bh);
          b.refreshBody();
          // Roof detail: neon edge + windows.
          g.lineStyle(2, 0x000000, 0.35);
          g.strokeRect(bx0, by0, bw, bh);
          g.fillStyle(0xffffff, 0.08);
          for (let wx = 0; wx < Math.floor(bw / 34); wx++) {
            for (let wy = 0; wy < Math.floor(bh / 34); wy++) {
              if (rng() < 0.5) g.fillRect(bx0 + 10 + wx * 34, by0 + 10 + wy * 34, 14, 10);
            }
          }
          // Neon sign dot on some roofs.
          if (rng() < 0.35) {
            g.fillStyle(Phaser.Display.Color.HexStringToColor(district.glow).color, 0.9);
            g.fillRect(bx0 + bw / 2 - 12, by0 + 6, 24, 6);
          }
        }
      }
    }
  }
  buildings.refresh();

  // District labels on the ground.
  for (const d of DISTRICTS) {
    const label = scene.add
      .text(d.cx, d.cy, d.name.toUpperCase(), {
        fontFamily: 'monospace',
        fontSize: '34px',
        color: d.glow,
      })
      .setOrigin(0.5)
      .setAlpha(0.35)
      .setDepth(1);
    void label;
  }

  const traffic = scene.physics.add.group({ collideWorldBounds: true });
  const police = scene.physics.add.group({ collideWorldBounds: true });

  return { buildings, traffic, police, decor: g };
}

/** Spawn one traffic car on a random road, moving along it. */
export function spawnTrafficCar(
  group: Phaser.Physics.Arcade.Group,
  rng: () => number,
): Phaser.Physics.Arcade.Sprite | null {
  const colors = ['taxi', 'car-blue', 'car-pink', 'car-green', 'car-orange'];
  const texture = colors[Math.floor(rng() * colors.length)];
  const horizontal = rng() < 0.5;
  let x: number;
  let y: number;
  let vx = 0;
  let vy = 0;
  const speed = range(rng, 70, 130);
  if (horizontal) {
    y = ROAD_YS[Math.floor(rng() * ROAD_YS.length)] + (rng() < 0.5 ? -34 : 34);
    x = rng() < 0.5 ? -40 : WORLD_W + 40;
    vx = x < 0 ? speed : -speed;
  } else {
    x = ROAD_XS[Math.floor(rng() * ROAD_XS.length)] + (rng() < 0.5 ? -34 : 34);
    y = rng() < 0.5 ? -40 : WORLD_H + 40;
    vy = y < 0 ? speed : -speed;
  }
  const car = group.create(x, y, texture) as Phaser.Physics.Arcade.Sprite;
  if (!car) return null;
  car.setVelocity(vx, vy);
  car.setAngle(horizontal ? (vx > 0 ? 90 : -90) : vy > 0 ? 180 : 0);
  car.setData('baseSpeed', speed);
  car.setData('horizontal', horizontal);
  car.setCollideWorldBounds(false);
  return car;
}

/** Keep traffic moving and wrap cars that leave the world. */
export function updateTraffic(group: Phaser.Physics.Arcade.Group): void {
  for (const obj of group.getChildren()) {
    const car = obj as Phaser.Physics.Arcade.Sprite;
    const horizontal = car.getData('horizontal') as boolean;
    const speed = car.getData('baseSpeed') as number;
    if (horizontal) {
      const vx = car.body?.velocity.x ?? 0;
      if (vx === 0) car.setVelocityX(speed);
      if (car.x < -80) car.setX(WORLD_W + 60);
      if (car.x > WORLD_W + 80) car.setX(-60);
    } else {
      const vy = car.body?.velocity.y ?? 0;
      if (vy === 0) car.setVelocityY(speed);
      if (car.y < -80) car.setY(WORLD_H + 60);
      if (car.y > WORLD_H + 80) car.setY(-60);
    }
  }
}
