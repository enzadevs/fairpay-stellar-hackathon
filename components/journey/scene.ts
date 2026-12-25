import { DEMO } from "@/lib/network";
import {
  BODY,
  createBrush,
  GOLD,
  INK,
  type Machine,
  NIGHT,
  OFF,
  RIME,
  sharpness,
  SILVER,
  SNOW,
  TAU,
  TEXT,
  WALL,
  WARM,
} from "./brush";
import {
  clamp,
  cornerOf,
  ease,
  type Fork,
  forkOf,
  type Layout,
  mix,
  type Point,
  rolled,
  STEPS,
  trackOf,
  type View,
  type Way,
} from "./motion";

export type Frame = {
  layout: Layout;
  /** Where the coin is: 2.4 is 40% of the way from step 3 to step 4. */
  place: number;
  /** Where the page is. The machines work while the coin rests in them. */
  scrolled: number;
  /** How much of the section has come into view, up to 1. */
  arrived: number;
  way: Way;
  /** Milliseconds since the page opened, and seconds since the last picture. */
  time: number;
  dt: number;
  rolling: boolean;
  /** Nothing moves by itself. */
  calm: boolean;
  snow: boolean;
};

/** Paints frozen machines that thaw and work when the warm coin comes. `font` is the font of the page. */
export function createScene(canvas: HTMLCanvasElement, font: string) {
  const g = canvas.getContext("2d")!;
  const { inside, fill, stroke, line, dot, box, write, tick, coin, machine, cover, lock } = createBrush(g, font);
  const flakes = Array.from({ length: 170 }, () => ({
    x: Math.random(),
    y: Math.random(),
    near: 0.35 + Math.random() * 0.65,
    sway: Math.random() * 6,
  }));
  let drops: { x: number; y: number; vx: number; vy: number; r: number; life: number }[] = [];
  let view: View;
  let frost: HTMLCanvasElement;
  let lastPlace: number | undefined;

  // ---------- weather ----------
  function snowfall({ time, dt }: Frame, moved: number) {
    g.fillStyle = "#dfeaf0aa";
    for (const f of view.phone ? flakes.slice(0, 80) : flakes) {
      f.y += (26 * f.near * dt - moved * f.near * 0.55) / view.height;
      f.x += (Math.sin(time / 1500 + f.sway) * 9 * dt) / view.width;
      f.y -= Math.floor(f.y);
      f.x -= Math.floor(f.x);
      const long = clamp(Math.abs(moved) * f.near * 0.5, 0, 26);
      g.beginPath();
      g.ellipse(f.x * view.width, f.y * view.height, f.near * 2.7, f.near * 2.7 + long, 0, 0, TAU);
      g.fill();
    }
  }
  function melting({ dt, rolling, calm }: Frame, [x, y]: Point) {
    if (calm) return;
    if (rolling && Math.random() < 0.7)
      drops.push({
        x: x + (Math.random() - 0.5) * 30,
        y: y + 22,
        vx: (Math.random() - 0.5) * 60,
        vy: -20 - Math.random() * 50,
        r: 1 + Math.random() * 2.4,
        life: 0.7,
      });
    for (const d of drops) {
      d.vy += 620 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.life -= dt * 1.05;
      g.globalAlpha = clamp(d.life * 1.6);
      dot(d.x, d.y, d.r, SNOW);
    }
    g.globalAlpha = 1;
    drops = drops.filter((d) => d.life > 0);
  }
  /** Ice flowers in the corners of the window. They are the same on every visit. */
  function growFrost() {
    frost = document.createElement("canvas");
    const sharp = sharpness();
    frost.width = view.width * sharp;
    frost.height = view.height * sharp;
    const f = frost.getContext("2d")!;
    f.scale(sharp, sharp);
    f.lineCap = "round";
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const fern = (x: number, y: number, angle: number, length: number, branches: number) => {
      const parts = Math.round(length / 9);
      for (let i = 0; i < parts; i++) {
        angle += (random() - 0.5) * 0.11;
        const [nx, ny] = [x + Math.cos(angle) * 9, y + Math.sin(angle) * 9];
        f.strokeStyle = `rgba(214,233,242,${(0.12 + 0.2 * (1 - i / parts)) * (branches ? 1 : 0.75)})`;
        f.lineWidth = (branches ? 1.9 : 1) * (1 - (i / parts) * 0.7);
        f.beginPath();
        f.moveTo(x, y);
        f.lineTo(nx, ny);
        f.stroke();
        [x, y] = [nx, ny];
        if (i % 2 && branches)
          for (const side of [1.02, -1.02]) fern(x, y, angle + side, length * 0.42 * (1 - i / parts), branches - 1);
      }
    };
    const { width: w, height: h } = view;
    for (const [x, y, angle] of [
      [0, 0, 0.78],
      [w, 0, 2.36],
      [0, h, -0.78],
      [w, h, -2.36],
    ])
      for (let i = -4; i <= 4; i++) {
        const o = i / 4;
        fern(
          x + (o > 0 ? Math.sign(w / 2 - x) * o * w * 0.24 : 0),
          y + (o < 0 ? Math.sign(h / 2 - y) * -o * h * 0.4 : 0),
          angle + (random() - 0.5) * 0.8,
          (80 + random() * 110) * (view.phone ? 0.55 : 1) * (1 - Math.abs(o) * 0.35),
          2,
        );
      }
  }
  /** On a phone the words lie on a dark bank of snow below the drawing. */
  function bank() {
    const { width: w, height: h } = view;
    const y = view.picture * 0.97;
    g.beginPath();
    g.moveTo(0, y + 8);
    g.bezierCurveTo(w * 0.2, y - 14, w * 0.36, y + 12, w * 0.55, y + 2);
    g.bezierCurveTo(w * 0.72, y - 10, w * 0.86, y + 10, w, y - 4);
    g.lineTo(w, h);
    g.lineTo(0, h);
    fill("#1c2f27");
    stroke("#35503f", 1.5);
  }

  // ---------- the pipe ----------
  function frozenPipe(y: number[], fork: Fork) {
    const path = () => {
      const r = cornerOf(fork);
      const [top, bottom] = [y[3] - fork.arm, y[3] + fork.arm];
      line(0, y[0], 0, top);
      for (const k of [-1, 1]) {
        const x = k * fork.side;
        g.moveTo(0, top - r);
        g.arcTo(0, top, k * r, top, r);
        g.arcTo(x, top, x, top + r, r);
        g.arcTo(x, bottom, x - k * r, bottom, r);
        g.arcTo(0, bottom, 0, bottom + r, r);
      }
      g.moveTo(0, bottom);
      g.lineTo(0, y[4]);
    };
    g.lineJoin = "round";
    g.lineCap = "round";
    path();
    stroke(RIME, 60);
    g.setLineDash([2, 27]);
    stroke(RIME, 69);
    g.setLineDash([]);
    g.lineCap = "butt";
    stroke("#7ba2b5", 40);
    stroke("#a9cad8", 24);
    g.setLineDash([9, 31, 3, 22]);
    stroke("#e2f0f6", 17);
    g.setLineDash([]);
  }

  // ---------- what the five machines do ----------
  /** The lines of a fingerprint light up while a bar scans them. */
  function fingerprint(done: number) {
    g.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      const lit = clamp(done * 1.7 - i * 0.13);
      const r = 38 + i * 14.5;
      // The sides go straight down, like the ridges at the bottom of a fingertip.
      const foot = 108 - [6, 20, 0, 14, 4, 18][i];
      const length = Math.PI * r + 2 * (foot + 8);
      const ridge = (color: string) => {
        g.beginPath();
        g.moveTo(-r, foot);
        g.arc(0, -8, r, Math.PI, TAU);
        g.lineTo(r, foot);
        stroke(color, 6);
      };
      ridge(OFF);
      if (lit) {
        g.setLineDash([lit * length, length]);
        g.lineDashOffset = 0;
        ridge(WALL);
        g.setLineDash([]);
      }
    }
    if (done > 0 && done < 1) {
      const y = mix(-116, 116, Math.abs(((done * 2) % 2) - 1));
      line(-118, y, 118, y);
      stroke(GOLD, 5);
    }
    if (done >= 1) tick(102, -102, 17, WALL, NIGHT);
  }
  /** A silver coin from the side pays the fee, and the barrier lifts. */
  function feeDesk(done: number) {
    g.lineCap = "butt";
    line(131, -34, 74, -34, 74, 60);
    stroke(NIGHT, 34);
    const down = done > 0.6 ? ease((done - 0.6) * 4) * 78 : 0;
    if (down < 74) {
      dot(mix(182, 74, ease(done * 1.7)), -34 + down, 12, SILVER);
      stroke(NIGHT, 3);
    }
    const paid = done > 0.85;
    box(48, 56, 52, 28, 6);
    fill(paid ? WALL : OFF);
    g.fillStyle = paid ? NIGHT : TEXT;
    write("Fee", 74, 71, 16);
    inside(() => {
      g.translate(-92, 44);
      g.rotate(-1.15 * ease((done - 0.78) * 4.6));
      box(-8, -7, 140, 14, 7);
      fill(GOLD);
      g.fillStyle = NIGHT;
      for (let i = 0; i < 3; i++) g.fillRect(24 + i * 36, -7, 13, 14);
    });
    dot(-92, 44, 10, WALL);
  }
  function side(way: Way, done: number) {
    const lit = done > 0.5;
    const color = lit ? (way === "app" ? WALL : WARM) : OFF;
    box(-58, -70, 116, 26, 6);
    fill(color);
    g.fillStyle = lit ? NIGHT : TEXT;
    write(way === "app" ? "The app" : "Subscriber", 0, -56, 16);
    if (way === "app") {
      box(-48, 42, 96, 9, 4);
      fill(color);
      box(-48, 60, 64, 9, 4);
      fill(color);
      return;
    }
    g.lineCap = "round";
    g.lineJoin = "round";
    line(38, 58, -38, 58);
    g.moveTo(-22, 42);
    g.lineTo(-38, 58);
    g.lineTo(-22, 74);
    stroke(color, 8);
  }
  function printer(done: number) {
    box(-94, 66, 188, 12, 5);
    fill(NIGHT);
    for (let i = 0; i < 3; i++) dot(84 - i * 24, -62, 7, done > 0.2 + i * 0.25 ? WALL : OFF);
  }
  function receipt(y: number, size: number, done: number, way: Way) {
    const length = 150 * ease(done);
    if (length < 2) return;
    inside(() => {
      g.translate(0, y);
      g.scale(size, size);
      g.translate(0, 80);
      box(-82, 0, 164, length, 3);
      fill("#fff");
      g.clip();
      g.translate(0, length - 150);
      g.fillStyle = INK;
      [
        ["Locked", 32],
        [way === "app" ? "Paid to app" : "Came back", 60],
      ].forEach(([text, at]) => {
        write(String(text), -66, Number(at), 16, "left");
        write("$10", 66, Number(at), 16, "right");
      });
      g.fillStyle = "#d3ddd9";
      g.fillRect(-66, 78, 132, 3);
      tick(0, 114, 19, "#3e6351", "#fff");
    });
  }

  return {
    resize(next: View) {
      view = next;
      const sharp = sharpness();
      canvas.width = view.width * sharp;
      canvas.height = view.height * sharp;
      g.setTransform(sharp, 0, 0, sharp, 0, 0);
      growFrost();
    },

    draw(frame: Frame) {
      const { layout, place, scrolled, arrived, way, time, calm } = frame;
      const { sizes } = layout;
      const { unit, middle } = view;
      const y = layout.rows.map((row) => (row - middle.y) / unit);
      y[4] -= (view.phone ? 30 : 58) * sizes[4]; // room for the receipt below the printer
      const fork = forkOf(sizes[3], view.phone);
      const track = trackOf(y, fork, way);
      const length = rolled(track, place);
      const spot = track.at(length);
      const thawed = (n: number) => ease(n ? (scrolled - n + 0.46) / 0.32 : (arrived - 0.45) / 0.45);
      const done = (n: number) => {
        if (!n) return clamp(clamp(arrived - 0.8) * 2 + scrolled * 4);
        return n === STEPS - 1 ? clamp((scrolled - n + 0.32) / 0.3) : clamp((scrolled - n + 0.2) / 0.38);
      };

      g.clearRect(0, 0, view.width, view.height);
      g.globalAlpha = 0.7 - 0.62 * ease(place / 3.8);
      g.drawImage(frost, 0, 0, view.width, view.height);
      g.globalAlpha = 1;
      if (frame.snow) snowfall(frame, view.phone ? (place - (lastPlace ?? place)) * view.height * 0.4 : 0);
      lastPlace = place;

      inside(() => {
        g.translate(middle.x, middle.y);
        g.scale(unit, unit);
        const glow = g.createRadialGradient(...spot, 8, ...spot, 300);
        glow.addColorStop(0, "rgba(242,181,44,.42)");
        glow.addColorStop(1, "rgba(242,181,44,0)");
        g.fillStyle = glow;
        g.fillRect(spot[0] - 300, spot[1] - 300, 600, 600);

        frozenPipe(y, fork);
        // behind the coin the pipe is free of ice, and water runs in it
        const freed = (width: number, color: string, behind = 0) => {
          const end = length - behind;
          const passed = track.points.filter((_, i) => i && track.lengths[i] < end);
          line(0, y[0] - view.height / unit, 0, y[0], ...passed.flat(), ...track.at(end));
          stroke(color, width);
        };
        g.lineCap = "round";
        freed(60, NIGHT);
        freed(52, WALL);
        freed(43, BODY);
        g.lineCap = "butt";
        if (!calm) {
          g.setLineDash([5, 34]);
          g.lineDashOffset = -time / 22;
          freed(5, "#a9cad888", 26);
          g.setLineDash([]);
        }

        inside(() => {
          g.translate(0, y[1]);
          g.scale(sizes[1], sizes[1]);
          const free = thawed(1) > 0.5;
          line(110, -34, 196, -34);
          stroke(free ? WALL : RIME, 44);
          stroke(free ? BODY : "#7ba2b5", 33);
          if (done(1) > 0 && done(1) < 0.5) dot(mix(182, 74, ease(done(1) * 1.7)), -34, 12, SILVER);
        });
        const common = (n: number) => ({ y: y[n], size: sizes[n], thawed: thawed(n), done: done(n) });
        const machines: Machine[] = [
          { ...common(0), w: 268, h: 268, parts: () => fingerprint(done(0)) },
          { ...common(1), w: 262, h: 216, parts: () => feeDesk(done(1)) },
          {
            ...common(2),
            w: 276,
            h: 276,
            parts: () => lock((done(2) - 0.3) / 0.68, ease(done(2) * 3) * (1 - ease((place - 2.02) * 9))),
          },
        ];
        for (const s of ["app", "back"] as const) {
          // only the side that the coin takes thaws
          const state = s === way ? common(3) : { ...common(3), thawed: 0, done: 0 };
          const x = s === "app" ? -fork.side : fork.side;
          machines.push({ ...state, x, w: 148, h: 172, parts: () => side(s, state.done) });
        }
        for (const m of machines) machine(frame, m);
        receipt(y[4], sizes[4], done(4), way);
        machines.push({ ...common(4), w: 262, h: 176, parts: () => printer(done(4)) });
        machine(frame, machines[machines.length - 1]);

        const bob = calm ? 0 : Math.sin(time / 700) * 1.4;
        coin(spot[0], spot[1] + bob, (spot[0] / 112) * TAU);
        if (way === "app" && place > 2.2 && place < 3.8) numberTag(spot, place, calm ? 0 : Math.sin(time / 420) * 0.12);
        for (const m of machines) cover(frame, m);
        melting(frame, spot);
      });
      if (view.phone) bank();
    },
  };

  /** The number of the app travels with the payment. */
  function numberTag([x, y]: Point, place: number, swing: number) {
    inside(() => {
      g.globalAlpha = ease((place - 2.2) * 4) * (1 - ease((place - 3.55) * 4));
      g.translate(x + 16, y + 16);
      g.rotate(swing);
      line(0, 0, 17, 14);
      stroke(TEXT, 2.5);
      box(10, 12, 62, 27, 5);
      fill(TEXT);
      g.fillStyle = INK;
      write(`App ${DEMO}`, 41, 26.5, 15, "center", 800);
    });
  }
}
export type Scene = ReturnType<typeof createScene>;
