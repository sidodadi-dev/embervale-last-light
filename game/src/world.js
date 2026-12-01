// Embervale — the valley itself: its clock, its day and night, the things
// that grow in it, and the fires and walls built on it. The world owns the
// data; entities.js owns how things move through it.
import {
  CLEARING_RADIUS,
  CYCLE_SECONDS,
  DAY_SECONDS,
  GLOAMING,
  NIGHT_SECONDS,
  RESOURCE_YIELD,
  WORLD,
} from './config.js';
import { hashNoise, int, mulberry32, range } from './random.js';

export const PHASE_DAY = 'day';
export const PHASE_DUSK = 'dusk';
export const PHASE_NIGHT = 'night';
export const PHASE_DAWN = 'dawn';

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    rng,
    clock: 0,
    day: 1,
    phase: PHASE_DAY,
    phaseChanged: false,
    resources: [],
    builds: [],
    gloamings: [],
    particles: [],
    floaters: [],
    decorations: [],
    pond: { x: WORLD.width * 0.78, y: WORLD.height * 0.24, radius: 130 },
    spawnedTonight: 0,
    nightSpawnTarget: 0,
    spawnTimer: 0,
    fireCrackleTimer: 0,
  };
  scatterDecorations(world);
  scatterResources(world, 26, 16, 14);
  return world;
}

function farFromCentre(x, y, minDistance) {
  const cx = WORLD.width / 2;
  const cy = WORLD.height / 2;
  return Math.hypot(x - cx, y - cy) >= minDistance;
}

function scatterDecorations(world) {
  const { rng } = world;
  for (let i = 0; i < 260; i += 1) {
    const x = range(rng, 40, WORLD.width - 40);
    const y = range(rng, 40, WORLD.height - 40);
    const kind = rng() < 0.62 ? 'grass' : rng() < 0.6 ? 'flower' : 'pebble';
    world.decorations.push({ kind, x, y, size: range(rng, 3, 7), sway: range(rng, 0, Math.PI * 2) });
  }
}

export function scatterResources(world, trees, rocks, bushes) {
  const { rng } = world;
  const place = (kind) => {
    for (let tries = 0; tries < 40; tries += 1) {
      const x = range(rng, 70, WORLD.width - 70);
      const y = range(rng, 70, WORLD.height - 70);
      if (!farFromCentre(x, y, CLEARING_RADIUS)) continue;
      if (Math.hypot(x - world.pond.x, y - world.pond.y) < world.pond.radius + 60) continue;
      if (world.resources.some((r) => Math.hypot(r.x - x, r.y - y) < 90)) continue;
      const yieldInfo = RESOURCE_YIELD[kind];
      world.resources.push({ kind, x, y, hp: yieldInfo.hits, maxHp: yieldInfo.hits, shake: 0, radius: kind === 'rock' ? 26 : 30 });
      return;
    }
  };
  for (let i = 0; i < trees; i += 1) place('tree');
  for (let i = 0; i < rocks; i += 1) place('rock');
  for (let i = 0; i < bushes; i += 1) place('bush');
}

/** Where the sun or moon sits in the sky, 0 at dawn and 1 at the next dawn. */
export function cycleFraction(world) {
  return (world.clock % CYCLE_SECONDS) / CYCLE_SECONDS;
}

/** 0 in full daylight, 1 in the depth of night; dusk and dawn blend between. */
export function darkness(world) {
  const t = world.clock % CYCLE_SECONDS;
  if (t < DAY_SECONDS - 10) return 0;
  if (t < DAY_SECONDS) return (t - (DAY_SECONDS - 10)) / 10;
  if (t < DAY_SECONDS + NIGHT_SECONDS - 10) return 1;
  if (t < CYCLE_SECONDS) return 1 - (t - (DAY_SECONDS + NIGHT_SECONDS - 10)) / 10;
  return 0;
}

export function phaseOf(world) {
  const t = world.clock % CYCLE_SECONDS;
  if (t < DAY_SECONDS - 10) return PHASE_DAY;
  if (t < DAY_SECONDS) return PHASE_DUSK;
  if (t < DAY_SECONDS + NIGHT_SECONDS - 10) return PHASE_NIGHT;
  return PHASE_DAWN;
}

/** Advance the clock one step; returns true when a new day dawns. */
export function advanceClock(world, dt, onEvent) {
  const before = world.phase;
  world.clock += dt;
  world.phase = phaseOf(world);
  if (world.phase !== before) {
    world.phaseChanged = true;
    if (world.phase === PHASE_DUSK) onEvent('dusk');
    if (world.phase === PHASE_NIGHT) {
      world.nightSpawnTarget = GLOAMING.spawnPerNight + world.day;
      world.spawnedTonight = 0;
      world.spawnTimer = 0;
      onEvent('nightfall');
    }
    if (world.phase === PHASE_DAWN) {
      world.day += 1;
      dawnRegrowth(world);
      onEvent('dawn');
    }
  }
  return world.phase === PHASE_DAWN && before !== PHASE_DAWN;
}

function dawnRegrowth(world) {
  const { rng } = world;
  // Each dawn a few new bushes sprout and a fallen tree or two grows back,
  // so a long run never strips the valley bare.
  scatterResources(world, int(rng, 1, 3), int(rng, 0, 2), int(rng, 2, 4));
  for (const resource of world.resources) {
    if (resource.kind === 'bush' && resource.hp < resource.maxHp) resource.hp = resource.maxHp;
  }
}

/** A campfire within `radius` of (x, y), or null. */
export function nearestCampfire(world, x, y, radius) {
  let best = null;
  let bestDistance = radius;
  for (const build of world.builds) {
    if (build.kind !== 'campfire') continue;
    const distance = Math.hypot(build.x - x, build.y - y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = build;
    }
  }
  return best;
}

export function isNight(world) {
  return world.phase === PHASE_NIGHT || world.phase === PHASE_DUSK;
}

export function addParticles(world, x, y, count, color, speed = 90) {
  const { rng } = world;
  for (let i = 0; i < count; i += 1) {
    const angle = rng() * Math.PI * 2;
    const velocity = range(rng, speed * 0.3, speed);
    world.particles.push({
      x, y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity - 30,
      life: range(rng, 0.4, 0.9),
      maxLife: 0.9,
      size: range(rng, 2, 5),
      color,
    });
  }
}

export function addFloater(world, x, y, text, color = '#f5ecd7') {
  world.floaters.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
}

export function updateParticles(world, dt) {
  for (const particle of world.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 60 * dt;
    particle.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const floater of world.floaters) {
    floater.y -= 34 * dt;
    floater.life -= dt;
  }
  world.floaters = world.floaters.filter((f) => f.life > 0);
  for (const resource of world.resources) {
    if (resource.shake > 0) resource.shake = Math.max(0, resource.shake - dt * 4);
  }
}

/** Grass mottle at world point (x, y): 0 dark, 1 light, for ground shading. */
export function groundShade(world, x, y) {
  return hashNoise(x / 170, y / 170, world.seed);
}
