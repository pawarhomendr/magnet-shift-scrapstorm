import Phaser from 'phaser';
import { COSMETIC_SKINS, GAME_CONFIG, SCRAP_SPECS } from '../config/gameConfig.ts';

/**
 * Generates all crisp procedural vector textures once at boot.
 * Keeps bundle size minimal (< 2 MB) with zero external texture network requests.
 */
export function generateAllTextures(scene: Phaser.Scene): void {
  generateArenaFloor(scene);
  generatePlayerSkins(scene);
  generateScrapTextures(scene);
  generatePylonTexture(scene);
  generateParticleTexture(scene);
}

function generateArenaFloor(scene: Phaser.Scene): void {
  const key = 'arena_floor';
  if (scene.textures.exists(key)) return;

  const { width, height, wallPadding, cornerChamfer } = GAME_CONFIG.world;
  const g = scene.add.graphics();

  // Outer void background
  g.fillStyle(0x050912, 1);
  g.fillRect(0, 0, width, height);

  const left = wallPadding;
  const right = width - wallPadding;
  const top = wallPadding;
  const bottom = height - wallPadding;
  const c = cornerChamfer;

  // Octagonal chamfered arena deck polygon
  const deckPoints = [
    new Phaser.Geom.Point(left + c, top),
    new Phaser.Geom.Point(right - c, top),
    new Phaser.Geom.Point(right, top + c),
    new Phaser.Geom.Point(right, bottom - c),
    new Phaser.Geom.Point(right - c, bottom),
    new Phaser.Geom.Point(left + c, bottom),
    new Phaser.Geom.Point(left, bottom - c),
    new Phaser.Geom.Point(left, top + c),
  ];

  // Deck fill
  g.fillStyle(0x0b1324, 1);
  g.fillPoints(deckPoints, true);

  // Subtle recessed inner core zone
  g.fillStyle(0x0e182e, 0.75);
  g.fillCircle(width * 0.5, height * 0.5, 225);
  g.lineStyle(2, 0x1a2d52, 0.75);
  g.strokeCircle(width * 0.5, height * 0.5, 225);
  g.strokeCircle(width * 0.5, height * 0.5, 110);

  // Clean industrial grid inside arena
  g.lineStyle(1, 0x162544, 0.55);
  const gridStep = 64;
  for (let x = left + gridStep; x < right; x += gridStep) {
    g.lineBetween(x, top + 8, x, bottom - 8);
  }
  for (let y = top + gridStep; y < bottom; y += gridStep) {
    g.lineBetween(left + 8, y, right - 8, y);
  }

  // Center magnetic polarity crosshairs
  g.lineStyle(2, 0x00f0ff, 0.14);
  g.lineBetween(width * 0.5 - 40, height * 0.5, width * 0.5 + 40, height * 0.5);
  g.lineBetween(width * 0.5, height * 0.5 - 40, width * 0.5, height * 0.5 + 40);

  // Outer reinforced steel wall frame
  g.lineStyle(6, 0x203457, 1);
  g.strokePoints(deckPoints, true);
  g.lineStyle(2, 0x00f0ff, 0.38);
  g.strokePoints(deckPoints, true);

  // Corner hazard bevel accents
  g.lineStyle(3, 0xff6b1a, 0.65);
  g.lineBetween(left + c, top, left, top + c);
  g.lineBetween(right - c, top, right, top + c);
  g.lineBetween(right, bottom - c, right - c, bottom);
  g.lineBetween(left, bottom - c, left + c, bottom);

  g.generateTexture(key, width, height);
  g.destroy();
}

function generatePlayerSkins(scene: Phaser.Scene): void {
  const size = 76;
  const cx = size / 2;
  const cy = size / 2;

  for (const skin of COSMETIC_SKINS) {
    const key = `rig_${skin.id}`;
    if (scene.textures.exists(key)) continue;

    const g = scene.add.graphics();

    // Subtle outer glow base
    g.fillStyle(skin.primaryColor, 0.14);
    g.fillCircle(cx, cy, 30);

    // Armored chassis body (facing right: angle 0)
    g.fillStyle(0x131f38, 1);
    g.lineStyle(2.5, skin.primaryColor, 1);
    g.beginPath();
    g.moveTo(cx + 22, cy - 8);
    g.lineTo(cx + 8, cy - 20);
    g.lineTo(cx - 18, cy - 16);
    g.lineTo(cx - 24, cy);
    g.lineTo(cx - 18, cy + 16);
    g.lineTo(cx + 8, cy + 20);
    g.lineTo(cx + 22, cy + 8);
    g.closePath();
    g.fillPath();
    g.strokePath();

    // Dual front magnetic emitter prongs
    g.fillStyle(skin.secondaryColor, 1);
    g.fillRoundedRect(cx + 12, cy - 15, 15, 6, 2);
    g.fillRoundedRect(cx + 12, cy + 9, 15, 6, 2);

    // Rear thruster vents
    g.fillStyle(0x0ea5e9, 0.9);
    g.fillRect(cx - 26, cy - 7, 5, 5);
    g.fillRect(cx - 26, cy + 2, 5, 5);

    // Central magnetic core ring
    g.lineStyle(2.5, skin.secondaryColor, 0.95);
    g.strokeCircle(cx - 2, cy, 10);
    g.fillStyle(skin.coreColor, 1);
    g.fillCircle(cx - 2, cy, 5);

    g.generateTexture(key, size, size);
    g.destroy();
  }
}

