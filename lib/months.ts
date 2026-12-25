import type { Month as ChainMonth } from "./contracts/fairpay";

/** Where the money of a month is: paid to the app, back with the subscriber, or still locked. */
export type Kind = "paid" | "back" | "lock";
/** One paid-for month of one subscription. Times are in seconds. */
export type Month = { start: number; end: number; kind: Kind; at?: number };

const KIND = { Opened: "paid", Returned: "back", Locked: "lock" } as const;
const DAY = 86_400;

export function toMonth(m: ChainMonth, period: bigint): Month {
  return {
    start: Number(m.start),
    end: Number(m.start + period),
    kind: KIND[m.status.tag],
    at: Number(m.at) || undefined,
  };
}

/** The month that is running now and hasn't come back. */
export const currentMonth = (list: Month[], now: number) =>
  list.find((m) => m.kind !== "back" && m.start <= now && now < m.end);
export const laterMonths = (list: Month[], now: number) => list.filter((m) => m.kind === "lock" && m.start > now);
/** Ended without being opened, but the money is still here. */
export const lateMonths = (list: Month[], now: number) => list.filter((m) => m.kind === "lock" && m.end <= now);
export const count = (list: Month[], kind: Kind) => list.filter((m) => m.kind === kind).length;
/** The money came back before the month was over, so the subscriber cancelled it. */
export const wasCancelled = (m: Month) => m.kind === "back" && m.at! < m.end;

/** Demo apps have months of 30 seconds, so their charts go by minute. */
export type Unit = "month" | "minute";
export const unitOf = (periods: number[]): Unit =>
  periods.length > 0 && periods.every((p) => p < DAY) ? "minute" : "month";

export type Column = { name: string; label: string } & Record<Kind, number>;

const bucket = (seconds: number, unit: Unit) => {
  if (unit === "minute") return Math.floor(seconds / 60);
  const d = new Date(seconds * 1000);
  return d.getFullYear() * 12 + d.getMonth();
};

/**
 * Dollars by the calendar month (or minute) each subscription month started in. The last column is now.
 * Minutes pass quickly, so there the last column is the latest minute that had a payment.
 */
export function columns(items: { month: Month; price: number }[], size: number, now: number, unit: Unit): Column[] {
  const started = items.map((i) => i.month.start).filter((s) => s <= now);
  const last = bucket(unit === "minute" && started.length ? Math.max(...started) : now, unit);
  return Array.from({ length: size }, (_, i) => {
    const b = last - size + 1 + i;
    const date = unit === "minute" ? new Date(b * 60_000) : new Date(Math.floor(b / 12), b % 12);
    const time = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    const column: Column = {
      name: unit === "minute" ? time : date.toLocaleDateString("en-GB", { month: "long", year: "numeric" }),
      label: unit === "minute" ? time : date.toLocaleDateString("en-GB", { month: "short" }),
      paid: 0,
      back: 0,
      lock: 0,
    };
    for (const { month, price } of items) if (bucket(month.start, unit) === b) column[month.kind] += price;
    return column;
  });
}

/**
 * How soon people open the app: for each thirtieth of a month, the share of subscribers who had opened it by then.
 * Only months that are at least that old count, so a new subscriber doesn't pull the line down.
 */
export function openCurve(list: Month[], now: number): number[] {
  const shares: number[] = [];
  for (let step = 1; step <= 30; step++) {
    const old = list.filter((m) => !wasCancelled(m) && m.start + ((m.end - m.start) * step) / 30 <= now);
    if (!old.length) break;
    const opened = old.filter((m) => m.kind === "paid" && m.at! - m.start <= ((m.end - m.start) * step) / 30);
    shares.push(opened.length / old.length);
  }
  return shares;
}
