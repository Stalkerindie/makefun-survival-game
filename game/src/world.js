import { WORLD } from './config.js';
import { createSeededRandom, randomInt, randomRange } from './random.js';

let nextEntityId = 1;

function entity(kind, x, y, radius, extra = {}) {
  return {
    id: nextEntityId++,
    kind,
    x,
    y,
    radius,
    amount: 0,
    maxAmount: 0,
    respawnTimer: 0,
    variant: 0,
    sway: 0,
    ...extra,
  };
}

function isClearOfSpawn(x, y, distance) {
  const dx = x - WORLD.spawnX;
  const dy = y - WORLD.spawnY;
  return dx * dx + dy * dy > distance * distance;
}

function scatter(random, count, make, minSpawnDistance) {
  const items = [];
  let guard = 0;
  while (items.length < count && guard < count * 40) {
    guard += 1;
    const x = randomRange(random, 90, WORLD.width - 90);
    const y = randomRange(random, 90, WORLD.height - 90);
    if (!isClearOfSpawn(x, y, minSpawnDistance)) continue;
    if (items.some((item) => Math.hypot(item.x - x, item.y - y) < 74)) continue;
    items.push(make(x, y));
  }
  return items;
}

export function createWorld(seed = 20261201) {
  nextEntityId = 1;
  const random = createSeededRandom(seed);

  const trees = [
    entity('tree', WORLD.spawnX - 170, WORLD.spawnY - 120, 30, { amount: 3, maxAmount: 3, variant: 1 }),
    entity('tree', WORLD.spawnX + 210, WORLD.spawnY - 150, 31, { amount: 3, maxAmount: 3, variant: 2 }),
    entity('tree', WORLD.spawnX - 250, WORLD.spawnY + 145, 29, { amount: 3, maxAmount: 3, variant: 0 }),
    entity('tree', WORLD.spawnX + 290, WORLD.spawnY + 170, 32, { amount: 3, maxAmount: 3, variant: 1 }),
    ...scatter(random, 74, (x, y) => entity('tree', x, y, randomRange(random, 27, 36), {
      amount: 3,
      maxAmount: 3,
      variant: randomInt(random, 0, 2),
      sway: randomRange(random, 0, Math.PI * 2),
    }), 210),
  ];

  const bushes = [
    entity('bush', WORLD.spawnX - 95, WORLD.spawnY + 105, 24, { amount: 3, maxAmount: 3, variant: 1 }),
    entity('bush', WORLD.spawnX + 150, WORLD.spawnY + 95, 24, { amount: 3, maxAmount: 3, variant: 0 }),
    ...scatter(random, 42, (x, y) => entity('bush', x, y, randomRange(random, 21, 27), {
      amount: 3,
      maxAmount: 3,
      variant: randomInt(random, 0, 2),
      sway: randomRange(random, 0, Math.PI * 2),
    }), 170),
  ];

  const rocks = scatter(random, 34, (x, y) => entity('rock', x, y, randomRange(random, 18, 30), {
    variant: randomInt(random, 0, 2),
    sway: randomRange(random, 0, Math.PI * 2),
  }), 150);

  const grass = [];
  for (let i = 0; i < 520; i += 1) {
    grass.push({
      x: randomRange(random, 20, WORLD.width - 20),
      y: randomRange(random, 20, WORLD.height - 20),
      size: randomRange(random, 8, 22),
      variant: randomInt(random, 0, 3),
      sway: randomRange(random, 0, Math.PI * 2),
    });
  }

  const flowers = [];
  for (let i = 0; i < 120; i += 1) {
    flowers.push({
      x: randomRange(random, 30, WORLD.width - 30),
      y: randomRange(random, 30, WORLD.height - 30),
      variant: randomInt(random, 0, 2),
      sway: randomRange(random, 0, Math.PI * 2),
    });
  }

  const ponds = [
    { x: 520, y: 430, rx: 190, ry: 105 },
    { x: 2070, y: 1280, rx: 230, ry: 120 },
    { x: 1780, y: 360, rx: 150, ry: 82 },
  ];

  return {
    width: WORLD.width,
    height: WORLD.height,
    trees,
    bushes,
    rocks,
    grass,
    flowers,
    ponds,
  };
}

export function allResources(world) {
  return [...world.trees, ...world.bushes];
}

export function solidEntities(world) {
  return [...world.trees, ...world.rocks];
}
