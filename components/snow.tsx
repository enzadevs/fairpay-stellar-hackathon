"use client";
import { useEffect, useRef, useSyncExternalStore } from "react";

const KEY = "snow";
const CHANGED = "snow-changed";
const read = () =>
  (localStorage.getItem(KEY) ?? (matchMedia("(prefers-reduced-motion:reduce)").matches ? "off" : "on")) === "on";
const listen = (tell: () => void) => {
  addEventListener(CHANGED, tell);
  return () => removeEventListener(CHANGED, tell);
};
export const useSnow = () => useSyncExternalStore(listen, read, () => true);

export function SnowSwitch() {
  const on = useSnow();
  const flip = () => {
    localStorage.setItem(KEY, on ? "off" : "on");
    dispatchEvent(new Event(CHANGED));
  };
  return (
    <button className="link underline" onClick={flip}>
      {on ? "Stop the snow" : "Let it snow"}
    </button>
  );
}

/** White dots behind the content. */
export function Snowfall() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const on = useSnow();
  useEffect(() => {
    const c = canvas.current;
    const g = c?.getContext("2d");
    if (!on || !c || !g) return;
    let frame = 0;
    let last = 0;
    let flakes: { x: number; y: number; r: number; sway: number }[] = [];
    const fit = () => {
      c.width = c.parentElement!.clientWidth;
      c.height = innerHeight;
      flakes = Array.from({ length: Math.min(260, (c.width * c.height) / 4500) }, () => ({
        x: Math.random() * c.width,
        y: Math.random() * c.height,
        r: 1.2 + Math.random() * 2.8,
        sway: Math.random() * 6,
      }));
    };
    const draw = (t: number) => {
      const seconds = Math.min(50, t - last) / 1000;
      last = t;
      g.clearRect(0, 0, c.width, c.height);
      g.fillStyle = "#fff";
      g.beginPath();
      for (const f of flakes) {
        f.y += (14 + f.r * 11) * seconds;
        f.x += Math.sin(t / 1600 + f.sway) * 9 * seconds;
        if (f.y > c.height + 5) {
          f.y = -5;
          f.x = Math.random() * c.width;
        }
        g.moveTo(f.x + f.r, f.y);
        g.arc(f.x, f.y, f.r, 0, 7);
      }
      g.fill();
      frame = requestAnimationFrame(draw);
    };
    fit();
    frame = requestAnimationFrame(draw);
    addEventListener("resize", fit);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("resize", fit);
    };
  }, [on]);
  return (
    <div className="snowfall" aria-hidden="true">
      {on && <canvas ref={canvas} />}
    </div>
  );
}
