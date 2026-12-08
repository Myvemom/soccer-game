// Kickoff Cup — the pitch: its geometry, the goals, kick-off spots and
// what happens when the ball leaves the field.

import { PITCH, FORMATION } from './config.js';
import { clamp } from './random.js';

export const GOAL = {
  top: PITCH.height / 2 - PITCH.goalHalf,
  bottom: PITCH.height / 2 + PITCH.goalHalf,
  centreY: PITCH.height / 2,
};

// Where a team lines up for kick-off. `home` attacks right; the away team
// is mirrored. The forward stands beside the ball at the centre spot.
export function kickoffSpots(team) {
  return FORMATION.map(([fx, fy], index) => {
    const x = team.attacksRight ? fx * PITCH.width : (1 - fx) * PITCH.width;
    const y = fy * PITCH.height;
    // The forward starts a step behind the ball so the kick-off is a pass.
    if (index === 4) return { x: x - (team.attacksRight ? 26 : -26), y };
    return { x, y };
  });
}

export function goalMouthX(team) {
  // The x of the goal line a team defends.
  return team.attacksRight ? 0 : PITCH.width;
}

export function goalMouthTarget(team) {
  // The x of the goal a team attacks.
  return team.attacksRight ? PITCH.width : 0;
}

export function insidePitch(x, y, margin) {
  return x >= -margin && x <= PITCH.width + margin && y >= -margin && y <= PITCH.height + margin;
}

// Which edge the ball left by, if any: 'left' | 'right' | 'top' | 'bottom' | null.
export function outEdge(ball) {
  if (ball.x < 0) return 'left';
  if (ball.x > PITCH.width) return 'right';
  if (ball.y < 0) return 'top';
  if (ball.y > PITCH.height) return 'bottom';
  return null;
}

// True when the ball has crossed a goal line inside the mouth and under the bar.
export function crossedGoalLine(ball) {
  if (ball.z > PITCH.crossbar) return null;
  if (ball.x < 0 && ball.y > GOAL.top && ball.y < GOAL.bottom) return 'home';
  if (ball.x > PITCH.width && ball.y > GOAL.top && ball.y < GOAL.bottom) return 'away';
  return null;
}

// A goal-kick spot for the team defending `side` ('home' defends x = 0).
export function goalKickSpot(side) {
  const x = side === 'home' ? 90 : PITCH.width - 90;
  return { x, y: PITCH.height / 2 };
}

// Clamp a player inside the pitch (players never leave the field).
export function keepInPitch(player, radius) {
  player.x = clamp(player.x, radius, PITCH.width - radius);
  player.y = clamp(player.y, radius, PITCH.height - radius);
}
