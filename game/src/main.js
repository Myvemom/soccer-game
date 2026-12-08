// Kickoff Cup — the entry point: the loop, the keys and the mouse, the
// title and full-time screens, and the ?shot= scenes for screenshots.
// The rules live in match.js, the brains in ai.js, the picture in render.js.

import { PITCH, TEAMS } from './config.js';
import { mulberry32, dist } from './random.js';
import { createMatch, resetMatch, resetPositions, stepMatch } from './match.js';
import { makeInput, attachInput, moveAxis, isDown, wasPressed, endFrame } from './input.js';
import { drawScene, toWorld } from './render.js';
import { stageShot } from './shots.js';
import { GOAL } from './world.js';

const STEP = 1 / 60;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shotName = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = attachInput(makeInput(), canvas);
const state = createMatch(mulberry32(seed));

// A handle for headless playtests: score, clock, ball and phase, live.
window.__game = state;

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

function startMatch() {
  resetMatch(state);
}

function clickTarget() {
  // What the mouse click means: a teammate near the click gets the pass;
  // a click inside the goal the team attacks is a shot at goal.
  const world = toWorld(canvas, input.mouseX, input.mouseY);
  const mates = [...state.home].filter((p) => p !== state.controlled);
  let best = null;
  let bestD = 36;
  for (const mate of mates) {
    const d = dist(world.x, world.y, mate.x, mate.y);
    if (d < bestD) {
      bestD = d;
      best = mate;
    }
  }
  if (best) return { passTarget: best, shoot: false };
  const goalX = TEAMS.home.attacksRight ? PITCH.width : 0;
  const nearGoal = Math.abs(world.x - goalX) < 120 && world.y > GOAL.top - 60 && world.y < GOAL.bottom + 60;
  if (nearGoal) return { passTarget: null, shoot: true };
  return { passTarget: null, shoot: false };
}

function readHuman() {
  const move = moveAxis(input);
  const sprint = isDown(input, 'ShiftLeft', 'ShiftRight');
  const pass = wasPressed(input, 'Space');
  const shoot = wasPressed(input, 'KeyX');
  let passTarget = null;
  let shootClick = false;
  if (input.mouseClicked) {
    const target = clickTarget();
    passTarget = target.passTarget;
    shootClick = target.shoot;
  }
  return {
    move,
    sprint,
    pass: pass || passTarget !== null,
    shoot: shoot || shootClick,
    passTarget,
  };
}

let last = performance.now();
let accumulator = 0;
let shotReady = false;

function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  accumulator += elapsed;

  if (state.phase === 'title') {
    if (wasPressed(input, 'Enter') || input.mouseClicked) startMatch();
  } else if (state.phase === 'fulltime') {
    if (wasPressed(input, 'KeyR') || wasPressed(input, 'Enter') || input.mouseClicked) {
      state.score.home = 0;
      state.score.away = 0;
      state.clock = 0;
      state.excitement = 0;
      state.confetti = [];
      state.banner = null;
      resetPositions(state, 'home');
      state.phase = 'title';
    }
  }

  let steps = 0;
  while (accumulator >= STEP && steps < 5) {
    if (state.phase === 'play' || state.phase === 'goal') {
      const human = state.phase === 'play' ? readHuman() : null;
      stepMatch(state, STEP, human);
    } else {
      // The title and full-time screens still animate the crowd.
      state.time += STEP;
      state.excitement = Math.max(0, state.excitement - STEP * 0.35);
    }
    accumulator -= STEP;
    steps += 1;
  }
  if (steps === 5) accumulator = 0;

  drawScene(canvas, ctx, state);
  endFrame(input);

  if (!shotReady) {
    shotReady = true;
    window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

if (shotName) {
  // A screenshot scene: stage the real match, then draw it once.
  stageShot(shotName, state);
  drawScene(canvas, ctx, state);
  window.__shotReady = true;
}
requestAnimationFrame(frame);
