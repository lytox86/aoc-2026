import run from "aoc-automation";

const START_ROOM = "T";
const EXPANSIONS = 8;

type Room = {
  /** recursive mode: which room type sits in each position */
  template: string[];
  /** mundane mode: walls (#) and floor (.) */
  maze: string[];
};

const parseInput = (rawInput: string): Map<string, Room> => {
  const rooms = new Map<string, Room>();
  let name = "";
  let rows: string[] = [];
  const flush = () => {
    if (!name) return;
    const half = rows.length / 2;
    rooms.set(name, { template: rows.slice(0, half), maze: rows.slice(half) });
  };
  for (const line of rawInput.split("\n").map((l) => l.trim())) {
    if (!line) continue;
    const header = /^Room "(.)":$/.exec(line);
    if (header) {
      flush();
      name = header[1];
      rows = [];
    } else rows.push(line);
  }
  flush();
  return rooms;
};

/** Sides in clockwise order, so the opposite side is always (side + 2) % 4. */
const NORTH = 0;
const EAST = 1;
const WEST = 3;
const STEP = [
  [-1, 0],
  [0, 1],
  [1, 0],
  [0, -1],
];

/**
 * A doorway on the outer wall of a (possibly huge) room. `offset` counts
 * mundane rooms along that side, from the left or from the top.
 */
type Door = { side: number; offset: number };

/**
 * All that the outside needs to know about a room: the doors that lead to at
 * least one other door, and the fewest steps between each pair of them
 * (Infinity if they are not connected).
 */
type Summary = { doors: Door[]; steps: number[][] };

/** Drops the doors that lead nowhere: no shortest path can use them. */
const withoutDeadEnds = (doors: Door[], steps: number[][]): Summary => {
  const kept = doors
    .map((_, i) => i)
    .filter((i) => steps[i].some((d, j) => j !== i && d < Infinity));
  return {
    doors: kept.map((i) => doors[i]),
    steps: kept.map((i) => kept.map((j) => steps[i][j])),
  };
};

/** A room deployed in mundane mode: flood fill from each of its four doors. */
const summarizeMaze = (maze: string[]): Summary => {
  const size = maze.length;
  const last = size - 1;
  const onSide = [
    (i: number) => [0, i],
    (i: number) => [i, last],
    (i: number) => [last, i],
    (i: number) => [i, 0],
  ];
  const cells = onSide.map((at) => {
    const open = [...Array(size).keys()]
      .map(at)
      .filter(([r, c]) => maze[r][c] === ".");
    if (open.length !== 1) throw new Error("Expected one door per side");
    return open[0];
  });
  const steps = cells.map(([startRow, startCol]) => {
    const dist = new Map<number, number>([[startRow * size + startCol, 0]]);
    let frontier = [[startRow, startCol]];
    while (frontier.length) {
      const next: number[][] = [];
      for (const [r, c] of frontier) {
        for (const [dr, dc] of STEP) {
          const nr = r + dr;
          const nc = c + dc;
          if (maze[nr]?.[nc] !== "." || dist.has(nr * size + nc)) continue;
          dist.set(nr * size + nc, dist.get(r * size + c)! + 1);
          next.push([nr, nc]);
        }
      }
      frontier = next;
    }
    return cells.map(([r, c]) => dist.get(r * size + c) ?? Infinity);
  });
  return withoutDeadEnds(
    cells.map((_, side) => ({ side, offset: 0 })),
    steps,
  );
};

/** Minimal binary heap of [distance, node] pairs. */
class MinHeap {
  private items: [number, number][] = [];
  get size() {
    return this.items.length;
  }
  push(item: [number, number]) {
    const h = this.items;
    h.push(item);
    let i = h.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (h[parent][0] <= h[i][0]) break;
      [h[parent], h[i]] = [h[i], h[parent]];
      i = parent;
    }
  }
  pop(): [number, number] {
    const h = this.items;
    const top = h[0];
    const tail = h.pop()!;
    if (h.length) {
      h[0] = tail;
      let i = 0;
      for (;;) {
        const a = 2 * i + 1;
        const b = a + 1;
        let min = i;
        if (a < h.length && h[a][0] < h[min][0]) min = a;
        if (b < h.length && h[b][0] < h[min][0]) min = b;
        if (min === i) break;
        [h[min], h[i]] = [h[i], h[min]];
        i = min;
      }
    }
    return top;
  }
}

/**
 * Fewest steps from the leftmost to the rightmost column once the start room
 * has been expanded `expansions` times and then deployed in mundane mode.
 *
 * The map is never built. A room at depth 0 is a mundane maze; a room at
 * depth d is its template filled with rooms at depth d - 1. Each (room type,
 * depth) is reduced once to a Summary, and a deeper room is solved as a small
 * graph whose nodes are the doors of the summaries it is made of.
 */
