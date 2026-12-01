import { BALANCE, BUILDINGS, TIME, VIEW, WORLD } from './config.js';
import { createSeededRandom, randomRange } from './random.js';
import { allResources, createWorld, solidEntities } from './world.js';

const TAU = Math.PI * 2;

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function angleTo(from, to) {
  return Math.atan2(to.y - from.y, to.x - from.x);
}

export function angleDifference(a, b) {
  let diff = (a - b) % TAU;
  if (diff > Math.PI) diff -= TAU;
  if (diff < -Math.PI) diff += TAU;
  return diff;
}

export function createGameState(seed = 20261201) {
  const random = createSeededRandom(seed ^ 0x51ab);
  const state = {
    seed,
    random,
    world: createWorld(seed),
    timeSeconds: 0,
    day: 1,
    clockMinutes: TIME.startClockMinutes,
    player: {
      x: WORLD.spawnX,
      y: WORLD.spawnY,
      vx: 0,
      vy: 0,
      radius: BALANCE.playerRadius,
      facing: -0.35,
      health: BALANCE.maxHealth,
      hunger: 82,
      attackTimer: 0,
      attackCooldown: 0,
      gatherTimer: 0,
      gatherCooldown: 0,
      hurtTimer: 0,
      stepTimer: 0,
    },
    inventory: {
      wood: 0,
      berries: 0,
      cooked: 0,
    },
    buildings: [],
    threats: [],
    particles: [],
    floaters: [],
    camera: { x: 0, y: 0 },
    buildMode: false,
    selectedBuild: 'campfire',
    buildRotation: 0,
    buildGhost: { x: WORLD.spawnX + 80, y: WORLD.spawnY, valid: false, reason: '' },
    message: 'Gather pinewood and moonberries before dark.',
    messageTimer: 5,
    objective: 'Survive the night',
    weather: { kind: 'clear', timer: 38 },
    threatSpawnTimer: 4,
    wasNight: false,
    gameOver: false,
    shotMode: false,
    events: [],
    stats: {
      woodGathered: 0,
      berriesGathered: 0,
      mealsCooked: 0,
      buildingsBuilt: 0,
      threatsDefeated: 0,
      nightsSurvived: 0,
    },
  };
  updateCamera(state);
  updateBuildGhost(state, { x: state.player.x + 90, y: state.player.y });
  return state;
}

export function resetGameState(state) {
  const fresh = createGameState(state.seed);
  Object.assign(state, fresh);
  return state;
}

export function hourOfDay(state) {
  return (state.clockMinutes / 60) % 24;
}

export function isNight(state) {
  const hour = hourOfDay(state);
  return hour >= TIME.nightStartHour || hour < TIME.dawnHour;
}

export function daylightAmount(state) {
  const hour = hourOfDay(state);
  if (hour >= 7 && hour < 17) return 1;
  if (hour >= 17 && hour < 19) return 1 - (hour - 17) / 2 * 0.72;
  if (hour >= 19 && hour < 20) return 0.28 - (hour - 19) * 0.18;
  if (hour >= 5 && hour < 7) return 0.12 + (hour - 5) / 2 * 0.88;
  return 0.08;
}

export function phaseLabel(state) {
  const hour = hourOfDay(state);
  if (hour >= 5 && hour < 7) return 'Dawn';
  if (hour >= 7 && hour < 17) return 'Day';
  if (hour >= 17 && hour < 19) return 'Dusk';
  return 'Night';
}

