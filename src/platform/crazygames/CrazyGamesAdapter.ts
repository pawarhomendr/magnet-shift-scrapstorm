import { GAME_CONFIG } from '../../config/gameConfig.ts';

export type PlatformEnvironment = 'local' | 'crazygames' | 'disabled' | 'standalone';

export interface CrazyGamesUserInfo {
  username: string;
  profilePictureUrl?: string;
}

export interface CrazyGamesSettings {
  muteAudio?: boolean;
  disableChat?: boolean;
}

interface CrazyGamesSDKv3 {
  environment?: 'local' | 'crazygames' | 'disabled';
  init: () => Promise<void>;
  game: {
    loadingStart?: () => void;
    loadingStop?: () => void;
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    happytime?: () => void;
    settings?: CrazyGamesSettings;
    addSettingsChangeListener?: (listener: (settings: CrazyGamesSettings) => void) => void;
    removeSettingsChangeListener?: (listener: (settings: CrazyGamesSettings) => void) => void;
  };
  data?: {
    getItem: (key: string) => string | null;
    setItem: (key: string, value: string) => void;
    removeItem: (key: string) => void;
    clear: () => void;
  };
  user?: {
    isUserAccountAvailable: () => Promise<boolean>;
    getUser: () => Promise<CrazyGamesUserInfo | null>;
  };
  ad?: {
    hasAdblock: () => Promise<boolean>;
    requestAd: (
      type: 'midgame' | 'rewarded',
      callbacks: {
        adStarted?: () => void;
        adFinished?: () => void;
        adError?: (err: unknown) => void;
      },
    ) => void;
  };
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: CrazyGamesSDKv3;
    };
  }
}

/**
 * Platform adapter wrapping CrazyGames HTML5 SDK v3.
 * Operates safely when SDK is unavailable (localhost, offline, adblock, or unit tests).
 */
export class CrazyGamesAdapter {
  private sdk: CrazyGamesSDKv3 | null = null;
  private initialized = false;
  private gameplayActive = false;
  private platformMuteAudio = false;
  private environment: PlatformEnvironment = 'standalone';
  private user: CrazyGamesUserInfo | null = null;
  private muteListeners = new Set<(muted: boolean) => void>();
  private settingsListenerRef: ((settings: CrazyGamesSettings) => void) | null = null;

  async init(): Promise<void> {
    if (this.initialized) return;

    // Respect ?muteAudio=true query param for local CrazyGames QA simulation
    try {
      if (typeof window !== 'undefined' && window.location?.search) {
        const params = new URLSearchParams(window.location.search);
        if (params.get('muteAudio') === 'true') {
          this.platformMuteAudio = true;
        }
      }
    } catch {
      // ignore URL parsing errors
    }

    const candidate = typeof window !== 'undefined' ? window.CrazyGames?.SDK : undefined;
    if (!candidate || typeof candidate.init !== 'function') {
      this.sdk = null;
      this.environment = 'standalone';
      this.initialized = true;
      return;
    }

    try {
      await Promise.race([
        candidate.init(),
        new Promise<void>((_, reject) =>
          setTimeout(() => reject(new Error('CrazyGames SDK init timeout')), GAME_CONFIG.platform.sdkInitTimeoutMs),
        ),
      ]);
      this.sdk = candidate;
      this.environment = candidate.environment ?? 'local';

      if (candidate.game?.settings?.muteAudio) {
        this.platformMuteAudio = true;
      }

      if (candidate.game?.addSettingsChangeListener) {
        this.settingsListenerRef = (settings) => {
          const nextMuted = Boolean(settings?.muteAudio);
          if (nextMuted !== this.platformMuteAudio) {
            this.platformMuteAudio = nextMuted;
            this.notifyMuteListeners();
          }
        };
        candidate.game.addSettingsChangeListener(this.settingsListenerRef);
      }

      // Optional non-blocking user lookup
      if (candidate.user?.isUserAccountAvailable && candidate.user?.getUser) {
        try {
          const avail = await candidate.user.isUserAccountAvailable();
          if (avail) {
            this.user = await candidate.user.getUser();
          }
        } catch {
          this.user = null;
        }
      }
    } catch {
      // Never block gameplay if SDK fails to initialize or is disabled/adblocked
      this.sdk = null;
      this.environment = 'standalone';
    } finally {
      this.initialized = true;
    }
  }

  isSdkAvailable(): boolean {
    return this.sdk !== null && this.environment !== 'disabled';
  }

  getEnvironment(): PlatformEnvironment {
    return this.environment;
  }

  getUser(): CrazyGamesUserInfo | null {
    return this.user;
  }

  isPlatformMuted(): boolean {
    return this.platformMuteAudio;
  }

  onPlatformMuteChange(listener: (muted: boolean) => void): () => void {
    this.muteListeners.add(listener);
    return () => {
      this.muteListeners.delete(listener);
    };
  }

  private notifyMuteListeners(): void {
    for (const cb of this.muteListeners) {
      cb(this.platformMuteAudio);
    }
  }

  loadingStart(): void {
    try {
      this.sdk?.game?.loadingStart?.();
    } catch {
      // non-fatal
    }
  }

  loadingStop(): void {
    try {
      this.sdk?.game?.loadingStop?.();
    } catch {
      // non-fatal
    }
  }

  gameplayStart(): void {
    if (this.gameplayActive) return;
    this.gameplayActive = true;
    try {
      this.sdk?.game?.gameplayStart?.();
    } catch {
      // non-fatal
    }
  }

  gameplayStop(): void {
    if (!this.gameplayActive) return;
    this.gameplayActive = false;
    try {
      this.sdk?.game?.gameplayStop?.();
    } catch {
      // non-fatal
    }
  }

  happytime(): void {
    try {
      this.sdk?.game?.happytime?.();
    } catch {
      // non-fatal
    }
  }

  /**
   * Reads from CrazyGames Data module when active, falling back cleanly to localStorage.
   */
  readData(key: string): string | null {
    try {
      if (this.sdk?.data?.getItem) {
        const val = this.sdk.data.getItem(key);
        if (val !== null && val !== undefined) return val;
      }
    } catch {
      // fallback below
    }
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
    } catch {
      // ignore storage restrictions
    }
    return null;
  }

  writeData(key: string, value: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
      }
    } catch {
      // ignore localStorage quota errors
    }
    try {
      if (this.sdk?.data?.setItem) {
        this.sdk.data.setItem(key, value);
      }
    } catch {
      // ignore dataModuleDisabled in Basic Launch / local tests
    }
  }

  /**
   * Basic Launch enforces zero ads. Prepared for Full Launch when enabled in config.
   */
  async requestMidgameAdIfEnabled(onPause: () => void, onResume: () => void): Promise<void> {
    if (!GAME_CONFIG.platform.crazyGamesAdsEnabled || !this.sdk?.ad?.requestAd) {
      return;
    }
    await new Promise<void>((resolve) => {
      try {
        this.sdk!.ad!.requestAd('midgame', {
          adStarted: () => onPause(),
          adFinished: () => {
            onResume();
            resolve();
          },
          adError: () => {
            onResume();
            resolve();
          },
        });
      } catch {
        onResume();
        resolve();
      }
    });
  }

  dispose(): void {
    if (this.sdk?.game?.removeSettingsChangeListener && this.settingsListenerRef) {
      try {
        this.sdk.game.removeSettingsChangeListener(this.settingsListenerRef);
      } catch {
        // ignore
      }
    }
    this.muteListeners.clear();
  }
}

export const platformAdapter = new CrazyGamesAdapter();
