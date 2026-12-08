// Kickoff Cup — the match engine: creating a match, stepping it forward,
// kick-offs, goals, throw-ins and goal kicks, the clock and full time.
// main.js owns the loop and the input; this file owns the rules.

import { BALL, MATCH, PITCH, PLAYER, TEAMS } from './config.js';
import { clamp, dist, range } from './random.js';
import { makeBall, placeBall, stepBall, ballIsLoose, clampBall } from './ball.js';
import { makeTeam, lineUp, moveDirection } from './players.js';
import { crossedGoalLine, goalKickSpot, outEdge, GOAL } from './world.js';
import {
  distributeKeeper,
  driveCarrier,
  driveDefence,
  driveKeeper,
  driveSupport,
  nearestOutfield,
  otherTeam,
  passBall,
  shootBall,
  teamPlayers,
  trySteal,
} from './ai.js';

export function createMatch(rng) {
  const state = {
    rng,
    home: makeTeam('home'),
    away: makeTeam('away'),
    ball: makeBall(),
    score: { home: 0, away: 0 },
    clock: 0, // real seconds of play
    time: 0, // total seconds, for animations
    phase: 'title', // title | play | goal | fulltime
    controlled: null,
    excitement: 0,
    confetti: [],
    banner: null,
    message: '',
    messageUntil: 0,
    goalTimer: 0,
    lastScorer: null,
    kickoffTeam: 'home',
  };
  resetPositions(state, 'home');
  return state;
}

export function resetPositions(state, kickoffTeam) {
  lineUp(state.home, 'home', false);
  lineUp(state.away, 'away', false);
  const kickers = teamPlayers(state, kickoffTeam);
  const forward = kickers.find((p) => p.role === 'FW');
  placeBall(state.ball, PITCH.width / 2, PITCH.height / 2);
  state.ball.holder = forward;
  state.ball.lastTouch = kickoffTeam;
  state.controlled = kickoffTeam === 'home' ? forward : nearestOutfield(state, 'home');
  state.kickoffTeam = kickoffTeam;
}

// A fresh match: score and clock cleared, home to kick off.
export function resetMatch(state) {
  state.score.home = 0;
  state.score.away = 0;
  state.clock = 0;
  state.excitement = 0;
  state.confetti = [];
  state.banner = null;
  state.message = '';
  state.goalTimer = 0;
  state.lastScorer = null;
  resetPositions(state, 'home');
  state.phase = 'play';
}

export function matchMinute(state) {
  return Math.floor((state.clock / MATCH.realSeconds) * MATCH.matchMinutes);
}

function burstConfetti(state, x, y, color) {
  const palette = [color, '#facc15', '#f8fafc', '#38bdf8', '#f472b6'];
  for (let i = 0; i < 130; i += 1) {
    state.confetti.push({
      x,
      y,
      vx: range(state.rng, -260, 260),
      vy: range(state.rng, -320, -40),
      color: palette[Math.floor(state.rng() * palette.length)],
      life: range(state.rng, 1.2, 2.4),
    });
  }
}

function stepConfetti(state, dt) {
  for (const piece of state.confetti) {
    piece.vy += 420 * dt;
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.life -= dt;
  }
  state.confetti = state.confetti.filter((p) => p.life > 0 && p.y < PITCH.height + 90);
}

function showMessage(state, text, seconds) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}

function onGoal(state, scoringTeam) {
  state.score[scoringTeam] += 1;
  state.lastScorer = scoringTeam;
  state.excitement = 1;
  const goalX = TEAMS[scoringTeam].attacksRight ? PITCH.width : 0;
  burstConfetti(state, goalX, PITCH.height / 2, TEAMS[scoringTeam].shirt);
  state.banner = {
    text: 'GOAL!',
    sub: `${TEAMS[scoringTeam].name} score — ${state.score.home}–${state.score.away}`,
    color: TEAMS[scoringTeam].shirt,
    since: state.time,
  };
  state.phase = 'goal';
  state.goalTimer = MATCH.goalCelebrateSeconds;
  // The ball nestles in the net instead of rolling on past the goal.
  state.ball.vx *= 0.15;
  state.ball.vy *= 0.15;
  state.ball.vz = 0;
}

function restartAfterGoal(state) {
  state.banner = null;
  // The team that conceded takes the kick-off.
  const conceding = state.lastScorer === 'home' ? 'away' : 'home';
  resetPositions(state, conceding);
  state.phase = 'play';
}

