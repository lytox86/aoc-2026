import run from "aoc-automation";
import * as util from "../../utils/index.js";

// Directions in a fixed order: up, right, down, left.
const DR = [-1, 0, 1, 0];
const DC = [0, 1, 0, -1];
const UP = 0;
const RIGHT = 1;
const DOWN = 2;
const LEFT = 3;

// Which two directions each trace shape connects.
const SHAPES: Record<string, number[]> = {
  "|": [UP, DOWN],
  "-": [LEFT, RIGHT],
  F: [DOWN, RIGHT],
  "7": [DOWN, LEFT],
  L: [UP, RIGHT],
  J: [UP, LEFT],
};

// Base print time per shape, in microseconds.
const PRINT_TIME: Record<string, number> = {
  "|": 2,
  "-": 3,
  F: 5,
  "7": 7,
  L: 11,
  J: 13,
};

// State of one side of a tile: does a trace cross it?
const UNKNOWN = 0;
const YES = 1;
const NO = 2;

// Thrown when an assumption turns out to be impossible.
const CONTRADICTION = new Error("Contradiction");

/**
 * Repairs the board and returns it.
 *
 * Every side of every tile is a yes/no question: "does a trace cross here?".
 * Two neighbouring tiles share the answer for the side between them. A trace
 * tile has exactly two "yes" sides, so once a tile has two of either answer
 * the other two sides are forced, and that may in turn force its neighbours.
 *
 * Part 1 (singleLoop = false) stops there. Part 2 (singleLoop = true) adds
 * that all traces form one closed loop, which gives two more tools:
 * - a side that would close a loop before every tile is on it must be "no";
 * - when stuck, assume an answer for one side; if that leads to a
 *   contradiction the opposite answer is certain.
 */
const repair = (grid: string[], singleLoop: boolean): string[][] => {
  const rows = grid.length;
  const cols = grid[0].length;
  const isTrace = (r: number, c: number) =>
    r >= 0 && r < rows && c >= 0 && c < cols && grid[r][c] !== "#";
  const traceCount = grid.join("").replace(/#/g, "").length;

  // sides[4 * tile + direction], tile = r * cols + c
  const sides = new Uint8Array(rows * cols * 4);
  // The traces placed so far form open paths. For a tile at the end of a
  // path, pathEnd holds the tile at the other end (itself when untouched).
  const pathEnd = new Int32Array(rows * cols).map((_, i) => i);
  let yesCount = 0; // connections between two tiles answered "yes"

  // Every change is logged so that a failed assumption can be rolled back.
  // Entries are (kind, index, old value); kind 0 = sides, 1 = pathEnd,
  // 2 = yesCount.
  const trail: number[] = [];
  const queue: number[] = [];

  const writeSide = (index: number, state: number) => {
    trail.push(0, index, sides[index]);
    sides[index] = state;
  };
  const writeEnd = (tile: number, other: number) => {
    trail.push(1, tile, pathEnd[tile]);
    pathEnd[tile] = other;
  };
  const undo = (mark: number) => {
    while (trail.length > mark) {
      const old = trail.pop()!;
      const index = trail.pop()!;
      const kind = trail.pop()!;
      if (kind === 0) sides[index] = old;
      else if (kind === 1) pathEnd[index] = old;
      else yesCount = old;
    }
  };

  const setSide = (tile: number, d: number, state: number) => {
    const current = sides[4 * tile + d];
    if (current === state) return;
    if (current !== UNKNOWN) throw CONTRADICTION;
    const r = Math.floor(tile / cols);
    const c = tile % cols;
    writeSide(4 * tile + d, state);
    queue.push(tile);
    if (!isTrace(r + DR[d], c + DC[d])) {
      if (state === YES) throw CONTRADICTION;
      return;
    }
    // The neighbour sees the same side from the opposite direction.
    const other = (r + DR[d]) * cols + c + DC[d];
    writeSide(4 * other + ((d + 2) % 4), state);
    queue.push(other);
    if (state !== YES || !singleLoop) return;

    // Join the two paths that this connection links.
    const endA = pathEnd[tile];
    const endB = pathEnd[other];
    trail.push(2, 0, yesCount);
    yesCount++;
    if (endA === other) {
      // Both tiles were ends of the same path: this closes a loop, which is
      // only allowed as the very last connection.
      if (yesCount !== traceCount) throw CONTRADICTION;
      return;
    }
    writeEnd(endA, endB);
    writeEnd(endB, endA);
    // If the two ends of the joined path are neighbours, connecting them
    // would close the loop. Forbid that unless it would complete the board.
    if (yesCount + 1 === traceCount) return;
    const dr = Math.floor(endB / cols) - Math.floor(endA / cols);
    const dc = (endB % cols) - (endA % cols);
    if (Math.abs(dr) + Math.abs(dc) !== 1) return;
    const dir = dr === -1 ? UP : dr === 1 ? DOWN : dc === 1 ? RIGHT : LEFT;
    if (sides[4 * endA + dir] === UNKNOWN) setSide(endA, dir, NO);
  };

  // Apply the "exactly two sides" rule until nothing new is forced.
  const propagate = () => {
    while (queue.length > 0) {
      const tile = queue.pop()!;
      let yes = 0;
      let no = 0;
      for (let d = 0; d < 4; d++) {
        if (sides[4 * tile + d] === YES) yes++;
        else if (sides[4 * tile + d] === NO) no++;
      }
      if (yes > 2 || no > 2) throw CONTRADICTION;
      const forced = yes === 2 ? NO : no === 2 ? YES : UNKNOWN;
      if (forced === UNKNOWN) continue;
      for (let d = 0; d < 4; d++) {
        if (sides[4 * tile + d] === UNKNOWN) setSide(tile, d, forced);
      }
    }
  };

  // Tries an answer; on contradiction rolls everything back, returns false.
  const holds = (tile: number, d: number, state: number) => {
    const mark = trail.length;
    try {
      setSide(tile, d, state);
      propagate();
      return true;
    } catch (error) {
      if (error !== CONTRADICTION) throw error;
      queue.length = 0;
      undo(mark);
      return false;
    }
  };

  // Tests both answers for every open side; whenever one fails, the other
  // is certain. Repeats until a full pass learns nothing.
  const probe = () => {
    let learned = true;
    while (learned) {
      learned = false;
      for (let tile = 0; tile < rows * cols; tile++) {
        for (const d of [RIGHT, DOWN]) {
          if (sides[4 * tile + d] !== UNKNOWN) continue;
          const mark = trail.length;
          for (const state of [YES, NO]) {
            if (holds(tile, d, state)) {
              undo(mark);
              continue;
            }
            setSide(tile, d, state === YES ? NO : YES);
            propagate();
            learned = true;
            break;
          }
        }
      }
    }
  };

  // Last resort: guess a side and backtrack if the guess fails.
  const search = () => {
    probe();
    const open = sides.findIndex(
      (state, index) => state === UNKNOWN && (index % 4) % 3 !== 0,
    );
    if (open === -1) return;
    const tile = Math.floor(open / 4);
    const mark = trail.length;
    try {
      setSide(tile, open % 4, YES);
      propagate();
      search();
      return;
    } catch (error) {
      if (error !== CONTRADICTION) throw error;
      queue.length = 0;
      undo(mark);
    }
    setSide(tile, open % 4, NO);
    propagate();
    search();
  };

  // Starting facts: board edges and obstructions block traces, and intact
  // tiles already say which of their sides are used.
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tile = r * cols + c;
      if (!isTrace(r, c)) {
        // Obstructions have no open questions; keeps them out of the search.
        sides.fill(NO, 4 * tile, 4 * tile + 4);
        continue;
      }
      for (let d = 0; d < 4; d++) {
        if (!isTrace(r + DR[d], c + DC[d])) setSide(tile, d, NO);
      }
      const shape = SHAPES[grid[r][c]];
      if (shape != undefined) {
        for (let d = 0; d < 4; d++) {
          setSide(tile, d, shape.includes(d) ? YES : NO);
        }
      }
    }
  }
  propagate();
  if (singleLoop) {
    search();
    if (yesCount !== traceCount) throw new Error("Board is not one loop");
  }

  // A tile is known once all four sides are answered.
  return grid.map((line, r) =>
    [...line].map((tile, c) => {
      if (tile !== ".") return tile;
      const own = [
        ...sides.subarray(4 * (r * cols + c), 4 * (r * cols + c) + 4),
      ];
      if (own.includes(UNKNOWN)) return ".";
      const found = Object.keys(SHAPES).find((shape) =>
        SHAPES[shape].every((d) => own[d] === YES),
      );
      if (found == undefined) throw new Error(`No shape at ${r},${c}`);
      return found;
    }),
  );
};

