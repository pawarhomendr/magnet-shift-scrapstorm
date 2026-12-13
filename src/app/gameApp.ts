import Phaser from 'phaser';
import { BootScene } from '../ui/scenes/BootScene.ts';
import { CollectionScene } from '../ui/scenes/CollectionScene.ts';
import { DailyScene } from '../ui/scenes/DailyScene.ts';
import { GameScene } from '../ui/scenes/GameScene.ts';
import { MenuScene } from '../ui/scenes/MenuScene.ts';
import { ResultsScene } from '../ui/scenes/ResultsScene.ts';
import { SettingsScene } from '../ui/scenes/SettingsScene.ts';

export function createGameApp(parentId = 'game-root'): Phaser.Game {
  // Prevent accidental wheel scrolling inside game iframe
  window.addEventListener(
    'wheel',
    (ev) => {
      ev.preventDefault();
    },
    { passive: false },
  );

  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: parentId,
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: '#060a14',
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    render: {
      antialias: true,
      pixelArt: false,
      roundPixels: false,
    },
    audio: {
      noAudio: true, // Audio handled by our Web Audio SoundManager for CrazyGames mute & visibility sync
    },
    scene: [
      BootScene,
      MenuScene,
      GameScene,
      ResultsScene,
      DailyScene,
      CollectionScene,
      SettingsScene,
    ],
  };

  const game = new Phaser.Game(config);

  // Read-only active scene tracker for automated QA inspection
  let lastTrackedScene = '';
  game.events.on(Phaser.Core.Events.STEP, () => {
    // Only inspect scene manager if active scene changed or QA snapshot not yet initialized
    const w = window as unknown as Record<string, Record<string, unknown>>;
    const currentQaScene = w.__MAGNET_SHIFT_QA__?.scene;
    if (!currentQaScene || currentQaScene !== lastTrackedScene) {
      const active = game.scene.getScenes(true);
      if (active.length > 0) {
        const key = active[0].scene.key;
        lastTrackedScene = key;
        if (!w.__MAGNET_SHIFT_QA__ || w.__MAGNET_SHIFT_QA__.scene !== key) {
          w.__MAGNET_SHIFT_QA__ = { ...(w.__MAGNET_SHIFT_QA__ ?? {}), scene: key };
        }
      }
    }
  });

  return game;
}
