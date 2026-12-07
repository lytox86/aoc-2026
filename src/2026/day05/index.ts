import run from "aoc-automation";
import * as util from "../../utils/index.js";

type Button = (display: string) => string;

const solve = (rawInput: string, isPart1: boolean, testName?: string) => {
  const input = parseInput(rawInput);

  if (isPart1 && testName != undefined) {
    console.log("");
    console.log("------");
    console.log(`${testName} Input`);
    console.log(input);
    console.log("------");
  }

  const buttons = input.map(parseButton);
  // Part 2: any number of presses, but the screen only fits four digits and
  // a button that would overflow it does nothing.
  const maxPresses = isPart1 ? 3 : Infinity;
  const maxDigits = isPart1 ? Infinity : 4;

  // Breadth-first over the displayed values: each round presses every button
  // on every value first seen in the previous round.
  const reachable = new Set<string>(["0"]);
  let frontier = ["0"];
  for (let press = 0; press < maxPresses && frontier.length > 0; press++) {
    const next: string[] = [];
    for (const display of frontier) {
      for (const button of buttons) {
        const value = button(display);
        if (value.length > maxDigits || reachable.has(value)) continue;
        reachable.add(value);
        next.push(value);
      }
    }
    frontier = next;
  }

  let total = 0n;
  for (const value of reachable) total += BigInt(value);
  return total <= BigInt(Number.MAX_SAFE_INTEGER)
    ? Number(total)
    : total.toString();
};

// The display is kept as a canonical decimal string (no leading zeros), since
// half of the buttons work on digits rather than on the number.
const normalize = (digits: string) =>
  digits === "" ? "0" : BigInt(digits).toString();

const parseButton = (label: string): Button => {
  if (label === "oct") return (display) => BigInt(display).toString(8);
  if (label === "bksp") return (display) => normalize(display.slice(0, -1));
  if (label.startsWith("*")) {
    const factor = BigInt(label.slice(1));
    return (display) => (BigInt(display) * factor).toString();
  }
  if (label.startsWith("/")) {
    const divisor = BigInt(label.slice(1));
    return (display) => (BigInt(display) / divisor).toString();
  }
  if (label.includes("->")) {
    const [from, to] = label.split("->");
    return (display) => normalize(display.split(from).join(to));
  }
  if (/^\d+$/.test(label)) {
    return (display) => normalize(display === "0" ? label : display + label);
  }
  throw new Error(`Unknown button [${label}]`);
};

const parseInput = (rawInput: string) => {
  const labels = util
    .parseLines(rawInput)
    .flatMap((line) => [...line.matchAll(/\[([^\]]+)\]/g)])
    .map((match) => match[1]);
  return labels;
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
				[9] [*9] [/2] [1->9] [oct] [bksp]
				`,
        expected: 4268,
      },
    ],
    solution: part1,
  },
  part2: {
    tests: [
      {
        input: `
				[9] [*9] [/2] [1->9] [oct] [bksp]
				`,
        expected: 35332647,
      },
    ],
    solution: part2,
  },
  trimTestInputs: true,
  onlyTests: false,
});
