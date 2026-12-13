import Phaser from 'phaser';
import { soundManager } from '../../audio/SoundManager.ts';
import { getDailyChallengeSpec, type DailyChallengeSpec } from '../../challenges/dailyChallenge.ts';
import { GAME_CONFIG, SCRAP_SPECS, TRAIL_STYLES } from '../../config/gameConfig.ts';
import { FixedTimestepRunner } from '../../core/fixedStep.ts';
import type { GameModeId, RunSummary, SimEvent } from '../../game/entities/types.ts';
import { ScrapstormSimulation } from '../../game/modes/ScrapstormSimulation.ts';
import { GhostRecorder, sampleGhostAtTick, type GhostRecording } from '../../ghosts/ghostRecorder.ts';
import { InputController } from '../../input/InputManager.ts';
import { platformAdapter } from '../../platform/crazygames/CrazyGamesAdapter.ts';
import { progressionManager } from '../../progression/storageManager.ts';
import { UI_FONT, createActionButton, createPanel, type StyledButton } from '../components/UiPrimitives.ts';

export interface GameSceneInitData {
  mode?: GameModeId;
  seed?: number;
  roundDurationSec?: number;
}

interface PooledParticle {
  sprite: Phaser.GameObjects.Image;
  active: boolean;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  startScale: number;
}

interface PooledRing {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: number;
  life: number;
  maxLife: number;
}

interface PooledFloatText {
  text: Phaser.GameObjects.Text;
  active: boolean;
  vy: number;
  life: number;
  maxLife: number;
}

export class GameScene extends Phaser.Scene {
  private initData: GameSceneInitData = {};
  private sim!: ScrapstormSimulation;
  private stepRunner!: FixedTimestepRunner;
  private inputCtrl!: InputController;
  private ghostRecorder!: GhostRecorder;
  private dailySpec?: DailyChallengeSpec;

  private pbGhost: GhostRecording | null = null;
  private lastGhost: GhostRecording | null = null;

  private worldContainer!: Phaser.GameObjects.Container;
  private hudContainer!: Phaser.GameObjects.Container;
  private hudCam!: Phaser.Cameras.Scene2D.Camera;

  private gateGfx!: Phaser.GameObjects.Graphics;
  private fieldGfx!: Phaser.GameObjects.Graphics;
  private ringGfx!: Phaser.GameObjects.Graphics;
  private playerSprite!: Phaser.GameObjects.Image;
  private pbGhostSprite!: Phaser.GameObjects.Image;
  private lastGhostSprite!: Phaser.GameObjects.Image;
  private pbGhostTag!: Phaser.GameObjects.Text;
  private lastGhostTag!: Phaser.GameObjects.Text;

  private scrapSprites = new Map<number, Phaser.GameObjects.Image>();
  private pylonSprites: Phaser.GameObjects.Image[] = [];
  private gateLabels: Phaser.GameObjects.Text[] = [];

  private particlePool: PooledParticle[] = [];
  private ringPool: PooledRing[] = [];
  private floatTextPool: PooledFloatText[] = [];

  // HUD elements
  private scoreText!: Phaser.GameObjects.Text;
  private pbDeltaText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private phaseBannerText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private comboBarBg!: Phaser.GameObjects.Graphics;
  private comboBarFill!: Phaser.GameObjects.Graphics;
  private capacityText!: Phaser.GameObjects.Text;
  private capacityPipsGfx!: Phaser.GameObjects.Graphics;
  private muteHudBtn!: StyledButton;
  private pauseHudBtn!: StyledButton;
  private tutorialBanner?: Phaser.GameObjects.Container;
  private pauseModal?: Phaser.GameObjects.Container;
  private endBanner?: Phaser.GameObjects.Text;

  // Mobile Touch Controls
  private mobileControlsContainer?: Phaser.GameObjects.Container;
  private joyBasePos = { x: 100, y: 500 };
  private joyRadius = 56;
  private joyThumb!: Phaser.GameObjects.Arc;
  private joyPointerId: number | null = null;
  private attractBtnBg!: Phaser.GameObjects.Arc;
  private repelBtnBg!: Phaser.GameObjects.Arc;

  private isPaused = false;
  private isFinishing = false;
  private gateVisualKey = '';
  private trailColor = 0x00f0ff;
  private trailEmitTimer = 0;
  private phaseBannerTimer = 0;
  private tutorialTimer = 14;
  private lastDisplayedScore = -1;
  private lastDisplayedSec = -1;
  private lastDisplayedCombo = -1;
  private lastComboColor = '';
  private lastCarriedCount = -1;
  private lastMaxCapacity = -1;
  private lastComboBarRatio = -1;
  private lastComboBarColor = -1;
  private lastComboBarX = -1;
  private lastComboBarY = -1;
  private lastCapacityPipsX = -1;
  private lastCapacityPipsY = -1;
  private hadActiveRings = false;

  // Performance telemetry (read-only QA inspection)
  private frameTimes: number[] = [];
  private frameTimesSum = 0;
  private qaPlayerObj = { x: 0, y: 0 };
  private qaSnapshotObj: Record<string, unknown> = {};

  private keyDownHandler!: (e: KeyboardEvent) => void;
  private keyUpHandler!: (e: KeyboardEvent) => void;
  private contextMenuHandler!: (e: MouseEvent) => void;
  private visibilityHandler!: () => void;

  constructor() {
    super('GameScene');
  }

  init(data: GameSceneInitData): void {
    this.initData = data ?? {};
  }

