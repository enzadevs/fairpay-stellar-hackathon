import { expect, test } from "vitest";
import { columns, currentMonth, lateMonths, laterMonths, type Month, openCurve, unitOf, wasCancelled } from "./months";
import { timeLeft, usd, webAddress } from "./format";

const D = 86_400;
const month = (day: number, kind: Month["kind"], openedOn?: number): Month => ({
  start: day * D,
  end: (day + 30) * D,
  kind,
  at: openedOn === undefined ? undefined : openedOn * D,
});

test("finds the running, waiting and late months", () => {
  const list = [month(0, "lock"), month(30, "lock"), month(60, "lock")];
  expect(currentMonth(list, 35 * D)).toBe(list[1]);
  expect(laterMonths(list, 35 * D)).toEqual([list[2]]);
  expect(lateMonths(list, 35 * D)).toEqual([list[0]]);
  // the second it ends, a month is over
  expect(currentMonth(list, 30 * D)).toBe(list[1]);
  // a cancelled month is not the current one
  expect(currentMonth([month(30, "back", 31), month(31, "lock")], 35 * D)?.start).toBe(31 * D);
});

test("tells a cancelled month from an unused one", () => {
  expect(wasCancelled(month(0, "back", 10))).toBe(true);
  expect(wasCancelled(month(0, "back", 30))).toBe(false);
  expect(wasCancelled(month(0, "paid", 10))).toBe(false);
});

test("adds up money by calendar month and keeps empty months", () => {
  const at = (iso: string) => new Date(iso).getTime() / 1000;
  const make = (iso: string, kind: Month["kind"]): Month => ({ start: at(iso), end: at(iso) + 30 * D, kind });
  const items = [
    { month: make("2026-12-02T12:00", "paid"), price: 10 },
    { month: make("2026-12-20T12:00", "paid"), price: 5 },
    { month: make("2026-12-20T12:00", "lock"), price: 5 },
    { month: make("2026-10-20T12:00", "back"), price: 7 },
    { month: make("2027-01-20T12:00", "lock"), price: 99 },
  ];
  const c = columns(items, 3, at("2026-12-24T12:00"), "month");
  expect(c.map((x) => x.label)).toEqual(["Oct", "Nov", "Dec"]);
  expect(c.map((x) => [x.paid, x.back, x.lock])).toEqual([
    [0, 7, 0],
    [0, 0, 0],
    [15, 0, 5],
  ]);
});

test("the chart of a demo app ends at its latest month", () => {
  const items = [{ month: { start: 6000, end: 6060, kind: "paid" as const }, price: 10 }];
  expect(columns(items, 2, 99_000, "minute").map((x) => x.paid)).toEqual([0, 10]);
});

test("goes by minute only when every app is a demo", () => {
  expect([unitOf([60]), unitOf([60, 30 * D]), unitOf([])]).toEqual(["minute", "month", "month"]);
});

test("the open curve ignores months that are too new", () => {
  const list = [month(0, "paid", 1), month(0, "lock"), month(9, "lock"), month(0, "back", 2)];
  const curve = openCurve(list, 10 * D);
  expect(curve).toHaveLength(10);
  expect(curve[0]).toBeCloseTo(1 / 3);
  expect(curve[9]).toBe(1 / 2);
  expect(openCurve([], 10 * D)).toEqual([]);
});

test("writes money and time the way people read them", () => {
  expect([usd(10), usd(9.5), usd(1234)]).toEqual(["$10", "$9.50", "$1,234"]);
  expect(timeLeft(month(0, "lock"), 29 * D)).toBe("1 day left");
});

test("only real web addresses become links", () => {
  expect(webAddress("https://backupbox.example/a")?.hostname).toBe("backupbox.example");
  for (const bad of [
    "javascript:alert(1)",
    "http://plain.example",
    "backupbox",
    "data:text/html,x",
    "javascript://localhost/%0Aalert(1)",
  ])
    expect(webAddress(bad)).toBeUndefined();
});
