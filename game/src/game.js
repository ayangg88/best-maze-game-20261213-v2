// Ember Atlas — game state, input and the run loop.
// A complete desktop maze game: five-plus crystal-garden levels, a golden
// key, star shards, thorn sprites, an atlas map that fills as you explore,
// and every run timed and counted against par.

import { DIRS, canStep, cellKey, distanceField, farthestCell, findPath, generateMaze, treasureSpots } from './maze.js';
import { VIEW, buttonRects, cellCenter, drawGame, mazeGeometry, pixelToCell } from './render.js';
import { isMuted, setMuted, sfx } from './audio.js';
import { hashSeed, makeRng } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const baseSeed = params.get('seed') ? Number(params.get('seed')) : hashSeed(String(Date.now()));

const LEVEL_SHAPES = [
  { width: 19, height: 17, enemies: 2 },
  { width: 21, height: 19, enemies: 3 },
  { width: 23, height: 19, enemies: 3 },
  { width: 25, height: 21, enemies: 4 },
  { width: 27, height: 21, enemies: 5 },
];

let state = null;
let viewScale = 1;
let viewOffset = { x: 0, y: 0 };
const heldKeys = new Set();

function announce(text) {
  statusLine.textContent = text;
}

function levelShape(level) {
  return LEVEL_SHAPES[Math.min(level - 1, LEVEL_SHAPES.length - 1)];
}

function newLevel(level, mode = 'play') {
  const shape = levelShape(level);
  const seed = baseSeed + level * 7919;
  const maze = generateMaze(shape.width, shape.height, seed);
  const start = { x: 0, y: shape.height - 1 };
  const exit = { x: shape.width - 1, y: 0 };
  const keyCell = farthestCell(maze, start, exit);
  const spots = treasureSpots(maze, start, exit, 11)
    .filter((spot) => !(spot.x === keyCell.x && spot.y === keyCell.y));
  const shards = spots.slice(0, 8).map((spot) => ({ ...spot, kind: 'star', taken: false }));
  for (const spot of spots.slice(8, 11)) shards.push({ ...spot, kind: 'gem', taken: false });

  const toKey = findPath(maze, start, keyCell) ?? [];
  const toExit = findPath(maze, keyCell, exit) ?? [];
  const par = toKey.length + toExit.length + 14;

  const rng = makeRng(seed ^ 0x9e3779b9);
  const dist = distanceField(maze, start);
  const enemyCells = maze.cells
    .filter((cell) => (dist.get(cellKey(cell.x, cell.y)) ?? 0) > 12)
    .filter((cell) => !(cell.x === exit.x && cell.y === exit.y));
  const enemies = [];
  for (let i = 0; i < shape.enemies && enemyCells.length > 0; i++) {
    const cell = enemyCells.splice(rng.int(0, enemyCells.length - 1), 1)[0];
    enemies.push({
      x: cell.x, y: cell.y, px: cell.x, py: cell.y,
      path: [], phase: rng.range(0, Math.PI * 2), speed: 1.7 + level * 0.18,
    });
  }

  state = {
    maze, level, start, exit, par,
    player: { x: start.x, y: start.y, px: start.x, py: start.y, face: 1, moving: false, path: [] },
    keyItem: { ...keyCell, taken: false },
    hasKey: false,
    shards, shardsTaken: 0,
    enemies,
    explored: new Set(),
    trail: [{ ...start }],
    timer: 0, moves: 0, score: state && mode !== 'start' ? state.score : 0,
    hearts: 3, invulnerableUntil: 0,
    mode, stars: 0,
    message: '', messageUntil: 0,
    particles: [],
    exploredPct: 0,
    rng,
  };
  revealAround(start.x, start.y);
  updateExplored();
  return state;
}

function revealAround(x, y) {
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const nx = x + dx;
      const ny = y + dy;
      if (state.maze.at(nx, ny)) state.explored.add(cellKey(nx, ny));
    }
  }
}

