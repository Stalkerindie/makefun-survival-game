import { BALANCE, BUILDINGS, GAME_TITLE, RESOURCE_LABELS, VIEW } from './config.js';
import {
  daylightAmount,
  fenceRect,
  formatClock,
  isNight,
  nearestResource,
  objectiveText,
  phaseLabel,
} from './simulation.js';

const TAU = Math.PI * 2;

function toScreen(state, x, y) {
  return { x: x - state.camera.x, y: y - state.camera.y };
}

function inView(state, x, y, margin = 90) {
  const p = toScreen(state, x, y);
  return p.x > -margin && p.y > -margin && p.x < VIEW.width + margin && p.y < VIEW.height + margin;
}

function roundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill = 'rgba(24, 31, 20, 0.88)') {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  roundedRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(255, 214, 140, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function text(ctx, value, x, y, size = 16, color = '#fff4d6', weight = 700, align = 'left') {
  ctx.save();
  ctx.font = `${weight} ${size}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
  ctx.restore();
}

function hash2(x, y) {
  let n = Math.imul(x + 374761393, 668265263) ^ Math.imul(y + 1274126177, 2246822519);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function mixColor(a, b, t) {
  const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
  const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
  const mixed = pa.map((value, index) => Math.round(value + (pb[index] - value) * t));
  return `rgb(${mixed[0]}, ${mixed[1]}, ${mixed[2]})`;
}

function drawGround(ctx, state) {
  const daylight = daylightAmount(state);
  const base = mixColor('#17251b', '#5f8f45', daylight);
  const patch = mixColor('#1d3020', '#6fa653', daylight);
  const dirt = mixColor('#2b241c', '#8a6b45', daylight);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  const tile = 64;
  const startX = Math.floor(state.camera.x / tile) * tile;
  const startY = Math.floor(state.camera.y / tile) * tile;
  for (let wy = startY; wy < state.camera.y + VIEW.height + tile; wy += tile) {
    for (let wx = startX; wx < state.camera.x + VIEW.width + tile; wx += tile) {
      const gx = Math.floor(wx / tile);
      const gy = Math.floor(wy / tile);
      const n = hash2(gx, gy);
      if (n > 0.42) {
        const p = toScreen(state, wx, wy);
        ctx.fillStyle = n > 0.78 ? dirt : patch;
        ctx.globalAlpha = n > 0.78 ? 0.16 : 0.22;
        roundedRect(ctx, p.x + 4, p.y + 5, tile - 8, tile - 10, 18);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  const clearing = toScreen(state, 1300, 900);
  ctx.save();
  ctx.fillStyle = dirt;
  ctx.globalAlpha = 0.2;
  ctx.beginPath();
  ctx.ellipse(clearing.x, clearing.y + 22, 330, 190, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawPonds(ctx, state) {
  const daylight = daylightAmount(state);
  for (const pond of state.world.ponds) {
    if (!inView(state, pond.x, pond.y, 280)) continue;
    const p = toScreen(state, pond.x, pond.y);
    ctx.save();
    ctx.fillStyle = mixColor('#10283d', '#4d9fc4', daylight);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, pond.rx, pond.ry, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = '#dff7ff';
    ctx.beginPath();
    ctx.ellipse(p.x - pond.rx * 0.2, p.y - pond.ry * 0.18, pond.rx * 0.45, pond.ry * 0.28, -0.2, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
}

function drawGrassAndFlowers(ctx, state) {
  const time = state.timeSeconds;
  ctx.save();
  ctx.lineCap = 'round';
  for (const blade of state.world.grass) {
    if (!inView(state, blade.x, blade.y, 30)) continue;
    const p = toScreen(state, blade.x, blade.y);
    const sway = Math.sin(time * 1.6 + blade.sway) * 2;
    ctx.strokeStyle = blade.variant % 2 ? 'rgba(174, 214, 120, 0.55)' : 'rgba(111, 160, 82, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + sway, p.y - blade.size);
    ctx.moveTo(p.x + 4, p.y);
    ctx.lineTo(p.x + 7 + sway, p.y - blade.size * 0.72);
    ctx.stroke();
  }
  for (const flower of state.world.flowers) {
    if (!inView(state, flower.x, flower.y, 24)) continue;
    const p = toScreen(state, flower.x, flower.y);
    const colors = ['#ffd166', '#ff8fab', '#c9a7ff'];
    ctx.fillStyle = colors[flower.variant % colors.length];
    for (let i = 0; i < 5; i += 1) {
      const a = i / 5 * TAU + flower.sway;
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * 3.5, p.y + Math.sin(a) * 3.5, 2.6, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawShadow(ctx, x, y, rx, ry, alpha = 0.24) {
  ctx.save();
  ctx.fillStyle = `rgba(0,0,0,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawTree(ctx, state, tree) {
  const p = toScreen(state, tree.x, tree.y);
  const depleted = tree.amount <= 0;
  const sway = Math.sin(state.timeSeconds * 0.9 + tree.sway) * 1.6;
  drawShadow(ctx, p.x + 8, p.y + 18, 34, 12, 0.22);
  ctx.save();
  ctx.fillStyle = depleted ? '#5a4632' : '#6b4630';
  roundedRect(ctx, p.x - 6, p.y - 2, 12, 30, 5);
  ctx.fill();
  const greens = depleted ? ['#52604b', '#46543f', '#394737'] : ['#2f7d3c', '#3f9a48', '#57b75a'];
  for (let layer = 0; layer < 3; layer += 1) {
    const w = 58 - layer * 11;
    const y = p.y - 18 - layer * 20;
    ctx.fillStyle = greens[layer % greens.length];
    ctx.beginPath();
    ctx.moveTo(p.x + sway, y - 28);
    ctx.lineTo(p.x - w / 2, y + 16);
    ctx.lineTo(p.x + w / 2, y + 16);
    ctx.closePath();
    ctx.fill();
  }
  if (!depleted) {
    ctx.fillStyle = 'rgba(255, 217, 138, 0.9)';
    ctx.beginPath();
    ctx.arc(p.x - 14 + sway, p.y - 34, 3, 0, TAU);
    ctx.arc(p.x + 15 + sway, p.y - 48, 2.6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawBush(ctx, state, bush) {
  const p = toScreen(state, bush.x, bush.y);
  const depleted = bush.amount <= 0;
  drawShadow(ctx, p.x + 5, p.y + 13, 27, 9, 0.2);
  ctx.save();
  ctx.fillStyle = depleted ? '#4d5a43' : '#35784a';
  for (const [dx, dy, r] of [[-15, 2, 17], [0, -8, 21], [16, 2, 17], [0, 8, 19]]) {
    ctx.beginPath();
    ctx.arc(p.x + dx, p.y + dy, r, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = depleted ? '#60705a' : '#4caf6d';
  ctx.beginPath();
  ctx.arc(p.x - 6, p.y - 8, 12, 0, TAU);
  ctx.arc(p.x + 10, p.y + 2, 10, 0, TAU);
  ctx.fill();
  if (!depleted) {
    ctx.fillStyle = '#b388ff';
    for (const [dx, dy] of [[-14, -4], [-3, -13], [9, -7], [15, 5], [-8, 8], [4, 7]]) {
      ctx.beginPath();
      ctx.arc(p.x + dx, p.y + dy, 4.2, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#e4d5ff';
      ctx.beginPath();
      ctx.arc(p.x + dx - 1.2, p.y + dy - 1.2, 1.3, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#b388ff';
    }
  }
  ctx.restore();
}

function drawRock(ctx, state, rock) {
  const p = toScreen(state, rock.x, rock.y);
  drawShadow(ctx, p.x + 5, p.y + 12, rock.radius, 9, 0.2);
  ctx.save();
  ctx.fillStyle = '#7d8791';
  ctx.beginPath();
  ctx.moveTo(p.x - rock.radius, p.y + 10);
  ctx.lineTo(p.x - rock.radius * 0.45, p.y - rock.radius * 0.75);
  ctx.lineTo(p.x + rock.radius * 0.25, p.y - rock.radius);
  ctx.lineTo(p.x + rock.radius, p.y + 8);
  ctx.lineTo(p.x + rock.radius * 0.45, p.y + 16);
  ctx.lineTo(p.x - rock.radius * 0.55, p.y + 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(p.x - rock.radius * 0.35, p.y - rock.radius * 0.55);
  ctx.lineTo(p.x + rock.radius * 0.2, p.y - rock.radius * 0.8);
  ctx.lineTo(p.x + rock.radius * 0.45, p.y - 2);
  ctx.lineTo(p.x - rock.radius * 0.1, p.y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHealthBar(ctx, x, y, w, value, max, color) {
  const ratio = Math.max(0, Math.min(1, value / max));
  ctx.save();
  roundedRect(ctx, x - w / 2, y, w, 7, 4);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fill();
  roundedRect(ctx, x - w / 2 + 1, y + 1, (w - 2) * ratio, 5, 3);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawCampfire(ctx, state, building) {
  const p = toScreen(state, building.x, building.y);
  const flicker = 1 + Math.sin(state.timeSeconds * 11 + building.x) * 0.08;
  drawShadow(ctx, p.x + 4, p.y + 16, 34, 11, 0.24);
  ctx.save();
  ctx.fillStyle = '#6d5a49';
  for (let i = 0; i < 8; i += 1) {
    const a = i / 8 * TAU;
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(a) * 23, p.y + Math.sin(a) * 13 + 5, 6, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = '#5a3825';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x - 16, p.y + 10);
  ctx.lineTo(p.x + 15, p.y - 2);
  ctx.moveTo(p.x + 16, p.y + 10);
  ctx.lineTo(p.x - 14, p.y - 3);
  ctx.stroke();
  const flame = (scale, color, yOffset) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 34 * scale * flicker + yOffset);
    ctx.bezierCurveTo(p.x + 15 * scale, p.y - 12 * scale, p.x + 10 * scale, p.y + 8, p.x, p.y + 10);
    ctx.bezierCurveTo(p.x - 10 * scale, p.y + 8, p.x - 15 * scale, p.y - 12 * scale, p.x, p.y - 34 * scale * flicker + yOffset);
    ctx.fill();
  };
  flame(1, '#ff7b39', 0);
  flame(0.68, '#ffb347', 4);
  flame(0.38, '#ffe08a', 7);
  ctx.restore();
  if (building.health < building.maxHealth) drawHealthBar(ctx, p.x, p.y - 48, 52, building.health, building.maxHealth, '#ffb347');
}

function drawFence(ctx, state, building) {
  const p = toScreen(state, building.x, building.y);
  const rect = fenceRect(building);
  const horizontal = building.rotation === 0;
  drawShadow(ctx, p.x + 4, p.y + 12, horizontal ? 34 : 13, horizontal ? 9 : 30, 0.2);
  ctx.save();
  ctx.translate(p.x, p.y);
  if (!horizontal) ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#7a5433';
  roundedRect(ctx, -31, -8, 62, 16, 5);
  ctx.fill();
  ctx.fillStyle = '#96683d';
  for (const x of [-24, -8, 8, 24]) {
    roundedRect(ctx, x - 4, -15, 8, 30, 3);
    ctx.fill();
  }
  ctx.strokeStyle = '#3f7d3c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-28, 8);
  ctx.bezierCurveTo(-12, -8, 8, 10, 28, -6);
  ctx.stroke();
  ctx.fillStyle = '#57b75a';
  for (const x of [-18, 0, 18]) {
    ctx.beginPath();
    ctx.arc(x, x === 0 ? 4 : -3, 4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  if (building.health < building.maxHealth) drawHealthBar(ctx, p.x, p.y - 28, 52, building.health, building.maxHealth, '#d8b36a');
  void rect;
}

function drawThreat(ctx, state, threat) {
  const p = toScreen(state, threat.x, threat.y);
  const bob = Math.sin(state.timeSeconds * 8 + threat.id) * 1.6;
  drawShadow(ctx, p.x + 5, p.y + 18, 34, 11, 0.3);
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  ctx.rotate(threat.facing);
  ctx.fillStyle = threat.hurtTimer > 0 ? '#5b2430' : '#202637';
  ctx.beginPath();
  ctx.ellipse(0, 0, 31, 17, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-28, -3);
  ctx.quadraticCurveTo(-46, -12, -52, 2);
  ctx.quadraticCurveTo(-40, 7, -28, 5);
  ctx.fill();
  ctx.fillStyle = '#2d3852';
  ctx.beginPath();
  ctx.arc(25, -2, 15, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(16, -13);
  ctx.lineTo(21, -25);
  ctx.lineTo(27, -12);
  ctx.moveTo(28, -13);
  ctx.lineTo(35, -24);
  ctx.lineTo(38, -10);
  ctx.fill();
  ctx.fillStyle = '#151a28';
  for (const [x, y] of [[-18, 13], [16, 13], [-18, -13], [16, -13]]) {
    roundedRect(ctx, x - 4, y - 3, 8, 12, 3);
    ctx.fill();
  }
  ctx.fillStyle = '#ff4d4d';
  ctx.shadowColor = '#ff4d4d';
  ctx.shadowBlur = isNight(state) ? 10 : 3;
  ctx.beginPath();
  ctx.arc(31, -6, 3, 0, TAU);
  ctx.arc(31, 3, 3, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#e8edf7';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(38, 2);
  ctx.lineTo(43, 5);
  ctx.lineTo(38, 8);
  ctx.stroke();
  ctx.restore();
  drawHealthBar(ctx, p.x, p.y - 38, 58, threat.health, threat.maxHealth, '#ff6b5e');
  text(ctx, 'Gloomhound', p.x, p.y - 52, 13, '#ffb0a0', 800, 'center');
}

function drawPlayer(ctx, state) {
  const player = state.player;
  const p = toScreen(state, player.x, player.y);
  const bob = player.gatherTimer > 0 ? Math.sin(state.timeSeconds * 28) * 1.6 : Math.sin(state.timeSeconds * 5) * 0.7;
  drawShadow(ctx, p.x + 4, p.y + 19, 25, 9, 0.28);

  if (player.attackTimer > 0) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(player.facing);
    ctx.strokeStyle = 'rgba(255, 240, 190, 0.85)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 58, -0.75, 0.75);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(p.x, p.y + bob);
  ctx.fillStyle = player.hurtTimer > 0 ? '#a33b32' : '#315f7d';
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.quadraticCurveTo(19, -8, 15, 18);
  ctx.quadraticCurveTo(0, 25, -15, 18);
  ctx.quadraticCurveTo(-19, -8, 0, -18);
  ctx.fill();
  ctx.fillStyle = '#f2c48d';
  ctx.beginPath();
  ctx.arc(0, -13, 10, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#24445f';
  ctx.beginPath();
  ctx.arc(0, -17, 12, Math.PI, TAU);
  ctx.fill();
  ctx.fillStyle = '#1d2b1f';
  ctx.beginPath();
  ctx.arc(-3.5, -12, 1.4, 0, TAU);
  ctx.arc(3.5, -12, 1.4, 0, TAU);
  ctx.fill();

  ctx.rotate(player.facing);
  ctx.strokeStyle = '#8a5a34';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(10, 4);
  ctx.lineTo(28, 10);
  ctx.stroke();
  ctx.fillStyle = '#c7d0d8';
  ctx.beginPath();
  ctx.moveTo(27, 4);
  ctx.lineTo(39, 10);
  ctx.lineTo(27, 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffcf6e';
  ctx.shadowColor = '#ffcf6e';
  ctx.shadowBlur = isNight(state) ? 16 : 5;
  roundedRect(ctx, -24, 5, 9, 12, 3);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawEntities(ctx, state) {
  const drawables = [];
  for (const tree of state.world.trees) if (inView(state, tree.x, tree.y, 100)) drawables.push({ y: tree.y, draw: () => drawTree(ctx, state, tree) });
  for (const bush of state.world.bushes) if (inView(state, bush.x, bush.y, 80)) drawables.push({ y: bush.y, draw: () => drawBush(ctx, state, bush) });
  for (const rock of state.world.rocks) if (inView(state, rock.x, rock.y, 80)) drawables.push({ y: rock.y, draw: () => drawRock(ctx, state, rock) });
  for (const building of state.buildings) {
    if (!inView(state, building.x, building.y, 100)) continue;
    drawables.push({ y: building.y + 4, draw: () => building.kind === 'campfire' ? drawCampfire(ctx, state, building) : drawFence(ctx, state, building) });
  }
  for (const threat of state.threats) if (inView(state, threat.x, threat.y, 100)) drawables.push({ y: threat.y + 6, draw: () => drawThreat(ctx, state, threat) });
  drawables.push({ y: state.player.y + 8, draw: () => drawPlayer(ctx, state) });
  drawables.sort((a, b) => a.y - b.y);
  for (const item of drawables) item.draw();
}

function drawBuildGhost(ctx, state) {
  if (!state.buildMode) return;
  const ghost = state.buildGhost;
  const p = toScreen(state, ghost.x, ghost.y);
  ctx.save();
  ctx.globalAlpha = 0.72;
  ctx.strokeStyle = ghost.valid ? '#a7f3a0' : '#ff8f7a';
  ctx.fillStyle = ghost.valid ? 'rgba(167,243,160,0.16)' : 'rgba(255,143,122,0.16)';
  ctx.lineWidth = 2;
  if (state.selectedBuild === 'fence') {
    const rect = fenceRect({ x: ghost.x, y: ghost.y, rotation: state.buildRotation });
    roundedRect(ctx, p.x - rect.w / 2, p.y - rect.h / 2, rect.w, rect.h, 6);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 28, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, BALANCE.campfireLightRadius, 0, TAU);
    ctx.strokeStyle = 'rgba(255, 179, 71, 0.35)';
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx, state) {
  ctx.save();
  for (const particle of state.particles) {
    if (!inView(state, particle.x, particle.y, 20)) continue;
    const p = toScreen(state, particle.x, particle.y);
    ctx.globalAlpha = Math.max(0, 1 - particle.age / particle.life);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, particle.radius, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawLighting(ctx, state) {
  const daylight = daylightAmount(state);
  const darkness = Math.max(0, 0.58 * (1 - daylight));
  if (darkness > 0.01) {
    ctx.save();
    ctx.fillStyle = `rgba(5, 10, 30, ${darkness})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.globalCompositeOperation = 'lighter';
    for (const building of state.buildings) {
      if (building.kind !== 'campfire') continue;
      const p = toScreen(state, building.x, building.y);
      const gradient = ctx.createRadialGradient(p.x, p.y, 8, p.x, p.y, BALANCE.campfireLightRadius);
      gradient.addColorStop(0, 'rgba(255, 170, 70, 0.34)');
      gradient.addColorStop(0.55, 'rgba(255, 140, 50, 0.14)');
      gradient.addColorStop(1, 'rgba(255, 140, 50, 0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(p.x, p.y, BALANCE.campfireLightRadius, 0, TAU);
      ctx.fill();
    }
    const player = toScreen(state, state.player.x, state.player.y);
    const lantern = ctx.createRadialGradient(player.x, player.y, 4, player.x, player.y, 105);
    lantern.addColorStop(0, 'rgba(255, 220, 140, 0.22)');
    lantern.addColorStop(1, 'rgba(255, 220, 140, 0)');
    ctx.fillStyle = lantern;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 105, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  const vignette = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.35, VIEW.width / 2, VIEW.height / 2, VIEW.width * 0.72);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, `rgba(0,0,0,${isNight(state) ? 0.34 : 0.16})`);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.restore();
}

function drawWeather(ctx, state) {
  const time = state.timeSeconds;
  ctx.save();
  if (state.weather.kind === 'rain') {
    ctx.strokeStyle = 'rgba(190, 225, 255, 0.42)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 90; i += 1) {
      const x = (hash2(i, 77) * VIEW.width + time * 180) % VIEW.width;
      const y = (hash2(i, 99) * VIEW.height + time * 420) % VIEW.height;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 7, y + 18);
    }
    ctx.stroke();
  }
  if (state.weather.kind === 'mist') {
    ctx.fillStyle = 'rgba(220, 235, 230, 0.10)';
    for (let i = 0; i < 7; i += 1) {
      const x = (hash2(i, 12) * VIEW.width + Math.sin(time * 0.18 + i) * 28) % VIEW.width;
      const y = 90 + hash2(i, 31) * 520;
      ctx.beginPath();
      ctx.ellipse(x, y, 190, 42, 0, 0, TAU);
      ctx.fill();
    }
  }
  if (isNight(state)) {
    ctx.fillStyle = '#ffe98a';
    ctx.shadowColor = '#ffe98a';
    ctx.shadowBlur = 8;
    for (let i = 0; i < 34; i += 1) {
      const x = (hash2(i, 501) * VIEW.width + Math.sin(time * 0.7 + i) * 18 + VIEW.width) % VIEW.width;
      const y = (hash2(i, 733) * VIEW.height + Math.cos(time * 0.5 + i) * 14 + VIEW.height) % VIEW.height;
      ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(time * 1.4 + i));
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

function drawFloaters(ctx, state) {
  for (const floater of state.floaters) {
    const p = toScreen(state, floater.x, floater.y);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - floater.age / floater.life);
    ctx.font = '800 17px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.strokeText(floater.text, p.x, p.y);
    ctx.fillStyle = floater.color;
    ctx.fillText(floater.text, p.x, p.y);
    ctx.restore();
  }
}

function drawGatherPrompt(ctx, state) {
  const resource = nearestResource(state);
  if (!resource || state.buildMode || state.gameOver || state.player.attackTimer > 0) return;
  const p = toScreen(state, state.player.x, state.player.y - 58);
  const label = resource.kind === 'tree' ? 'E · Gather pinewood' : 'E · Gather moonberries';
  panel(ctx, p.x - 92, p.y - 17, 184, 34, 'rgba(24,31,20,0.82)');
  text(ctx, label, p.x, p.y, 15, '#ffe7ad', 800, 'center');
}

function drawBar(ctx, x, y, w, label, value, max, color) {
  text(ctx, label, x, y, 14, '#ffe7ad', 800);
  roundedRect(ctx, x + 76, y - 9, w, 18, 9);
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.fill();
  roundedRect(ctx, x + 78, y - 7, (w - 4) * Math.max(0, Math.min(1, value / max)), 14, 7);
  ctx.fillStyle = color;
  ctx.fill();
  text(ctx, `${Math.round(value)}`, x + 76 + w + 12, y, 14, '#ffffff', 800);
}

function drawInventoryIcon(ctx, kind, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'wood') {
    ctx.strokeStyle = '#8a5a34';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-15, 8);
    ctx.lineTo(13, -6);
    ctx.moveTo(-12, -8);
    ctx.lineTo(15, 7);
    ctx.stroke();
    ctx.fillStyle = '#d8b36a';
    ctx.beginPath();
    ctx.arc(14, -7, 4, 0, TAU);
    ctx.arc(16, 8, 4, 0, TAU);
    ctx.fill();
  } else if (kind === 'berries') {
    ctx.fillStyle = '#4caf6d';
    ctx.beginPath();
    ctx.arc(-8, -8, 8, 0, TAU);
    ctx.arc(8, -9, 7, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#b388ff';
    for (const [dx, dy] of [[-10, 5], [0, -2], [10, 5], [-2, 11]]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 6, 0, TAU);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#8a5a34';
    ctx.beginPath();
    ctx.ellipse(0, 7, 17, 8, 0, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#ffb36b';
    ctx.beginPath();
    ctx.ellipse(0, 4, 15, 6, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -3);
    ctx.bezierCurveTo(-9, -9, -3, -11, -5, -16);
    ctx.moveTo(5, -3);
    ctx.bezierCurveTo(2, -9, 8, -11, 6, -16);
    ctx.stroke();
  }
  ctx.restore();
}

function drawInventory(ctx, state) {
  const x = 22;
  const y = VIEW.height - 114;
  panel(ctx, x, y, 286, 92);
  text(ctx, 'INVENTORY', x + 16, y + 18, 13, '#ffd98a', 900);
  const slots = [
    ['wood', state.inventory.wood],
    ['berries', state.inventory.berries],
    ['cooked', state.inventory.cooked],
  ];
  slots.forEach(([kind, count], index) => {
    const sx = x + 16 + index * 88;
    roundedRect(ctx, sx, y + 32, 74, 42, 10);
    ctx.fillStyle = 'rgba(255,244,214,0.09)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,140,0.28)';
    ctx.stroke();
    drawInventoryIcon(ctx, kind, sx + 24, y + 53);
    text(ctx, String(count), sx + 55, y + 53, 21, '#ffffff', 900, 'center');
    text(ctx, RESOURCE_LABELS[kind], sx + 37, y + 84, 10, '#d9e6c8', 700, 'center');
  });
}

function drawBuildMenu(ctx, state) {
  if (!state.buildMode) {
    panel(ctx, VIEW.width - 322, VIEW.height - 114, 300, 92);
    text(ctx, 'BUILD  [B]', VIEW.width - 306, VIEW.height - 96, 13, '#ffd98a', 900);
    text(ctx, 'Campfire 5 wood · Fence 2 wood', VIEW.width - 306, VIEW.height - 66, 16, '#ffffff', 800);
    text(ctx, 'Firelight repels gloomhounds', VIEW.width - 306, VIEW.height - 40, 13, '#d9e6c8', 700);
    return;
  }

  const x = VIEW.width - 356;
  const y = 142;
  panel(ctx, x, y, 334, 252, 'rgba(28, 32, 22, 0.94)');
  text(ctx, 'BUILD MENU', x + 18, y + 24, 15, '#ffd98a', 900);
  text(ctx, 'Click world to place · R rotate fence', x + 18, y + 48, 13, '#d9e6c8', 700);

  ['campfire', 'fence'].forEach((kind, index) => {
    const spec = BUILDINGS[kind];
    const cy = y + 72 + index * 76;
    roundedRect(ctx, x + 16, cy, 302, 64, 12);
    ctx.fillStyle = state.selectedBuild === kind ? 'rgba(255, 179, 71, 0.22)' : 'rgba(255,244,214,0.07)';
    ctx.fill();
    ctx.strokeStyle = state.selectedBuild === kind ? '#ffb347' : 'rgba(255,214,140,0.25)';
    ctx.lineWidth = state.selectedBuild === kind ? 2 : 1;
    ctx.stroke();
    text(ctx, `${index + 1} · ${spec.label}`, x + 30, cy + 19, 17, '#ffffff', 900);
    text(ctx, `${spec.cost} pinewood`, x + 288, cy + 19, 15, '#ffd98a', 900, 'right');
    text(ctx, spec.description, x + 30, cy + 43, 12, '#d9e6c8', 700);
  });

  text(ctx, state.buildGhost.reason, x + 18, y + 230, 14, state.buildGhost.valid ? '#a7f3a0' : '#ff9a8a', 800);
}

function drawHud(ctx, state) {
  panel(ctx, 22, 20, 386, 118);
  text(ctx, GAME_TITLE.toUpperCase(), 40, 42, 15, '#ffd98a', 900);
  text(ctx, `Day ${state.day} · ${formatClock(state)} · ${phaseLabel(state)}`, 40, 66, 17, '#ffffff', 800);
  drawBar(ctx, 40, 91, 190, 'Health', state.player.health, BALANCE.maxHealth, '#69d66f');
  drawBar(ctx, 40, 116, 190, 'Hunger', state.player.hunger, BALANCE.maxHunger, '#ffb347');

  panel(ctx, VIEW.width - 386, 20, 364, 104);
  text(ctx, 'OBJECTIVE', VIEW.width - 368, 42, 13, '#ffd98a', 900);
  text(ctx, objectiveText(state), VIEW.width - 368, 66, 16, '#ffffff', 800);
  const threatText = state.threats.length ? `${state.threats.length} gloomhound${state.threats.length === 1 ? '' : 's'} near` : 'No threat in sight';
  text(ctx, `${state.weather.kind} weather · ${threatText}`, VIEW.width - 368, 91, 13, '#d9e6c8', 700);

  if (state.messageTimer > 0 || state.shotMode) {
    const message = state.message;
    ctx.save();
    ctx.font = '800 16px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const width = Math.min(620, ctx.measureText(message).width + 44);
    panel(ctx, VIEW.width / 2 - width / 2, 24, width, 40, 'rgba(24,31,20,0.86)');
    text(ctx, message, VIEW.width / 2, 44, 16, '#ffe7ad', 800, 'center');
    ctx.restore();
  }

  drawInventory(ctx, state);
  drawBuildMenu(ctx, state);

  panel(ctx, VIEW.width / 2 - 310, VIEW.height - 54, 620, 38, 'rgba(24,31,20,0.78)');
  text(ctx, 'WASD move · Mouse aim · E gather · F eat · C cook · B build · Click attack / place', VIEW.width / 2, VIEW.height - 35, 14, '#fff4d6', 800, 'center');
}

function drawGameOver(ctx, state) {
  if (!state.gameOver) return;
  ctx.save();
  ctx.fillStyle = 'rgba(5, 8, 12, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, VIEW.width / 2 - 280, VIEW.height / 2 - 118, 560, 236, 'rgba(24,31,20,0.95)');
  text(ctx, 'THE VALE GOES DARK', VIEW.width / 2, VIEW.height / 2 - 66, 30, '#ffd98a', 900, 'center');
  text(ctx, `Days reached: ${state.day} · Nights survived: ${state.stats.nightsSurvived}`, VIEW.width / 2, VIEW.height / 2 - 24, 18, '#ffffff', 800, 'center');
  text(ctx, `Gloomhounds driven off: ${state.stats.threatsDefeated}`, VIEW.width / 2, VIEW.height / 2 + 8, 17, '#d9e6c8', 700, 'center');
  text(ctx, 'Press R to begin again', VIEW.width / 2, VIEW.height / 2 + 54, 19, '#ffe7ad', 900, 'center');
  ctx.restore();
}

export function drawGame(ctx, state) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawGround(ctx, state);
  drawPonds(ctx, state);
  drawGrassAndFlowers(ctx, state);
  drawBuildGhost(ctx, state);
  drawEntities(ctx, state);
  drawParticles(ctx, state);
  drawLighting(ctx, state);
  drawWeather(ctx, state);
  drawGatherPrompt(ctx, state);
  drawFloaters(ctx, state);
  drawHud(ctx, state);
  drawGameOver(ctx, state);
}
