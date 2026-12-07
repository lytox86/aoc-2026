import run from "aoc-automation";
import * as util from "../../utils/index.js";

type Wiring = Map<string, Set<string>>;

const solve = (rawInput: string, isPart1: boolean, testName?: string) => {
  const input = parseInput(rawInput);

  if (isPart1 && testName != undefined) {
    console.log("");
    console.log("------");
    console.log(`${testName} Input`);
    console.log(input);
    console.log("------");
  }

  // The corners of the grid are the only lights with exactly two wires, and
  // the middle light is the only one equally far from all four of them.
  const corners = [...input.keys()].filter((id) => input.get(id)!.size === 2);
  const distances = corners.map((corner) => distancesFrom(input, corner));
  const middle = [...input.keys()].filter((id) =>
    distances.every((d) => d.get(id) === distances[0].get(id)),
  );
  if (corners.length !== 4 || middle.length !== 1) {
    throw new Error(
      `Expected 4 corners and 1 middle, got ${corners.length} and ${middle.length}`,
    );
  }

  if (isPart1) return middle[0];

  // Part 2: unfold the grid with one corner at 0,0. Its two neighbouring
  // corners (the nearer two of the other three) mark the ends of the x and y
  // axes, and distances to those three corners give every light's position.
  const [origin, ...others] = distances;
  const side = Math.min(...others.map((d) => d.get(corners[0])!));
  const [xEnd, yEnd] = others.filter((d) => d.get(corners[0]) === side);
  const position = (id: string): Coordinates => [
    (origin.get(id)! - xEnd.get(id)! + side) / 2,
    (origin.get(id)! - yEnd.get(id)! + side) / 2,
  ];

  // The example grid is oriented by different coordinates than the real one.
  const isExample = !input.has("2026");
  const anchors: Array<[string, Coordinates]> = isExample
    ? [
        ["1", [11, 20]],
        ["2", [10, 22]],
        ["3", [12, 20]],
      ]
    : [
        ["1", [47, 30]],
        ["2", [29, 59]],
        ["3", [56, 35]],
      ];
  const target = isExample ? "7" : "2026";

  // Try all eight flips/rotations, sliding each so the first anchor lands on
  // its spot; the right one also puts the other anchors where they belong.
  const [firstId, firstSpot] = anchors[0];
  const placements = orientations
    .map((orient) => {
      const [ox, oy] = orient(position(firstId));
      return (id: string): Coordinates => {
        const [x, y] = orient(position(id));
        return [x - ox + firstSpot[0], y - oy + firstSpot[1]];
      };
    })
    .filter((place) =>
      anchors.every(([id, spot]) => place(id).join() === spot.join()),
    );
  const answers = new Set(placements.map((place) => place(target).join()));
  if (answers.size !== 1) {
    throw new Error(`Expected 1 orientation to fit, got ${answers.size}`);
  }

  return [...answers][0];
};

type Coordinates = [number, number];

const orientations: Array<(at: Coordinates) => Coordinates> = [
  ([x, y]) => [x, y],
  ([x, y]) => [-x, y],
  ([x, y]) => [x, -y],
  ([x, y]) => [-x, -y],
  ([x, y]) => [y, x],
  ([x, y]) => [-y, x],
  ([x, y]) => [y, -x],
  ([x, y]) => [-y, -x],
];

const distancesFrom = (wiring: Wiring, start: string) => {
  const distances = new Map<string, number>([[start, 0]]);
  let frontier = [start];
  while (frontier.length > 0) {
    const next: string[] = [];
    for (const id of frontier) {
      for (const neighbour of wiring.get(id)!) {
        if (distances.has(neighbour)) continue;
        distances.set(neighbour, distances.get(id)! + 1);
        next.push(neighbour);
      }
    }
    frontier = next;
  }
  return distances;
};

// Wires are only listed from one of their two ends, so record both directions.
const parseInput = (rawInput: string) => {
  const wiring: Wiring = new Map();
  const connect = (from: string, to: string) => {
    if (!wiring.has(from)) wiring.set(from, new Set());
    wiring.get(from)!.add(to);
  };
  for (const line of util.parseLines(rawInput)) {
    if (line.trim() === "") continue;
    const [id, others] = line.trim().split("-");
    for (const other of others.split(",")) {
      connect(id, other);
      connect(other, id);
    }
  }
  return wiring;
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
				7-8
				6-9,8
				1-4,6
				5-7,6,2
				9-2,4
				3-1
				8-3
				`,
        expected: "6",
      },
    ],
    solution: part1,
  },
  part2: {
    tests: [
      {
        input: `
				7-8
				6-9,8
				1-4,6
				5-7,6,2
				9-2,4
				3-1
				8-3
				`,
        expected: "12,22",
      },
    ],
    solution: part2,
  },
  trimTestInputs: true,
  onlyTests: false,
});
