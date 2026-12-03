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

  const counts = new Map<number, number>();
  for (const line of input) {
    const id = Number(line);
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  return [...counts.entries()]
    .sort((a, b) => (isPart1 ? b[1] - a[1] : a[1] - b[1]))
    .slice(0, 3)
    .reduce((product, [id]) => product * id, 1);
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
				57
				57
				55
				57
				76
				78
				57
				45
				43
				78
				43
				76
				43
				78
				57
				45
				57
				76
				43
				43
				76
				`,
        expected: 186276,
      },
    ],
    solution: part1,
  },
  part2: {
    tests: [
      {
        input: `
				57
				57
				55
				57
				76
				78
				57
				45
				43
				78
				43
				76
				43
				78
				57
				45
				57
				76
				43
				43
				76
				`,
        expected: 193050,
      },
    ],
    solution: part2,
  },
  trimTestInputs: true,
  onlyTests: false,
});