export function formatClock(state) {
  const total = Math.floor(state.clockMinutes) % (24 * 60);
  const hour = Math.floor(total / 60);
  const minute = total % 60;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function setMessage(state, text, seconds = 3.2) {
  state.message = text;
  state.messageTimer = seconds;
}

export function addFloater(state, x, y, text, color = '#ffe7ad') {
  state.floaters.push({ x, y, text, color, age: 0, life: 1.15 });
  if (state.floaters.length > 18) state.floaters.shift();
}

export function burstParticles(state, x, y, color, count = 10, speed = 90) {
  for (let i = 0; i < count; i += 1) {
    const angle = state.random() * TAU;
    const velocity = randomRange(state.random, speed * 0.25, speed);
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity - 18,
      radius: randomRange(state.random, 2, 5),
      color,
      age: 0,
      life: randomRange(state.random, 0.35, 0.85),
    });
  }
  if (state.particles.length > 260) state.particles.splice(0, state.particles.length - 260);
}

function emit(state, type, detail = {}) {
  state.events.push({ type, ...detail });
}

function circleHitsRect(circle, rect) {
  const nearestX = clamp(circle.x, rect.x - rect.w / 2, rect.x + rect.w / 2);
  const nearestY = clamp(circle.y, rect.y - rect.h / 2, rect.y + rect.h / 2);
  const dx = circle.x - nearestX;
  const dy = circle.y - nearestY;
  return dx * dx + dy * dy < circle.radius * circle.radius;
}

export function fenceRect(building) {
  return building.rotation === 1
    ? { x: building.x, y: building.y, w: 18, h: 62 }
    : { x: building.x, y: building.y, w: 62, h: 18 };
}

function collidesAt(state, mover, x, y, ignoreBuildingId = null) {
  const probe = { x, y, radius: mover.radius };
  if (x < mover.radius + 8 || y < mover.radius + 8 || x > state.world.width - mover.radius - 8 || y > state.world.height - mover.radius - 8) {
    return { blocked: true, building: null };
  }
  for (const solid of solidEntities(state.world)) {
    if (Math.hypot(x - solid.x, y - solid.y) < mover.radius + solid.radius * 0.72) {
      return { blocked: true, building: null };
    }
  }
  for (const building of state.buildings) {
    if (building.id === ignoreBuildingId) continue;
    if (building.kind === 'fence') {
      if (circleHitsRect(probe, fenceRect(building))) return { blocked: true, building };
    } else if (Math.hypot(x - building.x, y - building.y) < mover.radius + building.radius) {
      return { blocked: true, building };
    }
  }
  return { blocked: false, building: null };
}

function moveWithCollisions(state, mover, dx, dy) {
  let blockingBuilding = null;
  const nextX = mover.x + dx;
  const hitX = collidesAt(state, mover, nextX, mover.y);
  if (!hitX.blocked) mover.x = nextX;
  else blockingBuilding = hitX.building;

  const nextY = mover.y + dy;
  const hitY = collidesAt(state, mover, mover.x, nextY);
  if (!hitY.blocked) mover.y = nextY;
  else blockingBuilding = hitY.building || blockingBuilding;

  return blockingBuilding;
}

export function updateCamera(state) {
  state.camera.x = clamp(state.player.x - VIEW.width / 2, 0, Math.max(0, state.world.width - VIEW.width));
  state.camera.y = clamp(state.player.y - VIEW.height / 2, 0, Math.max(0, state.world.height - VIEW.height));
}

export function screenToWorld(state, screenX, screenY) {
  return {
    x: state.camera.x + screenX,
    y: state.camera.y + screenY,
  };
}

export function nearestResource(state, maxDistance = BALANCE.gatherRange) {
  let best = null;
  let bestDistance = Infinity;
  for (const resource of allResources(state.world)) {
    if (resource.amount <= 0) continue;
    const d = distance(state.player, resource) - resource.radius;
    if (d < bestDistance && d <= maxDistance) {
      best = resource;
      bestDistance = d;
    }
  }
  return best;
}

