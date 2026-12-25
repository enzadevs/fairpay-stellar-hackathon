import { usd } from "@/lib/format";
import { BODY, createBrush, type Machine, NIGHT, OFF, RIME, sharpness, TEXT, WALL, WARM } from "./brush";
import { clamp, ease, mix, type Point } from "./motion";

export type Place = "lock" | "app" | "you";
/** What the box shows. The drawing moves there by itself. */
export type BoxState = {
  /** Another number means that another month has started. */
  turn: number;
  at: Place;
  /** How much of the month is over, up to 1. */
  month: number;
  /** Months that wait in the pipe. */
  waiting: number;
  name: string;
  /** Dollars that the coin adds when it arrives. 0 while the payment isn't certain. */
  adds: number;
  /** Dollars on each side from the months before. */
  paid: number;
  back: number;
  /** No money is left in the lock. */
  empty: boolean;
};
/** Size of the picture in units. */
export const BOX = { width: 616, height: 530 };
// The lock is above the app and not in the middle, so that the machines never look like a figure.
const LOCK: Point = [-150, 168];
const APP: Point = [-150, 404];
const YOU: Point = [150, 404];
const ROW = 41;
const FORK = 291;
const BEND = 36;
/** Where the first waiting month stands in the pipe, and the space for each one after it. */
const FIRST = 362;
const SPACE = 58;

/** A path of straight lines and round corners as points. */
function road(...stops: Point[]) {
  const points: Point[] = [stops[0]];
  for (let i = 1; i < stops.length; i++) {
    const [[ax, ay], [bx, by], next] = [stops[i - 1], stops[i], stops[i + 1]];
    if (!next) points.push([bx, by]);
    else {
      const from: Point = [bx - Math.sign(bx - ax) * BEND, by - Math.sign(by - ay) * BEND];
      const to: Point = [bx + Math.sign(next[0] - bx) * BEND, by + Math.sign(next[1] - by) * BEND];
      for (let k = 0; k <= 8; k++) {
        const t = k / 8;
        const m = 1 - t;
        points.push([
          m * m * from[0] + 2 * m * t * bx + t * t * to[0],
          m * m * from[1] + 2 * m * t * by + t * t * to[1],
        ]);
      }
    }
  }
  const lengths = [0];
  for (let i = 1; i < points.length; i++)
    lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const length = lengths[lengths.length - 1];
  /** The part of the road from the start to `end`. */
  const until = (end: number): Point[] => {
    const l = clamp(end, 0, length);
    const n = lengths.findIndex((x) => x >= l);
    if (n < 1) return [points[0]];
    const t = (l - lengths[n - 1]) / (lengths[n] - lengths[n - 1]);
    return [...points.slice(0, n), [mix(points[n - 1][0], points[n][0], t), mix(points[n - 1][1], points[n][1], t)]];
  };
  return { length, until, at: (l: number) => until(l).at(-1)! };
}
const FEED = road([330, ROW], [LOCK[0], ROW], LOCK);
const WAYS = {
  app: road(LOCK, APP),
  you: road(LOCK, [LOCK[0], FORK], [YOU[0], FORK], YOU),
};