const solve = (rawInput: string, isPart1: boolean, testName?: string) => {
  const input = parseInput(rawInput);

  if (isPart1 && testName != undefined) {
    console.log("");
    console.log("------");
    console.log(`${testName} Input`);
    console.log(input);
    console.log("------");
  }

  // Part 2: every trace must be part of one single closed loop, which is
  // enough to pin down every damaged tile.
  const repaired = repair(input, !isPart1);

  // Print time: base time of the shape times the position factor, which is
  // 1, plus 1 per row from the top, plus 1000 per column from the left.
  let total = 0;
  repaired.forEach((line, r) =>
    line.forEach((tile, c) => {
      total += (PRINT_TIME[tile] ?? 0) * (1 + r + 1000 * c);
    }),
  );
  return total;
};

const parseInput = (rawInput: string) =>
  util
    .parseLines(rawInput)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

const part1 = (rawInput: string, testName?: string) =>
  solve(rawInput, true, testName);
const part2 = (rawInput: string, testName?: string) =>
  solve(rawInput, false, testName);

run({
  part1: {
    tests: [
      {
        input: `
				...#..
				......
				F...F.
				L..7..
				......
				...#..
				`,
        expected: 290521,
      },
      {
        input: `
				F-7
				|#|
				L-J
				`,
        expected: 50104,
      },
      {
        input: `
				..........
				.|.F..|...
				..|....-..
				...L.F-..J
				L...#...-.
				.....-...|
				..7#L..|..
				|.........
				..||..-.-.
				..........
				`,
        expected: 1853455,
      },
    ],
    solution: part1,
  },
  part2: {
    tests: [
      {
        input: `
				...#..
				......
				F...F.
				L..7..
				......
				...#..
				`,
        expected: 662985,
      },
      {
        input: `
				..........
				.|.F..|...
				..|....-..
				...L.F-..J
				L...#...-.
				.....-...|
				..7#L..|..
				|.........
				..||..-.-.
				..........
				`,
        expected: 2663193,
      },
    ],
    solution: part2,
  },
  trimTestInputs: true,
  onlyTests: false,
});
