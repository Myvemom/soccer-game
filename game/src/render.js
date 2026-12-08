// Kickoff Cup — the picture: the pitch and its markings, the crowd in the
// stands, the players and the ball, the scoreboard, and the banners.
// Everything the judge sees of the game is drawn here.

import { PITCH, TEAMS, PLAYER, MATCH, CROWD } from './config.js';
import { GOAL } from './world.js';
import { mulberry32, clamp } from './random.js';

// The world the camera sees: the pitch with a stand above and below it.
const VIEW = { x: -60, y: -96, width: 1120, height: 832 };

// Crowd dots, fixed for the life of the page so the stands never shimmer.
const crowdDots = [];
{
  const rng = mulberry32(20261208);
  const palette = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e2e8f0', '#a78bfa'];
  for (let row = 0; row < CROWD.rowsTop; row += 1) {
    for (let x = -40; x < PITCH.width + 40; x += CROWD.dotGap) {
      crowdDots.push({ x: x + rng() * 8, y: -88 + row * 26 + rng() * 6, color: palette[Math.floor(rng() * palette.length)], phase: rng() * 6.28 });
    }
  }
  for (let row = 0; row < CROWD.rowsBottom; row += 1) {
    for (let x = -40; x < PITCH.width + 40; x += CROWD.dotGap) {
      crowdDots.push({ x: x + rng() * 8, y: PITCH.height + 14 + row * 26 + rng() * 6, color: palette[Math.floor(rng() * palette.length)], phase: rng() * 6.28 });
    }
  }
}

function fitView(canvas, ctx) {
  const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  const ox = (canvas.width - VIEW.width * scale) / 2;
  const oy = (canvas.height - VIEW.height * scale) / 2;
  ctx.setTransform(scale, 0, 0, scale, ox - VIEW.x * scale, oy - VIEW.y * scale);
  return scale;
}

