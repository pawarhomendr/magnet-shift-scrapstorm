export type ScrapKind = 'bolt' | 'coil' | 'plate' | 'plasma';

export interface ScrapSpec {
  kind: ScrapKind;
  label: string;
  mass: number;
  radius: number;
  baseValue: number;
  comboGain: number;
  color: number;
  accentColor: number;
  unlockTimeSec: number;
  spawnWeight: number;
}

export interface CosmeticSkin {
  id: string;
  name: string;
  description: string;
  primaryColor: number;
  secondaryColor: number;
  coreColor: number;
  unlockRequirementText: string;
  checkUnlock: (stats: UnlockStatsView) => boolean;
}

export interface TrailStyle {
  id: string;
  name: string;
  description: string;
  color: number;
  secondaryColor: number;
  unlockRequirementText: string;
  checkUnlock: (stats: UnlockStatsView) => boolean;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  checkUnlock: (stats: UnlockStatsView) => boolean;
}

export interface UnlockStatsView {
  bestScore: number;
  totalScore: number;
  totalRuns: number;
  totalScrapBanked: number;
  bestCombo: number;
  bestSalvoSize: number;
  dailyCompletedCount: number;
  lastRunScore: number;
  lastRunZeroHazardHits: boolean;
}

export interface DailyMutator {
  id: string;
  title: string;
  description: string;
  attractForceMult: number;
  repelSpeedMult: number;
  capacityBonus: number;
  scrapSpawnRateMult: number;
  hotGateCount: number;
  plasmaWeightMult: number;
  heavyWeightMult: number;
  hazardCountDelta: number;
}

export const GAME_CONFIG = {
  // Logical world coordinate space (fits cleanly inside 16:9 / adaptive viewports)
  world: {
    width: 1280,
    height: 760,
    wallPadding: 54,
    cornerChamfer: 92,
  },

  // Fixed-step deterministic simulation
  simulation: {
    fixedHz: 60,
    fixedDt: 1 / 60,
    maxFrameDt: 0.05,
    roundDurationSec: 90,
  },

  // Player Mag-Rig physics
  player: {
    radius: 22,
    accel: 1850,
    maxSpeed: 390,
    dampingPerTick: 0.90,
    wallBounce: 0.45,
    maxCapacity: 10,
    hitInvulnSec: 1.35,
    hitScatterRatio: 0.4,
    hitKnockbackSpeed: 340,
  },

  // Magnetic Attract & Repel physics
  magnet: {
    attractRadius: 245,
    attractStrength: 3300,
    attractFalloffScale: 96,
    attractSwirlStrength: 220,
    collectRadius: 56,
    orbitBaseRadius: 42,
    orbitAngularSpeed: 3.1,
    orbitSpring: 16,
    repelLaunchSpeed: 760,
    repelSpreadRad: 0.19,
    repelShockwaveRadius: 215,
    repelShockwaveForce: 490,
    repelCooldownSec: 0.16,
    launchedHomingRadius: 125,
    launchedHomingStrength: 1450,
  },

  // Free & launched scrap physics
  scrap: {
    maxActive: 48,
    initialSpawnCount: 16,
    baseSpawnIntervalSec: 1.05,
    minSpawnIntervalSec: 0.42,
    freeDampingPerTick: 0.986,
    launchedDampingPerTick: 0.994,
    maxFreeSpeed: 470,
    maxLaunchedSpeed: 880,
    wallRestitution: 0.68,
    launchedLifeSec: 3.4,
    clusterSpeed: 55,
  },

  // Scoring Gates
  gates: {
    mouthWidth: 168,
    captureDepth: 46,
    funnelPullRadius: 118,
    funnelPullForce: 920,
    standardMultiplier: 1.0,
    hotGateMultiplier: 2.0,
    hotGateIntervalSec: 15,
    hotGateStartSec: 20,
  },

  // Combo & Scoring
  scoring: {
    maxCombo: 12,
    overdriveMaxCombo: 15,
    comboWindowSec: 4.2,
    bankGraceBonusSec: 2.8,
    salvoMinCount: 3,
    salvoBonusPerExtra: 0.15,
    finaleScoreMultiplier: 1.5,
  },

  // Hazards
  hazards: {
    pylonRadius: 22,
    pylonDangerRadius: 34,
    empChargeSec: 1.6,
    empRadius: 140,
    empCooldownSec: 11.5,
    empStartSec: 58,
    stormStartSec: 40,
    stormEndSec: 58,
    stormSwirlForce: 135,
    finaleStartSec: 75,
  },

  // Performance caps
  pools: {
    maxParticles: 180,
    maxRings: 18,
    maxFloatingTexts: 28,
    ghostSampleIntervalTicks: 3, // 20 Hz ghost recording
  },

  // Platform settings
  platform: {
    crazyGamesAdsEnabled: false, // Basic Launch mode: no ads
    sdkInitTimeoutMs: 1800,
    storageKey: 'magnet_shift_scrapstorm_save_v1',
  },
} as const;

