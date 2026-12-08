// Kickoff Cup — the brains: support runs for teammates, pressing and
// marking for opponents, a goalkeeper that tracks the ball and dives, and
// the decisions a ball carrier makes (dribble, pass, shoot).

import { BALL, PITCH, PLAYER, SHOT, TEAMS } from './config.js';
import { clamp, dist, range } from './random.js';
import { kickBall, ballIsLoose } from './ball.js';
import { moveToward, passStrength, tire } from './players.js';
import { goalMouthTarget, GOAL } from './world.js';

export function teamPlayers(state, teamKey) {
  return teamKey === 'home' ? state.home : state.away;
}

export function otherTeam(state, teamKey) {
  return teamKey === 'home' ? 'away' : 'home';
}

export function nearest(players, x, y, skip) {
  let best = null;
  let bestD = Infinity;
  for (const player of players) {
    if (player === skip) continue;
    const d = dist(player.x, player.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = player;
    }
  }
  return best;
}

// The outfield player of `teamKey` nearest the ball: the one the human
// controls, and the one an AI team presses with.
export function nearestOutfield(state, teamKey) {
  const players = teamPlayers(state, teamKey).filter((p) => p.role !== 'GK');
  return nearest(players, state.ball.x, state.ball.y, null);
}

function ballCarrier(state) {
  return state.ball.holder;
}

function teamHasBall(state, teamKey) {
  const holder = ballCarrier(state);
  return holder !== null && holder.team === teamKey;
}

// --- Passing and shooting (shared by the human's keys and the AI) ---

