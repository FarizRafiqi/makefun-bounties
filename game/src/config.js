// Turkey Escape Game configuration, physics, stage themes, and Thanksgiving palette.
// Logical 1280x720 playfield scaled dynamically to any browser viewport.

export const FIELD = { width: 1280, height: 720, groundY: 636 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

export const LIVES = 3;
export const ESCAPE_GOAL_DISTANCE = 2500;
export const CLOSE_DODGE_MARGIN = 26;
export const POOL_SIZE = 80;

/** Unified item kinds */
export const KIND_CLEAVER = 0;
export const KIND_FORK = 1;
export const KIND_OVEN = 2;
export const KIND_CORN = 3;
export const KIND_PUMPKIN = 4;
export const KIND_COVER = 5;

/** Unified simulation event bitflags */
export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_PUMPKIN = 4;
export const EVENT_OVER = 8;
export const EVENT_COMBO = 16;
export const EVENT_DODGE = 32;
export const EVENT_WIN = 64;
export const EVENT_JUMP = 128;
export const EVENT_DOUBLE_JUMP = 256;
export const EVENT_FLUTTER_FLAP = 512;
export const EVENT_LAND = 1024;
export const EVENT_DUCK = 2048;
export const EVENT_SPOTTED = 4096;
export const EVENT_OVEN_HIT = 8192;
export const EVENT_HIDDEN = 16384;

/** Player movement, jump, double jump, flutter glide, and duck tuning */
export const PHYSICS = {
  gravity: 1950,
  fallGravityMult: 1.25,
  jumpCutMult: 0.48,
  jumpVelocity: -690,
  doubleJumpVelocity: -590,
  flutterMaxFall: 140,
  flutterGravity: 420,
  flutterMaxTime: 1.35,
  coyoteTime: 0.10,
  jumpBuffer: 0.12,
  maxAirJumps: 1,
  duckHeight: 28,
  standHeight: 54,
  baseWidth: 72,
  minX: 165,
  maxX: 1150,
  moveSpeed: 490,
  airControlMult: 0.92,
  duckSpeedMult: 0.65,
  invulnerable: 1.5,
  stumbleSlowTime: 0.75,
};

/** Farmer pursuer AI tuning */
export const FARMER_CFG = {
  width: 66,
  height: 114,
  startGap: 68,
  maxGap: 92,
  baseCloseRate: 0.85,
  surgeCloseRate: 6.2,
  surgeDuration: 2.6,
  hitGapPenalty: 22,
  outrunRecoverRate: 3.4,
  searchCycle: 5.5,
  searchDuration: 2.2,
  alertBuildRate: 0.72,
  alertDecayRate: 0.65,
  minRenderX: 22,
  maxRenderX: 145,
};

/** Falling Cleaver obstacle */
export const CLEAVER = {
  minWidth: 42,
  maxWidth: 64,
  height: 50,
  speed: 350,
  speedPerStage: 45,
  speedJitter: 75,
  telegraph: 0.35,
  dodgePoints: 15,
};

/** Farmer's Fork obstacle (thrown horizontally or wobbling from above) */
export const FORK = {
  width: 58,
  height: 24,
  fallWidth: 32,
  fallHeight: 48,
  thrownSpeed: 430,
  thrownSpeedPerStage: 42,
  fallSpeed: 240,
  fallSpeedPerStage: 28,
  wobbleSpeed: 4.6,
  wobbleAmp: 42,
  dodgePoints: 18,
};

/** Roasting Oven obstacle (sliding on floor or dropping with telegraph) */
export const OVEN = {
  width: 92,
  height: 56,
  slideSpeed: 345,
  slideSpeedPerStage: 34,
  dropSpeed: 520,
  dropTelegraph: 0.55,
  dodgePoints: 25,
};

/** Interactive Haybale / Barrel Cover */
export const COVER = {
  width: 78,
  height: 46,
  stealthPoints: 10,
};

/** Golden Corn collectible */
export const CORN = {
  size: 28,
  points: 25,
  interval: 2.1,
  intervalJitter: 0.8,
};

/** Rare Golden Pumpkin Feather Shield */
export const PUMPKIN = {
  size: 34,
  interval: 9.5,
  points: 100,
  shieldDuration: 5.0,
};

/** Multiplier combo tuning */
export const COMBO = {
  timeout: 3.2,
  maxMultiplier: 8,
};

/** Four progressive biomes from Farmyard to Kitchen */
export const STAGES = [
  {
    minDist: 0,
    name: 'Stage 1: Autumn Farmyard',
    skyTop: '#2e1209',
    skyBottom: '#b45309',
    hillFar: '#5a230b',
    hillNear: '#421907',
    ground: '#451a03',
    groundTrim: '#92400e',
    accent: '#fbbf24',
    scrollSpeed: 330,
    waveInterval: 1.25,
  },
  {
    minDist: 600,
    name: 'Stage 2: Harvest Orchard',
    skyTop: '#290f0a',
    skyBottom: '#c2410c',
    hillFar: '#4c1d0b',
    hillNear: '#3b1508',
    ground: '#3f1905',
    groundTrim: '#b45309',
    accent: '#f97316',
    scrollSpeed: 380,
    waveInterval: 1.05,
  },
  {
    minDist: 1300,
    name: 'Stage 3: Pantry Threshold',
    skyTop: '#1f1014',
    skyBottom: '#7c2d12',
    hillFar: '#3b1c1a',
    hillNear: '#2b1414',
    ground: '#331c15',
    groundTrim: '#78350f',
    accent: '#f59e0b',
    scrollSpeed: 425,
    waveInterval: 0.90,
  },
  {
    minDist: 1950,
    name: 'Stage 4: Grand Kitchen',
    skyTop: '#180909',
    skyBottom: '#991b1b',
    hillFar: '#311212',
    hillNear: '#240d0d',
    ground: '#291512',
    groundTrim: '#b91c1c',
    accent: '#fde047',
    scrollSpeed: 470,
    waveInterval: 0.78,
  },
];

/** Cohesive Thanksgiving Palette */
export const PALETTE = {
  backdrop: '#180d08',
  outline: '#1a0c04',
  leaves: ['#dc2626', '#ea580c', '#f59e0b', '#b45309', '#facc15'],
  turkeyBody: '#78350f',
  turkeyWing: '#92400e',
  turkeyTail: ['#b91c1c', '#c2410c', '#d97706', '#f59e0b', '#fbbf24'],
  turkeyHead: '#0284c7',
  turkeyWattle: '#dc2626',
  turkeyBeak: '#facc15',
  turkeyFeet: '#ea580c',
  farmerOveralls: '#1d4ed8',
  farmerShirt: '#b91c1c',
  farmerSkin: '#fdba74',
  farmerHat: '#eab308',
  farmerHatBand: '#78350f',
  searchCone: 'rgba(253, 224, 71, 0.20)',
  searchConeSurge: 'rgba(239, 68, 68, 0.28)',
  knifeSteel: '#e2e8f0',
  knifeGleam: '#ffffff',
  knifeHandle: '#713f12',
  forkSteel: '#cbd5e1',
  ovenIron: '#334155',
  ovenGlow: '#f97316',
  haybale: '#eab308',
  haybaleBand: '#92400e',
  cornKernels: '#facc15',
  cornHusk: '#16a34a',
  pumpkinBody: '#ea580c',
  pumpkinStem: '#15803d',
  shieldGlow: 'rgba(250, 204, 21, 0.38)',
  panel: 'rgba(34, 18, 10, 0.92)',
  panelBorder: '#d97706',
  text: '#fef3c7',
  accent: '#f59e0b',
  muted: '#fdba74',
  danger: '#ef4444',
  safe: '#22c55e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const BEST_KEY = 'turkey-escape.best';