export const SCRAP_SPECS: Record<ScrapKind, ScrapSpec> = {
  bolt: {
    kind: 'bolt',
    label: 'Ferro Bolt',
    mass: 1.0,
    radius: 12,
    baseValue: 15,
    comboGain: 1,
    color: 0x7dd3fc,
    accentColor: 0x00f0ff,
    unlockTimeSec: 0,
    spawnWeight: 52,
  },
  coil: {
    kind: 'coil',
    label: 'Copper Coil',
    mass: 1.45,
    radius: 14,
    baseValue: 35,
    comboGain: 1,
    color: 0xf59e0b,
    accentColor: 0xff8c42,
    unlockTimeSec: 0,
    spawnWeight: 32,
  },
  plate: {
    kind: 'plate',
    label: 'Titan Plate',
    mass: 2.4,
    radius: 17,
    baseValue: 75,
    comboGain: 1,
    color: 0x94a3b8,
    accentColor: 0xe2e8f0,
    unlockTimeSec: 15,
    spawnWeight: 18,
  },
  plasma: {
    kind: 'plasma',
    label: 'Plasma Core',
    mass: 1.1,
    radius: 14,
    baseValue: 150,
    comboGain: 2,
    color: 0xffd166,
    accentColor: 0x00f0ff,
    unlockTimeSec: 25,
    spawnWeight: 9,
  },
};

export const COSMETIC_SKINS: CosmeticSkin[] = [
  {
    id: 'mk1_salvager',
    name: 'MK-I Salvager',
    description: 'Standard-issue industrial magnetic crawler.',
    primaryColor: 0x00f0ff,
    secondaryColor: 0xff6b1a,
    coreColor: 0xeef6ff,
    unlockRequirementText: 'Default Chassis',
    checkUnlock: () => true,
  },
  {
    id: 'cobalt_vanguard',
    name: 'Cobalt Vanguard',
    description: 'High-contrast deep arc armor plated in sector blue.',
    primaryColor: 0x38bdf8,
    secondaryColor: 0xfbbf24,
    coreColor: 0xffffff,
    unlockRequirementText: 'Score 2,500+ in a single run',
    checkUnlock: (s) => s.bestScore >= 2500,
  },
  {
    id: 'solar_forge',
    name: 'Solar Forge',
    description: 'Smelter-grade thermal hull forged in Reactor Bay 4.',
    primaryColor: 0xff6b1a,
    secondaryColor: 0xffd166,
    coreColor: 0xfff3c4,
    unlockRequirementText: 'Bank 100 total scrap pieces',
    checkUnlock: (s) => s.totalScrapBanked >= 100,
  },
  {
    id: 'volt_striker',
    name: 'Volt Striker',
    description: 'Capacitor-tuned chassis built for chain combos.',
    primaryColor: 0x22d3ee,
    secondaryColor: 0xa855f7,
    coreColor: 0xf0abfc,
    unlockRequirementText: 'Reach an 8x Combo Multiplier',
    checkUnlock: (s) => s.bestCombo >= 8,
  },
  {
    id: 'phantom_ghost',
    name: 'Sector Phantom',
    description: 'Stealth alloy rig cleared for daily anomalies.',
    primaryColor: 0x34d399,
    secondaryColor: 0x00f0ff,
    coreColor: 0xd1fae5,
    unlockRequirementText: 'Complete a Daily Anomaly run',
    checkUnlock: (s) => s.dailyCompletedCount >= 1,
  },
  {
    id: 'apex_singularity',
    name: 'Apex Singularity',
    description: 'Elite championship core with dual-polarity gold trim.',
    primaryColor: 0xffd166,
    secondaryColor: 0x00f0ff,
    coreColor: 0xffffff,
    unlockRequirementText: 'Score 8,000+ in a single run',
    checkUnlock: (s) => s.bestScore >= 8000,
  },
];

