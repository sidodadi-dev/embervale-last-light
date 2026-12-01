// Embervale — everything the eye sees: the valley, its trees and fires, Rin
// and the Gloamings, the night that falls over them, and the HUD that tells
// Rin how she is doing. All drawing is plain canvas 2D, no images.
import {
  CANVAS,
  CYCLE_SECONDS,
  DAY_SECONDS,
  FIRE,
  NIGHTS_TO_WIN,
  NIGHT_SECONDS,
  PALETTE,
  PLAYER,
  RECIPES,
  WORLD,
} from './config.js';
import { darkness, groundShade, phaseOf } from './world.js';
import { buildKinds, canAfford, recipeFor } from './crafting.js';
import { gloamingsRemainingTonight } from './entities.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

let nightCanvas = null;
let nightContext = null;

function ensureNightCanvas() {
  if (!nightCanvas) {
    nightCanvas = document.createElement('canvas');
    nightCanvas.width = CANVAS.width;
    nightCanvas.height = CANVAS.height;
    nightContext = nightCanvas.getContext('2d');
  }
  return nightContext;
}

export function updateCamera(state) {
  const { player, camera } = state;
  const halfW = CANVAS.width / 2;
  const halfH = CANVAS.height / 2;
  camera.x = Math.min(WORLD.width - halfW, Math.max(halfW, player.x));
  camera.y = Math.min(WORLD.height - halfH, Math.max(halfH, player.y));
}

