// Embervale — crafting: what Rin can build from gathered wood and stone,
// what it costs, and where a build is allowed to stand.
import { BUILD_RADIUS, RECIPES } from './config.js';
import { addFloater, addParticles } from './world.js';
import { buildOrderOk } from './entities.js';

const BUILD_RADIUS_PX = {
  campfire: 34,
  wall: 30,
  spike: 30,
};

export function recipeFor(kind) {
  return RECIPES[kind] ?? null;
}

export function canAfford(inventory, kind) {
  const recipe = recipeFor(kind);
  if (!recipe) return false;
  return inventory.wood >= recipe.wood && inventory.stone >= recipe.stone && inventory.berry >= recipe.berry;
}

export function missingFor(inventory, kind) {
  const recipe = recipeFor(kind);
  if (!recipe) return [];
  const missing = [];
  if (inventory.wood < recipe.wood) missing.push(`${recipe.wood - inventory.wood} wood`);
  if (inventory.stone < recipe.stone) missing.push(`${recipe.stone - inventory.stone} stone`);
  if (inventory.berry < recipe.berry) missing.push(`${recipe.berry - inventory.berry} berry`);
  return missing;
}

/** Why a build cannot go at (x, y): null when the spot is fine. */
export function placementProblem(state, kind, x, y) {
  const { world, player } = state;
  if (Math.hypot(x - player.x, y - player.y) > BUILD_RADIUS) return 'Too far from Rin — build close by';
  if (Math.hypot(x - world.pond.x, y - world.pond.y) < world.pond.radius + 30) return 'Too wet — not in the pond';
  for (const build of world.builds) {
    if (Math.hypot(build.x - x, build.y - y) < 64) return 'Too close to another build';
  }
  for (const resource of world.resources) {
    if (Math.hypot(resource.x - x, resource.y - y) < 70) return 'Something grows there already';
  }
  if (!buildOrderOk(state, kind)) return 'Build a campfire first — the dark needs light';
  return null;
}

export function tryPlace(state, x, y) {
  const kind = state.selectedBuild;
  if (!kind) return false;
  const recipe = recipeFor(kind);
  if (!recipe) return false;
  if (!canAfford(state.inventory, kind)) {
    state.toast(`Need ${missingFor(state.inventory, kind).join(', ')}`, '#f5a623');
    return false;
  }
  const problem = placementProblem(state, kind, x, y);
  if (problem) {
    state.toast(problem, '#f5a623');
    return false;
  }
  state.inventory.wood -= recipe.wood;
  state.inventory.stone -= recipe.stone;
  state.inventory.berry -= recipe.berry;
  const build = {
    kind,
    x,
    y,
    radius: BUILD_RADIUS_PX[kind],
    hp: kind === 'spike' ? 60 : kind === 'wall' ? 120 : 9999,
    maxHp: kind === 'spike' ? 60 : kind === 'wall' ? 120 : 9999,
    born: state.world.clock,
  };
  state.world.builds.push(build);
  state.stats.built += 1;
  state.sound.build();
  addParticles(state.world, x, y, 14, '#ffe9a8', 120);
  addFloater(state.world, x, y - 30, `${recipe.name} built`, '#ffe9a8');
  if (kind === 'campfire') state.toast('The campfire burns — Gloamings fear its light', '#ffb347');
  return true;
}

export function selectBuild(state, kind) {
  if (!RECIPES[kind]) return;
  state.selectedBuild = state.selectedBuild === kind ? null : kind;
}

/** The build hotbar in order, for the HUD and the ghost preview. */
export function buildKinds() {
  return Object.keys(RECIPES);
}
