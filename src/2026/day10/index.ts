import run from "aoc-automation";

const UNREACHABLE = 1e9;

/**
 * Steps from one tile to every other tile of a region, ignoring the other
 * robots (breadth-first search). Unreached tiles stay at -1.
 */
const distancesFrom = (grid: string[], startRow: number, startCol: number) => {
  const cols = grid[0].length;
  const dist = new Int32Array(grid.length * cols).fill(-1);
  const queue = [startRow * cols + startCol];
  dist[queue[0]] = 0;
  for (let head = 0; head < queue.length; head++) {
    const at = queue[head];
    const r = Math.floor(at / cols);
    const c = at % cols;
    for (const [dr, dc] of [
      [-1, 0],
      [0, 1],
      [1, 0],
      [0, -1],
    ]) {
      const nr = r + dr;
      const nc = c + dc;
      const cell = grid[nr]?.[nc];
      if (cell === undefined || cell === "#") continue;
      const next = nr * cols + nc;
      if (dist[next] !== -1) continue;
      dist[next] = dist[at] + 1;
      queue.push(next);
    }
  }
  return dist;
};

/**
 * Cheapest way to give every row its own column (Hungarian algorithm).
 * cost[i][j] is the price of pairing row i with column j; there must be at
 * least as many columns as rows.
 */
const cheapestAssignment = (cost: number[][]): number => {
  const n = cost.length;
  const m = cost[0].length;
  const u = new Array(n + 1).fill(0);
  const v = new Array(m + 1).fill(0);
  const rowOfCol = new Array(m + 1).fill(0);
  const way = new Array(m + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    rowOfCol[0] = i;
    let col = 0;
    const minv = new Array(m + 1).fill(Infinity);
    const used = new Array(m + 1).fill(false);
    do {
      used[col] = true;
      const row = rowOfCol[col];
      let delta = Infinity;
      let nextCol = 0;
      for (let j = 1; j <= m; j++) {
        if (used[j]) continue;
        const cur = cost[row - 1][j - 1] - u[row] - v[j];
        if (cur < minv[j]) {
          minv[j] = cur;
          way[j] = col;
        }
        if (minv[j] < delta) {
          delta = minv[j];
          nextCol = j;
        }
      }
      for (let j = 0; j <= m; j++) {
        if (used[j]) {
          u[rowOfCol[j]] += delta;
          v[j] -= delta;
        } else {
          minv[j] -= delta;
        }
      }
      col = nextCol;
    } while (rowOfCol[col] !== 0);
    do {
      const prev = way[col];
      rowOfCol[col] = rowOfCol[prev];
      col = prev;
    } while (col !== 0);
  }
  let total = 0;
  for (let j = 1; j <= m; j++) {
    if (rowOfCol[j] !== 0) total += cost[rowOfCol[j] - 1][j - 1];
  }
  return total;
};

/**
 * Fewest instructions to put every robot of a region on its own shelter.
 *
 * Robots are interchangeable, so they never really block each other: when
 * one robot is in another's way, the two can swap destinations and the total
 * number of moves stays the same. That leaves a pure pairing problem over
 * the plain walking distances.
 */
const fewestInstructions = (grid: string[]): number => {
  const cols = grid[0].length;
  const robots: number[][] = [];
  const shelters: number[][] = [];
  grid.forEach((line, r) =>
    [...line].forEach((cell, c) => {
      if (cell === "@") robots.push([r, c]);
      if (cell === "S") shelters.push([r, c]);
    }),
  );
  if (robots.length > shelters.length) {
    throw new Error("More robots than shelters");
  }
  const cost = robots.map(([r, c]) => {
    const dist = distancesFrom(grid, r, c);
    return shelters.map(([sr, sc]) => {
      const d = dist[sr * cols + sc];
      return d === -1 ? UNREACHABLE : d;
    });
  });
  const total = cheapestAssignment(cost);
  if (total >= UNREACHABLE) throw new Error("A robot cannot reach a shelter");
  return total;
};

// Directions in a fixed order: up, right, down, left.
const DR = [-1, 0, 1, 0];
const DC = [0, 1, 0, -1];

// Largest distance table built in one piece (number of joint positions).
const TABLE_LIMIT = 100_000;
const NEVER = 65535;

/**
 * One robot seen on its own: the tiles it can reach (numbered from 0, the
 * start tile), where each tile leads for each of the four instructions, and
 * which tiles are shelters.
 */
type Robot = { size: number; moves: Int32Array[]; isShelter: boolean[] };

