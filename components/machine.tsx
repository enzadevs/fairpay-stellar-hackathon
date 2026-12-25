"use client";
import { useEffect, useRef } from "react";
import { type BoxState, createBox } from "./journey/box";

/** Shows where the money of a month is: behind bolts, with the app, or back with the subscriber. */
export function Machine(state: BoxState) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<ReturnType<typeof createBox>>(undefined);
  useEffect(() => {
    const c = canvas.current!;
    const drawing = createBox(c, getComputedStyle(c).fontFamily, matchMedia("(prefers-reduced-motion:reduce)").matches);
    box.current = drawing;
    let next = 0;
    const frame = (time: number) => {
      drawing.draw(time);
      next = requestAnimationFrame(frame);
    };
    const sizes = new ResizeObserver(([entry]) => drawing.resize(entry.contentRect.width));
    // nothing is drawn while the box is off the screen
    const visible = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(next);
      if (entry.isIntersecting) next = requestAnimationFrame(frame);
    });
    sizes.observe(c);
    visible.observe(c);
    return () => {
      cancelAnimationFrame(next);
      sizes.disconnect();
      visible.disconnect();
    };
  }, []);
  useEffect(() => box.current?.show(state));
  return (
    <canvas
      ref={canvas}
      className="machine"
      role="img"
      aria-label="A coin in a locked box. One pipe leads to the app, the other back to the subscriber."
    />
  );
}
