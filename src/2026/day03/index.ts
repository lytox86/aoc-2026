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

  return isPart1 ? countAlignedSquares(input) : countAllSquares(input);
};

const isTree = (grid: string[], x: number, y: number) => grid[y]?.[x] === "#";

// For every pair of trees in the same row, the gap between them is the
// side length; the square exists if the row that far below has trees in
// the same two columns.
const countAlignedSquares = (grid: string[]) => {
  let total = 0;
  grid.forEach((row, y) => {
    const trees = [...row].flatMap((cell, x) => (cell === "#" ? [x] : []));
    for (let i = 0; i < trees.length; i++) {
      for (let j = i + 1; j < trees.length; j++) {
        const [left, right] = [trees[i], trees[j]];
        const side = right - left;
        if (isTree(grid, left, y + side) && isTree(grid, right, y + side))
          total++;
      }
    }
  });
  return total;
};

// Treat every ordered pair of trees (a, b) as a side of a square and rotate
// it 90 degrees to get the other two corners. Each square is found once per
// side going round in the same direction, so it is counted 4 times.
const countAllSquares = (grid: string[]) => {
  const trees = grid.flatMap((row, y) =>
    [...row].flatMap((cell, x) => (cell === "#" ? [[x, y]] : [])),
  );

  let found = 0;
  for (const [ax, ay] of trees) {
    for (const [bx, by] of trees) {
      if (ax === bx && ay === by) continue;
      const [dx, dy] = [bx - ax, by - ay];
      if (isTree(grid, bx - dy, by + dx) && isTree(grid, ax - dy, ay + dx))
        found++;
    }
  }
  return found / 4;
};

const parseInput = (rawInput: string) => {
  const lines = util.parseLines(rawInput).filter((line) => line.trim() !== "");
  return lines;
};

const part1 = (rawInput: string, testName?: string) =>
  solve(rawInput, true, testName);
const part2 = (rawInput: string, testName?: string) =>
  solve(rawInput, false, testName);

run({
  part1: {
    tests: [
      {
        input: `
				#...#
				.....
				.....
				.....
				#...#
				`,
        expected: 1,
      },
      {
        input: `
				.#..#
				.....
				.....
				.#..#
				.....
				`,
        expected: 1,
      },
      {
        input: `
				.....
				.....
				.##..
				.##..
				.....
				`,
        expected: 1,
      },
      {
        input: `
				#.###
				.##.#
				##.##
				.#.#.
				.##.#
				`,
        expected: 1,
      },
      {
        input: `
				#..#
				.##.
				.##.
				#..#
				`,
        expected: 2,
      },
      {
        input: `
				#...#
				.....
				..#.#
				.....
				#.#.#
				`,
        expected: 2,
      },
      {
        input: `
				#...#..
				.......
				..#...#
				.......
				#...#..
				.......
				..#...#
				`,
        expected: 2,
      },
      {
        input: `
				.##..
				.##.#
				.....
				#.##.
				..##.
				`,
        expected: 2,
      },
      {
        input: `
				#.#.#
				.....
				#.#.#
				.....
				#.#.#
				`,
        expected: 5,
      },
      {
        input: `
				#####
				#####
				#####
				#####
				#####
				`,
        expected: 30,
      },
    ],
    solution: part1,
  },
  part2: {
    tests: [
      {
        input: `
				#...#
				.....
				.....
				.....
				#...#
				`,
        expected: 1,
      },
      {
        input: `
				.#...
				....#
				.....
				#....
				...#.
				`,
        expected: 1,
      },
      {
        input: `
				..#..
				.....
				#...#
				.....
				..#..
				`,
        expected: 1,
      },
      {
        input: `
				....#..
				.......
				#......
				.......
				......#
				.......
				..#....
				`,
        expected: 1,
      },
      {
        input: `
				#..#..#
				.......
				.......
				#..#..#
				.......
				.......
				#..#..#
				`,
        expected: 6,
      },
      {
        input: `
				..#....
				....#..
				.#....#
				...#...
				#....#.
				..#....
				....#..
				`,
        expected: 6,
      },
      {
        input: `
				#.###
				.##.#
				##.##
				.#.#.
				.##.#
				`,
        expected: 5,
      },
      {
        input: `
				#######
				#######
				#######
				#######
				#######
				#######
				#######
				`,
        expected: 196,
      },
    ],
    solution: part2,
  },
  trimTestInputs: true,
  onlyTests: false,
});
