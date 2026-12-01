// Embervale — Rin and the Gloamings: how the player moves, gathers and
// swings the lantern, and how the night's creatures hunt, burn and die.
import {
  FIRE,
  GLOAMING,
  PLAYER,
  RESOURCE_YIELD,
  WORLD,
} from './config.js';
import { addFloater, addParticles, nearestCampfire } from './world.js';

export function createPlayer() {
  return {
    x: WORLD.width / 2,
    y: WORLD.height / 2 + 60,
    radius: PLAYER.radius,
    facing: 1,
    moving: false,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    swingTimer: 0,
    swingAngle: 0,
    swingCooldown: 0,
    hurtCooldown: 0,
    gatherCooldown: 0,
    steps: 0,
  };
}

function clampToWorld(entity, radius) {
  entity.x = Math.min(WORLD.width - radius, Math.max(radius, entity.x));
  entity.y = Math.min(WORLD.height - radius, Math.max(radius, entity.y));
}

/** Circle-vs-circle push-out against trees, rocks, walls and the pond edge. */
function collideSolids(state, entity) {
  const { world } = state;
  for (const resource of world.resources) {
    if (resource.kind === 'bush') continue;
    const dx = entity.x - resource.x;
    const dy = entity.y - resource.y;
    const distance = Math.hypot(dx, dy);
    const min = entity.radius + resource.radius - 6;
    if (distance > 0 && distance < min) {
      entity.x = resource.x + (dx / distance) * min;
      entity.y = resource.y + (dy / distance) * min;
    }
  }
  for (const build of world.builds) {
    if (build.kind !== 'wall') continue;
    const dx = entity.x - build.x;
    const dy = entity.y - build.y;
    const distance = Math.hypot(dx, dy);
    const min = entity.radius + build.radius - 4;
    if (distance > 0 && distance < min) {
      entity.x = build.x + (dx / distance) * min;
      entity.y = build.y + (dy / distance) * min;
    }
  }
}

export function nearestResourceInRange(world, x, y, rangePx) {
  let best = null;
  let bestDistance = rangePx;
  for (const resource of world.resources) {
    const distance = Math.hypot(resource.x - x, resource.y - y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = resource;
    }
  }
  return best;
}

function chopResource(state, resource) {
  const { world, sound } = state;
  const yieldInfo = RESOURCE_YIELD[resource.kind];
  resource.hp -= 1;
  resource.shake = 1;
  sound.chop();
  addParticles(world, resource.x, resource.y - 10, 6, resource.kind === 'tree' ? '#7a9a4a' : resource.kind === 'rock' ? '#b9b9c2' : '#c93a5e', 70);
  if (resource.hp > 0) return;
  const gained = yieldInfo.perHit * yieldInfo.hits;
  state.inventory[yieldInfo.kind] += gained;
  state.stats.gathered += gained;
  addFloater(world, resource.x, resource.y - 34, `+${gained} ${yieldInfo.kind}`, '#ffe9a8');
  addParticles(world, resource.x, resource.y, 12, '#ffe9a8', 110);
  sound.pickup();
  world.resources = world.resources.filter((r) => r !== resource);
}

function swingLantern(state, angle) {
  const { world, player, sound } = state;
  player.swingTimer = 0.28;
  player.swingAngle = angle;
  player.swingCooldown = PLAYER.swingCooldownSeconds;
  sound.swing();
  let hitAny = false;
  for (const gloaming of world.gloamings) {
    const dx = gloaming.x - player.x;
    const dy = gloaming.y - player.y;
    const distance = Math.hypot(dx, dy);
    if (distance > PLAYER.swingRange + gloaming.radius) continue;
    const toTarget = Math.atan2(dy, dx);
    let diff = Math.abs(toTarget - angle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > PLAYER.swingArc) continue;
    hitAny = true;
    damageGloaming(state, gloaming, PLAYER.swingDamage);
    const push = 260;
    gloaming.x += Math.cos(toTarget) * push * 0.12;
    gloaming.y += Math.sin(toTarget) * push * 0.12;
  }
  if (hitAny) sound.hit();
}