export function gatherNearest(state) {
  if (state.gameOver || state.player.gatherCooldown > 0) return { ok: false, reason: 'cooldown' };
  const resource = nearestResource(state);
  if (!resource) {
    setMessage(state, 'Move beside a pine or moonberry bush, then gather.', 2.4);
    return { ok: false, reason: 'none' };
  }

  state.player.facing = angleTo(state.player, resource);
  state.player.gatherTimer = 0.28;
  state.player.gatherCooldown = BALANCE.gatherCooldown;
  resource.amount -= 1;
  if (resource.amount <= 0) resource.respawnTimer = resource.kind === 'tree' ? 52 : 38;

  if (resource.kind === 'tree') {
    state.inventory.wood += BALANCE.woodPerGather;
    state.stats.woodGathered += BALANCE.woodPerGather;
    addFloater(state, resource.x, resource.y - 44, `Pinewood +${BALANCE.woodPerGather}`, '#ffd98a');
    burstParticles(state, resource.x, resource.y - 12, '#b7d977', 9, 76);
    setMessage(state, 'Pinewood gathered. Five builds a campfire.', 2.2);
    emit(state, 'gather', { resource: 'wood' });
    return { ok: true, resource: 'wood', amount: BALANCE.woodPerGather };
  }

  state.inventory.berries += BALANCE.berriesPerGather;
  state.stats.berriesGathered += BALANCE.berriesPerGather;
  addFloater(state, resource.x, resource.y - 38, `Moonberries +${BALANCE.berriesPerGather}`, '#c9a7ff');
  burstParticles(state, resource.x, resource.y - 8, '#9f7bff', 8, 66);
  setMessage(state, 'Moonberries gathered. Eat raw or cook them at a fire.', 2.2);
  emit(state, 'gather', { resource: 'berries' });
  return { ok: true, resource: 'berries', amount: BALANCE.berriesPerGather };
}

export function nearestCampfire(state, maxDistance = 92) {
  let best = null;
  let bestDistance = Infinity;
  for (const building of state.buildings) {
    if (building.kind !== 'campfire') continue;
    const d = distance(state.player, building);
    if (d < bestDistance && d <= maxDistance) {
      best = building;
      bestDistance = d;
    }
  }
  return best;
}

export function cookBerry(state) {
  if (!nearestCampfire(state)) {
    setMessage(state, 'Stand by a campfire to cook moonberries.', 2.4);
    return { ok: false, reason: 'no-fire' };
  }
  if (state.inventory.berries <= 0) {
    setMessage(state, 'No moonberries to cook.', 2.2);
    return { ok: false, reason: 'no-berries' };
  }
  state.inventory.berries -= 1;
  state.inventory.cooked += 1;
  state.stats.mealsCooked += 1;
  addFloater(state, state.player.x, state.player.y - 42, 'Warm meal +1', '#ffb36b');
  burstParticles(state, state.player.x, state.player.y - 18, '#ffb36b', 10, 62);
  setMessage(state, 'Cooked a warm meal: better hunger and a little health.', 2.4);
  emit(state, 'cook');
  return { ok: true };
}

export function eatFood(state) {
  const player = state.player;
  if (state.inventory.cooked > 0) {
    state.inventory.cooked -= 1;
    player.hunger = clamp(player.hunger + BALANCE.cookedHunger, 0, BALANCE.maxHunger);
    player.health = clamp(player.health + BALANCE.cookedHealth, 0, BALANCE.maxHealth);
    addFloater(state, player.x, player.y - 42, `Meal +${BALANCE.cookedHunger} hunger`, '#ffd98a');
    emit(state, 'eat', { food: 'cooked' });
    return { ok: true, food: 'cooked' };
  }
  if (state.inventory.berries > 0) {
    state.inventory.berries -= 1;
    player.hunger = clamp(player.hunger + BALANCE.berryHunger, 0, BALANCE.maxHunger);
    addFloater(state, player.x, player.y - 42, `Berries +${BALANCE.berryHunger} hunger`, '#c9a7ff');
    emit(state, 'eat', { food: 'berries' });
    return { ok: true, food: 'berries' };
  }
  setMessage(state, 'No food. Gather moonberries from purple bushes.', 2.4);
  return { ok: false, reason: 'no-food' };
}

