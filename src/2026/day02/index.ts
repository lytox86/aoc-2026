import run from "aoc-automation";
import * as util from "../../utils/index.js";

const solve = (rawInput: string, isPart1: boolean, testName?: string) => {
  const input = parseInput(rawInput);

  if (isPart1 && testName != undefined) {
    console.log("");
    console.log("------");
    console.log(`${testName} Input`);
    console.log(input);
    console.log("------");
  }

  const program = isPart1 ? input : rearrange(input);

  let total = 0;
  let position = 0;

  for (const color of program) {
    total += distance(position, color);
    position = color;
  }

  return total;
};

// Distance from waypoint color `from` to the next waypoint of color `to`.
const distance = (from: number, to: number) =>
  ((to - from + COLORS.length - 1) % COLORS.length) + 1;

// Greedy: at each step pick the remaining color that travels furthest.
// From color p that is p itself (6), then p-1 (5), p-2 (4), ...
const rearrange = (program: number[]) => {
  const counts = new Array(COLORS.length).fill(0);
  for (const color of program) counts[color]++;

  const result: number[] = [];
  let position = 0;
  for (let i = 0; i < program.length; i++) {
    for (let back = 0; back < COLORS.length; back++) {
      const color = (position - back + COLORS.length) % COLORS.length;
      if (counts[color] > 0) {
        counts[color]--;
        result.push(color);
        position = color;
        break;
      }
    }
  }
  return result;
};

const COLORS = "roygbv";

const parseInput = (rawInput: string) =>
  util
    .parseLines(rawInput)
    .join("")
    .trim()
    .split("")
    .map((color) => COLORS.indexOf(color));

const part1 = (rawInput: string, testName?: string) =>
  solve(rawInput, true, testName);
const part2 = (rawInput: string, testName?: string) =>
  solve(rawInput, false, testName);

run({
  part1: {
    tests: [
      { input: `obbvb`, expected: 16 },
      { input: `roygbv`, expected: 11 },
      { input: `vbgyor`, expected: 30 },
      { input: `vvvvvv`, expected: 35 },
    ],
    solution: part1,
  },
  part2: {
    tests: [
      { input: `rybryb`, expected: 32 },
      { input: `vrvbvg`, expected: 33 },
      { input: `groovyyoyo`, expected: 55 },
      { input: `roygbvroygbvroygbv`, expected: 103 },
    ],
    solution: part2,
  },
  trimTestInputs: true,
  onlyTests: false,
});