function generateScrapTextures(scene: Phaser.Scene): void {
  // Ferro Bolt (Hex nut)
  if (!scene.textures.exists('scrap_bolt')) {
    const g = scene.add.graphics();
    const s = 34;
    const c = s / 2;
    const spec = SCRAP_SPECS.bolt;
    drawPolygon(g, c, c, 12, 6, 0, spec.color, spec.accentColor, 2);
    g.fillStyle(0x0b1324, 1);
    g.fillCircle(c, c, 4.5);
    g.generateTexture('scrap_bolt', s, s);
    g.destroy();
  }

  // Copper Coil (Spool)
  if (!scene.textures.exists('scrap_coil')) {
    const g = scene.add.graphics();
    const s = 38;
    const c = s / 2;
    const spec = SCRAP_SPECS.coil;
    g.fillStyle(spec.color, 1);
    g.lineStyle(2, spec.accentColor, 1);
    g.fillRoundedRect(c - 13, c - 10, 26, 20, 5);
    g.strokeRoundedRect(c - 13, c - 10, 26, 20, 5);
    g.lineStyle(2, 0xfff3c4, 0.75);
    g.lineBetween(c - 6, c - 8, c - 6, c + 8);
    g.lineBetween(c, c - 8, c, c + 8);
    g.lineBetween(c + 6, c - 8, c + 6, c + 8);
    g.generateTexture('scrap_coil', s, s);
    g.destroy();
  }

  // Titan Plate (Heavy octagonal armor slab)
  if (!scene.textures.exists('scrap_plate')) {
    const g = scene.add.graphics();
    const s = 44;
    const c = s / 2;
    const spec = SCRAP_SPECS.plate;
    drawPolygon(g, c, c, 17, 8, Math.PI / 8, 0x334155, spec.accentColor, 2.5);
    g.lineStyle(2, 0xf59e0b, 0.85);
    g.lineBetween(c - 8, c - 6, c + 8, c + 6);
    g.fillStyle(spec.accentColor, 0.9);
    g.fillCircle(c - 7, c + 6, 2);
    g.fillCircle(c + 7, c - 6, 2);
    g.generateTexture('scrap_plate', s, s);
    g.destroy();
  }

  // Plasma Core (Radiant energy sphere)
  if (!scene.textures.exists('scrap_plasma')) {
    const g = scene.add.graphics();
    const s = 42;
    const c = s / 2;
    g.fillStyle(0x00f0ff, 0.25);
    g.fillCircle(c, c, 17);
    g.lineStyle(2.5, 0x00f0ff, 1);
    g.strokeCircle(c, c, 13);
    g.fillStyle(0xffd166, 1);
    g.fillCircle(c, c, 8);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(c - 2, c - 2, 3);
    g.generateTexture('scrap_plasma', s, s);
    g.destroy();
  }
}

function generatePylonTexture(scene: Phaser.Scene): void {
  const key = 'hazard_pylon';
  if (scene.textures.exists(key)) return;

  const s = 68;
  const c = s / 2;
  const g = scene.add.graphics();

  g.fillStyle(0xff2a6d, 0.14);
  g.fillCircle(c, c, 30);

  drawPolygon(g, c, c, 21, 6, Math.PI / 6, 0x281022, 0xff2a6d, 2.5);

  // Warning cross spokes
  g.lineStyle(2.5, 0xff6b1a, 0.9);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    g.lineBetween(c + Math.cos(a) * 7, c + Math.sin(a) * 7, c + Math.cos(a) * 16, c + Math.sin(a) * 16);
  }

  g.fillStyle(0xff2a6d, 1);
  g.fillCircle(c, c, 7.5);
  g.fillStyle(0xffffff, 0.9);
  g.fillCircle(c, c, 3);

  g.generateTexture(key, s, s);
  g.destroy();
}

function generateParticleTexture(scene: Phaser.Scene): void {
  const key = 'particle_spark';
  if (scene.textures.exists(key)) return;

  const g = scene.add.graphics();
  g.fillStyle(0xffffff, 1);
  g.fillCircle(6, 6, 5);
  g.generateTexture(key, 12, 12);
  g.destroy();
}

function drawPolygon(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  radius: number,
  sides: number,
  rot: number,
  fill: number,
  stroke: number,
  strokeWidth: number,
): void {
  g.fillStyle(fill, 1);
  g.lineStyle(strokeWidth, stroke, 1);
  g.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rot + (i * Math.PI * 2) / sides;
    const px = cx + Math.cos(a) * radius;
    const py = cy + Math.sin(a) * radius;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
  g.fillPath();
  g.strokePath();
}