/** A month's money waits behind bolts, then rolls to the app or back to the subscriber. */
export function createBox(canvas: HTMLCanvasElement, font: string, calm: boolean) {
  const g = canvas.getContext("2d")!;
  const b = createBrush(g, font);
  let state: BoxState | undefined;
  /** Each goes from 0 to 1: the ice of the lock melts, the coin comes in, the bolts close, the coin leaves. */
  let thawed = 0;
  let came = 0;
  let closed = 0;
  let left = 0;
  let month = 0;
  let last = 0;

  function move(s: BoxState, dt: number) {
    const go = (value: number, seconds: number) => (calm ? 1 : Math.min(1, value + dt / seconds));
    came = go(came, 0.75);
    if (came > 0.5) thawed = go(thawed, 0.8);
    const target = s.empty ? 0 : s.month;
    month = calm ? target : month + clamp(target - month, -dt * 3, dt * (s.at === "you" ? 1.6 : 0.5));
    const leaves = came >= 1 && (s.at === "app" || (s.at === "you" && month > 0.98));
    const shut = came >= 1 && !leaves && !s.empty;
    closed = calm ? Number(shut) : clamp(closed + (shut ? dt : -dt) / 0.22);
    if (leaves && closed < 0.4) left = go(left, 1.15);
  }

  function draw(time: number) {
    const s = state;
    if (!s) return;
    const dt = Math.min(0.034, (time - last) / 1000);
    last = time;
    move(s, dt);
    const scale = canvas.width / BOX.width;
    g.setTransform(scale, 0, 0, scale, canvas.width / 2, 0);
    g.clearRect(-BOX.width / 2, 0, BOX.width, BOX.height);

    const way = s.at === "lock" ? undefined : s.at;
    const rolling = ease(left);
    const spot = way ? WAYS[way].at(rolling * WAYS[way].length) : FEED.at(mix(FIRST, FEED.length, ease(came)));
    if (!s.empty) {
      const glow = g.createRadialGradient(...spot, 8, ...spot, 170);
      glow.addColorStop(0, "rgba(242,181,44,.4)");
      glow.addColorStop(1, "rgba(242,181,44,0)");
      g.fillStyle = glow;
      g.fillRect(-BOX.width / 2, 0, BOX.width, BOX.height);
    }

    // the pipes: ice where no money has been yet
    const landed = (w: "app" | "you") => (w === way && left >= 1 ? s.adds : 0);
    const total = { app: s.paid + landed("app"), you: s.back + landed("you") };
    const got = { app: total.app > 0, you: total.you > 0 };
    const reached = (w: "app" | "you") => (got[w] ? 1 : w === way ? rolling : 0);
    const sides = ["app", "you"] as const;
    g.lineJoin = "round";
    g.lineCap = "round";
    const pipe = (points: Point[], width: number, color: string) => {
      b.line(...points.flat());
      b.stroke(color, width);
    };
    for (const w of sides) pipe(WAYS[w].until(Infinity), 60, RIME);
    g.setLineDash([2, 27]);
    for (const w of sides) pipe(WAYS[w].until(Infinity), 69, RIME);
    g.setLineDash([]);
    g.lineCap = "butt";
    for (const [width, color] of [
      [40, "#7ba2b5"],
      [24, "#a9cad8"],
    ] as const)
      for (const w of sides) pipe(WAYS[w].until(Infinity), width, color);
    g.lineCap = "round";
    const free = [FEED.until(Infinity), ...sides.map((w) => WAYS[w].until(reached(w) * WAYS[w].length))];
    for (const [width, color] of [
      [60, NIGHT],
      [52, WALL],
      [43, BODY],
    ] as const)
      for (const points of free) if (points.length > 1) pipe(points, width, color);

    // the machines
    const moment = { time, calm };
    const lock: Machine = {
      x: LOCK[0],
      y: LOCK[1],
      size: 0.62,
      w: 276,
      h: 276,
      thawed: ease(thawed),
      done: came < 1 || way ? 0.5 : 1,
      parts: () => b.lock(month, ease(closed)),
    };
    const machines = [lock];
    for (const w of sides) {
      const warm = got[w] ? 1 : w === way ? ease((left - 0.62) / 0.36) : 0;
      machines.push({
        x: (w === "app" ? APP : YOU)[0],
        y: APP[1],
        size: 0.95,
        w: 158,
        h: 176,
        thawed: warm,
        done: w === way && left > 0.7 && left < 1 ? 0.5 : 0,
        parts: () => {},
      });
    }
    for (const m of machines) b.machine(moment, m);

    // the coins: the ones that arrived, the ones that wait, and the one that moves
    for (const w of sides) if (got[w]) b.coin(...WAYS[w].at(Infinity), 0);
    for (let i = s.waiting; i > 0; i--) {
      const more = 1 - ease(came);
      b.coin(...FEED.at(FIRST - (i - 1 + more) * SPACE), (more * SPACE) / 23);
    }
    if (!s.empty) b.coin(...spot, (spot[0] - LOCK[0]) / 23);
    for (const m of machines) b.cover(moment, m);

    // the words stay readable on the ice
    for (const [i, w] of sides.entries()) {
      const x = (w === "app" ? APP : YOU)[0];
      const color = got[w] ? (w === "app" ? WALL : WARM) : OFF;
      b.box(x - 60, APP[1] - 71, 120, 32, 7);
      b.fill(color);
      g.fillStyle = got[w] ? NIGHT : TEXT;
      b.write(w === "app" ? "The app" : "You", x, APP[1] - 54, 20);
      g.fillStyle = machines[i + 1].thawed > 0.6 ? TEXT : NIGHT;
      b.write(usd(total[w]), x, APP[1] + 53, 34, "center", 800);
    }
    g.fillStyle = TEXT;
    if (!s.empty) b.write(s.name, LOCK[0] + 108, LOCK[1], 34, "left", 800);
  }

  return {
    draw,
    resize(width: number) {
      canvas.width = Math.round(width * sharpness());
      canvas.height = Math.round((canvas.width * BOX.height) / BOX.width);
    },
    show(next: BoxState) {
      if (state && next.turn !== state.turn) {
        came = left = closed = month = 0;
        if (next.turn < state.turn) thawed = 0;
      }
      if (next.at === "lock") left = 0;
      state = next;
    },
  };
}