function restartAfterOut(state, edge) {
  const ball = state.ball;
  const lastTouch = ball.lastTouch || 'home';
  const concedingSide = edge === 'left' ? 'home' : edge === 'right' ? 'away' : null;
  if (concedingSide) {
    // Over the goal line outside the mouth: a goal kick for the defenders.
    const keeper = teamPlayers(state, concedingSide).find((p) => p.role === 'GK');
    const spot = goalKickSpot(concedingSide);
    placeBall(ball, spot.x, spot.y);
    ball.holder = keeper;
    ball.lastTouch = concedingSide;
    showMessage(state, 'Goal kick', 1.6);
    return;
  }
  // Over the touchline: a throw-in for the team that did not touch it last.
  const takerTeam = otherTeam(state, lastTouch);
  const takers = teamPlayers(state, takerTeam).filter((p) => p.role !== 'GK');
  const taker = takers.reduce((best, p) => (dist(p.x, p.y, ball.x, ball.y) < dist(best.x, best.y, ball.x, ball.y) ? p : best), takers[0]);
  const y = edge === 'top' ? 12 : PITCH.height - 12;
  placeBall(ball, clamp(ball.x, 40, PITCH.width - 40), y);
  ball.holder = taker;
  ball.lastTouch = takerTeam;
  taker.x = ball.x;
  taker.y = y + (edge === 'top' ? 14 : -14);
  showMessage(state, 'Throw-in', 1.6);
}

// The nearest player of either team who can trap a loose ball takes it.
// A goalkeeper can catch a much faster ball than an outfielder — that is
// the job — so a shot on target meets gloves, not an open net.
function tryPickup(state) {
  const ball = state.ball;
  if (!ballIsLoose(ball) || ball.z > 14) return;
  const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  let best = null;
  let bestD = 27; // wider than any trap radius below
  for (const player of [...state.home, ...state.away]) {
    if (player.kickTimer > 0) continue;
    const radius = player.role === 'GK' ? 26 : 17;
    const limit = player.role === 'GK' ? 900 : 340;
    if (speed > limit) continue;
    const d = dist(player.x, player.y, ball.x, ball.y);
    if (d < radius && d < bestD) {
      bestD = d;
      best = player;
    }
  }
  if (best) {
    ball.holder = best;
    ball.lastTouch = best.team;
  }
}

// Drive one player for a step. The human's controlled player is never
// driven here: main.js moves them with the keys, with or without the ball.
// The rule is the same for both teams: the carrier attacks, the keeper
// keeps, and everyone else presses and marks when the opponent has the
// ball, or holds a support shape (and chases loose balls) otherwise.
function drivePlayer(state, player, dt, human) {
  const holder = state.ball.holder;
  if (holder === player) {
    if (player.role === 'GK') {
      distributeKeeper(state, player, dt);
      return;
    }
    driveCarrier(state, player, dt);
    return;
  }
  if (player.role === 'GK') {
    driveKeeper(state, player, dt);
    return;
  }
  if (holder && holder.team !== player.team) {
    driveDefence(state, player, dt);
    return;
  }
  driveSupport(state, player, dt);
}

// The human's controlled player: the keys move them whether they have the
// ball or not; Space passes and X shoots only when they carry it.
export function driveHuman(state, dt, human) {
  const player = state.controlled;
  if (!player) return;
  moveDirection(player, human.move.x, human.move.y, dt, human.sprint);
  if (state.ball.holder !== player) return;
  if (human.pass) passBall(state, player, human.passTarget || null);
  if (human.shoot) shootBall(state, player);
}

// One fixed step of the match (dt = 1/60). `human` is null while the
// autopilot stages a scene.
export function stepMatch(state, dt, human) {
  state.time += dt;
  if (state.time > state.messageUntil) state.message = '';
  state.excitement = Math.max(0, state.excitement - dt * 0.35);
  stepConfetti(state, dt);
  if (state.phase === 'goal') {
    state.goalTimer -= dt;
    stepBall(state.ball, dt);
    clampBall(state.ball);
    if (state.goalTimer <= 0) restartAfterGoal(state);
    return;
  }
  if (state.phase !== 'play') return;

  state.clock += dt;
  if (state.clock >= MATCH.realSeconds) {
    state.clock = MATCH.realSeconds;
    state.phase = 'fulltime';
    state.banner = null;
    state.controlled = null;
    return;
  }

  for (const player of [...state.home, ...state.away]) {
    if (player.kickTimer > 0) player.kickTimer -= dt;
  }

  // The human's keys, then every player's AI (never the controlled player:
  // the keys move them, with or without the ball).
  if (human) driveHuman(state, dt, human);
  for (const player of [...state.home, ...state.away]) {
    if (human && player === state.controlled) continue;
    drivePlayer(state, player, dt, human);
  }

  // Defenders near the carrier can poke the ball loose.
  const holder = state.ball.holder;
  if (holder) {
    const foes = teamPlayers(state, otherTeam(state, holder.team));
    for (const foe of foes) {
      if (trySteal(state, foe, dt)) break;
    }
  }

  stepBall(state.ball, dt);
  clampBall(state.ball);
  tryPickup(state);

  // The controlled player follows the ball: the nearest home outfielder.
  if (state.clock % 0.25 < dt) {
    const next = nearestOutfield(state, 'home');
    if (next) state.controlled = next;
  }

  const goal = crossedGoalLine(state.ball);
  if (goal) {
    onGoal(state, goal === 'home' ? 'away' : 'home');
    return;
  }
  const edge = outEdge(state.ball);
  if (edge && !state.ball.holder) restartAfterOut(state, edge);
}
