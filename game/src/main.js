// Embervale — the game loop: it builds the state, steps the world, and draws
// the screen. Opened with ?shot=<name> it stages a screenshot scene instead
// of the title screen and keeps the fire flickering for the camera.
import { CANVAS, CYCLE_SECONDS, DEFAULT_SEED, NIGHTS_TO_WIN, PLAYER } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import {
  advanceClock,
  createWorld,
  updateParticles,
} from './world.js';
import {
  createPlayer,
  eatBerry,
  updateGloamings,
  updateNightSpawns,
  updatePlayer,
} from './entities.js';
import * as crafting from './crafting.js';
import {
  SCREEN_OVER,
  SCREEN_PLAY,
  SCREEN_TITLE,
  SCREEN_WIN,
  drawGameOver,
  drawHUD,
  drawTitle,
  drawWin,
  drawWorld,
  screenToWorld,
} from './render.js';
import { stageShot } from './stage.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const sound = new SoundBank();

function createState() {
  const state = {
    world: createWorld(DEFAULT_SEED),
    player: createPlayer(),
    camera: { x: 0, y: 0 },
    inventory: { wood: 0, stone: 0, berry: 0 },
    stats: { gathered: 0, built: 0, slain: 0 },
    screen: SCREEN_TITLE,
    paused: false,
    selectedBuild: null,
    now: 0,
    toastText: '',
    toastColor: '#f5ecd7',
    toastUntil: 0,
    input,
    sound,
    crafting,
    shotMode: null,
  };
  state.toast = (text, color = '#f5ecd7') => {
    state.toastText = text;
    state.toastColor = color;
    state.toastUntil = state.now + 2.8;
  };
  state.resetGame = (seed) => {
    state.world = createWorld(seed);
    state.player = createPlayer();
    state.inventory = { wood: 0, stone: 0, berry: 0 };
    state.stats = { gathered: 0, built: 0, slain: 0 };
    state.selectedBuild = null;
    state.paused = false;
    state.toastText = '';
  };
  return state;
}

const state = createState();

function onWorldEvent(event) {
  if (event === 'dusk') {
    state.toast('Dusk — night is coming. Get to your fire!', '#ffb347');
  } else if (event === 'nightfall') {
    state.toast(`Night ${state.world.day} — the Gloamings are coming`, '#b18cff');
    sound.nightfall();
  } else if (event === 'dawn') {
    if (state.world.day > NIGHTS_TO_WIN) {
      state.screen = SCREEN_WIN;
      sound.win();
    } else {
      state.toast(`Dawn of day ${state.world.day} — you survived the night!`, '#ffd23e');
      sound.dawn();
    }
  }
}

function handleKeys() {
  if (input.wasPressed('m')) {
    const muted = sound.toggleMute();
    state.toast(muted ? 'Sound off' : 'Sound on', '#c9bd9a');
  }
  if (state.screen === SCREEN_TITLE) {
    if (input.wasPressed('enter') || input.clicked) {
      sound.ensure();
      state.resetGame((Date.now() % 2147483647) + 1);
      state.screen = SCREEN_PLAY;
      state.toast('Gather wood, stone and berries — build before dusk', '#f5ecd7');
    }
    return;
  }
  if (state.screen === SCREEN_OVER || state.screen === SCREEN_WIN) {
    if (input.wasPressed('r') || input.wasPressed('enter')) {
      state.resetGame((Date.now() % 2147483647) + 1);
      state.screen = SCREEN_PLAY;
    }
    return;
  }
  if (input.wasPressed('p')) {
    state.paused = !state.paused;
  }
  if (state.paused) return;
  if (input.wasPressed('1')) crafting.selectBuild(state, 'campfire');
  if (input.wasPressed('2')) crafting.selectBuild(state, 'wall');
  if (input.wasPressed('3')) crafting.selectBuild(state, 'spike');
  if (input.wasPressed('q')) eatBerry(state);
  if (input.wasPressed('escape')) state.selectedBuild = null;
}

function update(dt) {
  if (state.screen !== SCREEN_PLAY || state.paused) return;
  advanceClock(state.world, dt, onWorldEvent);
  updatePlayer(state, input, dt, (sx, sy) => screenToWorld(state, sx, sy));
  updateGloamings(state, dt);
  updateNightSpawns(state, dt);
  updateParticles(state.world, dt);
  // A campfire crackles now and then when Rin stands near one.
  state.world.fireCrackleTimer -= dt;
  if (state.world.fireCrackleTimer <= 0) {
    state.world.fireCrackleTimer = 0.9 + Math.random() * 1.4;
    if (state.world.builds.some((b) => b.kind === 'campfire')) sound.fireCrackle();
  }
  if (state.player.health <= 0) {
    state.screen = SCREEN_OVER;
    sound.lose();
  }
}

function render() {
  ctx.clearRect(0, 0, CANVAS.width, CANVAS.height);
  if (state.screen === SCREEN_TITLE) {
    drawTitle(ctx, state);
  } else if (state.screen === SCREEN_OVER) {
    drawGameOver(ctx, state);
  } else if (state.screen === SCREEN_WIN) {
    drawWin(ctx, state);
  } else {
    drawWorld(ctx, state);
    drawHUD(ctx, state);
  }
}

let lastTimestamp = 0;
function frame(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000 || 0);
  lastTimestamp = timestamp;
  state.now += dt;
  handleKeys();
  // In shot mode the scene is staged and frozen: only the fire flickers.
  if (!state.shotMode) update(dt);
  render();
  input.endFrame();
  requestAnimationFrame(frame);
}

// A staged scene for screenshots: ?shot=cover|day|night|dawn.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  state.shotMode = shot;
  stageShot(shot, state);
  sound.muted = true;
}

window.__embervale = { state, screen: () => state.screen };
requestAnimationFrame(frame);
