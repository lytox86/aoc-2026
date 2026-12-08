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

  const { seed, length } = input;
  // Part 2: the real start is 100000000000000 letters further along. That is
  // far too long a string to build, but still small enough for exact
  // arithmetic with plain numbers.
  const start = input.start + (isPart1 ? 0 : 100_000_000_000_000);

  // Step N appends N letters, so the letters added by steps 1..N number
  // N(N+1)/2 and step N's block starts N(N-1)/2 letters after the seed.
  // Rather than build the string, trace each wanted letter back to where it
  // was copied from: step N copies letters N..2N-1 reversed, so the k-th
  // letter of its block (from 0) is letter 2N-1-k. Each hop lands roughly at
  // the square root of the position, so it reaches the seed in a few hops.
  const letterAt = (position: number): string => {
    // position is 1-based, like the puzzle's "60th letter".
    while (position > seed.length) {
      const added = position - seed.length; // 1-based among appended letters
      let step = Math.ceil((Math.sqrt(8 * added + 1) - 1) / 2);
      while ((step * (step + 1)) / 2 < added) step++;
      while ((step * (step - 1)) / 2 >= added) step--;
      const k = added - (step * (step - 1)) / 2 - 1;
      const source = 2 * step - 1 - k;
      if (source >= position) {
        throw new Error(`Step ${step} reads past the end of the string`);
      }
      position = source;
    }
    return seed[position - 1];
  };

  let password = "";
  for (let i = 0; i < length; i++) password += letterAt(start + i);
  return password;
};

const parseInput = (rawInput: string) => {
  const value = (label: string) => {
    const line = util
      .parseLines(rawInput)
      .find((candidate) => candidate.trim().startsWith(`${label}:`));
    if (line == undefined) throw new Error(`Missing "${label}" in input`);
    return line.split(":")[1].trim();
  };
  return {
    seed: value("Seed"),
    start: Number(value("Password start")),
    length: Number(value("Password length")),
  };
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
				Seed: abcde
				Password start: 60
				Password length: 8
				`,
        expected: "dceacbed",
      },
    ],
    solution: part1,
  },
  part2: {
    tests: [
      {
        input: `
				Seed: abcde
				Password start: 60
				Password length: 8
				`,
        expected: "edebcaac",
      },
    ],
    solution: part2,
  },
  trimTestInputs: true,
  onlyTests: false,
});
