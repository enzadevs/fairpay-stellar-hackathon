"use client";
import { useState } from "react";
import { usd } from "@/lib/format";
import { Machine } from "./machine";
import type { Place } from "./journey/box";
import { Paper } from "./parts";

const NAMES = ["January", "February", "March"];
const PRICE = 10;

/** The front page example. It only moves a drawing, no money. */
export function CoinDemo() {
  const [used, setUsed] = useState<boolean[]>([]);
  const [at, setAt] = useState<Place>("lock");
  /** Counts every month that was shown, also after starting again. */
  const [turn, setTurn] = useState(0);
  const month = NAMES[used.length];
  const busy = at !== "lock";
  const paid = used.filter(Boolean).length * PRICE;
  const back = used.length * PRICE - paid;

  const end = (opened: boolean) => {
    setAt(opened ? "app" : "you");
    // as long as the coin needs to roll there
    setTimeout(
      () => {
        setUsed((old) => [...old, opened]);
        setTurn((n) => n + 1);
        setAt("lock");
      },
      opened ? 1700 : 2300,
    );
  };
  const again = () => {
    setUsed([]);
    setTurn((n) => n + 1);
  };

  return (
    <Paper
      night
      title="Clip Maker"
      side={
        <>
          <b>{usd(NAMES.length * PRICE - paid - back)}</b> locked
        </>
      }
    >
      <Machine
        {...{ at, turn, paid, back }}
        month={at === "you" ? 1 : 0.3}
        waiting={Math.max(0, NAMES.length - 1 - used.length)}
        name={month ?? ""}
        adds={PRICE}
        empty={!month}
      />
      <p className="sayline" aria-live="polite">
        {at === "app"
          ? "Opened. The app gets $10."
          : at === "you"
            ? "Not opened. $10 comes back."
            : month
              ? `$10 is locked for ${month}.`
              : "All three months are over."}
      </p>
      <div className="cta mt-6">
        <button className="btn min-w-[152px]" disabled={busy} onClick={() => (month ? end(true) : again())}>
          {month ? "Open the app" : "Start again"}
        </button>
        <button className="btn second" disabled={busy || !month} onClick={() => end(false)}>
          Let the month end
        </button>
      </div>
    </Paper>
  );
}