  create(): void {
    this.isPaused = false;
    this.isFinishing = false;
    this.gateVisualKey = '';
    this.lastDisplayedScore = -1;
    this.lastDisplayedSec = -1;
    this.lastDisplayedCombo = -1;
    this.lastComboColor = '';
    this.lastCarriedCount = -1;
    this.lastMaxCapacity = -1;
    this.lastComboBarRatio = -1;
    this.lastComboBarColor = -1;
    this.lastComboBarX = -1;
    this.lastComboBarY = -1;
    this.lastCapacityPipsX = -1;
    this.lastCapacityPipsY = -1;
    this.hadActiveRings = false;
    this.phaseBannerTimer = 2.6;
    this.tutorialTimer = 14;
    this.frameTimes = [];
    this.frameTimesSum = 0;
    this.scrapSprites.clear();
    this.pylonSprites = [];
    this.gateLabels = [];

    this.input.addPointer(2);

    const mode: GameModeId = this.initData.mode ?? 'standard';
    if (mode === 'daily') {
      this.dailySpec = getDailyChallengeSpec();
    } else {
      this.dailySpec = undefined;
    }

    const seed =
      this.initData.seed ??
      (this.dailySpec ? this.dailySpec.seed : (Date.now() ^ 0x9e3779b9) >>> 0);

    let durationOverride = this.initData.roundDurationSec;
    if (
      durationOverride === undefined &&
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ) {
      const qaDur = Number(new URLSearchParams(window.location.search).get('qaDuration'));
      if (Number.isFinite(qaDur) && qaDur >= 3 && qaDur <= 90) {
        durationOverride = qaDur;
      }
    }

    this.sim = new ScrapstormSimulation({
      mode,
      seed,
      dateKey: this.dailySpec?.dateKey,
      mutator: this.dailySpec?.mutator,
      roundDurationSec: durationOverride,
    });

    this.stepRunner = new FixedTimestepRunner();
    this.inputCtrl = new InputController();
    this.ghostRecorder = new GhostRecorder();

    const saveData = progressionManager.getData();
    this.pbGhost = saveData.pbGhost;
    this.lastGhost = saveData.lastGhost;

    const equippedTrail =
      TRAIL_STYLES.find((t) => t.id === saveData.equippedTrailId) ?? TRAIL_STYLES[0];
    this.trailColor = equippedTrail.color;

    // World & HUD camera split so screen shake never shakes HUD/controls
    this.worldContainer = this.add.container(0, 0);
    this.hudContainer = this.add.container(0, 0);

    this.cameras.main.ignore(this.hudContainer);
    this.hudCam = this.cameras.add(0, 0, this.scale.width, this.scale.height);
    this.hudCam.ignore(this.worldContainer);

    this.buildWorldLayer(saveData.equippedSkinId);
    this.initPools();
    this.buildHudLayer();
    this.layoutViewports(this.scale.width, this.scale.height);

    this.bindInputs();

    soundManager.unlock();
    soundManager.startAmbience();
    platformAdapter.gameplayStart();
    this.exposeQaSnapshot();

    this.scale.on('resize', this.handleResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);
  }

  private buildWorldLayer(skinId: string): void {
    const floor = this.add.image(0, 0, 'arena_floor').setOrigin(0, 0);
    this.gateGfx = this.add.graphics();
    this.fieldGfx = this.add.graphics();
    this.ringGfx = this.add.graphics();

    this.worldContainer.add([floor, this.gateGfx, this.fieldGfx, this.ringGfx]);

    // Gate multiplier labels
    for (const gate of this.sim.gates) {
      const lbl = this.add
        .text(gate.x, gate.y, '1X', {
          fontFamily: UI_FONT,
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#7dd3fc',
        })
        .setOrigin(0.5);
      this.gateLabels.push(lbl);
      this.worldContainer.add(lbl);
    }

    // Ghost sprites
    this.lastGhostSprite = this.add
      .image(this.sim.player.x, this.sim.player.y, `rig_${skinId}`)
      .setAlpha(0)
      .setTint(0x38bdf8);
    this.lastGhostTag = this.add
      .text(0, 0, 'PREV', { fontFamily: UI_FONT, fontSize: '10px', color: '#7dd3fc' })
      .setOrigin(0.5)
      .setAlpha(0);

    this.pbGhostSprite = this.add
      .image(this.sim.player.x, this.sim.player.y, `rig_${skinId}`)
      .setAlpha(0)
      .setTint(0xffd166);
    this.pbGhostTag = this.add
      .text(0, 0, 'PB', { fontFamily: UI_FONT, fontSize: '10px', fontStyle: 'bold', color: '#ffd166' })
      .setOrigin(0.5)
      .setAlpha(0);

    this.worldContainer.add([
      this.lastGhostSprite,
      this.lastGhostTag,
      this.pbGhostSprite,
      this.pbGhostTag,
    ]);

    // Hazard Pylons
    for (const pylon of this.sim.pylons) {
      const pSprite = this.add.image(pylon.x, pylon.y, 'hazard_pylon');
      this.pylonSprites.push(pSprite);
      this.worldContainer.add(pSprite);
    }

    // Player Mag-Rig
    this.playerSprite = this.add.image(this.sim.player.x, this.sim.player.y, `rig_${skinId}`);
    this.worldContainer.add(this.playerSprite);
  }

