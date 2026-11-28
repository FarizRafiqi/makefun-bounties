// Thanksgiving Turkey Escape Game configuration and palette.
// Logical 1280x720 playfield scaled dynamically to any browser viewport.

export const FIELD = { width: 1280, height: 720, groundY: 660 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

export const PLAYER = {
  width: 76,
  height: 48,
  speed: 580,
  invulnerable: 1.6,
};

export const LIVES = 3;

/** Carving Knife obstacle */
export const KNIFE = {
  minWidth: 36,
  maxWidth: 80,
  height: 40,
  speed: 250,
  speedPerLevel: 26,
  speedJitter: 70,
  interval: 0.65,
  intervalScale: 0.90,
  minInterval: 0.18,
  dodgePoints: 5,
};

/** Carving Fork obstacle: wobbles horizontally as it falls */
export const FORK = {
  width: 32,
  height: 44,
  speed: 210,
  speedPerLevel: 24,
  wobbleSpeed: 4.5,
  wobbleAmp: 35,
  dodgePoints: 10,
};

/** Roasting Oven / Pan: heavy, wide obstacle */
export const OVEN = {
  width: 96,
  height: 52,
  speed: 180,
  speedPerLevel: 20,
  dodgePoints: 20,
};

/** Golden Corn Cob powerup/collectible */
export const CORN = {
  size: 26,
  speed: 200,
  speedPerLevel: 15,
  interval: 1.3,
  intervalJitter: 0.7,
  points: 25,
};

/** Rare Thanksgiving Pumpkin powerup: grants temporary feather shield */
export const PUMPKIN = {
  size: 32,
  speed: 160,
  interval: 7.0,
  points: 100,
  shieldDuration: 4.5,
};

/** Close-call dodge threshold and victory distance */
export const ESCAPE_GOAL_DISTANCE = 2500;
export const CLOSE_DODGE_MARGIN = 22;

/** Combo system tuning */
export const COMBO = {
  timeout: 2.8,
  maxMultiplier: 5,
};

/** Seconds of play per stage/level */
export const LEVEL = { seconds: 12, max: 12 };

/** How many falling things can exist at once */
export const POOL_SIZE = 72;

/** Vibrant Thanksgiving Autumn Palette */
export const PALETTE = {
  backdrop: '#180d08',
  skyTop: '#3c1809',
  skyBottom: '#9a3412',
  ground: '#451a03',
  groundTrim: '#78350f',
  grass: '#ca8a04',
  leaves: ['#dc2626', '#ea580c', '#f59e0b', '#b45309'],
  turkeyBody: '#78350f',
  turkeyWing: '#92400e',
  turkeyTail: ['#b91c1c', '#c2410c', '#d97706', '#f59e0b', '#fbbf24'],
  turkeyHead: '#0284c7',
  turkeyWattle: '#dc2626',
  turkeyBeak: '#facc15',
  turkeyFeet: '#ea580c',
  knifeSteel: '#e2e8f0',
  knifeGleam: '#ffffff',
  knifeHandle: '#713f12',
  forkSteel: '#cbd5e1',
  ovenIron: '#334155',
  ovenGlow: '#f97316',
  cornKernels: '#facc15',
  cornHusk: '#16a34a',
  pumpkinBody: '#ea580c',
  pumpkinStem: '#15803d',
  shieldGlow: 'rgba(250, 204, 21, 0.45)',
  panel: '#27170e',
  panelBorder: '#d97706',
  text: '#fef3c7',
  accent: '#f59e0b',
  muted: '#fdba74',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export const BEST_KEY = 'turkey-escape.best';