export function snapBuildPoint(point) {
  return {
    x: Math.round(point.x / 24) * 24,
    y: Math.round(point.y / 24) * 24,
  };
}

export function canPlaceBuild(state, kind, point) {
  const spec = BUILDINGS[kind];
  if (!spec) return { ok: false, reason: 'Unknown building.' };
  if (state.inventory.wood < spec.cost) return { ok: false, reason: `Need ${spec.cost} pinewood.` };
  if (distance(state.player, point) > BALANCE.buildRange) return { ok: false, reason: 'Too far to build.' };
  if (point.x < 40 || point.y < 40 || point.x > state.world.width - 40 || point.y > state.world.height - 40) {
    return { ok: false, reason: 'Outside the vale.' };
  }
  if (Math.hypot(point.x - state.player.x, point.y - state.player.y) < 42) {
    return { ok: false, reason: 'Too close to you.' };
  }
  for (const resource of allResources(state.world)) {
    if (Math.hypot(point.x - resource.x, point.y - resource.y) < spec.radius + resource.radius + 8) {
      return { ok: false, reason: 'Blocked by plants.' };
    }
  }
  for (const rock of state.world.rocks) {
    if (Math.hypot(point.x - rock.x, point.y - rock.y) < spec.radius + rock.radius + 8) {
      return { ok: false, reason: 'Blocked by stone.' };
    }
  }
  for (const building of state.buildings) {
    const min = kind === 'fence' || building.kind === 'fence' ? 34 : 58;
    if (Math.hypot(point.x - building.x, point.y - building.y) < min) {
      return { ok: false, reason: 'Too close to another build.' };
    }
  }
  for (const pond of state.world.ponds) {
    const nx = (point.x - pond.x) / pond.rx;
    const ny = (point.y - pond.y) / pond.ry;
    if (nx * nx + ny * ny < 1) return { ok: false, reason: 'Cannot build in water.' };
  }
  return { ok: true, reason: 'Ready to build.' };
}

export function updateBuildGhost(state, mouseWorld) {
  const snapped = snapBuildPoint(mouseWorld || state.buildGhost);
  const check = canPlaceBuild(state, state.selectedBuild, snapped);
  state.buildGhost = { ...snapped, valid: check.ok, reason: check.reason };
  return state.buildGhost;
}

export function placeBuild(state, kind = state.selectedBuild, point = state.buildGhost) {
  const snapped = snapBuildPoint(point);
  const check = canPlaceBuild(state, kind, snapped);
  if (!check.ok) {
    setMessage(state, check.reason, 2.2);
    return { ok: false, reason: check.reason };
  }
  const spec = BUILDINGS[kind];
  state.inventory.wood -= spec.cost;
  const building = {
    id: state.buildings.length + 1 + Math.floor(state.timeSeconds * 10),
    kind,
    x: snapped.x,
    y: snapped.y,
    radius: spec.radius,
    health: spec.health,
    maxHealth: spec.health,
    rotation: kind === 'fence' ? state.buildRotation : 0,
    builtAt: state.timeSeconds,
  };
  state.buildings.push(building);
  state.stats.buildingsBuilt += 1;
  addFloater(state, building.x, building.y - 42, `${spec.label} built`, '#ffe7ad');
  burstParticles(state, building.x, building.y, kind === 'campfire' ? '#ffb36b' : '#d8b36a', 14, 88);
  setMessage(state, kind === 'campfire' ? 'Campfire lit. Gloomhounds fear its light.' : 'Fence raised. It will block the dark.', 2.6);
  emit(state, 'build', { kind });
  updateBuildGhost(state, snapped);
  return { ok: true, building };
}