  private initPools(): void {
    this.particlePool = [];
    for (let i = 0; i < GAME_CONFIG.pools.maxParticles; i++) {
      const sprite = this.add.image(-200, -200, 'particle_spark').setVisible(false);
      this.worldContainer.add(sprite);
      this.particlePool.push({
        sprite,
        active: false,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        startScale: 1,
      });
    }

    this.ringPool = [];
    for (let i = 0; i < GAME_CONFIG.pools.maxRings; i++) {
      this.ringPool.push({
        active: false,
        x: 0,
        y: 0,
        radius: 0,
        maxRadius: 100,
        color: 0x00f0ff,
        life: 0,
        maxLife: 0.3,
      });
    }

    this.floatTextPool = [];
    for (let i = 0; i < GAME_CONFIG.pools.maxFloatingTexts; i++) {
      const text = this.add
        .text(-200, -200, '', {
          fontFamily: UI_FONT,
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#ffd166',
          stroke: '#040a16',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setVisible(false);
      this.worldContainer.add(text);
      this.floatTextPool.push({
        text,
        active: false,
        vy: -55,
        life: 0,
        maxLife: 0.75,
      });
    }
  }

  private buildHudLayer(): void {
    const w = this.scale.width;
    const h = this.scale.height;

    this.scoreText = this.add
      .text(20, 14, '0', {
        fontFamily: UI_FONT,
        fontSize: '32px',
        fontStyle: 'bold',
        color: '#eef6ff',
        stroke: '#040a16',
        strokeThickness: 4,
      })
      .setOrigin(0, 0);

    this.pbDeltaText = this.add
      .text(22, 50, `PB: ${progressionManager.getData().bestScore.toLocaleString()}`, {
        fontFamily: UI_FONT,
        fontSize: '12px',
        color: '#8aa0c2',
      })
      .setOrigin(0, 0);

    this.timerText = this.add
      .text(w * 0.5, 14, '01:30', {
        fontFamily: UI_FONT,
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#00f0ff',
        stroke: '#040a16',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0);

    const initialBanner =
      this.dailySpec ? `DAILY: ${this.dailySpec.mutator.title.toUpperCase()}` : 'COLLECT SCRAP  •  REPEL INTO GATES';
    this.phaseBannerText = this.add
      .text(w * 0.5, 52, initialBanner, {
        fontFamily: UI_FONT,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ff6b1a',
        backgroundColor: 'rgba(11,18,34,0.85)',
        padding: { x: 10, y: 3 },
      })
      .setOrigin(0.5, 0);

    this.comboText = this.add
      .text(w - 150, 14, '1x COMBO', {
        fontFamily: UI_FONT,
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#ffd166',
        stroke: '#040a16',
        strokeThickness: 3,
      })
      .setOrigin(1, 0);

    this.comboBarBg = this.add.graphics();
    this.comboBarFill = this.add.graphics();

    this.capacityText = this.add
      .text(w - 150, 52, 'CARGO 0/10', {
        fontFamily: UI_FONT,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#7dd3fc',
      })
      .setOrigin(1, 0);

    this.capacityPipsGfx = this.add.graphics();

    const isMuted = progressionManager.getSettings().muted;
    this.muteHudBtn = createActionButton(
      this,
      w - 104,
      30,
      54,
      32,
      isMuted ? 'MUTE' : 'SFX',
      isMuted ? 'danger' : 'secondary',
      () => {
        const next = !progressionManager.getSettings().muted;
        progressionManager.updateSettings({ muted: next });
        soundManager.setUserMuted(next);
        this.muteHudBtn.setLabel(next ? 'MUTE' : 'SFX');
      },
      12,
    );

    this.pauseHudBtn = createActionButton(
      this,
      w - 40,
      30,
      56,
      32,
      'II',
      'secondary',
      () => {
        this.togglePause();
      },
      14,
    );

    this.hudContainer.add([
      this.scoreText,
      this.pbDeltaText,
      this.timerText,
      this.phaseBannerText,
      this.comboText,
      this.comboBarBg,
      this.comboBarFill,
      this.capacityText,
      this.capacityPipsGfx,
      this.muteHudBtn.container,
      this.pauseHudBtn.container,
    ]);

    // First-time onboarding overlay (concise, non-blocking, responsive for touch/desktop)
    if (!progressionManager.getSettings().tutorialSeen) {
      const showTouch = this.sys.game.device.input.touch || w <= 860;
      const tutW = Math.min(620, w - 24);
      const tutH = w < 600 ? 54 : 46;
      const tut = createPanel(this, w * 0.5, h - 46, tutW, tutH, 0x00f0ff, 0.9);
      const tutMsg = showTouch
        ? 'JOYSTICK: Move  •  HOLD PULL: Orbit Scrap  •  TAP FIRE: Launch at Gates'
        : 'MOVE: WASD/Arrows  •  ATTRACT: Hold Space/LMB  •  LAUNCH AT GATES: Shift/RMB';
      const tutLabel = this.add
        .text(0, 0, tutMsg, {
          fontFamily: UI_FONT,
          fontSize: w < 600 ? '11px' : '13px',
          fontStyle: 'bold',
          color: '#eef6ff',
          align: 'center',
          wordWrap: { width: tutW - 24 },
        })
        .setOrigin(0.5);
      tut.add(tutLabel);
      tut.setSize(tutW, tutH).setInteractive({ useHandCursor: true });
      tut.on('pointerup', () => this.dismissTutorial());
      this.tutorialBanner = tut;
      this.hudContainer.add(tut);
    }

    this.buildMobileControls(w, h);
    this.buildPauseModal(w, h);
  }

  private buildMobileControls(w: number, h: number): void {
    const showTouch = this.sys.game.device.input.touch || w <= 860;
    this.mobileControlsContainer?.destroy();
    this.mobileControlsContainer = undefined;
    if (!showTouch) return;

    const c = this.add.container(0, 0);
    const isPortrait = h > w;
    const jx = isPortrait ? 84 : 104;
    const jy = h - (isPortrait ? 96 : 92);
    this.joyBasePos = { x: jx, y: jy };
    this.joyRadius = isPortrait ? 48 : 54;

    const joyRing = this.add.circle(jx, jy, this.joyRadius, 0x0b1324, 0.55);
    joyRing.setStrokeStyle(2.5, 0x00f0ff, 0.75);
    this.joyThumb = this.add.circle(jx, jy, 22, 0x00f0ff, 0.78);
    const joyHit = this.add.circle(jx, jy, this.joyRadius + 24, 0x000000, 0.001).setInteractive();

    joyHit.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
      this.joyPointerId = ptr.id;
      this.updateJoystick(ptr.x, ptr.y);
    });

    const btnR = isPortrait ? 38 : 42;
    const attractX = w - (isPortrait ? 132 : 160);
    const attractY = h - (isPortrait ? 86 : 86);
    const repelX = w - (isPortrait ? 54 : 66);
    const repelY = h - (isPortrait ? 116 : 114);

    this.attractBtnBg = this.add.circle(attractX, attractY, btnR, 0x082a3d, 0.78).setInteractive();
    this.attractBtnBg.setStrokeStyle(3, 0x00f0ff, 0.95);
    const attractLbl = this.add
      .text(attractX, attractY, 'PULL', {
        fontFamily: UI_FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#00f0ff',
      })
      .setOrigin(0.5);

    this.repelBtnBg = this.add.circle(repelX, repelY, btnR - 2, 0x3a1808, 0.82).setInteractive();
    this.repelBtnBg.setStrokeStyle(3, 0xff6b1a, 0.95);
    const repelLbl = this.add
      .text(repelX, repelY, 'FIRE', {
        fontFamily: UI_FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffb074',
      })
      .setOrigin(0.5);

    this.attractBtnBg.on('pointerdown', () => {
      soundManager.unlock();
      this.inputCtrl.touch.attract = true;
      this.attractBtnBg.setFillStyle(0x0f4d6e, 0.95);
    });
    this.attractBtnBg.on('pointerup', () => {
      this.inputCtrl.touch.attract = false;
      this.attractBtnBg.setFillStyle(0x082a3d, 0.78);
    });
    this.attractBtnBg.on('pointerout', () => {
      this.inputCtrl.touch.attract = false;
      this.attractBtnBg.setFillStyle(0x082a3d, 0.78);
    });

    this.repelBtnBg.on('pointerdown', () => {
      soundManager.unlock();
      this.inputCtrl.touch.repel = true;
      this.repelBtnBg.setFillStyle(0x692b0e, 0.95);
    });
    this.repelBtnBg.on('pointerup', () => {
      this.inputCtrl.touch.repel = false;
      this.repelBtnBg.setFillStyle(0x3a1808, 0.82);
    });
    this.repelBtnBg.on('pointerout', () => {
      this.inputCtrl.touch.repel = false;
      this.repelBtnBg.setFillStyle(0x3a1808, 0.82);
    });

    c.add([
      joyRing,
      this.joyThumb,
      joyHit,
      this.attractBtnBg,
      attractLbl,
      this.repelBtnBg,
      repelLbl,
    ]);
    this.mobileControlsContainer = c;
    this.hudContainer.add(c);
  }

  private updateJoystick(px: number, py: number): void {
    const dx = px - this.joyBasePos.x;
    const dy = py - this.joyBasePos.y;
    const dist = Math.hypot(dx, dy);
    const maxR = this.joyRadius;
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);

    const tx = this.joyBasePos.x + Math.cos(angle) * clamped;
    const ty = this.joyBasePos.y + Math.sin(angle) * clamped;
    this.joyThumb.setPosition(tx, ty);

    if (dist < 6) {
      this.inputCtrl.touch.moveX = 0;
      this.inputCtrl.touch.moveY = 0;
    } else {
      this.inputCtrl.touch.moveX = (Math.cos(angle) * clamped) / maxR;
      this.inputCtrl.touch.moveY = (Math.sin(angle) * clamped) / maxR;
    }
  }

