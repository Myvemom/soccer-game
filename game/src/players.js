// Kickoff Cup — the players: who they are, how they move, how stamina
// rewards shaping a move instead of chasing the ball.

import { PLAYER, TEAMS } from './config.js';
import { clamp } from './random.js';
import { kickoffSpots, keepInPitch } from './world.js';

let nextId = 1;

export function makePlayer(teamKey, index, role) {
  const team = TEAMS[teamKey];
  return {
    id: nextId++,
    team: teamKey,
    role, // 'GK' | 'DF' | 'MF' | 'FW'
    index,
    name: teamName(teamKey, index),
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    face: team.attacksRight ? 0 : Math.PI, // radians, toward the goal attacked
    stamina: PLAYER.staminaMax,
    sprinting: false,
    kickTimer: 0,
    thinkTimer: 0, // the carrier re-decides dribble/pass/shoot this often
    homeX: 0, // formation anchor, set at kick-off
    homeY: 0,
  };
}

function teamName(teamKey, index) {
  const first = ['Ari', 'Bima', 'Danu', 'Eko', 'Fajar', 'Gilang', 'Hadi', 'Irfan', 'Joko', 'Kiki'];
  const last = ['Saputra', 'Wijaya', 'Santoso', 'Pratama', 'Nugroho', 'Setiawan', 'Hidayat', 'Ramadhan'];
  const n = (teamKey === 'home' ? index * 3 + 1 : index * 5 + 2) % first.length;
  const m = (index * 7 + (teamKey === 'home' ? 1 : 4)) % last.length;
  return `${first[n]} ${last[m]}`;
}

export function makeTeam(teamKey) {
  const roles = ['GK', 'DF', 'DF', 'MF', 'FW'];
  return roles.map((role, index) => makePlayer(teamKey, index, role));
}

// Line a team up for kick-off; the scoring team just scored is told by
// `conceded` so the other team takes the kick-off.
export function lineUp(players, teamKey, conceded) {
  const spots = kickoffSpots(TEAMS[teamKey]);
  players.forEach((player, index) => {
    player.x = spots[index].x;
    player.y = spots[index].y;
    player.homeX = spots[index].x;
    player.homeY = spots[index].y;
    player.vx = 0;
    player.vy = 0;
    player.stamina = PLAYER.staminaMax;
    player.kickTimer = 0;
  });
  return players;
}

// A player's top speed right now: tired legs are slow legs.
export function topSpeed(player) {
  const tired = player.stamina < PLAYER.tiredBelow;
  const base = player.sprinting && !tired ? PLAYER.sprintSpeed : PLAYER.baseSpeed;
  return tired ? base * 0.78 : base;
}

// Move a player toward (tx, ty) for dt seconds. Returns true if it moved.
export function moveToward(player, tx, ty, dt, sprint) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 2) return false;
  player.sprinting = sprint && player.stamina > 0;
  const speed = topSpeed(player);
  const step = Math.min(d, speed * dt);
  player.vx = (dx / d) * speed;
  player.vy = (dy / d) * speed;
  player.x += (dx / d) * step;
  player.y += (dy / d) * step;
  player.face = Math.atan2(dy, dx);
  drain(player, dt);
  keepInPitch(player, PLAYER.radius);
  return true;
}

// Move a player in a raw direction (dx, dy are -1..1) for dt seconds.
export function moveDirection(player, dx, dy, dt, sprint) {
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len < 0.01) {
    player.vx = 0;
    player.vy = 0;
    player.sprinting = false;
    rest(player, dt);
    return;
  }
  player.sprinting = sprint && player.stamina > 0;
  const speed = topSpeed(player);
  player.vx = (dx / len) * speed;
  player.vy = (dy / len) * speed;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.face = Math.atan2(dy, dx);
  drain(player, dt);
  keepInPitch(player, PLAYER.radius);
}

function drain(player, dt) {
  if (player.sprinting) {
    player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrain * dt);
  } else {
    rest(player, dt);
  }
}

function rest(player, dt) {
  player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
}

export function tire(player, amount) {
  player.stamina = clamp(player.stamina - amount, 0, PLAYER.staminaMax);
}

export function passStrength(player) {
  // Tired legs pass softer and shorter.
  return player.stamina < PLAYER.tiredBelow ? 0.72 : 1;
}