export function toWorld(canvas, x, y) {
  // x, y are relative to the canvas element (as input.js reports them).
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / VIEW.width, rect.height / VIEW.height);
  const ox = (rect.width - VIEW.width * scale) / 2;
  const oy = (rect.height - VIEW.height * scale) / 2;
  return {
    x: (x - ox) / scale + VIEW.x,
    y: (y - oy) / scale + VIEW.y,
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  // Mowing stripes.
  for (let i = 0; i < 10; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8a3e';
    ctx.fillRect((i * PITCH.width) / 10, 0, PITCH.width / 10, PITCH.height);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = PITCH.lineWidth;
  ctx.strokeRect(0, 0, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.width / 2, 0);
  ctx.lineTo(PITCH.width / 2, PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.width / 2, PITCH.height / 2, 80, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(PITCH.width / 2, PITCH.height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes, spots and arcs, both ends.
  for (const side of [0, 1]) {
    const left = side === 0;
    const boxW = 130;
    const boxH = 300;
    const sixW = 55;
    const sixH = 170;
    const bx = left ? 0 : PITCH.width - boxW;
    const sx = left ? 0 : PITCH.width - sixW;
    const by = (PITCH.height - boxH) / 2;
    const sy = (PITCH.height - sixH) / 2;
    ctx.strokeRect(bx, by, boxW, boxH);
    ctx.strokeRect(sx, sy, sixW, sixH);
    const spotX = left ? 95 : PITCH.width - 95;
    ctx.beginPath();
    ctx.arc(spotX, PITCH.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(spotX, PITCH.height / 2, 62, left ? -0.93 : Math.PI - 0.93, left ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [[0, 0, 0], [PITCH.width, 0, Math.PI / 2], [PITCH.width, PITCH.height, Math.PI], [0, PITCH.height, -Math.PI / 2]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoal(ctx, side) {
  const left = side === 'home';
  const gx = left ? -PITCH.goalDepth : PITCH.width;
  // Net.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(gx, GOAL.top, PITCH.goalDepth, GOAL.bottom - GOAL.top);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  for (let y = GOAL.top; y <= GOAL.bottom; y += 10) {
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx + PITCH.goalDepth, y);
    ctx.stroke();
  }
  // Posts and bar.
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(left ? 0 : PITCH.width, GOAL.top);
  ctx.lineTo(gx, GOAL.top);
  ctx.lineTo(gx, GOAL.bottom);
  ctx.lineTo(left ? 0 : PITCH.width, GOAL.bottom);
  ctx.stroke();
}

function drawCrowd(ctx, state) {
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(VIEW.x, -96, VIEW.width, 96);
  ctx.fillRect(VIEW.x, PITCH.height, VIEW.width, 96);
  ctx.fillStyle = '#334155';
  ctx.fillRect(VIEW.x, -8, VIEW.width, 8);
  ctx.fillRect(VIEW.x, PITCH.height, VIEW.width, 8);
  const bounce = state.excitement;
  for (const dot of crowdDots) {
    const lift = bounce > 0.02 ? Math.abs(Math.sin(state.time * 7 + dot.phase)) * bounce * 9 : 0;
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - lift, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, player, controlled) {
  const team = TEAMS[player.team];
  const shirt = player.role === 'GK' ? (player.team === 'home' ? '#eab308' : '#16a34a') : team.shirt;
  if (controlled) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius + 7, 0, Math.PI * 2);
    ctx.stroke();
    // Arrow above the controlled player.
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - PLAYER.radius - 22);
    ctx.lineTo(player.x - 7, player.y - PLAYER.radius - 12);
    ctx.lineTo(player.x + 7, player.y - PLAYER.radius - 12);
    ctx.closePath();
    ctx.fill();
  }
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(player.x + 3, player.y + 5, PLAYER.radius, PLAYER.radius * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(player.x + Math.cos(player.face) * (PLAYER.radius + 4), player.y + Math.sin(player.face) * (PLAYER.radius + 4));
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.index + 1), player.x, player.y + 0.5);
  // Stamina bar under the controlled player.
  if (controlled) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(player.x - 16, player.y + PLAYER.radius + 5, 32, 5);
    ctx.fillStyle = player.stamina < PLAYER.tiredBelow ? '#ef4444' : '#4ade80';
    ctx.fillRect(player.x - 16, player.y + PLAYER.radius + 5, 32 * (player.stamina / 100), 5);
  }
}

function drawBall(ctx, ball) {
  const z = ball.z;
  const lift = z * 0.9;
  const scale = 1 + z / 320;
  // Shadow stays on the grass and shrinks as the ball rises.
  ctx.fillStyle = `rgba(0,0,0,${Math.max(0.12, 0.35 - z / 220)})`;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, 9 * (1 - Math.min(0.5, z / 300)), 4.5 * (1 - Math.min(0.5, z / 300)), 0, 0, Math.PI * 2);
  ctx.fill();
  const bx = ball.x;
  const by = ball.y - lift;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(bx, by, 8 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(bx, by, 2.6 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(ball.spin);
  ctx.fillRect(-7 * scale, -1, 3.4 * scale, 2);
  ctx.fillRect(3.6 * scale, -1, 3.4 * scale, 2);
  ctx.restore();
}

function drawConfetti(ctx, state) {
  for (const piece of state.confetti) {
    ctx.globalAlpha = clamp(piece.life, 0, 1);
    ctx.fillStyle = piece.color;
    ctx.fillRect(piece.x - 3, piece.y - 2, 6, 4);
  }
  ctx.globalAlpha = 1;
}

function clockText(state) {
  const minutes = Math.floor((state.clock / MATCH.realSeconds) * MATCH.matchMinutes);
  const seconds = Math.floor((((state.clock / MATCH.realSeconds) * MATCH.matchMinutes) % 1) * 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function drawScoreboard(ctx, state) {
  const w = 460;
  const x = (VIEW.x + VIEW.width) / 2 - w / 2;
  const y = -92;
  ctx.fillStyle = 'rgba(15,23,42,0.92)';
  roundRect(ctx, x, y, w, 52, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText(`${TEAMS.home.short}  ${state.score.home} — ${state.score.away}  ${TEAMS.away.short}`, x + w / 2 - 40, y + 18);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText(clockText(state), x + w - 52, y + 18);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '12px sans-serif';
  ctx.fillText(`${TEAMS.home.name}  vs  ${TEAMS.away.name}   •   KICKOFF CUP`, x + w / 2, y + 40);
}

function drawHint(ctx, state) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '13px sans-serif';
  const hint = state.phase === 'play'
    ? 'Arrows / WASD move   •   Shift sprint   •   Space pass   •   X shoot   •   Click a teammate to pass'
    : 'Enter kick off   •   R restart';
  ctx.fillText(hint, VIEW.x + 8, PITCH.height + 84);
  if (state.message) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(state.message, (VIEW.x + VIEW.width) / 2, PITCH.height + 84);
  }
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const age = state.time - state.banner.since;
  const pop = age < 0.25 ? age / 0.25 : 1;
  ctx.save();
  ctx.translate((VIEW.x + VIEW.width) / 2, PITCH.height / 2 - 40);
  ctx.scale(pop, pop);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 64px sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(15,23,42,0.9)';
  ctx.strokeText(state.banner.text, 0, 0);
  ctx.fillStyle = state.banner.color || '#facc15';
  ctx.fillText(state.banner.text, 0, 0);
  if (state.banner.sub) {
    ctx.font = 'bold 20px sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeText(state.banner.sub, 0, 48);
    ctx.fillStyle = '#fff';
    ctx.fillText(state.banner.sub, 0, 48);
  }
  ctx.restore();
}

function drawOverlay(ctx, state, title, lines, action) {
  ctx.fillStyle = 'rgba(2,6,23,0.72)';
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cx = (VIEW.x + VIEW.width) / 2;
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 58px sans-serif';
  ctx.fillText(title, cx, 180);
  ctx.fillStyle = '#fff';
  ctx.font = '22px sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, cx, 260 + i * 34));
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(action, cx, 260 + lines.length * 34 + 30);
}

export function drawScene(canvas, ctx, state) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  fitView(canvas, ctx);
  drawCrowd(ctx, state);
  drawPitch(ctx);
  drawGoal(ctx, 'home');
  drawGoal(ctx, 'away');
  for (const player of [...state.home, ...state.away]) {
    drawPlayer(ctx, player, player === state.controlled);
  }
  drawBall(ctx, state.ball);
  drawConfetti(ctx, state);
  drawScoreboard(ctx, state);
  drawHint(ctx, state);
  drawBanner(ctx, state);
  if (state.phase === 'title') {
    drawOverlay(ctx, state, 'KICKOFF CUP', [
      `${TEAMS.home.name}  vs  ${TEAMS.away.name}`,
      'Five-a-side football. Pass, sprint, shoot — beat the keeper.',
      'Arrows / WASD move  •  Shift sprint  •  Space pass  •  X shoot',
      'Click a teammate to pass to them. First to the final whistle wins.',
    ], 'Press Enter or click to kick off');
  }
  if (state.phase === 'fulltime') {
    const home = state.score.home;
    const away = state.score.away;
    const result = home > away ? `${TEAMS.home.name} win ${home}–${away}!` : away > home ? `${TEAMS.away.name} win ${away}–${home}!` : `A ${home}–${away} draw — honours even.`;
    drawOverlay(ctx, state, 'FULL TIME', [
      `${TEAMS.home.name}  ${home} — ${away}  ${TEAMS.away.name}`,
      result,
      'Thanks for playing Kickoff Cup.',
    ], 'Press R to play again');
  }
}
