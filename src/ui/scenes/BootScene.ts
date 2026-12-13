import Phaser from 'phaser';
import { generateAllTextures } from '../../assets/ProceduralTextures.ts';
import { soundManager } from '../../audio/SoundManager.ts';
import { platformAdapter } from '../../platform/crazygames/CrazyGamesAdapter.ts';
import { progressionManager } from '../../progression/storageManager.ts';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  async create(): Promise<void> {
    const progressEl = document.getElementById('splash-progress');
    if (progressEl) progressEl.style.width = '45%';

    await platformAdapter.init();
    platformAdapter.loadingStart();

    if (progressEl) progressEl.style.width = '75%';
    generateAllTextures(this);

    const settings = progressionManager.getSettings();
    soundManager.setUserMuted(settings.muted);
    soundManager.setVolume(settings.volume);

    if (progressEl) progressEl.style.width = '100%';
    platformAdapter.loadingStop();

    const splash = document.getElementById('boot-splash');
    if (splash) {
      splash.classList.add('hidden');
      window.setTimeout(() => {
        splash.style.display = 'none';
      }, 280);
    }

    this.scene.start('MenuScene');
  }
}