  private buildPauseModal(w: number, h: number): void {
    this.pauseModal?.destroy();
    const modal = this.add.container(0, 0).setVisible(false);
    const dimmer = this.add.rectangle(w * 0.5, h * 0.5, w, h, 0x04070f, 0.72).setInteractive();
    const panel = createPanel(this, w * 0.5, h * 0.5, Math.min(360, w - 40), 310, 0x00f0ff, 0.96);

    const title = this.add
      .text(0, -110, 'SHIFT PAUSED', {
        fontFamily: UI_FONT,
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#00f0ff',
      })
      .setOrigin(0.5);

    const resumeBtn = createActionButton(this, 0, -42, 230, 44, 'RESUME (ESC)', 'primary', () => {
      this.setPaused(false);
    });

    const restartBtn = createActionButton(this, 0, 16, 230, 44, 'RESTART SHIFT (R)', 'accent', () => {
      this.scene.restart({ mode: this.sim.mode });
    });

    const menuBtn = createActionButton(this, 0, 74, 230, 44, 'ABORT TO MENU', 'secondary', () => {
      platformAdapter.gameplayStop();
      this.scene.start('MenuScene');
    });

    panel.add([title, resumeBtn.container, restartBtn.container, menuBtn.container]);
    modal.add([dimmer, panel]);
    this.pauseModal = modal;
    this.hudContainer.add(modal);
  }

  private layoutViewports(width: number, height: number): void {
    const worldW = GAME_CONFIG.world.width;
    const worldH = GAME_CONFIG.world.height;
    const isPortrait = height > width;
    const isNarrow = width < 600;
    const topHudMargin = isNarrow ? 94 : 58;
    const bottomReserve = isPortrait && (this.sys.game.device.input.touch || width <= 860) ? 196 : 12;

    const availW = Math.max(240, width - 12);
    const availH = Math.max(200, height - topHudMargin - bottomReserve);
    const zoom = Math.min(availW / worldW, availH / worldH);

    const cam = this.cameras.main;
    cam.setViewport(0, 0, width, height);
    cam.setZoom(zoom);
    // Offset center so the arena sits neatly below top HUD and above portrait controls
    const offsetY = (bottomReserve - topHudMargin) * 0.5 / zoom;
    cam.centerOn(worldW * 0.5, worldH * 0.5 + offsetY);

    if (this.hudCam) {
      this.hudCam.setViewport(0, 0, width, height);
    }

    // Reposition HUD anchors cleanly for wide desktop vs narrow portrait mobile
    const isCompact = width < 720;
    this.scoreText.setPosition(14, 10).setFontSize(isNarrow ? '22px' : isCompact ? '24px' : '32px');
    this.pbDeltaText.setPosition(16, isNarrow ? 34 : isCompact ? 40 : 48);

    this.muteHudBtn.container.setPosition(width - 96, 26);
    this.pauseHudBtn.container.setPosition(width - 36, 26);

    if (isNarrow) {
      this.timerText.setPosition(width * 0.43, 10).setFontSize('22px');
      this.comboText.setOrigin(0, 0).setPosition(14, 52).setFontSize('16px');
      this.capacityText.setOrigin(1, 0).setPosition(width - 14, 52);
      this.phaseBannerText.setPosition(width * 0.5, 86);
    } else {
      this.timerText.setPosition(width * 0.5, 12).setFontSize(isCompact ? '24px' : '30px');
      this.phaseBannerText.setPosition(width * 0.5, isCompact ? 42 : 48);
      this.comboText.setOrigin(1, 0).setPosition(width - 148, 12).setFontSize(isCompact ? '17px' : '22px');
      this.capacityText.setOrigin(1, 0).setPosition(width - 148, isCompact ? 42 : 46);
    }

    if (this.tutorialBanner) {
      this.tutorialBanner.setPosition(width * 0.5, height - (isPortrait ? 204 : 40));
    }

    this.buildMobileControls(width, height);
    this.buildPauseModal(width, height);
    if (this.pauseModal) this.pauseModal.setVisible(this.isPaused);
  }

  private handleResize(size: Phaser.Structs.Size): void {
    if (!this.scene.isActive()) return;
    this.layoutViewports(size.width, size.height);
  }

