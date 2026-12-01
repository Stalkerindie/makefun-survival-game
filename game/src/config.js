export const GAME_TITLE = 'Emberfall Vale';
export const GAME_SUBTITLE = 'Gather by day. Hold the fire by night.';

export const VIEW = Object.freeze({
  width: 1280,
  height: 720,
});

export const WORLD = Object.freeze({
  width: 2600,
  height: 1800,
  tile: 64,
  spawnX: 1300,
  spawnY: 900,
});

export const TIME = Object.freeze({
  dayLengthSeconds: 240,
  startClockMinutes: 9 * 60,
  nightStartHour: 19,
  dawnHour: 5,
});

export const BALANCE = Object.freeze({
  playerRadius: 20,
  playerSpeed: 238,
  maxHealth: 100,
  maxHunger: 100,
  hungerPerSecond: 0.52,
  starveDamagePerSecond: 1.7,
  fedRegenPerSecond: 0.55,
  gatherRange: 98,
  gatherCooldown: 0.32,
  woodPerGather: 2,
  berriesPerGather: 2,
  berryHunger: 24,
  cookedHunger: 38,
  cookedHealth: 9,
  attackRange: 104,
  attackArcRadians: 1.25,
  attackDamage: 36,
  attackCooldown: 0.34,
  buildRange: 190,
  campfireLightRadius: 185,
  threatRadius: 24,
  threatSpeed: 132,
  threatDamage: 9,
  threatAttackCooldown: 0.92,
  threatHealth: 86,
  fenceHealth: 120,
  campfireHealth: 160,
});

export const BUILDINGS = Object.freeze({
  campfire: Object.freeze({
    kind: 'campfire',
    label: 'Campfire',
    cost: 5,
    radius: 24,
    health: BALANCE.campfireHealth,
    description: 'Light holds gloomhounds back.',
  }),
  fence: Object.freeze({
    kind: 'fence',
    label: 'Bramble fence',
    cost: 2,
    radius: 18,
    health: BALANCE.fenceHealth,
    description: 'Blocks and slows threats.',
  }),
});

export const RESOURCE_LABELS = Object.freeze({
  wood: 'Pinewood',
  berries: 'Moonberries',
  cooked: 'Warm meal',
});
