import { BUILDINGS } from './config.js';
import {
  addFloater,
  burstParticles,
  canPlaceBuild,
  setMessage,
  spawnThreat,
  updateBuildGhost,
  updateCamera,
} from './simulation.js';

let shotBuildingId = 900;

function addBuilding(state, kind, x, y, rotation = 0) {
  const spec = BUILDINGS[kind];
  const building = {
    id: shotBuildingId++,
    kind,
    x,
    y,
    radius: spec.radius,
    health: spec.health,
    maxHealth: spec.health,
    rotation,
    builtAt: 0,
  };
  state.buildings.push(building);
  return building;
}

function addThreat(state, x, y, healthRatio = 1) {
  const threat = spawnThreat(state, x, y);
  threat.health = Math.round(threat.maxHealth * healthRatio);
  return threat;
}

function prepareBase(state) {
  shotBuildingId = 900;
  state.shotMode = true;
  state.timeSeconds = 12.5;
  state.day = 1;
  state.buildings = [];
  state.threats = [];
  state.particles = [];
  state.floaters = [];
  state.buildMode = false;
  state.selectedBuild = 'campfire';
  state.buildRotation = 0;
  state.gameOver = false;
  state.player.attackTimer = 0;
  state.player.gatherTimer = 0;
  state.player.hurtTimer = 0;
  state.messageTimer = 999;
  for (const resource of [...state.world.trees, ...state.world.bushes]) {
    resource.amount = resource.maxAmount;
    resource.respawnTimer = 0;
  }
}

function finishScene(state) {
  updateCamera(state);
  updateBuildGhost(state, { x: state.player.x + 120, y: state.player.y + 24 });
  return state;
}

function shotDayGather(state) {
  state.clockMinutes = 18 * 60 + 5;
  state.wasNight = false;
  state.weather = { kind: 'clear', timer: 99 };
  state.player.x = 1212;
  state.player.y = 824;
  state.player.facing = -0.72;
  state.player.health = 86;
  state.player.hunger = 68;
  state.player.gatherTimer = 0.2;
  state.inventory = { wood: 7, berries: 4, cooked: 1 };
  addBuilding(state, 'campfire', 1392, 924);
  addBuilding(state, 'fence', 1464, 864, 0);
  addBuilding(state, 'fence', 1464, 936, 1);
  addBuilding(state, 'fence', 1392, 984, 0);
  addThreat(state, 1588, 764, 1);
  addFloater(state, 1130, 724, 'Pinewood +2', '#ffd98a');
  burstParticles(state, 1130, 768, '#b7d977', 12, 82);
  setMessage(state, 'Dusk is coming: gather, eat, and keep the fire lit.', 999);
  return finishScene(state);
}

function shotNightCamp(state) {
  state.clockMinutes = 22 * 60 + 15;
  state.wasNight = true;
  state.weather = { kind: 'clear', timer: 99 };
  state.player.x = 1268;
  state.player.y = 884;
  state.player.facing = 0.08;
  state.player.health = 74;
  state.player.hunger = 52;
  state.inventory = { wood: 3, berries: 2, cooked: 1 };
  addBuilding(state, 'campfire', 1332, 924);
  addBuilding(state, 'fence', 1434, 828, 1);
  addBuilding(state, 'fence', 1434, 900, 1);
  addBuilding(state, 'fence', 1434, 972, 1);
  addBuilding(state, 'fence', 1368, 1008, 0);
  addThreat(state, 1570, 850, 0.92);
  addThreat(state, 1542, 1000, 0.76);
  addFloater(state, 1332, 866, 'Firelight holds them back', '#ffd98a');
  burstParticles(state, 1332, 906, '#ffb36b', 16, 72);
  setMessage(state, 'Night: stay by the fire while the fence takes the pressure.', 999);
  return finishScene(state);
}

function shotBuildMenu(state) {
  state.clockMinutes = 11 * 60 + 20;
  state.wasNight = false;
  state.weather = { kind: 'clear', timer: 99 };
  state.player.x = 1236;
  state.player.y = 884;
  state.player.health = 92;
  state.player.hunger = 77;
  state.inventory = { wood: 12, berries: 5, cooked: 0 };
  state.buildMode = true;
  state.selectedBuild = 'fence';
  state.buildRotation = 0;
  addBuilding(state, 'campfire', 1128, 972);
  addBuilding(state, 'fence', 1320, 792, 0);
  addBuilding(state, 'fence', 1380, 792, 0);

  const candidates = [
    { x: 1392, y: 888 },
    { x: 1368, y: 912 },
    { x: 1416, y: 912 },
    { x: 1344, y: 864 },
    { x: 1392, y: 840 },
  ];
  const chosen = candidates.find((point) => canPlaceBuild(state, 'fence', point).ok) || candidates[0];
  state.player.facing = Math.atan2(chosen.y - state.player.y, chosen.x - state.player.x);
  updateCamera(state);
  updateBuildGhost(state, chosen);
  addFloater(state, 1128, 916, 'Campfire built', '#ffd98a');
  setMessage(state, 'Build before dark: spend pinewood on light and barriers.', 999);
  return state;
}

function shotCombat(state) {
  state.clockMinutes = 21 * 60 + 5;
  state.wasNight = true;
  state.weather = { kind: 'mist', timer: 99 };
  state.player.x = 1262;
  state.player.y = 902;
  state.player.facing = -0.22;
  state.player.health = 63;
  state.player.hunger = 44;
  state.player.attackTimer = 0.18;
  state.inventory = { wood: 4, berries: 1, cooked: 2 };
  addBuilding(state, 'campfire', 1164, 972);
  addBuilding(state, 'fence', 1332, 1008, 0);
  addBuilding(state, 'fence', 1392, 1008, 0);
  addBuilding(state, 'fence', 1452, 948, 1);
  const threat = addThreat(state, 1372, 866, 0.34);
  threat.hurtTimer = 0.2;
  addThreat(state, 1546, 990, 0.82);
  addFloater(state, 1372, 794, 'Hit 36', '#ffb0a0');
  burstParticles(state, 1372, 866, '#ff8f7a', 16, 96);
  burstParticles(state, 1164, 954, '#ffb36b', 10, 64);
  setMessage(state, 'Fight at the fire edge: hunger is falling, health is precious.', 999);
  return finishScene(state);
}

export function applyShotScene(state, shotId) {
  prepareBase(state);
  const id = String(shotId || '1');
  if (id === '2') return shotNightCamp(state);
  if (id === '3') return shotBuildMenu(state);
  if (id === '4') return shotCombat(state);
  return shotDayGather(state);
}