  private bindInputs(): void {
    this.keyDownHandler = (e: KeyboardEvent) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      soundManager.unlock();

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (!this.isFinishing) this.togglePause();
        return;
      }
      if (e.code === 'KeyR' && this.isPaused) {
        this.scene.restart({ mode: this.sim.mode });
        return;
      }
      this.inputCtrl.onKeyDown(e.code);
    };

    this.keyUpHandler = (e: KeyboardEvent) => {
      this.inputCtrl.onKeyUp(e.code);
    };

    this.contextMenuHandler = (e: MouseEvent) => {
      e.preventDefault();
    };

    this.visibilityHandler = () => {
      const hidden = document.hidden;
      soundManager.setPageHidden(hidden);
      if (hidden && !this.isPaused && !this.isFinishing) {
        this.setPaused(true);
      }
    };

    window.addEventListener('keydown', this.keyDownHandler, { passive: false });
    window.addEventListener('keyup', this.keyUpHandler);
    this.game.canvas.addEventListener('contextmenu', this.contextMenuHandler);
    document.addEventListener('visibilitychange', this.visibilityHandler);

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (this.joyPointerId === pointer.id && pointer.isDown) {
        this.updateJoystick(pointer.x, pointer.y);
        return;
      }
      const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      this.inputCtrl.onPointerMove(wp.x, wp.y);
    });

    this.input.on(
      'pointerdown',
      (pointer: Phaser.Input.Pointer, currentlyOver: Phaser.GameObjects.GameObject[]) => {
        soundManager.unlock();
        if (currentlyOver.length > 0 || this.isPaused || this.isFinishing) return;
        const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
        this.inputCtrl.onPointerMove(wp.x, wp.y);
        this.inputCtrl.onPointerButton(pointer.button, true);
      },
    );

    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (this.joyPointerId === pointer.id) {
        this.joyPointerId = null;
        this.inputCtrl.touch.moveX = 0;
        this.inputCtrl.touch.moveY = 0;
        this.joyThumb?.setPosition(this.joyBasePos.x, this.joyBasePos.y);
      }
      this.inputCtrl.onPointerButton(pointer.button, false);
    });
  }

  private togglePause(): void {
    this.setPaused(!this.isPaused);
  }

  private setPaused(paused: boolean): void {
    this.isPaused = paused;
    if (this.pauseModal) {
      this.pauseModal.setVisible(paused);
    }
    if (paused) {
      soundManager.setAttractLoop(false);
      platformAdapter.gameplayStop();
    } else {
      this.stepRunner.reset();
      platformAdapter.gameplayStart();
    }
  }

  private dismissTutorial(): void {
    if (!this.tutorialBanner) return;
    this.tutorialBanner.destroy();
    this.tutorialBanner = undefined;
    progressionManager.updateSettings({ tutorialSeen: true });
  }

  update(_time: number, delta: number): void {
    if (this.frameTimes.length < 3600) {
      this.frameTimes.push(delta);
      this.frameTimesSum += delta;
    }

    const dtSec = Math.min(delta * 0.001, GAME_CONFIG.simulation.maxFrameDt);

    if (!this.isPaused && !this.isFinishing) {
      const settings = progressionManager.getSettings();
      this.stepRunner.advance(dtSec, () => {
        const simInput = this.inputCtrl.sample(
          this.sim.player.x,
          this.sim.player.y,
          settings.attractMode,
          settings.autoAimFallback,
        );
        const events = this.sim.step(simInput);
        this.ghostRecorder.recordTick(this.sim.tick, this.sim.player);
        this.handleSimEvents(events);
      });
    }

    this.syncVisuals(dtSec);
    this.updatePools(dtSec);
    this.updateHud(dtSec);
    this.exposeQaSnapshot();
  }

  private handleSimEvents(events: readonly SimEvent[]): void {
    const allowShake = progressionManager.getSettings().screenShake;

    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      switch (ev.type) {
        case 'collect':
          soundManager.playCollect(ev.combo);
          this.spawnBurst(ev.x, ev.y, SCRAP_SPECS[ev.kind].accentColor, 6, 130);
          break;

        case 'repel':
          soundManager.playRepel(ev.launchedCount);
          this.spawnRing(ev.x, ev.y, GAME_CONFIG.magnet.repelShockwaveRadius, 0xff6b1a, 0.28);
          if (ev.launchedCount > 0) {
            this.spawnBurst(
              ev.x + Math.cos(ev.aimAngle) * 26,
              ev.y + Math.sin(ev.aimAngle) * 26,
              0xff6b1a,
              12,
              260,
            );
            if (allowShake) this.cameras.main.shake(90, 0.0045);
          }
          break;

        case 'score':
          soundManager.playScore(ev.salvoCount, ev.isHotGate);
          this.dismissTutorial();
          this.spawnRing(ev.x, ev.y, ev.isHotGate ? 105 : 75, ev.isHotGate ? 0xffd166 : 0x00f0ff, 0.34);
          this.spawnBurst(ev.x, ev.y, ev.isHotGate ? 0xffd166 : 0x00f0ff, 12, 220);
          this.spawnFloatingText(
            ev.x,
            ev.y - 12,
            ev.salvoCount >= 3 ? `+${ev.points} (${ev.salvoCount}x SALVO!)` : `+${ev.points}`,
            ev.isHotGate ? '#ffd166' : '#00f0ff',
          );
          if (allowShake && ev.salvoCount >= 3) {
            this.cameras.main.shake(120, 0.006);
          }
          break;

        case 'hazard_hit':
          soundManager.playHazardHit();
          this.spawnRing(ev.x, ev.y, 90, 0xff2a6d, 0.35);
          this.spawnBurst(ev.x, ev.y, 0xff2a6d, 16, 280);
          this.spawnFloatingText(ev.x, ev.y - 24, 'COMBO SHATTERED!', '#ff2a6d');
          if (allowShake) this.cameras.main.shake(190, 0.011);
          break;

        case 'emp_charge':
          soundManager.playEmpWarn();
          break;

        case 'emp_blast':
          this.spawnRing(ev.x, ev.y, ev.radius, 0xff2a6d, 0.42);
          if (allowShake) this.cameras.main.shake(100, 0.004);
          break;

        case 'arena_event':
          soundManager.playArenaEvent();
          this.phaseBannerText.setText(ev.label);
          this.phaseBannerTimer = 3.2;
          break;

        case 'round_complete':
          this.beginRoundComplete(ev.summary);
          break;
      }
    }
  }

  private beginRoundComplete(summary: RunSummary): void {
    if (this.isFinishing) return;
    this.isFinishing = true;
    soundManager.setAttractLoop(false);
    soundManager.stopAmbience();
    soundManager.playRoundEnd();
    platformAdapter.gameplayStop();

    const ghost = this.ghostRecorder.finalize(summary.score, summary.mode, summary.seed);
    const diff = progressionManager.recordRun(summary, ghost, this.dailySpec);

    if (diff.isNewPersonalBest || diff.newlyCompletedDailyObjectives.length > 0) {
      platformAdapter.happytime();
    }

    this.endBanner = this.add
      .text(this.scale.width * 0.5, this.scale.height * 0.45, 'SHIFT COMPLETE!', {
        fontFamily: UI_FONT,
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#ffd166',
        stroke: '#040a16',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    this.hudContainer.add(this.endBanner);

    this.time.delayedCall(1050, () => {
      if (this.scene.isActive()) {
        this.scene.start('ResultsScene', { summary, diff });
      }
    });
  }

  private syncVisuals(dt: number): void {
    const p = this.sim.player;
    this.playerSprite.setPosition(p.x, p.y);
    this.playerSprite.setRotation(p.aimAngle);
    this.playerSprite.setAlpha(
      p.invulnTimer > 0 && Math.floor(p.invulnTimer * 18) % 2 === 0 ? 0.45 : 1,
    );

    // Thruster wake particles when moving
    const speed = Math.hypot(p.vx, p.vy);
    this.trailEmitTimer -= dt;
    if (speed > 75 && this.trailEmitTimer <= 0 && !this.isPaused) {
      this.trailEmitTimer = 0.032;
      this.spawnSingleParticle(
        p.x - Math.cos(p.aimAngle) * 20,
        p.y - Math.sin(p.aimAngle) * 20,
        -p.vx * 0.15,
        -p.vy * 0.15,
        this.trailColor,
        0.24,
        0.85,
      );
    }

    soundManager.setAttractLoop(!this.isPaused && !this.isFinishing && p.polarity === 'attract');

    // Sync Ghosts
    const showGhosts = progressionManager.getSettings().showGhosts;
    const pbSample = showGhosts ? sampleGhostAtTick(this.pbGhost, this.sim.tick) : null;
    if (pbSample && this.sim.tick > 5) {
      this.pbGhostSprite.setPosition(pbSample.x, pbSample.y).setRotation(pbSample.aimAngle).setAlpha(0.32);
      this.pbGhostTag.setPosition(pbSample.x, pbSample.y - 32).setAlpha(0.75);
    } else {
      this.pbGhostSprite.setAlpha(0);
      this.pbGhostTag.setAlpha(0);
    }

    const lastSample =
      showGhosts && this.lastGhost && this.lastGhost !== this.pbGhost
        ? sampleGhostAtTick(this.lastGhost, this.sim.tick)
        : null;
    if (lastSample && this.sim.tick > 5) {
      this.lastGhostSprite.setPosition(lastSample.x, lastSample.y).setRotation(lastSample.aimAngle).setAlpha(0.24);
      this.lastGhostTag.setPosition(lastSample.x, lastSample.y - 32).setAlpha(0.6);
    } else {
      this.lastGhostSprite.setAlpha(0);
      this.lastGhostTag.setAlpha(0);
    }

    // Draw Scoring Gates only when Hot/Flash state changes
    let nextGateKey = '';
    for (let i = 0; i < this.sim.gates.length; i++) {
      const g = this.sim.gates[i];
      nextGateKey += `${g.isHot ? 1 : 0}:${g.flashTimer > 0 ? 1 : 0}|`;
    }
    if (nextGateKey !== this.gateVisualKey) {
      this.gateVisualKey = nextGateKey;
      this.gateGfx.clear();
      for (let i = 0; i < this.sim.gates.length; i++) {
        const g = this.sim.gates[i];
        const baseColor = g.isHot ? 0xff6b1a : 0x00f0ff;
        const flashBoost = g.flashTimer > 0 ? 1 : 0;
        const hw = g.side === 'top' || g.side === 'bottom' ? g.width * 0.5 : g.depth * 0.5;
        const hh = g.side === 'top' || g.side === 'bottom' ? g.depth * 0.5 : g.width * 0.5;

        this.gateGfx.fillStyle(baseColor, g.isHot ? 0.24 + flashBoost * 0.25 : 0.14 + flashBoost * 0.22);
        this.gateGfx.fillRoundedRect(g.x - hw, g.y - hh, hw * 2, hh * 2, 8);
        this.gateGfx.lineStyle(g.isHot ? 3.5 : 2.5, g.isHot ? 0xffd166 : 0x00f0ff, 0.95);
        this.gateGfx.strokeRoundedRect(g.x - hw, g.y - hh, hw * 2, hh * 2, 8);

        const lbl = this.gateLabels[i];
        if (lbl) {
          lbl.setText(g.isHot ? '2X HOT' : '1X');
          lbl.setColor(g.isHot ? '#ffd166' : '#7dd3fc');
        }
      }
    }

    // Draw Magnetic Field, Aim Cone, Storm Swirl, and EMP Telegraphs
    this.fieldGfx.clear();

    if (this.sim.phase === 'magnetic_storm') {
      const cx = GAME_CONFIG.world.width * 0.5;
      const cy = GAME_CONFIG.world.height * 0.5;
      const pulse = (this.sim.elapsedSec * 45) % 90;
      this.fieldGfx.lineStyle(2, 0xc084fc, 0.25);
      this.fieldGfx.strokeCircle(cx, cy, 120 + pulse);
      this.fieldGfx.strokeCircle(cx, cy, 240 - pulse * 0.5);
    }

    // Aim trajectory guide
    const aimLen = p.carriedIds.length > 0 ? 150 : 72;
    const aimColor = p.carriedIds.length > 0 ? 0xff6b1a : 0x00f0ff;
    this.fieldGfx.lineStyle(2, aimColor, p.carriedIds.length > 0 ? 0.65 : 0.3);
    this.fieldGfx.lineBetween(
      p.x + Math.cos(p.aimAngle) * 28,
      p.y + Math.sin(p.aimAngle) * 28,
      p.x + Math.cos(p.aimAngle) * aimLen,
      p.y + Math.sin(p.aimAngle) * aimLen,
    );

    if (p.polarity === 'attract') {
      const r = GAME_CONFIG.magnet.attractRadius;
      const pulseR = r * (0.4 + ((this.sim.elapsedSec * 1.4) % 0.6));
      this.fieldGfx.lineStyle(2, 0x00f0ff, 0.32);
      this.fieldGfx.strokeCircle(p.x, p.y, r);
      this.fieldGfx.lineStyle(1.5, 0x00f0ff, 0.22);
      this.fieldGfx.strokeCircle(p.x, p.y, pulseR);
      this.fieldGfx.fillStyle(0x00f0ff, 0.05);
      this.fieldGfx.fillCircle(p.x, p.y, r);

      // Draw crisp tether lines to pulled scrap
      this.fieldGfx.lineStyle(1.2, 0x00f0ff, 0.28);
      for (let i = 0; i < this.sim.scraps.length; i++) {
        const s = this.sim.scraps[i];
        if (!s.active || s.state !== 'free') continue;
        const d2 = (s.x - p.x) * (s.x - p.x) + (s.y - p.y) * (s.y - p.y);
        if (d2 <= r * r) {
          this.fieldGfx.lineBetween(p.x, p.y, s.x, s.y);
        }
      }
    }

    // Pylons + EMP Telegraphs
    for (let i = 0; i < this.sim.pylons.length; i++) {
      const py = this.sim.pylons[i];
      const sprite = this.pylonSprites[i];
      if (sprite) {
        sprite.setPosition(py.x, py.y);
        sprite.setRotation(this.sim.elapsedSec * 1.4 + i);
      }

      this.fieldGfx.lineStyle(1.5, 0xff2a6d, 0.35);
      this.fieldGfx.strokeCircle(py.x, py.y, py.dangerRadius);

      if (py.empChargeTimer > 0) {
        const progress = 1 - py.empChargeTimer / GAME_CONFIG.hazards.empChargeSec;
        const warnR = GAME_CONFIG.hazards.empRadius;
        this.fieldGfx.lineStyle(2.5, 0xff2a6d, 0.8);
        this.fieldGfx.strokeCircle(py.x, py.y, warnR);
        this.fieldGfx.fillStyle(0xff2a6d, 0.14 * progress);
        this.fieldGfx.fillCircle(py.x, py.y, warnR * progress);
      }
    }

    // Sync Scrap Sprites
    const activeIds = new Set<number>();
    for (let i = 0; i < this.sim.scraps.length; i++) {
      const s = this.sim.scraps[i];
      if (!s.active) continue;
      activeIds.add(s.id);

      let spr = this.scrapSprites.get(s.id);
      if (!spr) {
        spr = this.add.image(s.x, s.y, `scrap_${s.kind}`);
        this.worldContainer.add(spr);
        this.scrapSprites.set(s.id, spr);
      }

      spr.setVisible(true);
      spr.setPosition(s.x, s.y);
      spr.setScale(s.state === 'orbit' ? 0.88 : s.state === 'launched' ? 1.08 : 1.0);
      spr.setRotation(s.spawnAge * (s.state === 'orbit' ? 3.5 : 1.2));

      if (s.state === 'launched') {
        spr.setTint(0xffb074);
      } else {
        spr.clearTint();
      }
    }

    for (const [id, spr] of this.scrapSprites.entries()) {
      if (!activeIds.has(id)) {
        spr.destroy();
        this.scrapSprites.delete(id);
      }
    }
  }

  private updateHud(dt: number): void {
    if (this.sim.score !== this.lastDisplayedScore) {
      this.lastDisplayedScore = this.sim.score;
      this.scoreText.setText(this.sim.score.toLocaleString());
      const pb = progressionManager.getData().bestScore;
      if (this.sim.score > pb && pb > 0) {
        this.pbDeltaText.setText(`NEW BEST! (+${(this.sim.score - pb).toLocaleString()})`).setColor('#ffd166');
      }
    }

    const secCeil = Math.ceil(this.sim.remainingSec);
    if (secCeil !== this.lastDisplayedSec) {
      this.lastDisplayedSec = secCeil;
      const mins = Math.floor(secCeil / 60);
      const secs = secCeil % 60;
      this.timerText.setText(`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`);
      this.timerText.setColor(secCeil <= 15 ? '#ff2a6d' : secCeil <= 30 ? '#ff6b1a' : '#00f0ff');
    }

    if (this.phaseBannerTimer > 0) {
      this.phaseBannerTimer -= dt;
      this.phaseBannerText.setAlpha(Math.min(1, this.phaseBannerTimer * 1.5));
    } else {
      this.phaseBannerText.setAlpha(0);
    }

    if (this.tutorialBanner && !this.isPaused) {
      this.tutorialTimer -= dt;
      if (this.tutorialTimer <= 0) {
        this.dismissTutorial();
      }
    }

    if (this.sim.combo !== this.lastDisplayedCombo) {
      this.lastDisplayedCombo = this.sim.combo;
      this.comboText.setText(`${this.sim.combo}x COMBO`);
      const targetColor = this.sim.combo >= 8 ? '#ff6b1a' : this.sim.combo > 1 ? '#ffd166' : '#8aa0c2';
      if (targetColor !== this.lastComboColor) {
        this.lastComboColor = targetColor;
        this.comboText.setColor(targetColor);
      }
    }

    // Combo decay bar
    const barW = 112;
    const bx = this.comboText.originX === 0 ? this.comboText.x : this.comboText.x - barW;
    const by = this.comboText.y + (this.scale.width < 600 ? 22 : 28);
    const rawRatio = this.sim.combo > 1 ? Math.min(1, this.sim.comboTimer / GAME_CONFIG.scoring.comboWindowSec) : 0;
    // Quantize ratio to 1px visual steps on the 112px bar
    const ratio = Math.round(rawRatio * barW) / barW;
    const barColor = this.sim.combo >= 8 ? 0xff6b1a : 0xffd166;

    if (bx !== this.lastComboBarX || by !== this.lastComboBarY) {
      this.lastComboBarX = bx;
      this.lastComboBarY = by;
      this.comboBarBg.clear();
      this.comboBarBg.fillStyle(0x13203b, 0.9);
      this.comboBarBg.fillRoundedRect(bx, by, barW, 5, 2);
      this.lastComboBarRatio = -1; // force fill redraw on reposition
    }

    if (ratio !== this.lastComboBarRatio || barColor !== this.lastComboBarColor) {
      this.lastComboBarRatio = ratio;
      this.lastComboBarColor = barColor;
      this.comboBarFill.clear();
      if (ratio > 0) {
        this.comboBarFill.fillStyle(barColor, 1);
        this.comboBarFill.fillRoundedRect(bx, by, barW * ratio, 5, 2);
      }
    }

    // Cargo Capacity pips
    const carried = this.sim.player.carriedIds.length;
    const maxCap = this.sim.player.maxCapacity;
    const pipW = 8;
    const pipGap = 3;
    const totalW = maxCap * (pipW + pipGap) - pipGap;
    const startX = this.capacityText.x - totalW;
    const pipY = this.capacityText.y + 16;

    if (carried !== this.lastCarriedCount || maxCap !== this.lastMaxCapacity) {
      this.capacityText.setText(`CARGO ${carried}/${maxCap}`);
    }

    if (
      carried !== this.lastCarriedCount ||
      maxCap !== this.lastMaxCapacity ||
      startX !== this.lastCapacityPipsX ||
      pipY !== this.lastCapacityPipsY
    ) {
      this.lastCarriedCount = carried;
      this.lastMaxCapacity = maxCap;
      this.lastCapacityPipsX = startX;
      this.lastCapacityPipsY = pipY;

      this.capacityPipsGfx.clear();
      for (let i = 0; i < maxCap; i++) {
        const filled = i < carried;
        this.capacityPipsGfx.fillStyle(filled ? 0x00f0ff : 0x1a2a4a, filled ? 1 : 0.8);
        this.capacityPipsGfx.fillRect(startX + i * (pipW + pipGap), pipY, pipW, 6);
      }
    }
  }

  private spawnSingleParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    tint: number,
    life: number,
    scale: number,
  ): void {
    for (let i = 0; i < this.particlePool.length; i++) {
      const p = this.particlePool[i];
      if (!p.active) {
        p.active = true;
        p.vx = vx;
        p.vy = vy;
        p.life = life;
        p.maxLife = life;
        p.startScale = scale;
        p.sprite.setPosition(x, y).setTint(tint).setScale(scale).setAlpha(1).setVisible(true);
        return;
      }
    }
  }

  private spawnBurst(x: number, y: number, tint: number, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = speed * (0.45 + Math.random() * 0.65);
      this.spawnSingleParticle(x, y, Math.cos(a) * spd, Math.sin(a) * spd, tint, 0.34, 0.9);
    }
  }

  private spawnRing(x: number, y: number, maxRadius: number, color: number, life: number): void {
    for (let i = 0; i < this.ringPool.length; i++) {
      const r = this.ringPool[i];
      if (!r.active) {
        r.active = true;
        r.x = x;
        r.y = y;
        r.radius = 12;
        r.maxRadius = maxRadius;
        r.color = color;
        r.life = life;
        r.maxLife = life;
        return;
      }
    }
  }

  private spawnFloatingText(x: number, y: number, msg: string, color: string): void {
    for (let i = 0; i < this.floatTextPool.length; i++) {
      const ft = this.floatTextPool[i];
      if (!ft.active) {
        ft.active = true;
        ft.vy = -52;
        ft.life = 0.78;
        ft.maxLife = 0.78;
        ft.text.setText(msg).setColor(color).setPosition(x, y).setAlpha(1).setVisible(true);
        return;
      }
    }
  }

  private updatePools(dt: number): void {
    for (let i = 0; i < this.particlePool.length; i++) {
      const p = this.particlePool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.sprite.setVisible(false);
        continue;
      }
      const ratio = p.life / p.maxLife;
      p.sprite.x += p.vx * dt;
      p.sprite.y += p.vy * dt;
      p.sprite.setAlpha(ratio).setScale(p.startScale * ratio);
    }

    let hasActiveRings = false;
    for (let i = 0; i < this.ringPool.length; i++) {
      if (this.ringPool[i].active) {
        hasActiveRings = true;
        break;
      }
    }

    if (hasActiveRings || this.hadActiveRings) {
      this.ringGfx.clear();
      this.hadActiveRings = hasActiveRings;
      if (hasActiveRings) {
        for (let i = 0; i < this.ringPool.length; i++) {
          const r = this.ringPool[i];
          if (!r.active) continue;
          r.life -= dt;
          if (r.life <= 0) {
            r.active = false;
            continue;
          }
          const t = 1 - r.life / r.maxLife;
          const curR = 14 + (r.maxRadius - 14) * t;
          this.ringGfx.lineStyle(3 * (1 - t) + 1, r.color, (1 - t) * 0.85);
          this.ringGfx.strokeCircle(r.x, r.y, curR);
        }
      }
    }

    for (let i = 0; i < this.floatTextPool.length; i++) {
      const ft = this.floatTextPool[i];
      if (!ft.active) continue;
      ft.life -= dt;
      if (ft.life <= 0) {
        ft.active = false;
        ft.text.setVisible(false);
        continue;
      }
      ft.text.y += ft.vy * dt;
      ft.text.setAlpha(Math.min(1, (ft.life / ft.maxLife) * 1.4));
    }
  }

  private exposeQaSnapshot(): void {
    if (typeof window === 'undefined') return;
    const avgFrameMs =
      this.frameTimes.length > 0
        ? this.frameTimesSum / this.frameTimes.length
        : 16.67;
    const qa = this.qaSnapshotObj;
    qa.scene = 'GameScene';
    qa.mode = this.sim.mode;
    qa.tick = this.sim.tick;
    qa.score = this.sim.score;
    qa.combo = this.sim.combo;
    qa.carriedCount = this.sim.player.carriedIds.length;
    qa.scrapBanked = this.sim.scrapBanked;
    qa.remainingSec = Math.round(this.sim.remainingSec * 10) / 10;
    qa.isComplete = this.sim.isComplete;
    qa.isPaused = this.isPaused;
    this.qaPlayerObj.x = Math.round(this.sim.player.x);
    this.qaPlayerObj.y = Math.round(this.sim.player.y);
    qa.player = this.qaPlayerObj;
    qa.avgFps = Math.round((1000 / Math.max(avgFrameMs, 1)) * 10) / 10;
    (window as unknown as Record<string, unknown>).__MAGNET_SHIFT_QA__ = qa;
  }

  private cleanup(): void {
    soundManager.setAttractLoop(false);
    soundManager.stopAmbience();
    platformAdapter.gameplayStop();

    this.scale.off('resize', this.handleResize, this);
    window.removeEventListener('keydown', this.keyDownHandler);
    window.removeEventListener('keyup', this.keyUpHandler);
    this.game.canvas?.removeEventListener('contextmenu', this.contextMenuHandler);
    document.removeEventListener('visibilitychange', this.visibilityHandler);
  }
}