const fewestSteps = (rooms: Map<string, Room>, expansions: number): number => {
  const size = rooms.values().next().value!.maze.length;
  const cache = new Map<string, Summary>();

  const summarize = (name: string, depth: number): Summary => {
    const key = `${name}:${depth}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const room = rooms.get(name);
    if (!room) throw new Error(`Unknown room: ${name}`);
    const summary =
      depth === 0 ? summarizeMaze(room.maze) : combine(room.template, depth);
    cache.set(key, summary);
    return summary;
  };

  const combine = (template: string[], depth: number): Summary => {
    /** how many mundane rooms wide one position of the template is */
    const span = size ** (depth - 1);
    type Node = Door & { row: number; col: number; edges: [number, number][] };
    const nodes: Node[] = [];
    const nodeAt = new Map<string, number>();
    const id = (row: number, col: number, side: number, offset: number) =>
      `${row},${col},${side},${offset}`;

    // One node per door of every inner room, linked as its summary says.
    template.forEach((line, row) =>
      [...line].forEach((name, col) => {
        const inner = summarize(name, depth - 1);
        const first = nodes.length;
        inner.doors.forEach((door, i) => {
          nodeAt.set(id(row, col, door.side, door.offset), first + i);
          nodes.push({ ...door, row, col, edges: [] });
        });
        inner.steps.forEach((line, i) =>
          line.forEach((d, j) => {
            if (i !== j && d < Infinity)
              nodes[first + i].edges.push([first + j, d]);
          }),
        );
      }),
    );

    // A door either faces the matching door of the neighbour (one step away)
    // or lies on the outer wall of this room.
    const outer: number[] = [];
    nodes.forEach((node, i) => {
      const row = node.row + STEP[node.side][0];
      const col = node.col + STEP[node.side][1];
      if (row < 0 || col < 0 || row >= size || col >= size) {
        outer.push(i);
        return;
      }
      const facing = nodeAt.get(id(row, col, (node.side + 2) % 4, node.offset));
      if (facing !== undefined) node.edges.push([facing, 1]);
    });

    const steps = outer.map((source) => {
      const dist = new Array<number>(nodes.length).fill(Infinity);
      dist[source] = 0;
      const heap = new MinHeap();
      heap.push([0, source]);
      while (heap.size) {
        const [d, node] = heap.pop();
        if (d > dist[node]) continue;
        for (const [next, cost] of nodes[node].edges) {
          if (d + cost >= dist[next]) continue;
          dist[next] = d + cost;
          heap.push([d + cost, next]);
        }
      }
      return outer.map((i) => dist[i]);
    });
    const doors = outer.map((i) => {
      const { side, row, col, offset } = nodes[i];
      const along = side === NORTH || side === (NORTH + 2) % 4 ? col : row;
      return { side, offset: along * span + offset };
    });
    return withoutDeadEnds(doors, steps);
  };

  // The initial template already counts as one level above mundane rooms.
  const { doors, steps } = summarize(START_ROOM, expansions + 1);
  let best = Infinity;
  doors.forEach((from, i) =>
    doors.forEach((to, j) => {
      if (from.side === WEST && to.side === EAST)
        best = Math.min(best, steps[i][j]);
    }),
  );
  if (!Number.isSafeInteger(best)) throw new Error("No exact answer found");
  return best;
};

const part1 = (rawInput: string) =>
  fewestSteps(parseInput(rawInput), EXPANSIONS);

/** Part 2 has no puzzle: the last star is awarded on the site itself. */
const part2 = (_rawInput: string) => 0;

const EXAMPLE = `
				Room "T":

				92tt9
				2929t
				TTt2T
				ttt29
				99t9t

				##.##
				##..#
				..#..
				#...#
				##.##


				Room "t":

				t9tt9
				9t2tt
				t9t9t
				tt22t
				9tt29

				##.##
				##..#
				..#..
				#..##
				##.##


				Room "9":

				92229
				ttt9t
				t2ttt
				t9t29
				9tt9t

				##.##
				###.#
				..#..
				#.###
				##.##


				Room "2":

				92299
				222t2
				222t2
				9t222
				29229

				##.##
				#..##
				..#..
				##..#
				##.##
				`;

run({
  part1: {
    tests: [{ input: EXAMPLE, expected: 19472200 }],
    solution: part1,
  },
  part2: {
    solution: part2,
  },
  trimTestInputs: true,
  onlyTests: false,
});
