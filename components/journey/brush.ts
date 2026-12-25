import { clamp, mix } from "./motion";

export const TAU = Math.PI * 2;
export const NIGHT = "#14221d";
export const BODY = "#20362d";
export const WALL = "#a9d1bb";
export const OFF = "#3d5c4e";
export const TEXT = "#eef5f1";
export const GOLD = "#f2b52c";
export const WARM = "#e9a83a";
export const INK = "#13211b";
export const SILVER = "#c3ced2";
export const ICE = "#9dc2d2";
export const RIME = "#dcebf2";
export const SNOW = "#f4f9fb";
/** Snow that lies on a box 94 units wide. */
export const CAP =
  "M-47 5C-48 -6 -34 -10 -18 -10C-4 -13 16 -11 28 -8C42 -7 49 -3 47 5C38 7 29 4 17 6C4 8 -9 4 -21 7C-31 8 -39 5 -47 5Z";
/** Cracks in the ice, as shares of the box. */
export const CRACKS = [
  [-0.5, -0.12, -0.3, -0.04, -0.16, 0.14, 0.02, 0.08, 0.1, 0.3, 0.22, 0.5],
  [-0.3, -0.04, -0.2, -0.27, -0.26, -0.5],
  [0.02, 0.08, 0.2, -0.06, 0.32, -0.02, 0.5, -0.2],
  [0.2, -0.06, 0.16, -0.24],
  [-0.16, 0.14, -0.28, 0.34, -0.24, 0.5],
];

/** Milliseconds since the page opened. When `calm` is set, nothing moves by itself. */
export type Moment = { time: number; calm: boolean };
export type Machine = {
  x?: number;
  y: number;
  size: number;
  w: number;
  h: number;
  /** 0 is frozen, 1 is free of ice. */
  thawed: number;
  /** 0 has not started, 1 has finished. */
  done: number;
  parts: () => void;
};

/** Pixels for each unit of the page. Twice as many as the screen needs keeps lines and letters clean. */
export const sharpness = () => Math.max(2, Math.min(devicePixelRatio, 3));

