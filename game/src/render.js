// All drawing for Ember Atlas: the fully visible crystal-garden maze,
// the atlas map that fills in as you explore, the HUD and the overlays.
// Canvas only — every wall, crystal and sparkle is painted in code.

import { cellKey } from './maze.js';

export const VIEW = { width: 1280, height: 880 };
const MAZE_BOX = { x: 24, y: 96, width: 852, height: 760 };
const PANEL = { x: 896, y: 96, width: 360, height: 760 };

const INK = '#fff7e0';
const MUTED = '#c9b8f2';
const GOLD = '#ffc93c';
const EMBER = '#ff7a29';
const PORTAL = '#2ee6a8';

export function mazeGeometry(maze) {
  const cell = Math.min(MAZE_BOX.width / maze.width, MAZE_BOX.height / maze.height);
  const width = cell * maze.width;
  const height = cell * maze.height;
  return {
    cell,
    x: MAZE_BOX.x + (MAZE_BOX.width - width) / 2,
    y: MAZE_BOX.y + (MAZE_BOX.height - height) / 2,
    width,
    height,
  };
}

export function cellCenter(geo, x, y) {
  return { x: geo.x + (x + 0.5) * geo.cell, y: geo.y + (y + 0.5) * geo.cell };
}

export function pixelToCell(geo, maze, px, py) {
  const x = Math.floor((px - geo.x) / geo.cell);
  const y = Math.floor((py - geo.y) / geo.cell);
  return x >= 0 && y >= 0 && x < maze.width && y < maze.height ? { x, y } : null;
}

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function rounded(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
}

