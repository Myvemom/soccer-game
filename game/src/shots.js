// Kickoff Cup — the screenshot scenes behind ?shot=start|play|goal|end.
// Each scene plays the real match forward from a fresh kick-off for a fixed
// number of steps, with both teams driven by the same AI that plays the
// game, so the frame is what a real match looks like — and the same seed
// always gives the same frame.

import { MATCH } from './config.js';
import { createMatch, resetMatch, resetPositions, stepMatch } from './match.js';
import { GOAL } from './world.js';
import { TEAMS } from './config.js';

const STEP = 1 / 60;
const PLAY_SECONDS = 30;
const GOAL_LIMIT_SECONDS = 150;

function simulate(state, seconds, until) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepMatch(state, STEP, null);
    if (until && until(state)) return true;
  }
  return until ? until(state) : true;
}

/**
 * Set `state` to the named scene and return the phase to draw.
 * start: the title screen over a fresh kick-off.
 * play: thirty seconds into a real match.
 * goal: the moment after a goal — banner, confetti, the crowd on its feet.
 * end: the full-time whistle.
 */
export function stageShot(name, state) {
  if (name === 'play') {
    resetMatch(state);
    simulate(state, PLAY_SECONDS);
    state.phase = 'play';
    return;
  }
  if (name === 'goal') {
    resetMatch(state);
    const scored = simulate(state, GOAL_LIMIT_SECONDS, (s) => s.phase === 'goal');
    if (!scored) {
      // No goal fell in the simulated match: stage one by hand — the ball
      // in the net, the banner up, the crowd on its feet.
      state.score.home += 1;
      state.lastScorer = 'home';
      state.excitement = 1;
      state.ball.x = -10; // inside the net, not in front of the line
      state.ball.y = GOAL.centreY;
      state.ball.z = 0;
      state.ball.holder = null;
      state.ball.vx = 0;
      state.ball.vy = 0;
      state.banner = {
        text: 'GOAL!',
        sub: `${TEAMS.home.name} score — ${state.score.home}–${state.score.away}`,
        color: TEAMS.home.shirt,
        since: state.time,
      };
      state.phase = 'goal';
      state.goalTimer = MATCH.goalCelebrateSeconds;
    }
    return;
  }
  if (name === 'end') {
    resetMatch(state);
    // A generous cap: goal celebrations pause the clock, so the sim needs
    // more wall steps than the match lasts to reach the whistle.
    simulate(state, 240, (s) => s.phase === 'fulltime');
    state.phase = 'fulltime';
    return;
  }
  // Any other name is the cover: the title screen over a fresh kick-off.
  state.score.home = 0;
  state.score.away = 0;
  state.clock = 0;
  state.excitement = 0;
  state.confetti = [];
  state.banner = null;
  state.message = '';
  resetPositions(state, 'home');
  state.phase = 'title';
}

export { createMatch };
