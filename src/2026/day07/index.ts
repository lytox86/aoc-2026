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

  // Part 2: X is never described itself, only used to describe other places,
  // and some places are only pinned down by several instructions together. So
  // treat every instruction as a linear equation over the locations it names
  // (the same equation for the x and the y coordinates, with different
  // constants) and solve the group of equations the target is tangled up in.
  const target = isPart1 ? "SHOVEL" : "X";

  const equations = input.map(({ name, kind, offset, from }) => {
    const terms = new Map<string, number>();
    const add = (other: string, factor: number) =>
      terms.set(other, (terms.get(other) ?? 0) + factor);
    add(name, kind === "between" ? 2 : 1);
    from.forEach((other) => add(other, -1));
    return { terms, constant: offset };
  });

  // Unrelated instructions cannot affect the target, so leave them out.
  const related = new Set([target]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const { terms } of equations) {
      const names = [...terms.keys()];
      if (!names.some((name) => related.has(name))) continue;
      for (const name of names) {
        if (related.has(name)) continue;
        related.add(name);
        grew = true;
      }
    }
  }
  const columns = new Map([...related].map((name, index) => [name, index]));
  const width = columns.size;
  // One row per equation: a coefficient per location, then the x and y constants.
  const rows = equations
    .filter(({ terms }) => columns.has([...terms.keys()][0]))
    .map(({ terms, constant }) => {
      const row: number[] = new Array(width + 2).fill(0);
      for (const [name, factor] of terms) row[columns.get(name)!] = factor;
      row[width] = constant[0];
      row[width + 1] = constant[1];
      return row;
    });

  // Gauss-Jordan elimination. Afterwards the target is settled if its row
  // mentions no other location.
  const epsilon = 1e-9;
  const pivotRowOf = new Map<number, number[]>();
  let nextRow = 0;
  for (let column = 0; column < width && nextRow < rows.length; column++) {
    let best = nextRow;
    for (let r = nextRow + 1; r < rows.length; r++) {
      if (Math.abs(rows[r][column]) > Math.abs(rows[best][column])) best = r;
    }
    if (Math.abs(rows[best][column]) < epsilon) continue;
    [rows[nextRow], rows[best]] = [rows[best], rows[nextRow]];
    const pivot = rows[nextRow];
    const scale = pivot[column];
    for (let c = column; c < width + 2; c++) pivot[c] /= scale;
    for (const row of rows) {
      const factor = row[column];
      if (row === pivot || Math.abs(factor) < epsilon) continue;
      for (let c = column; c < width + 2; c++) row[c] -= factor * pivot[c];
    }
    pivotRowOf.set(column, pivot);
    nextRow++;
  }

  const targetColumn = columns.get(target)!;
  const solved = pivotRowOf.get(targetColumn);
  const isSettled =
    solved != undefined &&
    solved.every(
      (value, c) =>
        c === targetColumn || c >= width || Math.abs(value) < epsilon,
    );
  if (!isSettled) throw new Error(`Could not locate ${target}`);

  const found = [solved![width], solved![width + 1]].map((value) => {
    const rounded = Math.round(value);
    return Math.abs(value - rounded) < 1e-6 ? rounded : value;
  });
  return found.join(",");
};

type Coordinates = [number, number];
type Instruction = {
  name: string;
  kind: "at" | "offset" | "between";
  offset: Coordinates;
  from: string[];
};

const parseInput = (rawInput: string) => {
  // A location can be described by more than one instruction, so keep them all.
  const instructions: Instruction[] = [];
  for (const rawLine of util.parseLines(rawInput)) {
    const line = rawLine.trim();
    if (line === "") continue;
    let match: RegExpMatchArray | null;
    if ((match = line.match(/^(\w+) is at (-?\d+),(-?\d+)$/))) {
      instructions.push({
        name: match[1],
        kind: "at",
        offset: [Number(match[2]), Number(match[3])],
        from: [],
      });
    } else if (
      (match = line.match(/^(\w+) is ([+-]\d+),([+-]\d+) from (\w+)$/))
    ) {
      instructions.push({
        name: match[1],
        kind: "offset",
        offset: [Number(match[2]), Number(match[3])],
        from: [match[4]],
      });
    } else if ((match = line.match(/^(\w+) is between (\w+) and (\w+)$/))) {
      instructions.push({
        name: match[1],
        kind: "between",
        offset: [0, 0],
        from: [match[2], match[3]],
      });
    } else {
      throw new Error(`Unrecognised instruction: ${line}`);
    }
  }
  return instructions;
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
				A is at 10606,13707
				B is +17,-161 from A
				C is -91,+60 from D
				E is at 10379,13888
				G is +0,-0 from H
				SHOVEL is between F and C
				F is at 9960,13817
				D is between E and B
				`,
        expected: "10185,13797",
      },
    ],
    solution: part1,
  },
  part2: {
    // The puzzle gives no example for X.
    tests: [],
    solution: part2,
  },
  trimTestInputs: true,
  onlyTests: false,
});
