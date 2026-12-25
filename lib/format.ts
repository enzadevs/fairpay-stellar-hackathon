import type { Month } from "./months";

/** Stellar dollars have 7 decimals. */
export const toDollars = (amount: bigint) => Number(amount) / 1e7;
export const usd = (n: number) =>
  "$" + n.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });

const isShort = (m: Month) => m.end - m.start < 86_400;
const day = (s: number) => new Date(s * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
const clock = (s: number) => new Date(s * 1000).toLocaleTimeString("en-GB");
/** A date, or the time of day when the month is one of the short demo months. */
export const when = (m: Month, seconds: number) => (isShort(m) ? clock(seconds) : day(seconds));
export const monthName = (m: Month) => `${when(m, m.start)} to ${when(m, m.end)}`;

export function timeLeft(m: Month, now: number): string {
  const left = m.end - now;
  const [n, word] =
    left >= 86_400
      ? [Math.floor(left / 86_400), "day"]
      : left >= 3600
        ? [Math.floor(left / 3600), "hour"]
        : left > 60
          ? [Math.ceil(left / 60), "minute"]
          : [left, "second"];
  return `${n} ${word}${n === 1 ? "" : "s"} left`;
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** App makers type this address themselves, so only real web addresses may become links. */
export function webAddress(text: string): URL | undefined {
  try {
    const url = new URL(text);
    return url.protocol === "https:" || (url.protocol === "http:" && url.hostname === "localhost") ? url : undefined;
  } catch {
    return undefined;
  }
}

/** What happened to a month, in a few words. */
export function describe(m: Month, now: number): string {
  if (m.kind === "paid") return `Opened ${when(m, m.at!)}`;
  if (m.kind === "back") return m.at! < m.end ? "Cancelled" : "Not opened";
  if (now < m.start) return `Starts ${when(m, m.start)}`;
  return now < m.end ? `Not opened yet. ${timeLeft(m, now)}` : "Ended. Not sent back yet";
}
