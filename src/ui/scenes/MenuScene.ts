import Phaser from 'phaser';
import { soundManager } from '../../audio/SoundManager.ts';
import { getDailyChallengeSpec } from '../../challenges/dailyChallenge.ts';
import { platformAdapter } from '../../platform/crazygames/CrazyGamesAdapter.ts';
import { progressionManager } from '../../progression/storageManager.ts';
import { UI_FONT, createActionButton, createPanel } from '../components/UiPrimitives.ts';

interface AmbientSpark {
  sprite: Phaser.GameObjects.Image;
  angle: number;
  radius: number;
  speed: number;
}

export class MenuScene extends Phaser.Scene {
  private rootContainer!: Phaser.GameObjects.Container;
  private bgParticles: AmbientSpark[] = [];
  private rigPreview?: Phaser.GameObjects.Image;
  private ringGfx?: Phaser.GameObjects.Graphics;
  private pulseTime = 0;

  constructor() {
    super('MenuScene');
  }

  create(): void {
    platformAdapter.gameplayStop();
    soundManager.stopAmbience();

    this.bgParticles = [];
    this.ringGfx = this.add.graphics();
    for (let i = 0; i < 24; i++) {
      const sprite = this.add
        .image(0, 0, 'particle_spark')
        .setTint(i % 3 === 0 ? 0xff6b1a : 0x00f0ff)
        .setAlpha(0.35 + (i % 4) * 0.12)
        .setScale(0.5 + (i % 3) * 0.28);
      this.bgParticles.push({
        sprite,
        angle: (i / 24) * Math.PI * 2,
        radius: 110 + (i % 6) * 58,
        speed: (0.28 + (i % 5) * 0.08) * (i % 2 === 0 ? 1 : -1),
      });
    }

    this.rootContainer = this.add.container(0, 0);
    this.buildLayout(this.scale.width, this.scale.height);

    this.scale.on('resize', this.handleResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.handleResize, this);
    });
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    if (!this.scene.isActive()) return;
    this.buildLayout(gameSize.width, gameSize.height);
  }

  private buildLayout(width: number, height: number): void {
    this.rootContainer.removeAll(true);
    const isCompact = width < 760 || height < 520;
    const isPortrait = height > width;
    const cx = width * 0.5;

    const data = progressionManager.getData();
    const daily = getDailyChallengeSpec();
    const cgUser = platformAdapter.getUser();

    // Top bar: Pilot status & Mute toggle
    const pilotLabel = cgUser ? `PILOT: ${cgUser.username.toUpperCase()}` : 'LOCAL PILOT';
    const pilotText = this.add
      .text(20, 18, pilotLabel, {
        fontFamily: UI_FONT,
        fontSize: isCompact ? '12px' : '14px',
        fontStyle: 'bold',
        color: '#8aa0c2',
      })
      .setOrigin(0, 0);
    this.rootContainer.add(pilotText);

    const muteBtn = createActionButton(
      this,
      width - 68,
      28,
      108,
      34,
      data.settings.muted ? 'AUDIO: OFF' : 'AUDIO: ON',
      data.settings.muted ? 'danger' : 'secondary',
      () => {
        const nextMuted = !progressionManager.getSettings().muted;
        progressionManager.updateSettings({ muted: nextMuted });
        soundManager.setUserMuted(nextMuted);
        muteBtn.setLabel(nextMuted ? 'AUDIO: OFF' : 'AUDIO: ON');
        this.buildLayout(this.scale.width, this.scale.height);
      },
      13,
    );
    this.rootContainer.add(muteBtn.container);

    // Hero Title
    const titleY = isPortrait ? 86 : isCompact ? 56 : 92;
    const title = this.add
      .text(cx, titleY, 'MAGNET SHIFT', {
        fontFamily: UI_FONT,
        fontSize: isPortrait ? '36px' : isCompact ? '38px' : '56px',
        fontStyle: 'bold',
        color: '#00f0ff',
        stroke: '#041222',
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    const subtitle = this.add
      .text(cx, titleY + (isCompact ? 34 : 46), 'SCRAPSTORM', {
        fontFamily: UI_FONT,
        fontSize: isPortrait ? '20px' : isCompact ? '20px' : '26px',
        fontStyle: 'bold',
        color: '#ff6b1a',
        letterSpacing: 8,
      })
      .setOrigin(0.5);

    const tagline = this.add
      .text(cx, titleY + (isCompact ? 58 : 76), 'ATTRACT. COLLECT. COMBO. REPEL. DOMINATE.', {
        fontFamily: UI_FONT,
        fontSize: isPortrait ? '11px' : '13px',
        color: '#9db4d8',
        letterSpacing: 2,
      })
      .setOrigin(0.5);

    this.rootContainer.add([title, subtitle, tagline]);

    // Rig Showcase Preview
    const rigKey = `rig_${data.equippedSkinId}`;
    this.rigPreview = this.add
      .image(isPortrait ? cx : width * 0.25, isPortrait ? titleY + 112 : height * 0.56, rigKey)
      .setScale(isCompact ? 1.2 : 1.55);
    this.rootContainer.add(this.rigPreview);

    // Action Buttons Column
    const btnX = isPortrait ? cx : width * 0.53;
    const startY = isPortrait ? titleY + 195 : isCompact ? 168 : height * 0.41;
    const btnW = Math.min(310, width - 48);
    const btnH = isCompact ? 42 : 52;
    const gap = isCompact ? 50 : 62;

    const playBtn = createActionButton(
      this,
      btnX,
      startY,
      btnW,
      btnH + 4,
      'PLAY SCRAPSTORM (90s)',
      'primary',
      () => {
        soundManager.unlock();
        this.scene.start('GameScene', { mode: 'standard' });
      },
      isCompact ? 17 : 20,
    );

    const dailyBtn = createActionButton(
      this,
      btnX,
      startY + gap,
      btnW,
      btnH,
      `DAILY ANOMALY: ${daily.mutator.title.toUpperCase()}`,
      'accent',
      () => {
        this.scene.start('DailyScene');
      },
      isCompact ? 13 : 15,
    );

    const halfW = (btnW - 12) / 2;
    const hangarBtn = createActionButton(
      this,
      btnX - halfW / 2 - 6,
      startY + gap * 2,
      halfW,
      btnH - 4,
      'HANGAR',
      'secondary',
      () => {
        this.scene.start('CollectionScene');
      },
      isCompact ? 14 : 16,
    );

    const settingsBtn = createActionButton(
      this,
      btnX + halfW / 2 + 6,
      startY + gap * 2,
      halfW,
      btnH - 4,
      'SETTINGS',
      'secondary',
      () => {
        this.scene.start('SettingsScene');
      },
      isCompact ? 14 : 16,
    );

    this.rootContainer.add([
      playBtn.container,
      dailyBtn.container,
      hangarBtn.container,
      settingsBtn.container,
    ]);

    // Telemetry & Controls Card
    const cardW = isPortrait ? Math.min(340, width - 32) : Math.min(310, width * 0.28);
    const cardH = isPortrait ? 146 : isCompact ? 164 : 210;
    const cardX = isPortrait ? cx : width * 0.82;
    const cardY = isPortrait ? Math.min(height - 92, startY + gap * 2 + 125) : height * 0.56;

    const panel = createPanel(this, cardX, cardY, cardW, cardH, 0x264170, 0.9);
    const weeklyPct = Math.min(100, Math.round((data.weeklyScore / daily.weeklyTargetScore) * 100));
    const statsLines = [
      `PERSONAL BEST:  ${data.bestScore.toLocaleString()}`,
      `WEEKLY GOAL:    ${weeklyPct}% (${data.weeklyScore.toLocaleString()})`,
      `BEST COMBO:     ${data.bestCombo}x   |   RUNS: ${data.totalRuns}`,
      `GHOST RACER:    ${data.pbGhost ? 'READY' : 'SET A SCORE'}`,
    ].join('\n');

    const statsText = this.add
      .text(0, -cardH * 0.18, statsLines, {
        fontFamily: UI_FONT,
        fontSize: isCompact ? '11px' : '13px',
        color: '#dce8ff',
        lineSpacing: 6,
        align: 'left',
      })
      .setOrigin(0.5);

    const controlsText = this.add
      .text(
        0,
        cardH * 0.27,
        'WASD / ARROWS: Move   |   MOUSE: Aim\nSPACE / LMB: Attract   |   SHIFT / RMB: Repel',
        {
          fontFamily: UI_FONT,
          fontSize: isCompact ? '10px' : '11px',
          color: '#00f0ff',
          align: 'center',
          lineSpacing: 4,
        },
      )
      .setOrigin(0.5);

    panel.add([statsText, controlsText]);
    this.rootContainer.add(panel);
  }

  update(_time: number, delta: number): void {
    this.pulseTime += delta * 0.001;
    const cx = this.scale.width * 0.5;
    const cy = this.scale.height * 0.55;

    for (let i = 0; i < this.bgParticles.length; i++) {
      const p = this.bgParticles[i];
      p.angle += p.speed * (delta * 0.001);
      p.sprite.setPosition(cx + Math.cos(p.angle) * p.radius, cy + Math.sin(p.angle) * (p.radius * 0.62));
    }

    if (this.ringGfx && this.rigPreview) {
      this.ringGfx.clear();
      const rx = this.rigPreview.x;
      const ry = this.rigPreview.y;
      const r1 = 44 + Math.sin(this.pulseTime * 2.4) * 5;
      const r2 = 66 + Math.cos(this.pulseTime * 1.8) * 6;
      this.ringGfx.lineStyle(2, 0x00f0ff, 0.28);
      this.ringGfx.strokeCircle(rx, ry, r1);
      this.ringGfx.lineStyle(1.5, 0xff6b1a, 0.22);
      this.ringGfx.strokeCircle(rx, ry, r2);
      this.rigPreview.setRotation(Math.sin(this.pulseTime * 0.9) * 0.35);
    }
  }
}
