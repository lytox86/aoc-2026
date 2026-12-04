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

  // Part 2: the newlines were noise, the whole document is one barcode.
  const barcodes = isPart1 ? input : [input.join("")];
  return barcodes.reduce(
    (total, barcode) => total + shortestProgram(barcode),
    0,
  );
};

// The printer loops its instructions, so a program of length p works when
// every known colour agrees with the other known colours p positions apart
// (same index modulo p). The answer is the smallest such p.
const shortestProgram = (barcode: string) => {
  for (let period = 1; period < barcode.length; period++) {
    if (fitsPeriod(barcode, period)) return period;
  }
  return barcode.length;
};

const fitsPeriod = (barcode: string, period: number) => {
  const slots: string[] = new Array(period).fill("?");
  for (let i = 0; i < barcode.length; i++) {
    const colour = barcode[i];
    if (colour === "?") continue;
    const slot = i % period;
    if (slots[slot] === "?") slots[slot] = colour;
    else if (slots[slot] !== colour) return false;
  }
  return true;
};

const parseInput = (rawInput: string) => {
  const lines = util
    .parseLines(rawInput)
    .map((line) => line.trim())
    .filter((line) => line !== "");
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
				rgbrgbrgbr
				?rv
				o??v???y
				??bg?v??
				??b?????
				???
				`,
        expected: 16,
      },
    ],
    solution: part1,
  },
  part2: {
    tests: [
      {
        input: `
				rro??
				?g
				?g???
				??r?????
				??g?
				??
				yy?v?o
				???v
				b?g??
				?y??v?or
				????r?o
				??
				?????
				?r??v?r
				`,
        expected: 16,
      },
    ],
    solution: part2,
  },
  trimTestInputs: true,
  onlyTests: false,
});