export function bestPassTarget(state, from) {
  const mates = teamPlayers(state, from.team).filter((p) => p !== from && p.role !== 'GK');
  let best = null;
  let bestScore = -Infinity;
  const attackX = goalMouthTarget(TEAMS[from.team]);
  for (const mate of mates) {
    const forward = from.team === 'home' ? mate.x - from.x : from.x - mate.x;
    const d = dist(from.x, from.y, mate.x, mate.y);
    if (d < 30) continue;
    // Prefer forward passes to open teammates, not the closest one.
    const nearestFoe = nearest(teamPlayers(state, otherTeam(state, from.team)), mate.x, mate.y, null);
    const openness = nearestFoe ? dist(mate.x, mate.y, nearestFoe.x, nearestFoe.y) : 120;
    const score = forward * 1.4 + Math.min(openness, 140) - d * 0.35;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

export function passBall(state, from, target) {
  const ball = state.ball;
  if (from.kickTimer > 0) return false;
  const to = target || bestPassTarget(state, from);
  if (!to) return false;
  // Lead the receiver: aim where they will be, not where they stand.
  const lead = 0.35;
  const tx = to.x + to.vx * lead;
  const ty = to.y + to.vy * lead;
  const d = dist(from.x, from.y, tx, ty);
  const speed = Math.min(BALL.passSpeed, 180 + d * 0.85) * passStrength(from);
  const angle = Math.atan2(ty - from.y, tx - from.x);
  kickBall(ball, Math.cos(angle) * speed, Math.sin(angle) * speed, 0, from.team);
  from.kickTimer = PLAYER.kickCooldown;
  from.face = angle;
  return true;
}

export function shootBall(state, from) {
  const ball = state.ball;
  if (from.kickTimer > 0) return false;
  const goalX = goalMouthTarget(TEAMS[from.team]);
  // Aim at the far corner from the goalkeeper, with a little error.
  const keeper = teamPlayers(state, otherTeam(state, from.team)).find((p) => p.role === 'GK');
  const corner = keeper && keeper.y > GOAL.centreY ? GOAL.top + 14 : GOAL.bottom - 14;
  const aimY = clamp(corner + range(state.rng, -SHOT.aimError, SHOT.aimError), GOAL.top + 6, GOAL.bottom - 6);
  const dx = goalX - from.x;
  const dy = aimY - from.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  const power = clamp(1.25 - d / 900, 0.7, 1.15) * passStrength(from);
  const speed = BALL.shotSpeed * power;
  kickBall(ball, (dx / d) * speed, (dy / d) * speed, 150 + range(state.rng, 0, 90), from.team);
  from.kickTimer = PLAYER.kickCooldown;
  from.face = Math.atan2(dy, dx);
  return true;
}

export function shootingRange(from) {
  const goalX = goalMouthTarget(TEAMS[from.team]);
  return Math.abs(goalX - from.x) < SHOT.maxRange;
}

// --- The AI teams ---

// A teammate without the ball: hold a support shape that shifts with the
// ball, and make a run when a teammate carries it up the pitch. When the
// ball is loose, the closest teammate runs to trap it instead.
export function driveSupport(state, player, dt) {
  const ball = state.ball;
  if (ballIsLoose(ball)) {
    const mates = teamPlayers(state, player.team);
    const closest = nearest(mates, ball.x + ball.vx * 0.3, ball.y + ball.vy * 0.3, null);
    if (closest === player) {
      moveToward(player, clamp(ball.x + ball.vx * 0.25, 20, PITCH.width - 20), clamp(ball.y + ball.vy * 0.25, 20, PITCH.height - 20), dt, true);
      return;
    }
  }
  const hasBall = teamHasBall(state, player.team);
  const attackDir = TEAMS[player.team].attacksRight ? 1 : -1;
  let tx = player.homeX + (ball.x - PITCH.width / 2) * 0.22;
  let ty = player.homeY + (ball.y - PITCH.height / 2) * 0.3;
  if (hasBall && player.role === 'FW') {
    // The forward stretches the defence when a teammate has the ball.
    tx += attackDir * 120;
    ty = clamp(ty + (ball.y > PITCH.height / 2 ? -40 : 40), 60, PITCH.height - 60);
  }
  if (hasBall && player.role === 'MF') tx += attackDir * 70;
  moveToward(player, clamp(tx, 30, PITCH.width - 30), clamp(ty, 30, PITCH.height - 30), dt, false);
}

// An opponent without the ball: the nearest presses the carrier, the rest
// fall back to their shape and mark the nearest attacker. When the ball is
// loose, the closest opponent runs to trap it instead.
export function driveDefence(state, player, dt) {
  const ball = state.ball;
  if (ballIsLoose(ball)) {
    const mates = teamPlayers(state, player.team);
    const closest = nearest(mates, ball.x + ball.vx * 0.3, ball.y + ball.vy * 0.3, null);
    if (closest === player) {
      moveToward(player, clamp(ball.x + ball.vx * 0.25, 20, PITCH.width - 20), clamp(ball.y + ball.vy * 0.25, 20, PITCH.height - 20), dt, true);
      return;
    }
  }
  const presser = nearestOutfield(state, player.team);
  if (player === presser && ball.holder) {
    // Press the carrier — but jockey when close instead of sprint-tackling
    // straight through them, so a dribbler can beat the press with a turn.
    const d = dist(player.x, player.y, ball.x, ball.y);
    moveToward(player, ball.x, ball.y, dt, d > 60);
    if (d <= 60) tire(player, PLAYER.chaseDrain * dt);
    return;
  }
  const mark = nearest(teamPlayers(state, otherTeam(state, player.team)).filter((p) => p.role !== 'GK'), player.homeX, player.homeY, null);
  const tx = mark ? (player.homeX + mark.x) / 2 : player.homeX;
  const ty = mark ? (player.homeY + mark.y) / 2 : player.homeY;
  moveToward(player, tx, ty, dt, false);
}

// The goalkeeper: stand on the line between the goal and the ball, and
// dive across when a shot is coming.
export function driveKeeper(state, player, dt) {
  const ball = state.ball;
  const lineX = TEAMS[player.team].attacksRight ? 26 : PITCH.width - 26;
  const shotComing = ball.holder === null && Math.abs(ball.vx) > 300;
  const towardOwnGoal = (TEAMS[player.team].attacksRight && ball.vx < 0) || (!TEAMS[player.team].attacksRight && ball.vx > 0);
  // A keeper reacts late: only dive once the shot is close, and dive at a
  // speed a well-placed shot can beat — otherwise no goal ever goes in.
  const closeEnough = Math.abs(ball.x - lineX) < 320;
  if (shotComing && towardOwnGoal && ball.z < 60 && closeEnough) {
    // Dive: race the ball to where it will cross the line.
    const t = Math.abs((lineX - ball.x) / (ball.vx || 1));
    const interceptY = clamp(ball.y + ball.vy * t, GOAL.top - 20, GOAL.bottom + 20);
    const dx = lineX - player.x;
    const dy = interceptY - player.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    const speed = PLAYER.baseSpeed * 1.45;
    if (d > 2) {
      player.x += (dx / d) * Math.min(d, speed * dt);
      player.y += (dy / d) * Math.min(d, speed * dt);
      player.face = Math.atan2(dy, dx);
    }
    return;
  }
  const ty = clamp(ball.y, GOAL.top + 8, GOAL.bottom - 8);
  moveToward(player, lineX, ty, dt, false);
}

// A goalkeeper with the ball: pick a pass out after a beat, or clear it
// long up the pitch when an opponent closes in. A keeper who holds the
// ball forever is a match that stops.
export function distributeKeeper(state, player, dt) {
  player.thinkTimer -= dt;
  if (player.thinkTimer > 0) return;
  player.thinkTimer = 0.5 + state.rng() * 0.5;
  const foes = teamPlayers(state, otherTeam(state, player.team));
  const presser = nearest(foes, player.x, player.y, null);
  const pressure = presser ? dist(player.x, player.y, presser.x, presser.y) : 999;
  if (pressure < 40) {
    const upfield = TEAMS[player.team].attacksRight ? 1 : -1;
    const tx = player.x + upfield * 420;
    const ty = PITCH.height / 2 + (player.y < PITCH.height / 2 ? 120 : -120);
    const dx = tx - player.x;
    const dy = ty - player.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    kickBall(state.ball, (dx / d) * 480, (dy / d) * 480, 0, player.team);
    player.kickTimer = PLAYER.kickCooldown;
    player.face = Math.atan2(dy, dx);
    return;
  }
  passBall(state, player, null);
}

// A carrier driven by AI: dribble up the pitch, pass when pressed, shoot
// when the goal is in range. Decisions are made on a timer, not every step,
// or the carrier would pass the ball away the instant a defender appears.
export function driveCarrier(state, player, dt) {
  const ball = state.ball;
  const foes = teamPlayers(state, otherTeam(state, player.team));
  const presser = nearest(foes, player.x, player.y, null);
  const pressure = presser ? dist(player.x, player.y, presser.x, presser.y) : 999;
  const goalX = goalMouthTarget(TEAMS[player.team]);
  const goalD = Math.abs(goalX - player.x);
  player.thinkTimer -= dt;
  if (player.thinkTimer <= 0) {
    // A decision every second or so: dribble between decisions, so the ball
    // is carried, not pinged around, and a pass is a choice, not a reflex.
    player.thinkTimer = 0.8 + state.rng() * 0.8;
    // In range and not smothered — or very close, where any shot will do.
    if (goalD < SHOT.goodRange && (pressure > 30 || goalD < 140)) {
      if (shootBall(state, player)) return;
    }
    if (pressure < 40) {
      if (passBall(state, player, null)) return;
    }
  }
  // Dribble: toward the goal, steering around the nearest defender.
  let tx = goalX;
  let ty = PITCH.height / 2 + (player.y < PITCH.height / 2 ? 60 : -60) * 0.4;
  if (presser && pressure < 90) {
    const away = Math.atan2(player.y - presser.y, player.x - presser.x);
    tx = player.x + Math.cos(away) * 120 + (goalX > player.x ? 80 : -80);
    ty = player.y + Math.sin(away) * 120;
  }
  moveToward(player, clamp(tx, 20, PITCH.width - 20), clamp(ty, 20, PITCH.height - 20), dt, pressure < 70);
}

// A defender close to the carrier can poke the ball loose.
export function trySteal(state, defender, dt) {
  const ball = state.ball;
  const holder = ball.holder;
  if (!holder || holder.team === defender.team) return false;
  if (dist(defender.x, defender.y, holder.x, holder.y) > PLAYER.stealRadius) return false;
  if (state.rng() > PLAYER.stealChance * dt) return false;
  const angle = Math.atan2(holder.y - defender.y, holder.x - defender.x) + range(state.rng, -0.7, 0.7);
  kickBall(ball, Math.cos(angle) * 170, Math.sin(angle) * 170, 0, defender.team);
  return true;
}
