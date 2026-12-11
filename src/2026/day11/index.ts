import run from "aoc-automation";

const ITEM_NUMBER = 2026;

type Instruction = {
  /** true for `acc = X - acc`, false for `acc = acc + X` */
  negate: boolean;
  x: number;
  /** optional guard: run only if acc < y ("<") or acc > y (">") */
  condition?: { op: "<" | ">"; y: number };
};

const LINE =
  /^acc = (?:acc \+ (-?\d+)|(-?\d+) - acc)(?: if acc ([<>]) (-?\d+))?$/;

const parseInput = (rawInput: string): Instruction[] =>
  rawInput
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const match = LINE.exec(line);
      if (!match) throw new Error(`Cannot parse instruction: ${line}`);
      const [, add, from, op, y] = match;
      return {
        negate: from !== undefined,
        x: Number(add ?? from),
        condition: op ? { op: op as "<" | ">", y: Number(y) } : undefined,
      };
    });

/** Runs the whole program on one starting accumulator value. */
const execute = (program: Instruction[], start: number): number => {
  let acc = start;
  for (const { negate, x, condition } of program) {
    if (
      condition &&
      !(condition.op === "<" ? acc < condition.y : acc > condition.y)
    )
      continue;
    acc = negate ? x - acc : acc + x;
    if (!Number.isSafeInteger(acc))
      throw new Error("Accumulator left the safe integer range");
  }
  return acc;
};

const part1 = (rawInput: string) => execute(parseInput(rawInput), ITEM_NUMBER);

/** Inclusive range of accumulator values. */
type Range = [number, number];

/** Sorts ranges and joins the ones that overlap or touch. */
const mergeRanges = (ranges: Range[]): Range[] => {
  const merged: Range[] = [];
  for (const [lo, hi] of ranges.sort((a, b) => a[0] - b[0])) {
    const last = merged[merged.length - 1];
    if (last && lo <= last[1] + 1) last[1] = Math.max(last[1], hi);
    else merged.push([lo, hi]);
  }
  return merged;
};

/** Keeps the part of every range that lies inside [lo, hi]. */
const clip = (ranges: Range[], lo: number, hi: number): Range[] =>
  ranges
    .map(([a, b]): Range => [Math.max(a, lo), Math.min(b, hi)])
    .filter(([a, b]) => a <= b);

/**
 * All accumulator values before one instruction that leave a value inside
 * `after` once the instruction has run. Both instructions are reversible
 * (a shift or a mirror), so the values that ran the instruction are the
 * un-shifted or un-mirrored targets that satisfy the condition, and the
 * values that skipped it are the targets that fail the condition.
 */
const valuesBefore = (
  { negate, x, condition }: Instruction,
  after: Range[],
): Range[] => {
  const undone = after.map(
    ([lo, hi]): Range => (negate ? [x - hi, x - lo] : [lo - x, hi - x]),
  );
  for (const [lo, hi] of undone) {
    if (!Number.isSafeInteger(lo) || !Number.isSafeInteger(hi))
      throw new Error("Accumulator left the safe integer range");
  }
  if (!condition) return mergeRanges(undone);
  const { op, y } = condition;
  const ran =
    op === "<" ? clip(undone, -Infinity, y - 1) : clip(undone, y + 1, Infinity);
  const skipped =
    op === "<" ? clip(after, y, Infinity) : clip(after, -Infinity, y);
  return mergeRanges([...ran, ...skipped]);
};

/** Counts the starting values for which the program ends on `target`. */
const countStarts = (program: Instruction[], target: number): number => {
  let ranges: Range[] = [[target, target]];
  for (let i = program.length - 1; i >= 0; i--) {
    ranges = valuesBefore(program[i], ranges);
  }
  return ranges.reduce((count, [lo, hi]) => count + (hi - lo + 1), 0);
};

const part2 = (rawInput: string) =>
  countStarts(parseInput(rawInput), ITEM_NUMBER);

const EXAMPLE = `
				acc = acc + 48 if acc < 460
				acc = 1538 - acc
				acc = 2109 - acc if acc > 1055
				acc = acc + 513
				acc = acc + -8 if acc > 1554
				acc = 3937 - acc
				acc = 4773 - acc if acc > 2385
				acc = acc + 1 if acc > 2380
				acc = 4765 - acc if acc < 2382
				acc = acc + -1 if acc < 2384
				acc = 4769 - acc if acc < 2385
				acc = acc + -359
				`;

run({
  part1: {
    tests: [
      {
        input: EXAMPLE,
        expected: 3545,
      },
    ],
    solution: part1,
  },
  part2: {
    tests: [{ input: EXAMPLE, expected: 40 }],
    solution: part2,
  },
  trimTestInputs: true,
  onlyTests: false,
});