export function attackThreats(state) {
  const player = state.player;
  if (state.gameOver || player.attackCooldown > 0) return { ok: false, reason: 'cooldown' };
  player.attackTimer = 0.22;
  player.attackCooldown = BALANCE.attackCooldown;
  emit(state, 'swing');

  let hits = 0;
  for (const threat of state.threats) {
    const d = distance(player, threat);
    const diff = Math.abs(angleDifference(angleTo(player, threat), player.facing));
    if (d <= BALANCE.attackRange + threat.radius && diff <= BALANCE.attackArcRadians) {
      threat.health -= BALANCE.attackDamage;
      threat.hurtTimer = 0.22;
      threat.x += Math.cos(player.facing) * 18;
      threat.y += Math.sin(player.facing) * 18;
      hits += 1;
      addFloater(state, threat.x, threat.y - 38, `Hit ${BALANCE.attackDamage}`, '#ffb0a0');
      burstParticles(state, threat.x, threat.y, '#ff8f7a', 8, 92);
      emit(state, 'hit', { threatId: threat.id });
    }
  }

  const before = state.threats.length;
  state.threats = state.threats.filter((threat) => threat.health > 0);
  const defeated = before - state.threats.length;
  if (defeated > 0) {
    state.stats.threatsDefeated += defeated;
    state.inventory.berries += defeated;
    addFloater(state, player.x, player.y - 52, `Gloomhound driven off · berries +${defeated}`, '#ffe7ad');
    setMessage(state, 'The gloomhound breaks away into the trees.', 2.4);
    emit(state, 'defeat', { count: defeated });
  }
  return { ok: true, hits, defeated };
}

export function spawnThreat(state, x, y) {
  const threat = {
    id: state.threats.length + 1 + Math.floor(state.timeSeconds * 7),
    kind: 'gloomhound',
    x,
    y,
    radius: BALANCE.threatRadius,
    health: BALANCE.threatHealth + (state.day - 1) * 8,
    maxHealth: BALANCE.threatHealth + (state.day - 1) * 8,
    speed: BALANCE.threatSpeed + state.day * 3,
    facing: angleTo({ x, y }, state.player),
    attackTimer: 0,
    hurtTimer: 0,
    paceSide: state.random() > 0.5 ? 1 : -1,
  };
  state.threats.push(threat);
  return threat;
}

function spawnNightThreat(state) {
  const angle = state.random() * TAU;
  const dist = randomRange(state.random, 540, 720);
  const x = clamp(state.player.x + Math.cos(angle) * dist, 60, state.world.width - 60);
  const y = clamp(state.player.y + Math.sin(angle) * dist, 60, state.world.height - 60);
  const threat = spawnThreat(state, x, y);
  setMessage(state, 'A gloomhound slips between the pines.', 2.6);
  emit(state, 'threat-spawn', { threatId: threat.id });
  return threat;
}

function damagePlayer(state, amount, source) {
  const player = state.player;
  player.health = clamp(player.health - amount, 0, BALANCE.maxHealth);
  player.hurtTimer = 0.28;
  addFloater(state, player.x, player.y - 46, `-${amount} health`, '#ff9a8a');
  burstParticles(state, player.x, player.y, '#ff8f7a', 7, 74);
  emit(state, 'hurt', { amount, source });
  if (player.health <= 0) {
    state.gameOver = true;
    setMessage(state, 'The vale goes dark. Press R to try another dawn.', 999);
    emit(state, 'game-over');
  }
}

function damageBuilding(state, building, amount) {
  building.health -= amount;
  burstParticles(state, building.x, building.y, '#d8b36a', 6, 70);
  emit(state, 'building-hit', { buildingId: building.id });
  if (building.health <= 0) {
    state.buildings = state.buildings.filter((item) => item.id !== building.id);
    addFloater(state, building.x, building.y - 42, building.kind === 'fence' ? 'Fence broken' : 'Fire scattered', '#ff9a8a');
    setMessage(state, building.kind === 'fence' ? 'A fence gives way.' : 'The campfire is scattered.', 2.6);
  }
}

