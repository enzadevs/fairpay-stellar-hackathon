import { describe, expect, it } from "vitest";
import { forkOf, layoutOf, restAtSteps, rolled, trackOf, viewOf } from "./motion";

describe("the way of the coin", () => {
  const screen = viewOf(1440, 860);

  it("holds still at each step and never goes back while scrolling down", () => {
    expect(restAtSteps(2)).toBe(2);
    expect(restAtSteps(2.1)).toBe(2);
    expect(restAtSteps(1.9)).toBe(2);
    expect(restAtSteps(4)).toBe(4);
    let last = 0;
    for (let s = 0; s <= 4; s += 0.01) {
      expect(restAtSteps(s)).toBeGreaterThanOrEqual(last);
      last = restAtSteps(s);
    }
  });

  it("gives the active step the most room and keeps all steps on the screen in order", () => {
    for (let q = 0; q <= 4; q += 0.25) {
      const { rows, sizes } = layoutOf(q, screen);
      expect(rows[0]).toBeGreaterThan(0);
      expect(rows[4]).toBeLessThan(860);
      expect(rows).toEqual([...rows].sort((a, b) => a - b));
      expect(sizes[Math.round(q)]).toBe(Math.max(...sizes));
    }
  });

  it("puts the coin in the machine of the step, on the chosen side", () => {
    const y = [0, 100, 200, 400, 600];
    const fork = forkOf(1, false);
    const [app, back] = [trackOf(y, fork, "app"), trackOf(y, fork, "back")];
    for (const n of [0, 1, 2, 4]) expect(app.at(rolled(app, n))[1]).toBeCloseTo(y[n]);
    expect(app.at(rolled(app, 3))[0]).toBeCloseTo(-fork.side);
    expect(back.at(rolled(back, 3))[0]).toBeCloseTo(fork.side);
    expect(back.at(rolled(back, 3))[1]).toBeCloseTo(400);
  });

  it("leaves room for the words on a small phone", () => {
    expect(667 - viewOf(375, 667).picture).toBeGreaterThanOrEqual(329);
  });
});
