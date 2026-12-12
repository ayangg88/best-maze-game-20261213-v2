// Maze growing and pathfinding for the Crystal Garden.
// A maze is a grid of cells; each cell knows which of its four walls stand.
// The whole maze is always drawn — the challenge is the route, the key,
// the shards and the thorn sprites, never a hidden map.

import { makeRng } from './random.js';

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'east', dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { name: 'south', dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { name: 'west', dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function cellKey(x, y) {
  return `${x},${y}`;
}

export function generateMaze(width, height, seed) {
  const rng = makeRng(seed);
  const cells = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, visited: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= width || y >= height ? null : cells[y * width + x]);

  // Recursive backtracker: carve a perfect maze first.
  const stack = [at(0, height - 1)];
  stack[0].visited = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = DIRS
      .map((dir) => ({ dir, next: at(current.x + dir.dx, current.y + dir.dy) }))
      .filter(({ next }) => next && !next.visited);
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const { dir, next } = rng.pick(options);
    current.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.visited = true;
    stack.push(next);
  }

  // Braid: knock through a few extra walls so the garden has loops,
  // shortcuts and second chances instead of one forced corridor.
  const braids = Math.floor(width * height * 0.12);
  for (let i = 0; i < braids; i++) {
    const cell = rng.pick(cells);
    const dir = rng.pick(DIRS);
    const next = at(cell.x + dir.dx, cell.y + dir.dy);
    if (next) {
      cell.walls[dir.wall] = false;
      next.walls[dir.opposite] = false;
    }
  }

  return { width, height, cells, at, rng };
}

export function openNeighbours(maze, x, y) {
  const cell = maze.at(x, y);
  if (!cell) return [];
  return DIRS
    .filter((dir) => !cell.walls[dir.wall])
    .map((dir) => ({ x: x + dir.dx, y: y + dir.dy, dir }))
    .filter(({ x: nx, y: ny }) => maze.at(nx, ny));
}

export function canStep(maze, x, y, dir) {
  const cell = maze.at(x, y);
  return Boolean(cell && !cell.walls[dir.wall] && maze.at(x + dir.dx, y + dir.dy));
}

// Breadth-first distances from one cell to everywhere reachable.
export function distanceField(maze, start) {
  const dist = new Map([[cellKey(start.x, start.y), 0]]);
  const queue = [start];
  while (queue.length > 0) {
    const current = queue.shift();
    const d = dist.get(cellKey(current.x, current.y));
    for (const next of openNeighbours(maze, current.x, current.y)) {
      const key = cellKey(next.x, next.y);
      if (!dist.has(key)) {
        dist.set(key, d + 1);
        queue.push(next);
      }
    }
  }
  return dist;
}

// Shortest route between two cells, as a list of cells to walk through.
export function findPath(maze, start, goal) {
  if (start.x === goal.x && start.y === goal.y) return [];
  const cameFrom = new Map([[cellKey(start.x, start.y), null]]);
  const queue = [start];
  while (queue.length > 0) {
    const current = queue.shift();
    if (current.x === goal.x && current.y === goal.y) break;
    for (const next of openNeighbours(maze, current.x, current.y)) {
      const key = cellKey(next.x, next.y);
      if (!cameFrom.has(key)) {
        cameFrom.set(key, current);
        queue.push({ x: next.x, y: next.y });
      }
    }
  }
  if (!cameFrom.has(cellKey(goal.x, goal.y))) return null;
  const path = [];
  let cursor = { x: goal.x, y: goal.y };
  while (cursor && !(cursor.x === start.x && cursor.y === start.y)) {
    path.unshift(cursor);
    cursor = cameFrom.get(cellKey(cursor.x, cursor.y));
  }
  return path;
}

// Dead ends and far corners make the best hiding places for treasure.
export function treasureSpots(maze, start, exit, count) {
  const dist = distanceField(maze, start);
  const scored = maze.cells
    .filter((cell) => !(cell.x === start.x && cell.y === start.y))
    .filter((cell) => !(cell.x === exit.x && cell.y === exit.y))
    .map((cell) => {
      const open = openNeighbours(maze, cell.x, cell.y).length;
      const far = dist.get(cellKey(cell.x, cell.y)) ?? 0;
      return { x: cell.x, y: cell.y, score: far + (open === 1 ? 14 : 0) + maze.rng.range(0, 9) };
    })
    .sort((a, b) => b.score - a.score);
  const chosen = [];
  for (const spot of scored) {
    if (chosen.length >= count) break;
    if (chosen.every((other) => Math.abs(other.x - spot.x) + Math.abs(other.y - spot.y) >= 4)) {
      chosen.push({ x: spot.x, y: spot.y });
    }
  }
  return chosen;
}

export function farthestCell(maze, start, avoid) {
  const dist = distanceField(maze, start);
  let best = start;
  let bestDist = -1;
  for (const cell of maze.cells) {
    if (avoid && cell.x === avoid.x && cell.y === avoid.y) continue;
    const d = dist.get(cellKey(cell.x, cell.y)) ?? 0;
    if (d > bestDist) {
      bestDist = d;
      best = { x: cell.x, y: cell.y };
    }
  }
  return best;
}
