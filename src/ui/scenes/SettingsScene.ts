import Phaser from 'phaser';
import { soundManager } from '../../audio/SoundManager.ts';
import { progressionManager } from '../../progression/storageManager.ts';
import { UI_FONT, createActionButton, createPanel } from '../components/UiPrimitives.ts';

export class SettingsScene extends Phaser.Scene {
  private rootContainer!: Phaser.GameObjects.Container;

  constructor() {
    super('SettingsScene');
  }

  create(): void {
    this.rootContainer = this.add.container(0, 0);
    this.buildLayout(this.scale.width, this.scale.height);
    this.scale.on('resize', this.handleResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.handleResize, this);
    });
  }

  private handleResize(size: Phaser.Structs.Size): void {
    if (this.scene.isActive()) this.buildLayout(size.width, size.height);
  }

  private buildLayout(width: number, height: number): void {
    this.rootContainer.removeAll(true);
    const cx = width * 0.5;
    const cy = height * 0.5;
    const isCompact = width < 720 || height < 520;
    const useTwoCols = width >= 640 && height < 520;
    const panelW = useTwoCols ? Math.min(760, width - 28) : Math.min(600, width - 28);
    const panelH = Math.min(540, height - 24);

    const panel = createPanel(this, cx, cy, panelW, panelH, 0x264170, 0.95);
    this.rootContainer.add(panel);

    const header = this.add
      .text(cx, cy - panelH / 2 + 28, 'SYSTEM & CONTROL SETTINGS', {
        fontFamily: UI_FONT,
        fontSize: isCompact ? '17px' : '24px',
        fontStyle: 'bold',
        color: '#00f0ff',
      })
      .setOrigin(0.5);
    this.rootContainer.add(header);

    const s = progressionManager.getSettings();
    const volSteps = [0.25, 0.5, 0.75, 1.0];

    const rows: Array<{ label: string; value: string; variant: 'primary' | 'secondary' | 'accent'; onToggle: () => void }> = [
      {
        label: 'AUDIO OUTPUT',
        value: s.muted ? 'MUTED' : 'ENABLED',
        variant: s.muted ? 'secondary' : 'primary',
        onToggle: () => {
          const next = !progressionManager.getSettings().muted;
          progressionManager.updateSettings({ muted: next });
          soundManager.setUserMuted(next);
        },
      },
      {
        label: 'MASTER VOLUME',
        value: `${Math.round(s.volume * 100)}%`,
        variant: 'primary',
        onToggle: () => {
          const curIdx = volSteps.findIndex((v) => Math.abs(v - progressionManager.getSettings().volume) < 0.05);
          const nextVol = volSteps[(curIdx + 1) % volSteps.length];
          progressionManager.updateSettings({ volume: nextVol });
          soundManager.setVolume(nextVol);
        },
      },
      {
        label: 'ATTRACT INPUT',
        value: s.attractMode === 'hold' ? 'HOLD' : 'TOGGLE',
        variant: 'accent',
        onToggle: () => {
          const next = progressionManager.getSettings().attractMode === 'hold' ? 'toggle' : 'hold';
          progressionManager.updateSettings({ attractMode: next });
        },
      },
      {
        label: 'AUTO-AIM ASSIST',
        value: s.autoAimFallback ? 'ON' : 'OFF',
        variant: 'primary',
        onToggle: () => {
          progressionManager.updateSettings({ autoAimFallback: !progressionManager.getSettings().autoAimFallback });
        },
      },
      {
        label: 'GHOST RACERS',
        value: s.showGhosts ? 'VISIBLE' : 'HIDDEN',
        variant: 'primary',
        onToggle: () => {
          progressionManager.updateSettings({ showGhosts: !progressionManager.getSettings().showGhosts });
        },
      },
      {
        label: 'SCREEN SHAKE',
        value: s.screenShake ? 'ON' : 'OFF',
        variant: 'primary',
        onToggle: () => {
          progressionManager.updateSettings({ screenShake: !progressionManager.getSettings().screenShake });
        },
      },
      {
        label: 'TUTORIAL HINT',
        value: s.tutorialSeen ? 'RESET HINT' : 'ACTIVE',
        variant: 'secondary',
        onToggle: () => {
          progressionManager.updateSettings({ tutorialSeen: false });
        },
      },
    ];

    const startY = cy - panelH / 2 + (useTwoCols ? 74 : 84);
    const rowStep = useTwoCols ? 52 : isCompact ? 42 : 52;

    rows.forEach((r, idx) => {
      const col = useTwoCols ? idx % 2 : 0;
      const row = useTwoCols ? Math.floor(idx / 2) : idx;
      const ry = startY + row * rowStep;
      const colLeft = useTwoCols ? cx - panelW / 2 + 24 + col * (panelW / 2 - 6) : cx - panelW / 2 + 24;
      const btnW = useTwoCols ? 114 : isCompact ? 124 : 172;
      const btnX = useTwoCols
        ? colLeft + panelW / 2 - 28 - btnW / 2
        : cx + panelW / 2 - btnW / 2 - 22;

      const lbl = this.add
        .text(colLeft, ry, r.label, {
          fontFamily: UI_FONT,
          fontSize: isCompact ? '12px' : '15px',
          fontStyle: 'bold',
          color: '#dce8ff',
        })
        .setOrigin(0, 0.5);

      const btn = createActionButton(
        this,
        btnX,
        ry,
        btnW,
        34,
        r.value,
        r.variant,
        () => {
          r.onToggle();
          this.buildLayout(this.scale.width, this.scale.height);
        },
        isCompact ? 11 : 13,
      );
      this.rootContainer.add([lbl, btn.container]);
    });

    const backBtn = createActionButton(
      this,
      cx,
      cy + panelH / 2 - 30,
      180,
      38,
      'SAVE & BACK',
      'secondary',
      () => {
        this.scene.start('MenuScene');
      },
      14,
    );
    this.rootContainer.add(backBtn.container);
  }
}