const findRobots = (grid: string[]): Robot[] => {
  const cols = grid[0].length;
  const robots: Robot[] = [];
  const starts = new Set<number>();
  grid.forEach((line, r) =>
    [...line].forEach((cell, c) => {
      if (cell === "@") starts.add(r * cols + c);
    }),
  );
  for (const start of starts) {
    const index = new Map<number, number>([[start, 0]]);
    const tiles = [start];
    for (let head = 0; head < tiles.length; head++) {
      const r = Math.floor(tiles[head] / cols);
      const c = tiles[head] % cols;
      for (let d = 0; d < 4; d++) {
        const cell = grid[r + DR[d]]?.[c + DC[d]];
        const next = (r + DR[d]) * cols + c + DC[d];
        if (cell === undefined || cell === "#" || index.has(next)) continue;
        if (starts.has(next)) {
          // Broadcast mode below assumes robots can never get in each
          // other's way, which holds when each has its own walled-off area.
          throw new Error("Two robots share an area");
        }
        index.set(next, tiles.length);
        tiles.push(next);
      }
    }
    const moves = [0, 1, 2, 3].map((d) =>
      Int32Array.from(
        tiles,
        (tile, i) => index.get(tile + DR[d] * cols + DC[d]) ?? i,
      ),
    );
    const isShelter = tiles.map(
      (tile) => grid[Math.floor(tile / cols)][tile % cols] === "S",
    );
    robots.push({ size: tiles.length, moves, isShelter });
  }
  return robots;
};

/**
 * For a few robots taken together: the fewest broadcast instructions to get
 * all of them sheltered, from every possible combination of positions.
 * Built by searching backwards from the "everyone sheltered" combinations.
 */
const distanceTable = (robots: Robot[]): Uint16Array => {
  const count = robots.reduce((n, robot) => n * robot.size, 1);
  const pos = new Int32Array(robots.length);
  const next = new Int32Array(4 * count);
  const offset = new Int32Array(count + 1);
  const dist = new Uint16Array(count).fill(NEVER);
  const queue = new Int32Array(count);
  let queued = 0;
  for (let state = 0; state < count; state++) {
    let rest = state;
    let sheltered = true;
    for (let i = robots.length - 1; i >= 0; i--) {
      pos[i] = rest % robots[i].size;
      rest = (rest - pos[i]) / robots[i].size;
      if (!robots[i].isShelter[pos[i]]) sheltered = false;
    }
    if (sheltered) {
      dist[state] = 0;
      queue[queued++] = state;
    }
    for (let d = 0; d < 4; d++) {
      let target = 0;
      for (let i = 0; i < robots.length; i++) {
        target = target * robots[i].size + robots[i].moves[d][pos[i]];
      }
      next[4 * state + d] = target;
      offset[target + 1]++;
    }
  }
  // Turn "where does each state lead" into "which states lead here".
  for (let i = 0; i < count; i++) offset[i + 1] += offset[i];
  const previous = new Int32Array(4 * count);
  const fill = offset.slice(0, count);
  for (let state = 0; state < count; state++) {
    for (let d = 0; d < 4; d++) previous[fill[next[4 * state + d]]++] = state;
  }
  for (let head = 0; head < queued; head++) {
    const state = queue[head];
    for (let e = offset[state]; e < offset[state + 1]; e++) {
      const before = previous[e];
      if (dist[before] !== NEVER) continue;
      dist[before] = dist[state] + 1;
      queue[queued++] = before;
    }
  }
  return dist;
};

/**
 * Fewest broadcast instructions to get every robot of a region sheltered at
 * the same time.
 *
 * Every robot lives in its own walled-off area, so the state is just one
 * position per robot. All robots together have far too many combinations to
 * search blindly, so the search is guided (A*): for small groups of
 * neighbouring robots the exact answer is precomputed, and the whole region
 * can never be faster than its slowest group.
 */