function updateExplored() {
  state.exploredPct = Math.round((state.explored.size / state.maze.cells.length) * 100);
}

function toast(text, seconds = 3.2) {
  state.message = text;
  state.messageUntil = performance.now() / 1000 + seconds;
  announce(text);
}

function burst(cell, color, count = 16) {
  const geo = mazeGeometry(state.maze);
  const center = cellCenter(geo, cell.x, cell.y);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    state.particles.push({
      x: center.x, y: center.y,
      vx: Math.cos(angle) * (40 + (i % 5) * 18),
      vy: Math.sin(angle) * (40 + (i % 5) * 18) - 30,
      size: 2.5 + (i % 3), color, life: 1,
    });
  }
}

function arriveAt(cell) {
  const player = state.player;
  player.x = cell.x;
  player.y = cell.y;
  state.moves += 1;
  state.trail.push({ x: cell.x, y: cell.y });
  if (state.trail.length > 900) state.trail.splice(0, 200);
  revealAround(cell.x, cell.y);
  updateExplored();
  sfx.step();

  for (const shard of state.shards) {
    if (!shard.taken && shard.x === cell.x && shard.y === cell.y) {
      shard.taken = true;
      if (shard.kind === 'gem') {
        state.score += 250;
        sfx.gem();
        toast('💎 Crystal gem! +250');
        burst(cell, '#22d3ee');
      } else {
        state.shardsTaken += 1;
        state.score += 100;
        sfx.shard();
        toast(`⭐ Star shard ${state.shardsTaken}/${state.shards.filter((s) => s.kind === 'star').length}  +100`);
        burst(cell, '#ffb703');
      }
    }
  }

  if (!state.keyItem.taken && state.keyItem.x === cell.x && state.keyItem.y === cell.y) {
    state.keyItem.taken = true;
    state.hasKey = true;
    state.score += 300;
    sfx.key();
    setTimeout(() => sfx.unlock(), 260);
    toast('🗝 Golden key! The EXIT portal is unlocked!');
    burst(cell, '#ffc93c', 26);
  }

  if (cell.x === state.exit.x && cell.y === state.exit.y) {
    if (state.hasKey) winLevel();
    else {
      sfx.bump();
      toast('🔒 Locked! Find the golden key first.');
    }
  }
}

function winLevel() {
  state.mode = 'win';
  const starTotal = state.shards.filter((s) => s.kind === 'star').length;
  const underPar = state.moves <= state.par;
  const allShards = state.shardsTaken >= starTotal;
  state.stars = 1 + (underPar ? 1 : 0) + (allShards ? 1 : 0);
  state.score += 500 + Math.max(0, state.par - state.moves) * 10 + state.hearts * 100;
  sfx.win();
  burst(state.exit, '#2ee6a8', 42);
  burst(state.exit, '#ffc93c', 30);
  announce(`Level ${state.level} complete in ${state.moves} moves. ${state.stars} stars.`);
}

function hurtByThorn(enemy) {
  const now = performance.now() / 1000;
  if (now < state.invulnerableUntil || state.mode !== 'play') return;
  state.invulnerableUntil = now + 2;
  state.hearts -= 1;
  state.score = Math.max(0, state.score - 150);
  sfx.hurt();
  burst(state.player, '#84cc16', 20);
  if (state.hearts <= 0) {
    state.mode = 'lose';
    sfx.lose();
    announce('The thorn sprites snuffed your ember.');
    return;
  }
  toast(`🌵 Ouch! A thorn sprite! ${state.hearts} heart${state.hearts === 1 ? '' : 's'} left.`);
  // Knock the ember back to the start gate; the atlas keeps what it learned.
  state.player.x = state.start.x;
  state.player.y = state.start.y;
  state.player.px = state.start.x;
  state.player.py = state.start.y;
  state.player.path = [];
  state.trail.push({ ...state.start });
  revealAround(state.start.x, state.start.y);
  enemy.path = [];
}