/** What the pictures of frozen machines have in common. `font` is the font of the page. */
export function createBrush(g: CanvasRenderingContext2D, font: string) {
  const cap = new Path2D(CAP);

  // ---------- small tools ----------
  const inside = (work: () => void) => {
    g.save();
    work();
    g.restore();
  };
  const fill = (color: string) => {
    g.fillStyle = color;
    g.fill();
  };
  const stroke = (color: string, width: number) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  };
  const line = (...points: number[]) => {
    g.beginPath();
    for (let i = 0; i < points.length; i += 2) g[i ? "lineTo" : "moveTo"](points[i], points[i + 1]);
  };
  const dot = (x: number, y: number, r: number, color: string) => {
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    fill(color);
  };
  const box = (x: number, y: number, w: number, h: number, r: number) => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
  };
  const write = (text: string, x: number, y: number, size: number, align: CanvasTextAlign = "center", weight = 700) => {
    g.font = `${weight} ${size}px ${font}`;
    g.textAlign = align;
    g.textBaseline = "middle";
    g.fillText(text, x, y);
  };
  const tick = (x: number, y: number, r: number, back: string, front: string) => {
    dot(x, y, r, back);
    g.lineCap = "butt";
    g.lineJoin = "miter";
    line(x - r * 0.46, y, x - r * 0.12, y + r * 0.35, x + r * 0.48, y - r * 0.35);
    stroke(front, r * 0.24);
  };
  const snowCap = (y: number, width: number, height: number) => {
    if (height <= 0.02) return;
    inside(() => {
      g.translate(0, y);
      g.scale(width / 94, height);
      g.fillStyle = SNOW;
      g.fill(cap);
      g.strokeStyle = "#a9b8bf";
      g.lineWidth = 1.4;
      g.stroke(cap);
    });
  };
  const coin = (x: number, y: number, turn: number) =>
    inside(() => {
      g.translate(x, y);
      g.rotate(turn);
      dot(0, 0, 23, GOLD);
      stroke(INK, 4);
      g.fillStyle = INK;
      write("$", 0, 1.7, 28, "center", 800);
    });

  // ---------- one machine ----------
  /** A machine that works shakes a little, and its ice with it. */
  const at = ({ time, calm }: Moment, { x = 0, y, size, done }: Machine, work: () => void) =>
    inside(() => {
      g.translate(x + (!calm && done > 0 && done < 1 ? Math.sin(time / 26) * 1.1 : 0), y);
      g.scale(size, size);
      work();
    });
  const wallOf = (size: number) => 6 / Math.max(size, 0.55);
  function machine(frame: Moment, m: Machine) {
    const { time, calm } = frame;
    const { size, w, h, thawed, parts } = m;
    at(frame, m, () => {
      icicles(w, h, thawed, size);
      if (thawed > 0.03 && thawed < 0.99 && !calm)
        for (let i = 0; i < 4; i++) {
          const fall = (time / 620 + i * 0.37) % 1;
          g.globalAlpha = (1 - fall) * 0.9;
          dot((i - 1.5) * w * 0.24, h / 2 + 8 + fall * 88, 3.6, "#cfe4ee");
          g.globalAlpha = 1;
        }
      box(-w / 2, -h / 2, w, h, 13);
      fill(BODY);
      stroke(WALL, wallOf(size));
      inside(() => {
        box(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6, 10);
        g.clip();
        parts();
      });
    });
  }
  /** Painted after the coin, so the coin lies behind the ice. */
  const cover = (frame: Moment, m: Machine) =>
    at(frame, m, () => {
      if (m.thawed < 1) ice(m.w, m.h, m.thawed, m.size, wallOf(m.size));
      snowCap(-m.h / 2 - 2, m.w * 1.05, 2.1 * (1 - m.thawed));
    });
  function icicles(w: number, h: number, thawed: number, size: number) {
    [26, 44, 33, 50, 24].forEach((full, i) => {
      const length = full * (1 - thawed) * (1.5 - 0.5 * size);
      if (length < 1) return;
      const x = (i - 2) * w * 0.2;
      line(x - 9, h / 2 - 2, x + 9, h / 2 - 2, x + 1, h / 2 + length);
      fill("#cfe4ee");
    });
  }
  /** The ice melts from the top, where the coin comes in. */
  function ice(w: number, h: number, thawed: number, size: number, wall: number) {
    const top = -h / 2 - 8 + (h + 16) * thawed;
    inside(() => {
      g.beginPath();
      g.moveTo(-w / 2 - 9, h / 2 + 9);
      for (let i = 0; i <= 8; i++) {
        const wave = thawed > 0 ? Math.sin(i * 2.1 + thawed * 7) * 8 + (i % 3 === 1 ? 13 : 0) : 0;
        g.lineTo(-w / 2 - 9 + ((w + 18) * i) / 8, top + wave);
      }
      g.lineTo(w / 2 + 9, h / 2 + 9);
      g.clip();
      box(-w / 2, -h / 2, w, h, 13);
      g.globalAlpha = mix(0.86, 0.6, clamp((size - 0.32) / 0.68));
      fill(ICE);
      g.globalAlpha = 1;
      inside(() => {
        g.clip();
        for (const [from, wide] of [
          [-0.34, 0.17],
          [0.1, 0.07],
          [0.3, 0.12],
        ]) {
          const slant = h * 0.42;
          line(w * from, -h / 2, w * (from + wide), -h / 2, w * (from + wide) - slant, h / 2, w * from - slant, h / 2);
          fill("#ffffff30");
        }
        g.lineJoin = "bevel";
        for (const crack of CRACKS) {
          line(...crack.map((v, i) => v * (i % 2 ? h : w)));
          stroke("#f4fbfe", 3);
        }
      });
      box(-w / 2, -h / 2, w, h, 13);
      stroke(RIME, wall + 3);
    });
  }

  /** Four bolts close, and thirty marks count the month. */
  function lock(month: number, closed: number) {
    g.lineCap = "round";
    for (let i = 0; i < 30; i++) {
      const angle = (i / 30) * TAU - Math.PI / 2;
      const [x, y] = [Math.cos(angle), Math.sin(angle)];
      line(x * 92, y * 92, x * 110, y * 110);
      stroke(month > i / 30 ? WARM : OFF, 7);
    }
    for (let i = 0; i < 4; i++)
      inside(() => {
        g.rotate((i * Math.PI) / 2);
        box(mix(80, 42, closed), -11, 34, 22, 6);
        fill(WALL);
      });
  }

  return { inside, fill, stroke, line, dot, box, write, tick, coin, machine, cover, lock };
}
