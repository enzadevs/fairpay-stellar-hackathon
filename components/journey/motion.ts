/** The maths of the front page animation: where the coin, the machines and the words are for each scroll position. */

export const STEPS = 5;
/** Step 4 has two sides: the app gets the money, or it goes back. */
export type Way = "app" | "back";

export const clamp = (x: number, low = 0, high = 1) => Math.max(low, Math.min(high, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Slow at both ends. Values outside 0 to 1 stay at the end. */
export const ease = (t: number) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};

/** The visible part of the page, and how big the drawing is in it. */
export type View = {
  width: number;
  height: number;
  /** On a phone the drawing is on top and the words are below it. */
  phone: boolean;
  /** Height of the drawing in pixels. */
  picture: number;
  middle: { x: number; y: number };
  /** Pixels in one unit of the drawing. */
  unit: number;
};
/** Pixels that the longest step needs for its words on a phone. */
const WORDS = 330;

export function viewOf(width: number, height: number): View {
  const phone = width < 900;
  const picture = phone ? height * clamp((height - WORDS) / height, 0.34, 0.58) : height;
  return {
    width,
    height,
    phone,
    picture,
    middle: { x: width / 2, y: picture * (phone ? 0.52 : 0.5) },
    unit: clamp(picture / (phone ? 620 : 860), 0.45, 1),
  };
}

/** Each step holds still for a moment, so a small scroll doesn't move the coin away while someone reads. */
export function restAtSteps(scrolled: number): number {
  const step = Math.min(STEPS - 2, Math.floor(scrolled));
  return step + clamp((scrolled - step - 0.16) / 0.68);
}

export type Layout = {
  /** The step in focus, such as 2.4. */
  focus: number;
  /** How close each step is to the focus: 1 is active, 0 is a whole step away. */
  near: number[];
  /** Middle of each step in pixels from the top of the screen. */
  rows: number[];
  /** Size of each machine. The active one is 1. */
  sizes: number[];
};
const SMALL = 0.32;

/** On a big screen all steps share the height and the active one gets the most. A phone follows the active one. */
export function layoutOf(place: number, view: View): Layout {
  const step = Math.min(STEPS - 1, Math.floor(place));
  const focus = step + ease(place - step);
  const near = Array.from({ length: STEPS }, (_, n) => clamp(1 - Math.abs(focus - n)));
  if (view.phone) {
    const rows = near.map((_, n) => view.middle.y + (n - focus) * view.picture * 0.98);
    return { focus, near, rows, sizes: near.map(() => 1) };
  }
  const area = view.height * 0.9;
  const small = area * 0.13;
  let top = view.height * 0.05;
  const rows = near.map((x) => {
    const height = mix(small, area - small * (STEPS - 1), x);
    top += height;
    return top - height / 2;
  });
  return { focus, near, rows, sizes: near.map((x) => mix(SMALL, 1, x)) };
}

export type Point = [x: number, y: number];
export type Track = { points: Point[]; lengths: number[]; stops: number[]; at: (length: number) => Point };
/** Half the distance between the two sides of step 4, and half its height. */
export type Fork = { side: number; arm: number };

export function forkOf(size: number, phone: boolean): Fork {
  // When it is small, the two sides close up into one double box.
  const open = clamp((size - SMALL) / (1 - SMALL));
  return { side: mix(23.7, 112, open), arm: mix(34, phone ? 170 : 128, open) };
}
export const cornerOf = (fork: Fork) => Math.min(24, fork.side / 3);

/** The way of the coin: straight down, around one side of the fork, and down again. */
export function trackOf(y: number[], fork: Fork, way: Way): Track {
  const k = way === "app" ? -1 : 1;
  const x = k * fork.side;
  const [top, bottom] = [y[3] - fork.arm, y[3] + fork.arm];
  const r = cornerOf(fork);
  const points: Point[] = [[0, y[0]]];
  const corner = (cx: number, cy: number, ex: number, ey: number) => {
    const [sx, sy] = points[points.length - 1];
    for (let i = 1; i <= 8; i++) {
      const t = i / 8;
      const m = 1 - t;
      points.push([m * m * sx + 2 * m * t * cx + t * t * ex, m * m * sy + 2 * m * t * cy + t * t * ey]);
    }
  };
  points.push([0, top - r]);
  corner(0, top, k * r, top);
  points.push([x - k * r, top]);
  corner(x, top, x, top + r);
  const arm = points.length - 1;
  points.push([x, bottom - r]);
  corner(x, bottom, x - k * r, bottom);
  points.push([k * r, bottom]);
  corner(0, bottom, 0, bottom + r);
  points.push([0, y[4]]);

  const lengths = [0];
  for (let i = 1; i < points.length; i++)
    lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const end = lengths[lengths.length - 1];
  return {
    points,
    lengths,
    stops: [0, y[1] - y[0], y[2] - y[0], lengths[arm] + y[3] - (top + r), end],
    at: (length) => {
      const l = clamp(length, 0, end);
      let i = 1;
      while (i < lengths.length - 1 && lengths[i] < l) i++;
      const t = (l - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
      return [mix(points[i - 1][0], points[i][0], t), mix(points[i - 1][1], points[i][1], t)];
    },
  };
}

/** How far the coin has rolled along its track. */
export function rolled(track: Track, place: number): number {
  const step = Math.min(STEPS - 2, Math.floor(place));
  return mix(track.stops[step], track.stops[step + 1], ease(place - step));
}