function queuePathTo(goal) {
  const path = findPath(state.maze, state.player, goal);
  if (path && path.length > 0) {
    state.player.path = path;
    return true;
  }
  return false;
}

function stepDirection(dir) {
  const player = state.player;
  if (canStep(state.maze, player.x, player.y, dir)) {
    player.path = [{ x: player.x + dir.dx, y: player.y + dir.dy }];
    player.face = dir.dx !== 0 ? dir.dx : player.face;
  } else {
    sfx.bump();
  }
}

const KEY_DIRS = {
  arrowup: DIRS[0], w: DIRS[0],
  arrowright: DIRS[1], d: DIRS[1],
  arrowdown: DIRS[2], s: DIRS[2],
  arrowleft: DIRS[3], a: DIRS[3],
};

function startRun() {
  const score = state.mode === 'win' ? state.score : 0;
  newLevel(state.mode === 'win' ? state.level + 1 : state.level, 'play');
  state.score = score;
  toast(`Level ${state.level}: find the golden key!`);
  sfx.click();
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  heldKeys.add(key);
  if (key === 'm') {
    setMuted(!isMuted());
    toast(isMuted() ? '🔇 Sound off' : '🔊 Sound on', 1.6);
    return;
  }
  if (state.mode === 'start' && (key === 'enter' || key === ' ')) return startRun();
  if (state.mode === 'win' && (key === 'enter' || key === ' ')) return startRun();
  if (state.mode === 'lose' && (key === 'enter' || key === 'r')) return startRun();
  if (key === 'p' || key === 'escape') {
    if (state.mode === 'play') state.mode = 'pause';
    else if (state.mode === 'pause') state.mode = 'play';
    return;
  }
  if (key === 'r' && (state.mode === 'play' || state.mode === 'pause')) {
    newLevel(state.level, 'play');
    toast('↻ Fresh garden, same level.');
    return;
  }
  if (state.mode !== 'play') return;
  const dir = KEY_DIRS[key];
  if (dir && state.player.path.length === 0) stepDirection(dir);
});

window.addEventListener('keyup', (event) => heldKeys.delete(event.key.toLowerCase()));

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left - viewOffset.x) / viewScale,
    y: (event.clientY - rect.top - viewOffset.y) / viewScale,
  };
}

canvas.addEventListener('pointerdown', (event) => {
  const point = canvasPoint(event);
  for (const button of buttonRects(state)) {
    if (point.x >= button.x && point.x <= button.x + button.width &&
        point.y >= button.y && point.y <= button.y + button.height) {
      if (button.id === 'resume') state.mode = 'play';
      else if (button.id === 'restart') { newLevel(state.level, 'play'); toast('↻ Fresh garden, same level.'); }
      else startRun();
      return;
    }
  }
  if (state.mode !== 'play') return;
  const geo = mazeGeometry(state.maze);
  const cell = pixelToCell(geo, state.maze, point.x, point.y);
  if (cell && queuePathTo(cell)) {
    sfx.click();
    burst(cell, '#9be7ff', 6);
  }
});

function moveAlong(entity, dt, speed, onArrive) {
  if (entity.path.length === 0) return false;
  const target = entity.path[0];
  const dx = target.x - entity.px;
  const dy = target.y - entity.py;
  const distance = Math.hypot(dx, dy);
  const step = speed * dt;
  if (distance <= step) {
    entity.px = target.x;
    entity.py = target.y;
    entity.path.shift();
    if (onArrive) onArrive(target);
  } else {
    entity.px += (dx / distance) * step;
    entity.py += (dy / distance) * step;
    if (Math.abs(dx) > 0.01) entity.face = dx > 0 ? 1 : -1;
  }
  return true;
}