/** World point under a screen point, through the camera. */
export function screenToWorld(state, sx, sy) {
  return {
    x: sx + state.camera.x - CANVAS.width / 2,
    y: sy + state.camera.y - CANVAS.height / 2,
  };
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function drawGround(ctx, state) {
  const { camera } = state;
  const left = camera.x - CANVAS.width / 2 - 90;
  const top = camera.y - CANVAS.height / 2 - 90;
  const right = camera.x + CANVAS.width / 2 + 90;
  const bottom = camera.y + CANVAS.height / 2 + 90;
  ctx.fillStyle = PALETTE.grassLight;
  ctx.fillRect(left, top, right - left, bottom - top);
  // Mottled grass: a grid of soft patches from the world's value noise.
  const cell = 85;
  for (let gx = Math.floor(left / cell); gx <= right / cell; gx += 1) {
    for (let gy = Math.floor(top / cell); gy <= bottom / cell; gy += 1) {
      const shade = groundShade(state.world, gx * cell, gy * cell);
      if (shade < 0.32) {
        ctx.fillStyle = 'rgba(60, 100, 52, 0.35)';
        ctx.fillRect(gx * cell, gy * cell, cell, cell);
      } else if (shade > 0.72) {
        ctx.fillStyle = 'rgba(150, 160, 90, 0.28)';
        ctx.fillRect(gx * cell, gy * cell, cell, cell);
      }
    }
  }
  // The worn dirt clearing where Rin makes camp.
  ctx.fillStyle = PALETTE.dirt;
  ctx.beginPath();
  ctx.ellipse(WORLD.width / 2, WORLD.height / 2, 250, 190, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(117, 88, 60, 0.5)';
  ctx.beginPath();
  ctx.ellipse(WORLD.width / 2, WORLD.height / 2, 170, 120, 0, 0, Math.PI * 2);
  ctx.fill();
  // The pond, north-east of camp.
  const pond = state.world.pond;
  ctx.fillStyle = PALETTE.waterDark;
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.radius + 8, pond.radius * 0.72 + 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.water;
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.radius, pond.radius * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(pond.x - 20, pond.y - 8, pond.radius * 0.55, pond.radius * 0.3, -0.2, 0, Math.PI * 2);
  ctx.stroke();
  // Decorations: grass tufts, flowers, pebbles.
  for (const decoration of state.world.decorations) {
    if (decoration.x < left || decoration.x > right || decoration.y < top || decoration.y > bottom) continue;
    if (decoration.kind === 'grass') {
      ctx.strokeStyle = 'rgba(46, 96, 44, 0.8)';
      ctx.lineWidth = 2;
      const sway = Math.sin(state.now * 1.4 + decoration.sway) * 2;
      ctx.beginPath();
      ctx.moveTo(decoration.x, decoration.y);
      ctx.lineTo(decoration.x - 3 + sway, decoration.y - decoration.size * 2);
      ctx.moveTo(decoration.x, decoration.y);
      ctx.lineTo(decoration.x + 3 + sway, decoration.y - decoration.size * 2);
      ctx.stroke();
    } else if (decoration.kind === 'flower') {
      ctx.fillStyle = '#e8a7c3';
      ctx.beginPath();
      ctx.arc(decoration.x, decoration.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.arc(decoration.x, decoration.y, 1.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(120, 120, 128, 0.7)';
      ctx.beginPath();
      ctx.arc(decoration.x, decoration.y, decoration.size * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawTree(ctx, resource, now) {
  const shake = resource.shake > 0 ? Math.sin(now * 30) * resource.shake * 3 : 0;
  const x = resource.x + shake;
  const y = resource.y;
  const autumn = (resource.x * 7 + resource.y * 13) % 5 === 0;
  ctx.fillStyle = PALETTE.treeTrunk;
  ctx.fillRect(x - 5, y - 26, 10, 30);
  ctx.fillStyle = autumn ? PALETTE.treeLeafAutumn : PALETTE.treeLeafDark;
  ctx.beginPath();
  ctx.arc(x - 14, y - 34, 20, 0, Math.PI * 2);
  ctx.arc(x + 14, y - 34, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = autumn ? '#c98f3a' : PALETTE.treeLeaf;
  ctx.beginPath();
  ctx.arc(x, y - 52, 24, 0, Math.PI * 2);
  ctx.fill();
  if (resource.hp < resource.maxHp) {
    ctx.fillStyle = 'rgba(245, 236, 215, 0.9)';
    ctx.font = 'bold 13px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${resource.hp}/${resource.maxHp}`, x, y - 82);
  }
}

function drawRock(ctx, resource) {
  ctx.fillStyle = PALETTE.rockDark;
  ctx.beginPath();
  ctx.moveTo(resource.x - 26, resource.y + 8);
  ctx.lineTo(resource.x - 18, resource.y - 20);
  ctx.lineTo(resource.x + 4, resource.y - 28);
  ctx.lineTo(resource.x + 24, resource.y - 10);
  ctx.lineTo(resource.x + 20, resource.y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.rock;
  ctx.beginPath();
  ctx.moveTo(resource.x - 18, resource.y + 4);
  ctx.lineTo(resource.x - 12, resource.y - 16);
  ctx.lineTo(resource.x + 6, resource.y - 22);
  ctx.lineTo(resource.x + 18, resource.y - 6);
  ctx.lineTo(resource.x + 14, resource.y + 6);
  ctx.closePath();
  ctx.fill();
  if (resource.hp < resource.maxHp) {
    ctx.fillStyle = 'rgba(245, 236, 215, 0.9)';
    ctx.font = 'bold 13px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${resource.hp}/${resource.maxHp}`, resource.x, resource.y - 36);
  }
}

function drawBush(ctx, resource, now) {
  ctx.fillStyle = PALETTE.bushLeaf;
  ctx.beginPath();
  ctx.arc(resource.x - 12, resource.y - 6, 14, 0, Math.PI * 2);
  ctx.arc(resource.x + 12, resource.y - 6, 14, 0, Math.PI * 2);
  ctx.arc(resource.x, resource.y - 16, 16, 0, Math.PI * 2);
  ctx.fill();
  const berryCount = resource.hp;
  for (let i = 0; i < berryCount; i += 1) {
    const angle = (i / 3) * Math.PI * 2 + 0.5;
    ctx.fillStyle = PALETTE.berry;
    ctx.beginPath();
    ctx.arc(resource.x + Math.cos(angle) * 12, resource.y - 10 + Math.sin(angle) * 8, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  void now;
}

function drawFlame(ctx, x, y, now, scale = 1) {
  const flicker = Math.sin(now * 9) * 0.12 + Math.sin(now * 23) * 0.06;
  const s = scale * (1 + flicker);
  ctx.fillStyle = PALETTE.fireEdge;
  ctx.beginPath();
  ctx.moveTo(x - 16 * s, y);
  ctx.quadraticCurveTo(x - 10 * s, y - 26 * s, x, y - 34 * s);
  ctx.quadraticCurveTo(x + 10 * s, y - 26 * s, x + 16 * s, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.fireMid;
  ctx.beginPath();
  ctx.moveTo(x - 10 * s, y);
  ctx.quadraticCurveTo(x - 6 * s, y - 18 * s, x, y - 24 * s);
  ctx.quadraticCurveTo(x + 6 * s, y - 18 * s, x + 10 * s, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.fireCore;
  ctx.beginPath();
  ctx.moveTo(x - 5 * s, y);
  ctx.quadraticCurveTo(x - 3 * s, y - 10 * s, x, y - 14 * s);
  ctx.quadraticCurveTo(x + 3 * s, y - 10 * s, x + 5 * s, y);
  ctx.closePath();
  ctx.fill();
}

function drawCampfire(ctx, build, now) {
  ctx.fillStyle = PALETTE.rockDark;
  for (let i = 0; i < 7; i += 1) {
    const angle = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(build.x + Math.cos(angle) * 24, build.y + Math.sin(angle) * 16, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#5d3d22';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(build.x - 14, build.y - 4);
  ctx.lineTo(build.x + 14, build.y + 4);
  ctx.moveTo(build.x + 14, build.y - 4);
  ctx.lineTo(build.x - 14, build.y + 4);
  ctx.stroke();
  drawFlame(ctx, build.x, build.y - 2, now, 1.15);
}

function drawWall(ctx, build) {
  ctx.fillStyle = PALETTE.wallWood;
  for (let i = -1; i <= 1; i += 1) {
    const x = build.x + i * 18;
    ctx.beginPath();
    ctx.moveTo(x - 8, build.y + 18);
    ctx.lineTo(x - 8, build.y - 14);
    ctx.lineTo(x, build.y - 24);
    ctx.lineTo(x + 8, build.y - 14);
    ctx.lineTo(x + 8, build.y + 18);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(build.x - 27, build.y + 2, 54, 5);
  if (build.hp < build.maxHp) {
    ctx.fillStyle = 'rgba(245, 236, 215, 0.9)';
    ctx.font = 'bold 12px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.ceil(build.hp)}`, build.x, build.y - 32);
  }
}

function drawSpike(ctx, build) {
  ctx.fillStyle = '#8a6b3d';
  ctx.beginPath();
  ctx.ellipse(build.x, build.y + 8, 26, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.spikeWood;
  for (let i = -1; i <= 1; i += 1) {
    const x = build.x + i * 14;
    ctx.beginPath();
    ctx.moveTo(x - 6, build.y + 8);
    ctx.lineTo(x, build.y - 20);
    ctx.lineTo(x + 6, build.y + 8);
    ctx.closePath();
    ctx.fill();
  }
  if (build.hp < build.maxHp) {
    ctx.fillStyle = 'rgba(245, 236, 215, 0.9)';
    ctx.font = 'bold 12px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.ceil(build.hp)}`, build.x, build.y - 28);
  }
}

function drawGloaming(ctx, gloaming, now) {
  const wobble = Math.sin(now * 3 + gloaming.wobble) * 3;
  const x = gloaming.x + wobble;
  const y = gloaming.y + Math.sin(now * 2.2 + gloaming.wobble) * 2 - 6;
  ctx.fillStyle = gloaming.flash > 0 ? 'rgba(220, 200, 255, 0.95)' : 'rgba(28, 22, 51, 0.92)';
  ctx.beginPath();
  ctx.moveTo(x, y - 22);
  ctx.quadraticCurveTo(x + 16, y - 14, x + 13, y + 4);
  ctx.quadraticCurveTo(x + 6, y + 14, x, y + 10);
  ctx.quadraticCurveTo(x - 6, y + 14, x - 13, y + 4);
  ctx.quadraticCurveTo(x - 16, y - 14, x, y - 22);
  ctx.fill();
  // Two glowing eyes, the only light a Gloaming carries.
  ctx.fillStyle = PALETTE.gloamingEye;
  ctx.beginPath();
  ctx.arc(x - 5, y - 6, 3.2, 0, Math.PI * 2);
  ctx.arc(x + 5, y - 6, 3.2, 0, Math.PI * 2);
  ctx.fill();
  // A thin health wisp above a wounded one.
  if (gloaming.health < gloaming.maxHealth) {
    const ratio = Math.max(0, gloaming.health / gloaming.maxHealth);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(x - 16, y - 32, 32, 4);
    ctx.fillStyle = '#b18cff';
    ctx.fillRect(x - 16, y - 32, 32 * ratio, 4);
  }
}

function drawPlayer(ctx, state, now) {
  const { player } = state;
  const bob = player.moving ? Math.sin(now * 11) * 2 : Math.sin(now * 2) * 1;
  const x = player.x;
  const y = player.y + bob * 0.4;
  // Soft shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(x, player.y + 16, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = PALETTE.playerCloak;
  ctx.beginPath();
  ctx.moveTo(x - 13, y + 14);
  ctx.quadraticCurveTo(x - 15, y - 6, x - 7, y - 12);
  ctx.lineTo(x + 7, y - 12);
  ctx.quadraticCurveTo(x + 15, y - 6, x + 13, y + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
  ctx.fillRect(x - 13, y + 8, 26, 3);
  // Hood and face.
  ctx.fillStyle = PALETTE.playerHood;
  ctx.beginPath();
  ctx.arc(x, y - 16, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f0c9a0';
  ctx.beginPath();
  ctx.arc(x + player.facing * 3, y - 15, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.playerHood;
  ctx.beginPath();
  ctx.arc(x + player.facing * 3, y - 19, 7, Math.PI, Math.PI * 2);
  ctx.fill();
  // The lantern, swinging at Rin's side.
  const lanternX = x + player.facing * 20;
  const lanternY = y + 2 + Math.sin(now * 2.4) * 1.5;
  ctx.strokeStyle = '#5d3d22';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + player.facing * 10, y - 4);
  ctx.lineTo(lanternX, lanternY - 6);
  ctx.stroke();
  ctx.fillStyle = '#3a2c1c';
  ctx.fillRect(lanternX - 5, lanternY - 7, 10, 12);
  ctx.fillStyle = PALETTE.lanternGlow;
  ctx.beginPath();
  ctx.arc(lanternX, lanternY - 1, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // Lantern swing arc, while Rin strikes.
  if (player.swingTimer > 0) {
    const progress = 1 - player.swingTimer / 0.28;
    const start = player.swingAngle - PLAYER.swingArc + progress * PLAYER.swingArc * 2;
    ctx.strokeStyle = `rgba(255, 179, 71, ${0.9 - progress * 0.6})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, PLAYER.swingRange * 0.8, start, start + 0.9);
    ctx.stroke();
  }
  // Name tag, so the screenshots always name their hero.
  ctx.fillStyle = 'rgba(245, 236, 215, 0.95)';
  ctx.font = 'bold 13px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Rin', x, y - 36);
  // Hurt flash.
  if (player.hurtCooldown > 0.45) {
    ctx.fillStyle = 'rgba(229, 72, 77, 0.25)';
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(ctx, state) {
  for (const particle of state.world.particles) {
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 15px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  for (const floater of state.world.floaters) {
    ctx.globalAlpha = Math.max(0, floater.life / floater.maxLife);
    ctx.fillStyle = floater.color;
    ctx.fillText(floater.text, floater.x, floater.y);
  }
  ctx.globalAlpha = 1;
}

function drawBuildGhost(ctx, state) {
  const kind = state.selectedBuild;
  if (!kind) return;
  const { input } = state;
  const point = screenToWorld(state, input.mouse.x, input.mouse.y);
  const problem = state.crafting.placementProblem(state, kind, point.x, point.y);
  const affordable = canAfford(state.inventory, kind);
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = problem || !affordable ? '#e5484d' : '#7dd87d';
  if (kind === 'campfire') {
    ctx.beginPath();
    ctx.arc(point.x, point.y, 24, 0, Math.PI * 2);
    ctx.fill();
    drawFlame(ctx, point.x, point.y, state.now, 0.8);
  } else if (kind === 'wall') {
    ctx.fillRect(point.x - 27, point.y - 20, 54, 36);
  } else {
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(point.x + i * 14 - 6, point.y + 8);
      ctx.lineTo(point.x + i * 14, point.y - 20);
      ctx.lineTo(point.x + i * 14 + 6, point.y + 8);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = problem || !affordable ? '#e5484d' : '#7dd87d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(point.x, point.y, 40, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f5ecd7';
  ctx.font = 'bold 13px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(problem ?? recipeFor(kind).name, point.x, point.y - 48);
}

function drawNight(ctx, state) {
  const dark = darkness(state.world);
  if (dark <= 0.02) return;
  const night = ensureNightCanvas();
  night.clearRect(0, 0, CANVAS.width, CANVAS.height);
  night.fillStyle = `rgba(8, 10, 32, ${0.82 * dark})`;
  night.fillRect(0, 0, CANVAS.width, CANVAS.height);
  night.globalCompositeOperation = 'destination-out';
  const punch = (sx, sy, radius, strength) => {
    const gradient = night.createRadialGradient(sx, sy, 0, sx, sy, radius);
    gradient.addColorStop(0, `rgba(0, 0, 0, ${strength})`);
    gradient.addColorStop(0.7, `rgba(0, 0, 0, ${strength * 0.55})`);
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    night.fillStyle = gradient;
    night.beginPath();
    night.arc(sx, sy, radius, 0, Math.PI * 2);
    night.fill();
  };
  const toScreen = (wx, wy) => ({
    x: wx - state.camera.x + CANVAS.width / 2,
    y: wy - state.camera.y + CANVAS.height / 2,
  });
  const lantern = toScreen(state.player.x, state.player.y);
  punch(lantern.x, lantern.y, FIRE.lanternRadius, 0.95);
  for (const build of state.world.builds) {
    if (build.kind !== 'campfire') continue;
    const screen = toScreen(build.x, build.y);
    punch(screen.x, screen.y - 6, FIRE.lightRadius * (1 + Math.sin(state.now * 7) * 0.03), 1);
  }
  night.globalCompositeOperation = 'source-over';
  ctx.drawImage(nightCanvas, 0, 0);
}

/** The whole valley, in world space, with the night laid over it. */
export function drawWorld(ctx, state) {
  updateCamera(state);
  ctx.save();
  ctx.translate(-state.camera.x + CANVAS.width / 2, -state.camera.y + CANVAS.height / 2);
  drawGround(ctx, state);
  // Painter's order: everything that stands in the valley, sorted by feet.
  const drawables = [];
  for (const resource of state.world.resources) drawables.push({ y: resource.y, draw: () => {
    if (resource.kind === 'tree') drawTree(ctx, resource, state.now);
    else if (resource.kind === 'rock') drawRock(ctx, resource);
    else drawBush(ctx, resource, state.now);
  } });
  for (const build of state.world.builds) drawables.push({ y: build.y, draw: () => {
    if (build.kind === 'campfire') drawCampfire(ctx, build, state.now);
    else if (build.kind === 'wall') drawWall(ctx, build);
    else drawSpike(ctx, build);
  } });
  for (const gloaming of state.world.gloamings) drawables.push({ y: gloaming.y, draw: () => drawGloaming(ctx, gloaming, state.now) });
  drawables.push({ y: state.player.y, draw: () => drawPlayer(ctx, state, state.now) });
  drawables.sort((a, b) => a.y - b.y);
  for (const drawable of drawables) drawable.draw();
  drawParticles(ctx, state);
  drawBuildGhost(ctx, state);
  ctx.restore();
  drawNight(ctx, state);
}

function bar(ctx, x, y, width, height, ratio, fill, label, valueText) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  roundRect(ctx, x, y, width, height, 6);
  ctx.fill();
  ctx.fillStyle = fill;
  if (ratio > 0) {
    roundRect(ctx, x + 2, y + 2, (width - 4) * Math.max(0, Math.min(1, ratio)), height - 4, 4);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.textLight;
  ctx.font = 'bold 12px Trebuchet MS, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 8, y + height / 2 + 4);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + width - 8, y + height / 2 + 4);
  ctx.textAlign = 'left';
}

function drawDial(ctx, state) {
  const cx = CANVAS.width / 2;
  const cy = 34;
  const radius = 22;
  const fraction = ((state.world.clock % CYCLE_SECONDS) / CYCLE_SECONDS + 0.25) % 1;
  const angle = fraction * Math.PI * 2 - Math.PI / 2;
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 8, 0, Math.PI * 2);
  ctx.stroke();
  // Sky arc: gold by day, indigo by night.
  ctx.strokeStyle = darkness(state.world) > 0.5 ? '#7d8fd4' : '#ffd23e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI);
  ctx.stroke();
  const dotX = cx + Math.cos(angle) * radius;
  const dotY = cy + Math.sin(angle) * radius;
  ctx.fillStyle = darkness(state.world) > 0.5 ? '#dfe6ff' : '#ffd23e';
  ctx.beginPath();
  ctx.arc(dotX, dotY, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.textLight;
  ctx.font = 'bold 13px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  const phase = phaseOf(state.world);
  const phaseLabel = phase === 'day' ? 'Day' : phase === 'dusk' ? 'Dusk — night soon' : phase === 'night' ? 'Night' : 'Dawn';
  ctx.fillText(`Day ${state.world.day} · ${phaseLabel}`, cx, cy + radius + 26);
  ctx.textAlign = 'left';
}

function drawInventorySlot(ctx, x, y, icon, count, label, selected) {
  ctx.fillStyle = selected ? 'rgba(232, 201, 122, 0.9)' : PALETTE.hudPanel;
  roundRect(ctx, x, y, 64, 56, 8);
  ctx.fill();
  ctx.strokeStyle = selected ? '#fff3c4' : PALETTE.hudBorder;
  ctx.lineWidth = selected ? 3 : 1.5;
  roundRect(ctx, x, y, 64, 56, 8);
  ctx.stroke();
  ctx.font = '20px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(icon, x + 32, y + 26);
  ctx.fillStyle = PALETTE.textLight;
  ctx.font = 'bold 14px Trebuchet MS, sans-serif';
  ctx.fillText(`${count}`, x + 32, y + 46);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '11px Trebuchet MS, sans-serif';
  ctx.fillText(label, x + 32, y + 70);
  ctx.textAlign = 'left';
}

export function drawHUD(ctx, state) {
  const { player } = state;
  // Top-left: health and hunger.
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, 14, 12, 250, 66, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1.5;
  roundRect(ctx, 14, 12, 250, 66, 10);
  ctx.stroke();
  bar(ctx, 24, 20, 230, 20, player.health / PLAYER.maxHealth, PALETTE.healthFill, '♥ Health', `${Math.ceil(player.health)}`);
  bar(ctx, 24, 48, 230, 20, player.hunger / PLAYER.maxHunger, PALETTE.hungerFill, '🍖 Hunger', `${Math.ceil(player.hunger)}`);
  drawDial(ctx, state);
  // Top-right: the run's score.
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, CANVAS.width - 264, 12, 250, 66, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudBorder;
  roundRect(ctx, CANVAS.width - 264, 12, 250, 66, 10);
  ctx.stroke();
  ctx.fillStyle = PALETTE.textLight;
  ctx.font = 'bold 13px Trebuchet MS, sans-serif';
  ctx.fillText(`Nights survived: ${state.world.day - 1} / ${NIGHTS_TO_WIN}`, CANVAS.width - 252, 32);
  ctx.fillText(`Gathered: ${state.stats.gathered}   Built: ${state.stats.built}   Banished: ${state.stats.slain}`, CANVAS.width - 252, 54);
  if (state.world.phase === 'night') {
    ctx.fillStyle = '#b18cff';
    ctx.font = 'bold 13px Trebuchet MS, sans-serif';
    ctx.fillText(`Gloamings tonight: ${gloamingsRemainingTonight(state)}`, CANVAS.width - 252, 72);
  }
  // Bottom-left: inventory.
  const inv = state.inventory;
  drawInventorySlot(ctx, 14, CANVAS.height - 78, '🪵', inv.wood, 'Wood', false);
  drawInventorySlot(ctx, 86, CANVAS.height - 78, '🪨', inv.stone, 'Stone', false);
  drawInventorySlot(ctx, 158, CANVAS.height - 78, '🫐', inv.berry, 'Berry', false);
  // Bottom-centre: build hotbar.
  const kinds = buildKinds();
  const hotbarWidth = kinds.length * 108 + 12;
  const hotbarX = (CANVAS.width - hotbarWidth) / 2;
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, hotbarX, CANVAS.height - 78, hotbarWidth, 56, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudBorder;
  roundRect(ctx, hotbarX, CANVAS.height - 78, hotbarWidth, 56, 10);
  ctx.stroke();
  kinds.forEach((kind, index) => {
    const recipe = recipeFor(kind);
    const x = hotbarX + 6 + index * 108;
    const selected = state.selectedBuild === kind;
    const affordable = canAfford(inv, kind);
    ctx.fillStyle = selected ? 'rgba(232, 201, 122, 0.35)' : 'rgba(255, 255, 255, 0.06)';
    roundRect(ctx, x, CANVAS.height - 72, 102, 44, 7);
    ctx.fill();
    ctx.fillStyle = affordable ? PALETTE.textLight : '#8a7f68';
    ctx.font = 'bold 13px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`[${recipe.key}] ${recipe.name}`, x + 51, CANVAS.height - 54);
    ctx.font = '12px Trebuchet MS, sans-serif';
    ctx.fillStyle = PALETTE.textDim;
    ctx.fillText(`${recipe.wood}🪵 ${recipe.stone}🪨`, x + 51, CANVAS.height - 36);
    ctx.textAlign = 'left';
  });
  // Objective line, bottom-right.
  ctx.fillStyle = PALETTE.textLight;
  ctx.font = 'bold 13px Trebuchet MS, sans-serif';
  ctx.textAlign = 'right';
  const objective = state.world.phase === 'night' || state.world.phase === 'dusk'
    ? 'Night falls — stay in the firelight!'
    : 'Gather by day — build before dusk';
  ctx.fillText(objective, CANVAS.width - 16, CANVAS.height - 92);
  ctx.font = '12px Trebuchet MS, sans-serif';
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('WASD move · Click gather / swing · E gather · Q eat berry · 1-3 build · P pause', CANVAS.width - 16, CANVAS.height - 16);
  ctx.textAlign = 'left';
  // Toast message under the dial.
  if (state.toastText && state.toastUntil > state.now) {
    ctx.globalAlpha = Math.min(1, (state.toastUntil - state.now) / 0.4);
    ctx.fillStyle = state.toastColor;
    ctx.font = 'bold 15px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.toastText, CANVAS.width / 2, 108);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
  // Paused banner.
  if (state.paused) {
    ctx.fillStyle = 'rgba(8, 10, 24, 0.6)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.fillStyle = PALETTE.textLight;
    ctx.font = 'bold 44px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Paused', CANVAS.width / 2, CANVAS.height / 2);
    ctx.font = '16px Trebuchet MS, sans-serif';
    ctx.fillText('Press P to keep surviving', CANVAS.width / 2, CANVAS.height / 2 + 34);
    ctx.textAlign = 'left';
  }
}

function overlayPanel(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(8, 10, 24, 0.72)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, CANVAS.width / 2 - 330, CANVAS.height / 2 - 190, 660, 380, 16);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  roundRect(ctx, CANVAS.width / 2 - 330, CANVAS.height / 2 - 190, 660, 380, 16);
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.font = 'bold 40px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, CANVAS.width / 2, CANVAS.height / 2 - 120);
  ctx.fillStyle = PALETTE.textLight;
  ctx.font = '16px Trebuchet MS, sans-serif';
  lines.forEach((line, index) => {
    ctx.fillText(line, CANVAS.width / 2, CANVAS.height / 2 - 70 + index * 28);
  });
  ctx.textAlign = 'left';
}

export function drawTitle(ctx, state) {
  drawWorld(ctx, state);
  overlayPanel(ctx, 'EMBERVALE', [
    'Last Light of the Hollow',
    '',
    'Rin keeps the last lantern in the valley. By day, gather',
    'wood, stone and berries. Before dusk, build a campfire,',
    'raise palisades, set spike traps — then survive the night,',
    'when the Gloamings come for the light.',
    '',
    'Survive 3 nights to see the dawn.',
    '',
    'Click or press Enter to begin',
  ], PALETTE.hudBorder);
}

export function drawGameOver(ctx, state) {
  drawWorld(ctx, state);
  overlayPanel(ctx, 'THE LIGHT GOES OUT', [
    `Rin survived ${state.world.day - 1} night${state.world.day - 1 === 1 ? '' : 's'} in Embervale.`,
    `Gathered ${state.stats.gathered} · built ${state.stats.built} · banished ${state.stats.slain} Gloamings.`,
    '',
    'The valley keeps its dark — this time.',
    '',
    'Press R to try again',
  ], '#e5484d');
}

export function drawWin(ctx, state) {
  drawWorld(ctx, state);
  overlayPanel(ctx, 'DAWN BREAKS', [
    'Three nights survived. The Gloamings scatter before',
    'the sunrise, and Embervale keeps its last light.',
    '',
    `Gathered ${state.stats.gathered} · built ${state.stats.built} · banished ${state.stats.slain} Gloamings.`,
    '',
    'Rin did it. The valley is hers again.',
    '',
    'Press R to play again',
  ], '#ffd23e');
}
