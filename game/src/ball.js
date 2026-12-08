// Kickoff Cup — the ball: its position, its height (a shot rises), and the
// physics that make a pass travel and a shot dip.

import { BALL, PITCH } from './config.js';
import { clamp } from './random.js';

export function makeBall() {
  return {
    x: PITCH.width / 2,
    y: PITCH.height / 2,
    z: 0, // height above the pitch; a shot lifts it
    vx: 0,
    vy: 0,
    vz: 0,
    holder: null, // the player dribbling it, or null when loose
    lastTouch: null, // team key that touched it last
    spin: 0,
  };
}

export function placeBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.holder = null;
}

export function kickBall(ball, vx, vy, vz, teamKey) {
  ball.holder = null;
  ball.vx = vx;
  ball.vy = vy;
  ball.vz = vz;
  ball.lastTouch = teamKey;
  const speed = Math.sqrt(vx * vx + vy * vy);
  if (speed > BALL.maxSpeed) {
    ball.vx = (vx / speed) * BALL.maxSpeed;
    ball.vy = (vy / speed) * BALL.maxSpeed;
  }
}

// One physics step. A held ball rides ahead of its carrier; a loose ball
// rolls, rises and falls, and bounces once off the ground.
export function stepBall(ball, dt) {
  if (ball.holder) {
    const carrier = ball.holder;
    ball.x = carrier.x + Math.cos(carrier.face) * BALL.dribbleOffset;
    ball.y = carrier.y + Math.sin(carrier.face) * BALL.dribbleOffset;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    return;
  }
  const friction = ball.z > 1 ? BALL.airFriction : BALL.groundFriction;
  const keep = Math.pow(friction, dt);
  ball.vx *= keep;
  ball.vy *= keep;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= BALL.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 90) ball.vz = -ball.vz * BALL.bounce;
      else ball.vz = 0;
    }
  }
  ball.spin += Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy) * dt * 0.02;
}

export function ballSpeed(ball) {
  return Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
}

export function ballIsLoose(ball) {
  return ball.holder === null;
}

// Keep the ball from rolling out the sides of the pitch visually: it may
// cross a line (out of bounds is handled by the match), but never run away.
export function clampBall(ball) {
  ball.x = clamp(ball.x, -60, PITCH.width + 60);
  ball.y = clamp(ball.y, -60, PITCH.height + 60);
}
