// Embervale — screenshot staging. Each named scene reconfigures the real
// game state (the same world, player and renderer a player sees) to a
// moment worth showing, then lets the normal render loop draw it. Nothing
// here is a mock: the cover is a real dusk in Embervale, with a real fire,
// real walls, real traps and real Gloamings closing in.
import { CYCLE_SECONDS, DAY_SECONDS, WORLD } from './config.js';
import { SCREEN_PLAY, SCREEN_WIN } from './render.js';

const CENTRE_X = WORLD.width / 2;
const CENTRE_Y = WORLD.height / 2;

function buildCamp(state, withWalls) {
  const { world } = state;
  world.builds.push(
    { kind: 'campfire', x: CENTRE_X, y: CENTRE_Y + 40, radius: 34, hp: 9999, maxHp: 9999, born: 0 },
  );
  if (!withWalls) return;
  world.builds.push(
    { kind: 'wall', x: CENTRE_X - 150, y: CENTRE_Y - 60, radius: 30, hp: 120, maxHp: 120, born: 0 },
    { kind: 'wall', x: CENTRE_X + 150, y: CENTRE_Y - 60, radius: 30, hp: 96, maxHp: 120, born: 0 },
    { kind: 'spike', x: CENTRE_X - 120, y: CENTRE_Y + 150, radius: 30, hp: 60, maxHp: 60, born: 0 },
    { kind: 'spike', x: CENTRE_X + 120, y: CENTRE_Y + 150, radius: 30, hp: 44, maxHp: 60, born: 0 },
  );
}

function placeGloaming(state, dx, dy, health = 50) {
  state.world.gloamings.push({
    x: CENTRE_X + dx,
    y: CENTRE_Y + dy,
    radius: 15,
    health,
    maxHealth: 50,
    speed: 62,
    touchCooldown: 0,
    wobble: 0.6,
    flash: 0,
  });
}

function stageCover(state) {
  state.resetGame(20261130);
  const { world, player } = state;
  world.clock = DAY_SECONDS - 3;
  world.day = 2;
  world.phase = 'dusk';
  player.x = CENTRE_X + 40;
  player.y = CENTRE_Y + 130;
  player.health = 82;
  player.hunger = 64;
  player.swingTimer = 0.2;
  player.swingAngle = -0.7;
  state.inventory = { wood: 14, stone: 9, berry: 6 };
  state.stats = { gathered: 23, built: 4, slain: 3 };
  buildCamp(state, true);
  placeGloaming(state, -320, -180);
  placeGloaming(state, 330, -120, 38);
  placeGloaming(state, 180, 300, 50);
  // A tree mid-chop beside Rin, and the wood it just gave her.
  const tree = world.resources.find((r) => r.kind === 'tree');
  if (tree) {
    tree.x = CENTRE_X - 90;
    tree.y = CENTRE_Y + 60;
    tree.hp = 1;
  }
  world.floaters.push({ x: CENTRE_X - 90, y: CENTRE_Y + 10, text: '+1 Wood', color: '#ffe9a8', life: 1.1, maxLife: 1.1 });
  state.toast('Dusk — the Gloamings are coming. Hold the firelight!', '#ffb347');
  state.screen = SCREEN_PLAY;
}

function stageDay(state) {
  state.resetGame(20261130);
  const { world, player } = state;
  world.clock = 18;
  world.day = 1;
  world.phase = 'day';
  player.x = CENTRE_X + 30;
  player.y = CENTRE_Y + 110;
  player.health = 100;
  player.hunger = 88;
  player.swingTimer = 0.22;
  player.swingAngle = -1.1;
  state.inventory = { wood: 4, stone: 2, berry: 3 };
  state.stats = { gathered: 9, built: 0, slain: 0 };
  const tree = world.resources.find((r) => r.kind === 'tree');
  if (tree) {
    tree.x = CENTRE_X - 80;
    tree.y = CENTRE_Y + 40;
    tree.hp = 2;
  }
  const bush = world.resources.find((r) => r.kind === 'bush');
  if (bush) {
    bush.x = CENTRE_X + 190;
    bush.y = CENTRE_Y + 170;
  }
  state.toast('Morning in Embervale — gather before dusk', '#f5ecd7');
  state.screen = SCREEN_PLAY;
}

function stageNight(state) {
  state.resetGame(20261130);
  const { world, player } = state;
  world.clock = DAY_SECONDS + 10;
  world.day = 2;
  world.phase = 'night';
  world.nightSpawnTarget = 6;
  world.spawnedTonight = 5;
  player.x = CENTRE_X + 20;
  player.y = CENTRE_Y + 120;
  player.health = 61;
  player.hunger = 52;
  player.swingTimer = 0.24;
  player.swingAngle = 0.9;
  state.inventory = { wood: 6, stone: 4, berry: 2 };
  state.stats = { gathered: 31, built: 5, slain: 4 };
  buildCamp(state, true);
  placeGloaming(state, -200, -140, 26);
  placeGloaming(state, 240, -90);
  placeGloaming(state, -300, 160, 44);
  placeGloaming(state, 300, 220);
  placeGloaming(state, 60, -260, 18);
  state.toast('Night 2 — stay in the firelight!', '#b18cff');
  state.screen = SCREEN_PLAY;
}

function stageDawn(state) {
  state.resetGame(20261130);
  const { world, player } = state;
  // The very last second of the cycle: the dark is nearly gone, so the
  // valley behind the victory panel reads as morning, not midnight.
  world.clock = CYCLE_SECONDS - 1;
  world.day = 4;
  world.phase = 'dawn';
  player.x = CENTRE_X + 40;
  player.y = CENTRE_Y + 130;
  player.health = 74;
  player.hunger = 58;
  state.inventory = { wood: 9, stone: 5, berry: 4 };
  state.stats = { gathered: 58, built: 9, slain: 11 };
  buildCamp(state, true);
  state.screen = SCREEN_WIN;
}

/**
 * Set the game to the named scene (cover, day, night or dawn; anything else
 * is the cover) and return the screen to draw over it.
 */
export function stageShot(name, state) {
  if (name === 'day') stageDay(state);
  else if (name === 'night') stageNight(state);
  else if (name === 'dawn') stageDawn(state);
  else stageCover(state);
  return state.screen;
}