function updateThreat(state, threat, dt) {
  const player = state.player;
  threat.attackTimer = Math.max(0, threat.attackTimer - dt);
  threat.hurtTimer = Math.max(0, threat.hurtTimer - dt);
  threat.facing = angleTo(threat, player);

  const fire = state.buildings.find((building) => building.kind === 'campfire' && distance(threat, building) < BALANCE.campfireLightRadius + 34);
  const playerNearFire = fire && distance(player, fire) < BALANCE.campfireLightRadius + 24;
  let targetX = player.x;
  let targetY = player.y;

  if (fire && playerNearFire) {
    const away = angleTo(fire, threat);
    const paceAngle = away + threat.paceSide * Math.PI / 2;
    targetX = threat.x + Math.cos(paceAngle) * 80;
    targetY = threat.y + Math.sin(paceAngle) * 80;
    if (distance(threat, fire) < BALANCE.campfireLightRadius) {
      targetX = fire.x + Math.cos(away) * (BALANCE.campfireLightRadius + 28);
      targetY = fire.y + Math.sin(away) * (BALANCE.campfireLightRadius + 28);
    }
  }

  const angle = Math.atan2(targetY - threat.y, targetX - threat.x);
  const step = threat.speed * dt;
  const blocking = moveWithCollisions(state, threat, Math.cos(angle) * step, Math.sin(angle) * step);

  if (blocking && threat.attackTimer <= 0) {
    damageBuilding(state, blocking, 12);
    threat.attackTimer = BALANCE.threatAttackCooldown;
    return;
  }

  if (distance(threat, player) < threat.radius + player.radius + 16 && threat.attackTimer <= 0) {
    damagePlayer(state, BALANCE.threatDamage, 'gloomhound');
    threat.attackTimer = BALANCE.threatAttackCooldown;
    const knock = angleTo(threat, player);
    moveWithCollisions(state, player, Math.cos(knock) * 22, Math.sin(knock) * 22);
  }
}

function updateWeather(state, dt) {
  state.weather.timer -= dt;
  if (state.weather.timer > 0) return;
  const kinds = isNight(state) ? ['clear', 'mist', 'clear'] : ['clear', 'rain', 'mist', 'clear'];
  state.weather.kind = kinds[Math.floor(state.random() * kinds.length) % kinds.length];
  state.weather.timer = randomRange(state.random, 34, 58);
  if (state.weather.kind === 'rain') setMessage(state, 'Soft rain dims the vale. Firelight matters more.', 2.4);
  if (state.weather.kind === 'mist') setMessage(state, 'Mist gathers between the pines.', 2.2);
}

function updateResources(state, dt) {
  for (const resource of allResources(state.world)) {
    if (resource.amount <= 0 && resource.respawnTimer > 0) {
      resource.respawnTimer -= dt;
      if (resource.respawnTimer <= 0) resource.amount = resource.maxAmount;
    }
  }
}

function updateParticlesAndFloaters(state, dt) {
  for (const particle of state.particles) {
    particle.age += dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= 0.92;
    particle.vy = particle.vy * 0.92 - 12 * dt;
  }
  state.particles = state.particles.filter((particle) => particle.age < particle.life);

  for (const floater of state.floaters) {
    floater.age += dt;
    floater.y -= 28 * dt;
  }
  state.floaters = state.floaters.filter((floater) => floater.age < floater.life);
}