const fewestBroadcasts = (grid: string[]): number => {
  const robots = findRobots(grid);
  const k = robots.length;

  // Split the robots into consecutive groups, each as big as the limit
  // allows, plus a second split shifted by half a group.
  const groups: number[][] = [];
  for (let from = 0; from < k; ) {
    let to = from + 1;
    let count = robots[from].size;
    while (to < k && count * robots[to].size <= TABLE_LIMIT) {
      count *= robots[to++].size;
    }
    groups.push([from, to]);
    from = to;
  }
  const groupSize = groups[0][1];
  if (groups.length > 1 && groupSize > 1) {
    const half = groupSize >> 1;
    groups.push([0, half]);
    for (let from = half; from < k; from += groupSize) {
      groups.push([from, Math.min(k, from + groupSize)]);
    }
  }
  const tables = groups.map(([from, to]) =>
    distanceTable(robots.slice(from, to)),
  );

  const estimate = (pos: number[]) => {
    let worst = 0;
    groups.forEach(([from, to], g) => {
      let state = 0;
      for (let i = from; i < to; i++) state = state * robots[i].size + pos[i];
      worst = Math.max(worst, tables[g][state]);
    });
    return worst;
  };
  const keyOf = (pos: number[]) => pos.join(",");

  const start = new Array(k).fill(0);
  const best = new Map<string, number>([[keyOf(start), 0]]);
  // buckets[f] holds the states whose steps so far + estimate equal f.
  const buckets: [number[], number][][] = [];
  (buckets[estimate(start)] ??= []).push([start, 0]);
  for (let f = 0; f < buckets.length; f++) {
    const bucket = buckets[f];
    while (bucket?.length) {
      const [pos, steps] = bucket.pop()!;
      if (best.get(keyOf(pos)) !== steps) continue;
      if (f === steps) return steps;
      for (let d = 0; d < 4; d++) {
        const moved = pos.map((tile, i) => robots[i].moves[d][tile]);
        const key = keyOf(moved);
        const known = best.get(key);
        if (known !== undefined && known <= steps + 1) continue;
        const remaining = estimate(moved);
        if (remaining === NEVER) continue;
        best.set(key, steps + 1);
        (buckets[steps + 1 + remaining] ??= []).push([moved, steps + 1]);
      }
    }
  }
  throw new Error("The robots cannot all be sheltered");
};

const solve = (rawInput: string, isPart1: boolean) => {
  const regions = parseInput(rawInput);
  let product = 1n;
  for (const grid of regions) {
    product *= BigInt(
      isPart1 ? fewestInstructions(grid) : fewestBroadcasts(grid),
    );
  }
  return product <= BigInt(Number.MAX_SAFE_INTEGER)
    ? Number(product)
    : product.toString();
};

const parseInput = (rawInput: string) =>
  rawInput
    .trim()
    .split(/\n\s*\n/)
    .map((region) => region.split("\n").map((line) => line.trim()));

const part1 = (rawInput: string) => solve(rawInput, true);
const part2 = (rawInput: string) => solve(rawInput, false);

run({
  part1: {
    tests: [
      {
        input: `
				###################
				#@#...#@....#@....#
				#.#.#.#.###.#.#####
				#...#.#.#.#.#.#...#
				#.#####.#.#.#.#.#.#
				#....S#...#S#...#S#
				###################

				#########################
				#@..#.#@....#@..#.#@....#
				#.###.#.#####.#.#.#####.#
				#.....#.#...#.#.#.#.#...#
				#####.#.#.###.###.#.#.###
				#....S#....S#....S#....S#
				#########################

				#########################
				#@..#...#@....#.#@......#
				#.#.#.#.#.#####.#.#.#####
				#.#...#.#.#.....#.#.....#
				#.#######.#.###.#.#####.#
				#...#...#.#...#.#.#...#.#
				#.#.#.###.###.#.#.###.#.#
				#.#....S#.....#S#...#..S#
				#########################
				`,
        expected: 48384,
      },
    ],
    solution: part1,
  },
  part2: {
    tests: [
      {
        input: `
				###################
				#@#...#@....#@....#
				#.#.#.#.###.#.#####
				#...#.#.#.#.#.#...#
				#.#####.#.#.#.#.#.#
				#....S#...#S#...#S#
				###################

				#########################
				#@..#.#@....#@..#.#@....#
				#.###.#.#####.#.#.#####.#
				#.....#.#...#.#.#.#.#...#
				#####.#.#.###.###.#.#.###
				#....S#....S#....S#....S#
				#########################

				#########################
				#@..#...#@....#.#@......#
				#.#.#.#.#.#####.#.#.#####
				#.#...#.#.#.....#.#.....#
				#.#######.#.###.#.#####.#
				#...#...#.#...#.#.#...#.#
				#.#.#.###.###.#.#.###.#.#
				#.#....S#.....#S#...#..S#
				#########################
				`,
        expected: 11424,
      },
    ],
    solution: part2,
  },
  trimTestInputs: true,
  onlyTests: false,
});