export function updatePlayer(state, input, dt, worldPoint) {
  const { player, world, sound } = state;
  const move = input.moveVector();
  player.moving = move.x !== 0 || move.y !== 0;
  if (player.moving) {
    player.x += move.x * PLAYER.speed * dt;
    player.y += move.y * PLAYER.speed * dt;
    player.facing = move.x !== 0 ? Math.sign(move.x) : player.facing;
    player.steps += dt;
  }
  clampToWorld(player, player.radius);
  collideSolids(state, player);

  if (player.swingTimer > 0) player.swingTimer -= dt;
  if (player.swingCooldown > 0) player.swingCooldown -= dt;
  if (player.hurtCooldown > 0) player.hurtCooldown -= dt;
  if (player.gatherCooldown > 0) player.gatherCooldown -= dt;

  // Hunger always falls; faster at night. Starving hurts.
  const drain = PLAYER.hungerDrainPerSecond * (world.phase === 'night' || world.phase === 'dusk' ? PLAYER.hungerDrainNightMultiplier : 1);
  player.hunger = Math.max(0, player.hunger - drain * dt);
  if (player.hunger <= 0) {
    player.health = Math.max(0, player.health - PLAYER.starveDamagePerSecond * dt);
  }
  // A campfire's warmth slowly mends Rin.
  const fire = nearestCampfire(world, player.x, player.y, FIRE.healRadius);
  if (fire && player.health > 0) {
    player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.regenNearFirePerSecond * dt);
  }

  const click = input.takeClick();
  if (click && worldPoint) {
    const point = worldPoint(click.x, click.y);
    // A selected build always wins the click: Rin is placing, not swinging.
    if (state.selectedBuild) {
      state.crafting.tryPlace(state, point.x, point.y);
      return;
    }
    const resource = nearestResourceInRange(world, point.x, point.y, PLAYER.gatherRange);
    const distanceToClick = Math.hypot(point.x - player.x, point.y - player.y);
    if (resource && Math.hypot(resource.x - player.x, resource.y - player.y) <= PLAYER.gatherRange + 30) {
      if (player.gatherCooldown <= 0) {
        player.gatherCooldown = 0.28;
        player.swingAngle = Math.atan2(resource.y - player.y, resource.x - player.x);
        player.swingTimer = 0.22;
        chopResource(state, resource);
      }
    } else if (distanceToClick <= PLAYER.swingRange + 40 && player.swingCooldown <= 0) {
      swingLantern(state, Math.atan2(point.y - player.y, point.x - player.x));
    }
  }
  if (input.wasPressed('e')) {
    const resource = nearestResourceInRange(world, player.x, player.y, PLAYER.gatherRange);
    if (resource && player.gatherCooldown <= 0) {
      player.gatherCooldown = 0.28;
      player.swingAngle = Math.atan2(resource.y - player.y, resource.x - player.x);
      player.swingTimer = 0.22;
      chopResource(state, resource);
    }
  }
}

export function eatBerry(state) {
  const { player, sound } = state;
  if (state.inventory.berry <= 0) {
    state.toast('No berries — pick a bush first', '#f5a623');
    return false;
  }
  if (player.hunger >= PLAYER.maxHunger && player.health >= PLAYER.maxHealth) {
    state.toast('Already full', '#c9bd9a');
    return false;
  }
  state.inventory.berry -= 1;
  player.hunger = Math.min(PLAYER.maxHunger, player.hunger + 28);
  player.health = Math.min(PLAYER.maxHealth, player.health + 6);
  sound.eat();
  addFloater(state.world, player.x, player.y - 30, '+28 hunger', '#ff9db4');
  return true;
}

export function spawnGloaming(state) {
  const { world, player } = state;
  const angle = Math.random() * Math.PI * 2;
  const distance = 560 + Math.random() * 220;
  const x = Math.min(WORLD.width - 40, Math.max(40, player.x + Math.cos(angle) * distance));
  const y = Math.min(WORLD.height - 40, Math.max(40, player.y + Math.sin(angle) * distance));
  const health = GLOAMING.maxHealth + (world.day - 1) * 12;
  world.gloamings.push({
    x, y,
    radius: GLOAMING.radius,
    health,
    maxHealth: health,
    speed: GLOAMING.baseSpeed + (world.day - 1) * GLOAMING.speedPerNight,
    touchCooldown: 0,
    wobble: Math.random() * Math.PI * 2,
    flash: 0,
  });
  world.spawnedTonight += 1;
}

export function damageGloaming(state, gloaming, amount) {
  const { world, sound } = state;
  gloaming.health -= amount;
  gloaming.flash = 0.18;
  addParticles(world, gloaming.x, gloaming.y, 8, '#b18cff', 120);
  if (gloaming.health <= 0) {
    world.gloamings = world.gloamings.filter((g) => g !== gloaming);
    state.stats.slain += 1;
    addFloater(world, gloaming.x, gloaming.y - 20, 'Gloaming banished', '#b18cff');
    addParticles(world, gloaming.x, gloaming.y, 18, '#8f7bff', 160);
    sound.gloamingDie();
  }
}

