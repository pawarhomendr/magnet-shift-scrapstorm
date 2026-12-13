import Phaser from 'phaser';
import { soundManager } from '../../audio/SoundManager.ts';

export type ButtonVariant = 'primary' | 'secondary' | 'accent' | 'danger';

export interface StyledButton {
  container: Phaser.GameObjects.Container;
  setLabel: (label: string) => void;
  setEnabled: (enabled: boolean) => void;
}

const VARIANT_COLORS: Record<ButtonVariant, { fill: number; stroke: number; text: string; hover: number }> = {
  primary: { fill: 0x0c273b, stroke: 0x00f0ff, text: '#00f0ff', hover: 0x123c59 },
  accent: { fill: 0x331b0e, stroke: 0xff6b1a, text: '#ffb074', hover: 0x4d2814 },
  secondary: { fill: 0x131d33, stroke: 0x4b638f, text: '#dce8ff', hover: 0x1c2b4a },
  danger: { fill: 0x331020, stroke: 0xff2a6d, text: '#ff8fb3', hover: 0x4b152d },
};

export const UI_FONT = "'Chakra Petch', 'Rajdhani', 'Segoe UI', system-ui, sans-serif";

export function createPanel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  borderColor = 0x2a406b,
  fillAlpha = 0.92,
): Phaser.GameObjects.Container {
  const container = scene.add.container(x, y);
  const g = scene.add.graphics();
  const hw = width / 2;
  const hh = height / 2;

  g.fillStyle(0x0b1324, fillAlpha);
  g.fillRoundedRect(-hw, -hh, width, height, 10);
  g.lineStyle(2, borderColor, 0.95);
  g.strokeRoundedRect(-hw, -hh, width, height, 10);

  // Subtle corner accent ticks
  g.lineStyle(2.5, 0x00f0ff, 0.55);
  g.lineBetween(-hw + 8, -hh, -hw + 24, -hh);
  g.lineBetween(hw - 24, hh, hw - 8, hh);

  container.add(g);
  return container;
}

export function createActionButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  label: string,
  variant: ButtonVariant,
  onClick: () => void,
  fontSize = 18,
): StyledButton {
  const palette = VARIANT_COLORS[variant];
  const container = scene.add.container(x, y);
  const bg = scene.add.graphics();
  let enabled = true;

  const drawBg = (fillColor: number, alpha = 1) => {
    bg.clear();
    bg.fillStyle(fillColor, alpha);
    bg.fillRoundedRect(-width / 2, -height / 2, width, height, 8);
    bg.lineStyle(2, palette.stroke, alpha);
    bg.strokeRoundedRect(-width / 2, -height / 2, width, height, 8);
  };

  drawBg(palette.fill, 0.96);

  const textObj = scene.add
    .text(0, 0, label, {
      fontFamily: UI_FONT,
      fontSize: `${fontSize}px`,
      fontStyle: 'bold',
      color: palette.text,
      align: 'center',
    })
    .setOrigin(0.5);

  container.add([bg, textObj]);
  container.setSize(width, height);
  container.setInteractive({ useHandCursor: true });

  container.on('pointerover', () => {
    if (!enabled) return;
    drawBg(palette.hover, 1);
    container.setScale(1.03);
  });

  container.on('pointerout', () => {
    if (!enabled) return;
    drawBg(palette.fill, 0.96);
    container.setScale(1);
  });

  container.on('pointerdown', () => {
    if (!enabled) return;
    container.setScale(0.97);
    soundManager.unlock();
    soundManager.playUiClick();
  });

  container.on('pointerup', () => {
    if (!enabled) return;
    container.setScale(1.03);
    onClick();
  });

  return {
    container,
    setLabel: (next: string) => textObj.setText(next),
    setEnabled: (flag: boolean) => {
      enabled = flag;
      container.setAlpha(flag ? 1 : 0.45);
      if (container.input) {
        container.input.enabled = flag;
      }
    },
  };
}