export function updateGame(state, input = {}, dt = 1 / 60) {
  state.events = [];
  if (state.gameOver) {
    updateParticlesAndFloaters(state, dt);
    updateCamera(state);
    return state;
  }

  const step = clamp(dt, 0, 0.05);
  state.timeSeconds += step;
  const previousClock = state.clockMinutes;
  state.clockMinutes += (24 * 60 / TIME.dayLengthSeconds) * step;
  if (state.clockMinutes >= 24 * 60) {
    state.clockMinutes -= 24 * 60;
    state.day += 1;
  }
  if (previousClock < TIME.dawnHour * 60 && state.clockMinutes >= TIME.dawnHour * 60 && state.wasNight) {
    state.stats.nightsSurvived += 1;
    state.threats = [];
    setMessage(state, `Dawn breaks. Night ${state.stats.nightsSurvived} survived.`, 3.4);
    emit(state, 'dawn');
  }

  const nightNow = isNight(state);
  if (nightNow && !state.wasNight) {
    setMessage(state, 'Night falls. Stay near firelight or raise a fence.', 3.4);
    emit(state, 'nightfall');
  }
  state.wasNight = nightNow;

  const player = state.player;
  player.attackTimer = Math.max(0, player.attackTimer - step);
  player.attackCooldown = Math.max(0, player.attackCooldown - step);
  player.gatherTimer = Math.max(0, player.gatherTimer - step);
  player.gatherCooldown = Math.max(0, player.gatherCooldown - step);
  player.hurtTimer = Math.max(0, player.hurtTimer - step);
  state.messageTimer = Math.max(0, state.messageTimer - step);

  const moveX = clamp(input.moveX || 0, -1, 1);
  const moveY = clamp(input.moveY || 0, -1, 1);
  const length = Math.hypot(moveX, moveY) || 1;
  const speed = BALANCE.playerSpeed * (moveX || moveY ? 1 : 0);
  player.vx = moveX / length * speed;
  player.vy = moveY / length * speed;
  if (moveX || moveY) {
    moveWithCollisions(state, player, player.vx * step, player.vy * step);
    player.stepTimer += step;
    if (player.stepTimer > 0.28) {
      player.stepTimer = 0;
      burstParticles(state, player.x, player.y + 16, '#8aa86b', 2, 24);
    }
  }

  if (input.mouseWorld) {
    player.facing = angleTo(player, input.mouseWorld);
    updateBuildGhost(state, input.mouseWorld);
  } else if (moveX || moveY) {
    player.facing = Math.atan2(moveY, moveX);
  }

  player.hunger = clamp(player.hunger - BALANCE.hungerPerSecond * step, 0, BALANCE.maxHunger);
  if (player.hunger <= 0) {
    player.health = clamp(player.health - BALANCE.starveDamagePerSecond * step, 0, BALANCE.maxHealth);
    if (player.health <= 0) damagePlayer(state, 0, 'hunger');
  } else if (player.hunger > 72 && player.health < BALANCE.maxHealth) {
    player.health = clamp(player.health + BALANCE.fedRegenPerSecond * step, 0, BALANCE.maxHealth);
  }

  updateResources(state, step);
  updateWeather(state, step);

  if (nightNow) {
    state.threatSpawnTimer -= step;
    const cap = 2 + Math.min(3, state.day);
    if (state.threatSpawnTimer <= 0 && state.threats.length < cap) {
      spawnNightThreat(state);
      state.threatSpawnTimer = randomRange(state.random, 16, 24);
    }
  } else {
    state.threatSpawnTimer = Math.max(state.threatSpawnTimer, 3);
    if (state.threats.length && daylightAmount(state) > 0.55) state.threats = [];
  }

  for (const threat of [...state.threats]) updateThreat(state, threat, step);

  for (const building of state.buildings) {
    if (building.kind === 'campfire' && state.random() < step * 7) {
      burstParticles(state, building.x + randomRange(state.random, -8, 8), building.y - 10, '#ffb36b', 1, 28);
    }
  }

  updateParticlesAndFloaters(state, step);
  updateCamera(state);
  return state;
}

export function objectiveText(state) {
  if (state.gameOver) return 'Press R to begin again';
  if (state.inventory.wood < BUILDINGS.campfire.cost && !state.buildings.some((b) => b.kind === 'campfire')) {
    return `Gather ${BUILDINGS.campfire.cost - state.inventory.wood} more pinewood for a campfire`;
  }
  if (isNight(state)) return 'Survive until dawn';
  if (state.player.hunger < 32) return 'Find moonberries before hunger bites';
  if (!state.buildings.some((b) => b.kind === 'fence')) return 'Raise a fence before the gloomhounds wake';
  return 'Stock food, watch the light';
}
