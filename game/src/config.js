// Embervale — tuning and constants. One place holds every number the game
// balances on, so a balance change never means hunting through the logic.
export const CANVAS = { width: 1280, height: 720 };

export const WORLD = { width: 2400, height: 1600 };

export const DAY_SECONDS = 75;
export const NIGHT_SECONDS = 45;
export const CYCLE_SECONDS = DAY_SECONDS + NIGHT_SECONDS;
export const NIGHTS_TO_WIN = 3;

export const PLAYER = {
  radius: 16,
  speed: 230,
  maxHealth: 100,
  maxHunger: 100,
  hungerDrainPerSecond: 0.55,
  hungerDrainNightMultiplier: 1.6,
  starveDamagePerSecond: 3,
  regenNearFirePerSecond: 2.5,
  gatherRange: 96,
  swingRange: 78,
  swingArc: 1.9,
  swingDamage: 34,
  swingCooldownSeconds: 0.45,
};

export const GLOAMING = {
  radius: 15,
  baseSpeed: 62,
  speedPerNight: 9,
  touchDamage: 9,
  touchCooldownSeconds: 1.1,
  maxHealth: 50,
  fireDamagePerSecond: 26,
  spikeDamage: 30,
  spawnPerNight: 2,
};

export const FIRE = {
  lightRadius: 250,
  lanternRadius: 150,
  healRadius: 200,
};

// How close to Rin a build must be placed, and how far a resource may sit
// from the campfire clearing before the generator moves it elsewhere.
export const BUILD_RADIUS = 170;
export const CLEARING_RADIUS = 260;

export const RECIPES = {
  campfire: { name: 'Campfire', wood: 5, stone: 3, berry: 0, key: '1', blurb: 'Light that burns Gloamings' },
  wall: { name: 'Palisade', wood: 4, stone: 0, berry: 0, key: '2', blurb: 'Logs that block the dark' },
  spike: { name: 'Spike Trap', wood: 3, stone: 2, berry: 0, key: '3', blurb: 'Thorns that wound the dark' },
};

export const RESOURCE_YIELD = {
  tree: { kind: 'wood', hits: 3, perHit: 1 },
  rock: { kind: 'stone', hits: 3, perHit: 1 },
  bush: { kind: 'berry', hits: 1, perHit: 2 },
};

export const PALETTE = {
  grassLight: '#5d8a4a',
  grassDark: '#4c7440',
  grassDry: '#7a8a4d',
  dirt: '#8a6b4a',
  dirtDark: '#75583c',
  treeTrunk: '#6b4a2f',
  treeLeaf: '#2f6b33',
  treeLeafDark: '#245628',
  treeLeafAutumn: '#b07a2e',
  rock: '#8d8d94',
  rockDark: '#6f6f78',
  berry: '#c93a5e',
  bushLeaf: '#3d7a35',
  water: '#3f7d9e',
  waterDark: '#2f647f',
  playerCloak: '#b8452e',
  playerHood: '#8f3320',
  lanternGlow: '#ffb347',
  fireCore: '#ffd23e',
  fireMid: '#ff7b2e',
  fireEdge: '#d63c1e',
  gloamingBody: '#1c1633',
  gloamingEye: '#b18cff',
  wallWood: '#7a5230',
  spikeWood: '#c9a86a',
  nightSky: '#0a0d24',
  hudPanel: 'rgba(12, 16, 28, 0.78)',
  hudBorder: '#e8c97a',
  textLight: '#f5ecd7',
  textDim: '#c9bd9a',
  healthFill: '#e5484d',
  hungerFill: '#f5a623',
};

// World-generation seed used when the page is opened without a shot query:
// the staged screenshots use their own fixed seed instead.
export const DEFAULT_SEED = 20261130;