function panelBox(ctx, x, y, width, height, fill = 'rgba(29,18,66,0.92)') {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  rounded(ctx, x, y, width, height, 18);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,201,60,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function label(ctx, text, x, y, size, color = INK, align = 'left', weight = 'bold') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Georgia, 'DejaVu Serif', serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function drawBackdrop(ctx, time) {
  const gradient = ctx.createLinearGradient(0, 0, VIEW.width, VIEW.height);
  gradient.addColorStop(0, '#2b1a5e');
  gradient.addColorStop(0.55, '#1a1140');
  gradient.addColorStop(1, '#0d0822');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Drifting garden motes behind everything.
  for (let i = 0; i < 90; i++) {
    const x = ((i * 173.3) % VIEW.width) + Math.sin(time * 0.4 + i) * 8;
    const y = ((i * 97.7) % VIEW.height) + Math.cos(time * 0.3 + i * 1.7) * 8;
    ctx.globalAlpha = 0.12 + (i % 5) * 0.05;
    ctx.fillStyle = i % 3 === 0 ? GOLD : '#9be7ff';
    ctx.beginPath();
    ctx.arc(x, y, i % 4 === 0 ? 2.4 : 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTopBar(ctx, state) {
  panelBox(ctx, 24, 16, VIEW.width - 48, 64, 'rgba(24,14,56,0.94)');
  label(ctx, '✦ EMBER ATLAS', 48, 42, 27, GOLD);
  label(ctx, 'the crystal garden maze', 50, 66, 14, MUTED, 'left', 'normal');
  const chips = [
    ['LEVEL', String(state.level)],
    ['TIME', formatTime(state.timer)],
    ['MOVES', String(state.moves)],
    ['PAR', String(state.par)],
    ['SCORE', String(state.score)],
    ['SHARDS', `${state.shardsTaken}/${state.shards.filter((s) => s.kind === 'star').length}`],
    ['KEY', state.hasKey ? 'YES ✓' : '—'],
    ['HEARTS', '♥'.repeat(Math.max(0, state.hearts)) + '♡'.repeat(Math.max(0, 3 - state.hearts))],
  ];
  let x = 330;
  for (const [name, value] of chips) {
    const width = name === 'HEARTS' ? 104 : name === 'SCORE' ? 104 : 96;
    rounded(ctx, x, 26, width, 44, 12);
    ctx.fillStyle = 'rgba(255,247,224,0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(201,184,242,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    label(ctx, name, x + width / 2, 38, 11, MUTED, 'center');
    label(ctx, value, x + width / 2, 58, name === 'HEARTS' ? 17 : 20,
      name === 'KEY' && state.hasKey ? PORTAL : INK, 'center');
    x += width + 10;
  }
}

function drawFloor(ctx, state, geo) {
  const { maze } = state;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 10;
  rounded(ctx, geo.x - 14, geo.y - 14, geo.width + 28, geo.height + 28, 22);
  ctx.fillStyle = '#3a1c71';
  ctx.fill();
  ctx.restore();
  rounded(ctx, geo.x - 14, geo.y - 14, geo.width + 28, geo.height + 28, 22);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.stroke();

  for (const cell of maze.cells) {
    const px = geo.x + cell.x * geo.cell;
    const py = geo.y + cell.y * geo.cell;
    const explored = state.explored.has(cellKey(cell.x, cell.y));
    ctx.fillStyle = (cell.x + cell.y) % 2 === 0 ? '#f6e7c1' : '#eed9a8';
    ctx.fillRect(px, py, geo.cell + 0.5, geo.cell + 0.5);
    if (explored) {
      ctx.fillStyle = 'rgba(255,166,0,0.20)';
      ctx.fillRect(px, py, geo.cell + 0.5, geo.cell + 0.5);
    }
    // Deterministic floor speckles and tiny garden stones.
    const seed = (cell.x * 73856093) ^ (cell.y * 19349663) ^ state.level * 83492791;
    for (let i = 0; i < 3; i++) {
      const sx = px + ((seed >> (i * 5)) % 80) / 100 * geo.cell + geo.cell * 0.1;
      const sy = py + ((seed >> (i * 7 + 3)) % 80) / 100 * geo.cell + geo.cell * 0.1;
      ctx.fillStyle = i === 0 ? 'rgba(146,104,52,0.35)' : 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(sx, sy, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Golden trail of everywhere the ember has walked.
  ctx.strokeStyle = 'rgba(255,140,0,0.55)';
  ctx.lineWidth = Math.max(4, geo.cell * 0.16);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (state.trail.length > 1) {
    ctx.beginPath();
    state.trail.forEach((point, i) => {
      const c = cellCenter(geo, point.x, point.y);
      if (i === 0) ctx.moveTo(c.x, c.y);
      else ctx.lineTo(c.x, c.y);
    });
    ctx.stroke();
  }
}

function wallSegment(ctx, x1, y1, x2, y2, thickness) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(43,16,84,0.55)';
  ctx.lineWidth = thickness + 5;
  ctx.beginPath();
  ctx.moveTo(x1, y1 + 4);
  ctx.lineTo(x2, y2 + 4);
  ctx.stroke();
  const gradient = ctx.createLinearGradient(x1, y1, x2, y2);
  gradient.addColorStop(0, '#7c3aed');
  gradient.addColorStop(0.5, '#5b21b6');
  gradient.addColorStop(1, '#6d28d9');
  ctx.strokeStyle = gradient;
  ctx.lineWidth = thickness;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(221,214,254,0.85)';
  ctx.lineWidth = Math.max(2, thickness * 0.28);
  ctx.beginPath();
  ctx.moveTo(x1, y1 - thickness * 0.22);
  ctx.lineTo(x2, y2 - thickness * 0.22);
  ctx.stroke();
}

function drawWalls(ctx, state, geo, time) {
  const { maze } = state;
  const thickness = Math.max(7, geo.cell * 0.24);
  for (const cell of maze.cells) {
    const px = geo.x + cell.x * geo.cell;
    const py = geo.y + cell.y * geo.cell;
    if (cell.walls.n) wallSegment(ctx, px, py, px + geo.cell, py, thickness);
    if (cell.walls.w) wallSegment(ctx, px, py, px, py + geo.cell, thickness);
    if (cell.y === maze.height - 1 && cell.walls.s) {
      wallSegment(ctx, px, py + geo.cell, px + geo.cell, py + geo.cell, thickness);
    }
    if (cell.x === maze.width - 1 && cell.walls.e) {
      wallSegment(ctx, px + geo.cell, py, px + geo.cell, py + geo.cell, thickness);
    }
  }
  // Amethyst crystals glinting on some wall corners.
  for (const cell of maze.cells) {
    const seed = (cell.x * 31 + cell.y * 57 + state.level * 13) % 17;
    if (seed !== 0) continue;
    const px = geo.x + cell.x * geo.cell;
    const py = geo.y + cell.y * geo.cell;
    const glow = 0.65 + Math.sin(time * 2.4 + cell.x + cell.y) * 0.35;
    ctx.save();
    ctx.globalAlpha = glow;
    ctx.fillStyle = '#c084fc';
    ctx.beginPath();
    ctx.moveTo(px, py - 9);
    ctx.lineTo(px + 5, py);
    ctx.lineTo(px, py + 7);
    ctx.lineTo(px - 5, py);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f5d0fe';
    ctx.beginPath();
    ctx.arc(px, py - 2, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawStar(ctx, x, y, radius, color, rotation = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
    else ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.fill();
  ctx.restore();
}

function drawItems(ctx, state, geo, time) {
  for (const shard of state.shards) {
    if (shard.taken) continue;
    const c = cellCenter(geo, shard.x, shard.y);
    const bob = Math.sin(time * 3 + shard.x * 1.3 + shard.y) * 2.5;
    if (shard.kind === 'gem') {
      ctx.save();
      ctx.translate(c.x, c.y + bob);
      ctx.fillStyle = '#22d3ee';
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(9, -2);
      ctx.lineTo(0, 12);
      ctx.lineTo(-9, -2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(5, -2);
      ctx.lineTo(-5, -2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      drawStar(ctx, c.x, c.y + bob, 10, '#ffb703', Math.sin(time * 2 + shard.x) * 0.25);
    }
  }

  if (!state.keyItem.taken) {
    const c = cellCenter(geo, state.keyItem.x, state.keyItem.y);
    const bob = Math.sin(time * 3.4) * 3;
    ctx.save();
    ctx.translate(c.x, c.y + bob);
    ctx.rotate(-0.5);
    ctx.strokeStyle = GOLD;
    ctx.fillStyle = GOLD;
    ctx.shadowColor = GOLD;
    ctx.shadowBlur = 16;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(-7, 0, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(16, 0);
    ctx.stroke();
    ctx.fillRect(10, 0, 4, 8);
    ctx.fillRect(15, 0, 4, 6);
    ctx.restore();
    label(ctx, 'KEY', c.x, c.y - geo.cell * 0.42, 12, '#8a5a00', 'center');
  }
}

function drawExit(ctx, state, geo, time) {
  const c = cellCenter(geo, state.exit.x, state.exit.y);
  const pulse = 1 + Math.sin(time * 3.2) * 0.08;
  ctx.save();
  // Beacon of light so the way out is unmistakable from anywhere.
  const beam = ctx.createLinearGradient(c.x, c.y - geo.cell * 2.6, c.x, c.y);
  beam.addColorStop(0, 'rgba(46,230,168,0)');
  beam.addColorStop(1, 'rgba(46,230,168,0.45)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(c.x - 7, c.y);
  ctx.lineTo(c.x, c.y - geo.cell * 2.6);
  ctx.lineTo(c.x + 7, c.y);
  ctx.closePath();
  ctx.fill();
  ctx.translate(c.x, c.y);
  ctx.scale(pulse, pulse);
  ctx.shadowColor = PORTAL;
  ctx.shadowBlur = 24;
  const portal = ctx.createRadialGradient(0, 0, 2, 0, 0, geo.cell * 0.46);
  portal.addColorStop(0, '#ecfdf5');
  portal.addColorStop(0.45, '#6ee7b7');
  portal.addColorStop(1, '#059669');
  ctx.fillStyle = portal;
  ctx.beginPath();
  ctx.ellipse(0, 0, geo.cell * 0.34, geo.cell * 0.46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = state.hasKey ? GOLD : '#064e3b';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, geo.cell * 0.2, geo.cell * 0.32, time * 0.8 % Math.PI, 0, Math.PI * 1.5);
  ctx.stroke();
  ctx.restore();
  // EXIT sign beside the portal, clamped inside the maze frame: below it
  // when the portal sits on the top row, above it otherwise.
  const signX = Math.min(Math.max(c.x, geo.x + 42), geo.x + geo.width - 42);
  const signY = state.exit.y === 0 ? c.y + geo.cell * 0.66 : c.y - geo.cell * 0.62;
  rounded(ctx, signX - 38, signY - 14, 76, 27, 9);
  ctx.fillStyle = '#064e3b';
  ctx.fill();
  ctx.strokeStyle = PORTAL;
  ctx.lineWidth = 2;
  ctx.stroke();
  label(ctx, state.hasKey ? 'EXIT →' : '🔒 EXIT', signX, signY, 16, '#a7f3d0', 'center');
}

function drawStartGate(ctx, state, geo) {
  const c = cellCenter(geo, state.start.x, state.start.y);
  ctx.save();
  ctx.strokeStyle = 'rgba(138,90,0,0.8)';
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(c.x, c.y, geo.cell * 0.36, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  label(ctx, 'START', c.x, c.y + geo.cell * 0.44, 11, '#8a5a00', 'center');
}

function drawEnemy(ctx, enemy, geo, time) {
  const c = { x: geo.x + (enemy.px + 0.5) * geo.cell, y: geo.y + (enemy.py + 0.5) * geo.cell };
  const wobble = Math.sin(time * 6 + enemy.phase) * 2;
  ctx.save();
  ctx.translate(c.x, c.y + wobble * 0.4);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, geo.cell * 0.3, geo.cell * 0.26, geo.cell * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  // Spiky thorn sprite body.
  ctx.fillStyle = '#365314';
  ctx.shadowColor = '#84cc16';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2 + time * 0.7;
    const r = i % 2 === 0 ? geo.cell * 0.34 : geo.cell * 0.22;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.arc(-5, -2, 4.4, 0, Math.PI * 2);
  ctx.arc(5, -2, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a2e05';
  ctx.beginPath();
  ctx.arc(-5, -2, 2, 0, Math.PI * 2);
  ctx.arc(5, -2, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fef9c3';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 7, 5, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.restore();
}

function drawPlayer(ctx, state, geo, time) {
  const player = state.player;
  const c = { x: geo.x + (player.px + 0.5) * geo.cell, y: geo.y + (player.py + 0.5) * geo.cell };
  const bob = Math.sin(time * 7) * (player.moving ? 2.2 : 1.1);
  ctx.save();
  ctx.translate(c.x, c.y + bob);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, geo.cell * 0.34 - bob, geo.cell * 0.28, geo.cell * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ember glow and flame tuft.
  ctx.shadowColor = EMBER;
  ctx.shadowBlur = 22;
  const body = ctx.createRadialGradient(-4, -6, 3, 0, 0, geo.cell * 0.4);
  body.addColorStop(0, '#ffe29a');
  body.addColorStop(0.55, '#ff9e2c');
  body.addColorStop(1, '#ea580c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, geo.cell * 0.38, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  const flicker = Math.sin(time * 11) * 2;
  ctx.moveTo(-6, -geo.cell * 0.3);
  ctx.quadraticCurveTo(0, -geo.cell * 0.62 + flicker, 7, -geo.cell * 0.3);
  ctx.quadraticCurveTo(0, -geo.cell * 0.2, -6, -geo.cell * 0.3);
  ctx.fill();
  // Teal scarf.
  ctx.fillStyle = '#0d9488';
  rounded(ctx, -geo.cell * 0.3, geo.cell * 0.16, geo.cell * 0.6, geo.cell * 0.16, 6);
  ctx.fill();
  ctx.fillRect(geo.cell * 0.14, geo.cell * 0.28, geo.cell * 0.14, geo.cell * 0.2);
  // Face, looking the way it walks.
  const look = player.face * 3;
  ctx.fillStyle = '#431407';
  ctx.beginPath();
  ctx.arc(-6 + look, -3, 3.2, 0, Math.PI * 2);
  ctx.arc(6 + look, -3, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-7 + look, -4.4, 1.2, 0, Math.PI * 2);
  ctx.arc(5 + look, -4.4, 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#431407';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(look, 4, 5, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  ctx.fillStyle = 'rgba(244,114,182,0.65)';
  ctx.beginPath();
  ctx.arc(-11 + look, 3, 3.4, 0, Math.PI * 2);
  ctx.arc(11 + look, 3, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  label(ctx, 'YOU', c.x, c.y - geo.cell * 0.62, 12, '#9a3412', 'center');
}

function drawParticles(ctx, state) {
  for (const particle of state.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, particle.life);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawMinimap(ctx, state) {
  const { maze } = state;
  const box = { x: PANEL.x + 20, y: PANEL.y + 54, width: PANEL.width - 40, height: 196 };
  label(ctx, '🗺  ATLAS MAP', PANEL.x + 22, PANEL.y + 28, 20, GOLD);
  label(ctx, `${state.exploredPct}% explored`, PANEL.x + PANEL.width - 22, PANEL.y + 28, 16, PORTAL, 'right');
  rounded(ctx, box.x - 6, box.y - 6, box.width + 12, box.height + 12, 14);
  ctx.fillStyle = '#120a30';
  ctx.fill();
  ctx.strokeStyle = 'rgba(201,184,242,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const cell = Math.min(box.width / maze.width, box.height / maze.height);
  const ox = box.x + (box.width - cell * maze.width) / 2;
  const oy = box.y + (box.height - cell * maze.height) / 2;
  for (const cellInfo of maze.cells) {
    const px = ox + cellInfo.x * cell;
    const py = oy + cellInfo.y * cell;
    const explored = state.explored.has(cellKey(cellInfo.x, cellInfo.y));
    ctx.fillStyle = explored ? '#f6e7c1' : '#241856';
    ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
    if (explored) {
      ctx.strokeStyle = '#5b21b6';
      ctx.lineWidth = Math.max(1.6, cell * 0.18);
      ctx.beginPath();
      if (cellInfo.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
      if (cellInfo.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
      if (cellInfo.walls.s) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
      if (cellInfo.walls.e) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
      ctx.stroke();
    }
  }
  const dot = (x, y, color, radius) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const shard of state.shards) {
    if (!shard.taken && state.explored.has(cellKey(shard.x, shard.y))) {
      dot(shard.x, shard.y, shard.kind === 'gem' ? '#22d3ee' : '#ffb703', 3);
    }
  }
  if (!state.keyItem.taken && state.explored.has(cellKey(state.keyItem.x, state.keyItem.y))) {
    dot(state.keyItem.x, state.keyItem.y, GOLD, 4.5);
  }
  // The exit beacon always shows on the atlas: the way out is marked.
  dot(state.exit.x, state.exit.y, PORTAL, 5.5);
  ctx.strokeStyle = '#ecfdf5';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(ox + (state.exit.x + 0.5) * cell, oy + (state.exit.y + 0.5) * cell, 8, 0, Math.PI * 2);
  ctx.stroke();
  dot(state.player.x, state.player.y, EMBER, 5);
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ox + (state.player.x + 0.5) * cell, oy + (state.player.y + 0.5) * cell, 7.5, 0, Math.PI * 2);
  ctx.stroke();

  // Explored progress bar under the map.
  const barY = box.y + box.height + 22;
  rounded(ctx, box.x, barY, box.width, 14, 7);
  ctx.fillStyle = 'rgba(255,247,224,0.14)';
  ctx.fill();
  rounded(ctx, box.x, barY, box.width * state.exploredPct / 100, 14, 7);
  const fill = ctx.createLinearGradient(box.x, 0, box.x + box.width, 0);
  fill.addColorStop(0, '#ffb703');
  fill.addColorStop(1, PORTAL);
  ctx.fillStyle = fill;
  ctx.fill();
  label(ctx, 'map fills as you explore', box.x + box.width / 2, barY + 30, 13, MUTED, 'center', 'normal');
}

function drawSidePanel(ctx, state, time) {
  panelBox(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height);
  drawMinimap(ctx, state);

  let y = PANEL.y + 322;
  label(ctx, '🎯  QUEST', PANEL.x + 22, y, 19, GOLD);
  y += 28;
  const starTotal = state.shards.filter((s) => s.kind === 'star').length;
  const quest = [
    [state.hasKey, 'Find the golden key'],
    [state.shardsTaken >= starTotal, `Gather star shards (${state.shardsTaken}/${starTotal})`],
    [state.mode === 'win', 'Reach the EXIT portal'],
  ];
  for (const [done, text] of quest) {
    label(ctx, done ? '✓' : '○', PANEL.x + 30, y, 18, done ? PORTAL : MUTED, 'center');
    label(ctx, text, PANEL.x + 52, y, 17, done ? PORTAL : INK, 'left', done ? 'bold' : 'normal');
    y += 26;
  }

  y += 8;
  label(ctx, '✦  LEGEND', PANEL.x + 22, y, 19, GOLD);
  y += 28;
  const legend = [
    [EMBER, 'You, the little ember'],
    [PORTAL, 'Exit portal (needs the key)'],
    [GOLD, 'Golden key'],
    ['#ffb703', 'Star shard  ·  cyan gem = bonus'],
    ['#65a30d', 'Thorn sprite — avoid it!'],
  ];
  for (const [color, text] of legend) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(PANEL.x + 32, y, 7, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, text, PANEL.x + 52, y, 16, INK, 'left', 'normal');
    y += 25;
  }

  y += 10;
  label(ctx, '⌨  HOW TO PLAY', PANEL.x + 22, y, 19, GOLD);
  y += 28;
  const controls = [
    'WASD / arrow keys — walk',
    'Click a corridor — walk there',
    'P pause   ·   R restart   ·   M mute',
  ];
  for (const line of controls) {
    label(ctx, line, PANEL.x + 24, y, 16, MUTED, 'left', 'normal');
    y += 25;
  }

  if (state.message && time < state.messageUntil) {
    const toastY = PANEL.y + PANEL.height - 44;
    rounded(ctx, PANEL.x + 18, toastY - 22, PANEL.width - 36, 44, 12);
    ctx.fillStyle = 'rgba(255,201,60,0.18)';
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    label(ctx, state.message, PANEL.x + PANEL.width / 2, toastY, 15, GOLD, 'center');
  }
}

export function buttonRects(state) {
  const cx = MAZE_BOX.x + MAZE_BOX.width / 2;
  if (state.mode === 'start') {
    return [{ id: 'play', x: cx - 130, y: 612, width: 260, height: 62, text: '▶  START THE RUN' }];
  }
  if (state.mode === 'win') {
    return [{ id: 'next', x: cx - 140, y: 620, width: 280, height: 62, text: `▶  LEVEL ${state.level + 1}` }];
  }
  if (state.mode === 'lose') {
    return [{ id: 'retry', x: cx - 130, y: 612, width: 260, height: 62, text: '↻  TRY AGAIN' }];
  }
  if (state.mode === 'pause') {
    return [
      { id: 'resume', x: cx - 260, y: 560, width: 240, height: 58, text: '▶  RESUME' },
      { id: 'restart', x: cx + 20, y: 560, width: 240, height: 58, text: '↻  RESTART' },
    ];
  }
  return [];
}

function drawButtons(ctx, state) {
  for (const button of buttonRects(state)) {
    ctx.save();
    ctx.shadowColor = 'rgba(255,140,0,0.55)';
    ctx.shadowBlur = 18;
    rounded(ctx, button.x, button.y, button.width, button.height, 16);
    const gradient = ctx.createLinearGradient(button.x, button.y, button.x, button.y + button.height);
    gradient.addColorStop(0, '#ffb703');
    gradient.addColorStop(1, '#f97316');
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#fff7e0';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    label(ctx, button.text, button.x + button.width / 2, button.y + button.height / 2 + 1, 22, '#431407', 'center');
    ctx.restore();
  }
}

function drawOverlay(ctx, state, time) {
  if (state.mode === 'play') return;
  const cx = MAZE_BOX.x + MAZE_BOX.width / 2;
  ctx.fillStyle = 'rgba(13,8,34,0.42)';
  ctx.fillRect(MAZE_BOX.x - 14, MAZE_BOX.y - 14, MAZE_BOX.width + 28, MAZE_BOX.height + 28);
  panelBox(ctx, cx - 340, 210, 680, 490, 'rgba(26,16,62,0.96)');

  if (state.mode === 'start') {
    drawStar(ctx, cx - 250, 292, 20, GOLD, time * 0.6);
    drawStar(ctx, cx + 250, 292, 20, GOLD, -time * 0.6);
    label(ctx, 'EMBER ATLAS', cx, 292, 58, GOLD, 'center');
    label(ctx, '✦  THE CRYSTAL GARDEN MAZE  ✦', cx, 338, 20, PORTAL, 'center');
    const lines = [
      'The whole garden is in plain sight — purple crystal walls,',
      'star shards in the dead ends, thorn sprites on patrol.',
      '',
      '🗝  Find the golden key to unlock the EXIT portal.',
      '🗺  Your atlas map fills in as you explore.',
      '⏱  Every run is timed and every move is counted.',
      '⭐  Beat par, grab every shard, earn 3 stars.',
    ];
    lines.forEach((line, i) => label(ctx, line, cx, 388 + i * 29, 19, INK, 'center', 'normal'));
    label(ctx, 'WASD / arrows to walk · click a corridor to pathfind', cx, 592, 15, MUTED, 'center', 'normal');
  } else if (state.mode === 'win') {
    label(ctx, '🎉  PORTAL REACHED!', cx, 282, 46, PORTAL, 'center');
    for (let i = 0; i < 3; i++) {
      drawStar(ctx, cx - 76 + i * 76, 356, 34, i < state.stars ? GOLD : 'rgba(201,184,242,0.35)',
        Math.sin(time * 2 + i) * 0.12);
    }
    const rows = [
      ['Time', formatTime(state.timer)],
      ['Moves', `${state.moves}  (par ${state.par})`],
      ['Shards', `${state.shardsTaken} / ${state.shards.filter((s) => s.kind === 'star').length}`],
      ['Map explored', `${state.exploredPct}%`],
      ['Score', String(state.score)],
    ];
    rows.forEach(([name, value], i) => {
      label(ctx, name, cx - 170, 428 + i * 36, 20, MUTED, 'left', 'normal');
      label(ctx, value, cx + 170, 428 + i * 36, 22, INK, 'right');
    });
  } else if (state.mode === 'lose') {
    label(ctx, '🌵  THORNED OUT!', cx, 300, 48, '#fca5a5', 'center');
    label(ctx, 'The thorn sprites snuffed your ember.', cx, 368, 21, INK, 'center', 'normal');
    label(ctx, `You explored ${state.exploredPct}% of the garden in ${formatTime(state.timer)}.`, cx, 408, 19, MUTED, 'center', 'normal');
    label(ctx, 'The atlas remembers — try a braver route.', cx, 448, 19, MUTED, 'center', 'normal');
  } else if (state.mode === 'pause') {
    label(ctx, '⏸  PAUSED', cx, 330, 52, GOLD, 'center');
    label(ctx, `Level ${state.level} · ${formatTime(state.timer)} · ${state.moves} moves`, cx, 402, 21, INK, 'center', 'normal');
    label(ctx, 'The garden waits for you.', cx, 442, 18, MUTED, 'center', 'normal');
  }
  drawButtons(ctx, state);
}

export function drawGame(ctx, state, time) {
  drawBackdrop(ctx, time);
  drawTopBar(ctx, state);
  const geo = mazeGeometry(state.maze);
  drawFloor(ctx, state, geo);
  drawStartGate(ctx, state, geo);
  for (const enemy of state.enemies) drawEnemy(ctx, enemy, geo, time);
  drawWalls(ctx, state, geo, time);
  // Treasure, portal and player paint over the walls so the key and the
  // EXIT sign are never hidden behind a wall segment.
  drawItems(ctx, state, geo, time);
  drawExit(ctx, state, geo, time);
  drawPlayer(ctx, state, geo, time);
  drawParticles(ctx, state);
  drawSidePanel(ctx, state, time);
  drawOverlay(ctx, state, time);
  return geo;
}