export function damagePlayer(state, amount) {
  const { player, sound } = state;
  if (player.hurtCooldown > 0 || player.health <= 0) return;
  player.health = Math.max(0, player.health - amount);
  player.hurtCooldown = 0.7;
  sound.hurt();
  addParticles(state.world, player.x, player.y, 10, '#e5484d', 130);
}

export function updateGloamings(state, dt) {
  const { world, player } = state;
  for (const gloaming of [...world.gloamings]) {
    if (gloaming.flash > 0) gloaming.flash -= dt;
    if (gloaming.touchCooldown > 0) gloaming.touchCooldown -= dt;
    gloaming.wobble += dt * 2.2;
    const dx = player.x - gloaming.x;
    const dy = player.y - gloaming.y;
    const distance = Math.hypot(dx, dy) || 1;
    let speed = gloaming.speed;
    // Campfire light burns and slows them.
    const fire = nearestCampfire(world, gloaming.x, gloaming.y, FIRE.lightRadius);
    if (fire) {
      speed *= 0.45;
      gloaming.health -= GLOAMING.fireDamagePerSecond * dt;
      if (Math.random() < dt * 6) {
        addParticles(world, gloaming.x, gloaming.y - 8, 1, '#ffb347', 40);
      }
      if (gloaming.health <= 0) {
        damageGloaming(state, gloaming, 0);
        continue;
      }
    }
    // Spike traps wound anything that steps on them.
    for (const build of world.builds) {
      if (build.kind !== 'spike' || build.hp <= 0) continue;
      if (Math.hypot(gloaming.x - build.x, gloaming.y - build.y) < build.radius + gloaming.radius) {
        damageGloaming(state, gloaming, GLOAMING.spikeDamage * dt * 2.4);
        build.hp -= dt * 14;
        if (build.hp <= 0) {
          world.builds = world.builds.filter((b) => b !== build);
          addParticles(world, build.x, build.y, 10, '#c9a86a', 100);
        }
        break;
      }
    }
    if (!world.gloamings.includes(gloaming)) continue;
    // Walls block them: slide around the log line instead of passing through.
    let nx = gloaming.x + (dx / distance) * speed * dt + Math.cos(gloaming.wobble) * 14 * dt;
    let ny = gloaming.y + (dy / distance) * speed * dt + Math.sin(gloaming.wobble) * 14 * dt;
    for (const build of world.builds) {
      if (build.kind !== 'wall') continue;
      const bdx = nx - build.x;
      const bdy = ny - build.y;
      const bdist = Math.hypot(bdx, bdy);
      const min = build.radius + gloaming.radius - 4;
      if (bdist > 0 && bdist < min) {
        nx = build.x + (bdx / bdist) * min;
        ny = build.y + (bdy / bdist) * min;
      }
    }
    gloaming.x = Math.min(WORLD.width - 20, Math.max(20, nx));
    gloaming.y = Math.min(WORLD.height - 20, Math.max(20, ny));
    // A touch in the dark hurts.
    if (distance < player.radius + gloaming.radius + 2 && gloaming.touchCooldown <= 0) {
      damagePlayer(state, GLOAMING.touchDamage);
      gloaming.touchCooldown = GLOAMING.touchCooldownSeconds;
      const push = 60;
      gloaming.x -= (dx / distance) * push;
      gloaming.y -= (dy / distance) * push;
    }
  }
}

export function updateNightSpawns(state, dt) {
  const { world } = state;
  if (world.phase !== 'night') return;
  if (world.spawnedTonight >= world.nightSpawnTarget) return;
  world.spawnTimer -= dt;
  if (world.spawnTimer <= 0) {
    spawnGloaming(state);
    world.spawnTimer = 2.2;
  }
}

/** How many Gloamings still lurk tonight, for the HUD's night counter. */
export function gloamingsRemainingTonight(state) {
  const { world } = state;
  return Math.max(0, world.nightSpawnTarget - world.spawnedTonight) + world.gloamings.length;
}

// A campfire must exist before walls and spikes make sense; keep the rule in
// one place so the HUD and the build ghost agree.
export function buildOrderOk(state, kind) {
  if (kind === 'campfire') return true;
  return state.world.builds.some((b) => b.kind === 'campfire');
}
