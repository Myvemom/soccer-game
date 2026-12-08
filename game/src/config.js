// Kickoff Cup — constants: the pitch, the teams, the physics, the match.
// One place for every number the game balances on, so tuning is a single edit.

export const PITCH = {
  width: 1000,
  height: 640,
  // Goal mouth (y range) and goal depth drawn behind the line.
  goalHalf: 52,
  goalDepth: 26,
  crossbar: 44, // ball height (z) under this counts as under the bar
  lineWidth: 3,
};

export const TEAMS = {
  home: {
    name: 'Harbour City',
    short: 'HAR',
    shirt: '#2563eb',
    shorts: '#f8fafc',
    socks: '#2563eb',
    trim: '#93c5fd',
    attacksRight: true,
  },
  away: {
    name: 'Ember Town',
    short: 'EMB',
    shirt: '#dc2626',
    shorts: '#1f2937',
    socks: '#dc2626',
    trim: '#fca5a5',
    attacksRight: false,
  },
};

// Formation anchors (x, y) as fractions of the pitch, for the team that
// attacks right. The away team mirrors them. Every outfield anchor sits in
// the team's own half — the forward just behind the centre spot — so a
// kick-off lines up like a kick-off, not a midfield pile-up.
// Order: GK, DF, DF, MF, FW.
export const FORMATION = [
  [0.05, 0.5],
  [0.2, 0.28],
  [0.2, 0.72],
  [0.34, 0.5],
  [0.46, 0.5],
];

export const PLAYER = {
  radius: 13,
  baseSpeed: 168, // pitch units per second
  sprintSpeed: 238,
  accel: 900,
  staminaMax: 100,
  sprintDrain: 22, // per second while sprinting
  chaseDrain: 6, // per second while an AI presses
  staminaRegen: 9, // per second while not sprinting
  tiredBelow: 15, // under this, speed and passes weaken
  kickCooldown: 0.35, // seconds between a player's touches
  stealRadius: 17,
  stealChance: 0.3, // per second of close pressing: dribbling past a
  // defender is possible, standing still next to one is not
};

export const BALL = {
  radius: 8,
  groundFriction: 0.62, // velocity kept per second on the ground
  airFriction: 0.9,
  gravity: 520, // z units per second squared
  bounce: 0.45,
  passSpeed: 420,
  shotSpeed: 640,
  maxSpeed: 780,
  dribbleOffset: 16, // how far ahead of the carrier the ball sits
};

export const MATCH = {
  realSeconds: 120, // a full match lasts 120 real seconds
  matchMinutes: 90, // shown as 0:00 -> 90:00
  goalCelebrateSeconds: 3.2,
};

export const SHOT = {
  // How close the carrier must be to the goal to shoot well.
  goodRange: 300,
  maxRange: 430,
  // How far off the perfect corner a shot can stray.
  aimError: 16,
};

export const CROWD = {
  rowsTop: 3,
  rowsBottom: 3,
  dotGap: 22,
};