export const TRAIL_STYLES: TrailStyle[] = [
  {
    id: 'ion_cyan',
    name: 'Ion Wake',
    description: 'Crisp cyan thruster exhaust.',
    color: 0x00f0ff,
    secondaryColor: 0x0ea5e9,
    unlockRequirementText: 'Default Trail',
    checkUnlock: () => true,
  },
  {
    id: 'flare_orange',
    name: 'Forge Flare',
    description: 'Blazing amber spark stream.',
    color: 0xff6b1a,
    secondaryColor: 0xffd166,
    unlockRequirementText: 'Bank a 4+ Scrap Salvo',
    checkUnlock: (s) => s.bestSalvoSize >= 4,
  },
  {
    id: 'plasma_violet',
    name: 'Flux Violet',
    description: 'High-voltage magenta-cyan ionization trail.',
    color: 0xc084fc,
    secondaryColor: 0x00f0ff,
    unlockRequirementText: 'Play 3 total runs',
    checkUnlock: (s) => s.totalRuns >= 3,
  },
  {
    id: 'nova_gold',
    name: 'Nova Gold',
    description: 'Precision champion golden wake.',
    color: 0xffd166,
    secondaryColor: 0xff6b1a,
    unlockRequirementText: 'Score 5,000+ in a single run',
    checkUnlock: (s) => s.bestScore >= 5000,
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_bank',
    title: 'Magnetic Ignition',
    description: 'Complete your first 90-second Scrapstorm shift.',
    checkUnlock: (s) => s.totalRuns >= 1,
  },
  {
    id: 'salvo_5',
    title: 'Heavy Payload',
    description: 'Bank 5 or more scraps in a single Repel salvo.',
    checkUnlock: (s) => s.bestSalvoSize >= 5,
  },
  {
    id: 'combo_8',
    title: 'Chain Reactor',
    description: 'Reach an 8x Combo Multiplier.',
    checkUnlock: (s) => s.bestCombo >= 8,
  },
  {
    id: 'combo_max',
    title: 'Overdrive Master',
    description: 'Reach a 12x+ Combo Multiplier.',
    checkUnlock: (s) => s.bestCombo >= 12,
  },
  {
    id: 'score_5k',
    title: 'Sector Ace',
    description: 'Score 5,000+ points in one round.',
    checkUnlock: (s) => s.bestScore >= 5000,
  },
  {
    id: 'score_10k',
    title: 'Scrapstorm Legend',
    description: 'Score 10,000+ points in one round.',
    checkUnlock: (s) => s.bestScore >= 10000,
  },
  {
    id: 'scrap_250',
    title: 'Industrial Cleaner',
    description: 'Bank 250 total pieces of scrap across all shifts.',
    checkUnlock: (s) => s.totalScrapBanked >= 250,
  },
  {
    id: 'clean_shift',
    title: 'Untouchable',
    description: 'Finish a round with 2,000+ points and zero hazard hits.',
    checkUnlock: (s) => s.lastRunZeroHazardHits && s.lastRunScore >= 2000,
  },
  {
    id: 'daily_1',
    title: 'Anomaly Diver',
    description: 'Complete a Daily Anomaly shift.',
    checkUnlock: (s) => s.dailyCompletedCount >= 1,
  },
  {
    id: 'veteran_10',
    title: 'Shift Veteran',
    description: 'Complete 10 total Scrapstorm shifts.',
    checkUnlock: (s) => s.totalRuns >= 10,
  },
];

export const DAILY_MUTATORS: DailyMutator[] = [
  {
    id: 'overcharged_magnets',
    title: 'Overcharged Coils',
    description: '+30% Attract Force, +2 Cargo Capacity, faster launch speed.',
    attractForceMult: 1.3,
    repelSpeedMult: 1.12,
    capacityBonus: 2,
    scrapSpawnRateMult: 1.15,
    hotGateCount: 1,
    plasmaWeightMult: 1.2,
    heavyWeightMult: 1.0,
    hazardCountDelta: 0,
  },
  {
    id: 'twin_hot_gates',
    title: 'Twin Overdrive Gates',
    description: 'Two 2x Hot Gates active simultaneously; +1 Arc Pylon.',
    attractForceMult: 1.05,
    repelSpeedMult: 1.05,
    capacityBonus: 0,
    scrapSpawnRateMult: 1.2,
    hotGateCount: 2,
    plasmaWeightMult: 1.1,
    heavyWeightMult: 1.0,
    hazardCountDelta: 1,
  },
  {
    id: 'heavy_foundry',
    title: 'Heavy Foundry',
    description: 'More high-value Titan Plates & stronger magnetic pull.',
    attractForceMult: 1.22,
    repelSpeedMult: 1.0,
    capacityBonus: 1,
    scrapSpawnRateMult: 1.1,
    hotGateCount: 1,
    plasmaWeightMult: 1.0,
    heavyWeightMult: 2.2,
    hazardCountDelta: 0,
  },
  {
    id: 'plasma_surge',
    title: 'Plasma Surge',
    description: '2.5x Plasma Core rate & frantic scrap drops.',
    attractForceMult: 1.1,
    repelSpeedMult: 1.1,
    capacityBonus: 1,
    scrapSpawnRateMult: 1.3,
    hotGateCount: 1,
    plasmaWeightMult: 2.5,
    heavyWeightMult: 0.85,
    hazardCountDelta: 1,
  },
];

export function computeRankGrade(score: number): 'S' | 'A' | 'B' | 'C' {
  if (score >= 7500) return 'S';
  if (score >= 4500) return 'A';
  if (score >= 2200) return 'B';
  return 'C';
}