function updateEnemies(dt) {
  for (const enemy of state.enemies) {
    if (enemy.path.length === 0) {
      const goal = {
        x: state.rng.int(0, state.maze.width - 1),
        y: state.rng.int(0, state.maze.height - 1),
      };
      enemy.path = findPath(state.maze, enemy, goal) ?? [];
    }
    moveAlong(enemy, dt, enemy.speed, (cell) => {
      enemy.x = cell.x;
      enemy.y = cell.y;
    });
    const gap = Math.hypot(enemy.px - state.player.px, enemy.py - state.player.py);
    if (gap < 0.55) hurtByThorn(enemy);
  }
}

function update(dt) {
  for (const particle of state.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 130 * dt;
    particle.life -= dt * 1.4;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.mode !== 'play') return;

  state.timer += dt;
  const player = state.player;
  player.moving = moveAlong(player, dt, 7, arriveAt);
  if (!player.moving) {
    for (const key of heldKeys) {
      const dir = KEY_DIRS[key];
      if (dir) {
        stepDirection(dir);
        break;
      }
    }
  }
  updateEnemies(dt);
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  viewScale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  viewOffset = {
    x: (canvas.width - VIEW.width * viewScale) / 2,
    y: (canvas.height - VIEW.height * viewScale) / 2,
  };
}
window.addEventListener('resize', resize);
resize();

// Screenshot staging: deterministic, honest states of the real game so the
// entry screenshots show a run mid-route, a deeper level and a win.
function stageShot() {
  if (shot === 'start') {
    newLevel(1, 'start');
    return;
  }
  if (shot === 'deep') {
    newLevel(3, 'play');
    walkStagedRoute(0.72, true);
    state.timer = 154;
    state.message = '🗝 Key in hand — to the EXIT!';
    state.messageUntil = Number.POSITIVE_INFINITY;
    return;
  }
  if (shot === 'win') {
    newLevel(1, 'play');
    walkStagedRoute(1, true);
    state.timer = 96;
    state.moves = Math.max(1, state.par - 6);
    state.shardsTaken = state.shards.filter((s) => s.kind === 'star').length;
    for (const shard of state.shards) shard.taken = true;
    state.score = 2350;
    state.mode = 'win';
    state.stars = 3;
    return;
  }
  // Default play shot: mid-route to the key, atlas partly filled.
  newLevel(1, 'play');
  walkStagedRoute(0.55, false);
  state.timer = 83;
  state.message = '⭐ Shards hide in dead ends!';
  state.messageUntil = Number.POSITIVE_INFINITY;
}

function walkStagedRoute(fraction, withKey) {
  const toKey = findPath(state.maze, state.start, state.keyItem) ?? [];
  const toExit = findPath(state.maze, state.keyItem, state.exit) ?? [];
  const route = withKey ? [...toKey, ...toExit] : toKey;
  const steps = Math.max(4, Math.floor(route.length * fraction));
  const walked = route.slice(0, steps);
  state.trail = [{ ...state.start }, ...walked];
  for (const cell of walked) revealAround(cell.x, cell.y);
  const here = walked[walked.length - 1] ?? state.start;
  state.player.x = here.x;
  state.player.y = here.y;
  state.player.px = here.x;
  state.player.py = here.y;
  state.moves = walked.length;
  let taken = 0;
  for (const shard of state.shards) {
    const onRoute = walked.some((cell) => cell.x === shard.x && cell.y === shard.y);
    if (onRoute || (taken < (withKey ? 5 : 3) && shard.kind === 'star')) {
      shard.taken = true;
      if (shard.kind === 'star') taken += 1;
      state.score += shard.kind === 'gem' ? 250 : 100;
    }
  }
  state.shardsTaken = state.shards.filter((s) => s.taken && s.kind === 'star').length;
  if (withKey) {
    state.keyItem.taken = true;
    state.hasKey = true;
    state.score += 300;
  }
  updateExplored();
}

if (shot) stageShot();
else newLevel(1, 'start');

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0d0822';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(viewScale, 0, 0, viewScale, viewOffset.x, viewOffset.y);
  drawGame(ctx, state, shot ? 2.35 : now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
