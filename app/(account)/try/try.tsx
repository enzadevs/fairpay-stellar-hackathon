"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAccount } from "@/components/account";
import { useAction, useNow, useRead } from "@/components/hooks";
import { Journey } from "@/components/journey/journey";
import type { Place } from "@/components/journey/box";
import { Machine } from "@/components/machine";
import { CantLoad, Hint, Paper, PaperSkeleton, ProblemNotice, PublicPage, Row, Totals } from "@/components/parts";
import { FINGERPRINT } from "@/components/shell";
import { type App, fairpay, getApp, getBalance, getMonths, getSubscription, waitFor } from "@/lib/chain";
import { usd } from "@/lib/format";
import { count, currentMonth, lateMonths, type Month } from "@/lib/months";
import { DEMO } from "@/lib/network";
import { sendUnsigned } from "@/lib/wallet";

const ROUND = 3;
/** Opening takes a few seconds, so a payment that starts later than this would miss the month. */
const TOO_LATE = 12;

export function Try() {
  const { me, failed, restore } = useAccount();
  const start = useAction();
  const demo = useRead(getApp, DEMO);
  const mine = useRead(getSubscription, DEMO, me?.address ?? "");
  const app = demo.data;
  const now = useNow();
  const [playing, setPlaying] = useState(false);
  /** Receipt of each month by its start. */
  const [receipts, setReceipts] = useState<Record<number, string>>({});
  const [locked, setLocked] = useState<string>();
  const round = mine.data?.months.slice(-ROUND) ?? [];
  const running = round.some((m) => now < m.end);
  const over = round.length === ROUND && !round.some((m) => m.kind === "lock");
  const nav = (
    <Link className="btn second compact" href="/subscriptions">
      {me ? "My subscriptions" : "Sign in"}
    </Link>
  );

  if (playing && over && app && me)
    return <Finished {...{ round, receipts, locked, nav, app }} address={me.address} again={() => setPlaying(false)} />;
  return (
    <PublicPage nav={nav}>
      <h1>Try a month in 30 seconds</h1>
      <p className="lead">Open the app in time and it gets paid. Do nothing and the money returns.</p>
      <div className="mt-[30px]">
        {demo.failed || mine.failed || failed ? (
          <CantLoad
            title="Demo app"
            retry={() => {
              void restore();
              demo.reload();
              mine.reload();
            }}
          />
        ) : !app || me === undefined || (!mine.done && !start.busy) ? (
          <PaperSkeleton lines={[58, 58, 50]} />
        ) : me && round.length > 0 && !over && (playing || running) ? (
          <Live
            app={app}
            address={me.address}
            {...{ round, receipts, now, setPlaying }}
            check={mine.reload}
            changed={(months, month, hash) => {
              setReceipts((old) => ({ ...old, [month]: hash }));
              mine.set({ app, months });
            }}
          />
        ) : (
          <Start
            {...start}
            app={app}
            started={(months, receipt) => {
              setLocked(receipt);
              mine.set({ app, months });
            }}
            check={mine.reload}
          />
        )}
      </div>
    </PublicPage>
  );
}

type StartProps = ReturnType<typeof useAction> & {
  app: App;
  started: (months: Month[], receipt: string) => void;
  check: () => void;
};
function Start({ app, started, check, busy, problem, run }: StartProps) {
  const { me, create, topUp, lock } = useAccount();
  const total = app.price * ROUND;
  const start = () =>
    run(me ? "Checking your test money" : "Making your account", async (say) => {
      const { address } = me ?? (await create(true));
      if ((await getBalance(address)) < total) {
        say("Adding test dollars");
        await topUp(address);
      }
      say(`Locking ${usd(total)}`);
      const { months, receipt } = await lock(app, ROUND);
      started(months, receipt);
    });
  return (
    <Paper title={app.name} side={`${usd(app.price)} a month`}>
      <ol className="steps mb-2">
        <li className="border-0">
          <h3>You get free test money</h3>
        </li>
        <li>
          <h3>
            You lock {usd(total)} for {ROUND} months
          </h3>
        </li>
      </ol>
      <button className="btn full" disabled={!!busy} onClick={start}>
        {busy ?? "Start with my fingerprint"}
      </button>
      <Hint>{busy ? "Confirm with your fingerprint. Keep this page open." : FINGERPRINT}</Hint>
      <ProblemNotice problem={problem} check={check} />
    </Paper>
  );
}

type LiveProps = {
  app: App;
  address: string;
  round: Month[];
  receipts: Record<number, string>;
  now: number;
  setPlaying: (on: boolean) => void;
  check: () => void;
  changed: (months: Month[], month: number, receipt: string) => void;
};
function Live({ app, address, round, receipts, now, setPlaying, check, changed }: LiveProps) {
  const { act, refresh } = useAccount();
  const { busy, problem, run, clear } = useAction();
  // From now on the result stays on the screen when the last month ends.
  useEffect(() => setPlaying(true), [setPlaying]);
  const current = currentMonth(round, now);
  const late = lateMonths(round, now)[0];
  const back = round.findLast((m) => m.kind === "back" && now - m.at! < 8);
  const name = (m: Month) => `Month ${round.indexOf(m) + 1}`;

  // The month ended unopened: ask the contract to send the money back. The server does the same a little later.
  const lateStart = late && now > late.end + 5 ? late.start : undefined;
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (lateStart === undefined) return;
    let timer: ReturnType<typeof setTimeout>;
    const giveBack = async () => {
      try {
        const hash = await sendUnsigned(await fairpay.give_back({ customer: address, plan: app.id }));
        const list = await waitFor(
          () => getMonths(address, app),
          (list) => list.find((m) => m.start === lateStart)?.kind === "back",
        );
        changed(list, lateStart, hash);
        void refresh();
      } catch {
        // The server may have been faster.
        check();
        timer = setTimeout(() => setTries((n) => n + 1), 4000);
      }
    };
    void giveBack();
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each late month and each new try
  }, [lateStart, tries]);

  const open = () =>
    run("Opening", async () => {
      if (!current) return;
      const hash = await act((customer) => fairpay.open({ customer, plan: app.id, month: BigInt(current.start) }));
      const list = await waitFor(
        () => getMonths(address, app),
        (list) => list.find((m) => m.start === current.start)?.kind === "paid",
      );
      changed(list, current.start, hash);
      void refresh();
    });

  const price = usd(app.price);
  const opened = current?.kind === "paid";
  const place: Place = opened ? "app" : late || back ? "you" : "lock";
  const said = opened
    ? `Opened. The app got ${price}.`
    : late
      ? `${name(late)} was not opened. ${price} is on its way back.`
      : back
        ? `${name(back)} was not opened. ${price} came back.`
        : `This month's ${price} is locked.`;
  // While money is on its way back, the drawing stays at the month that it belongs to.
  const shown = Math.max(0, round.indexOf(opened ? current! : (late ?? back ?? current ?? round[0])));
  /** Without the month in the drawing: its coin adds itself when it gets there. */
  const arrived = (kind: Month["kind"]) => count(round.slice(0, shown), kind) * app.price;
  const left = current ? Math.min(app.period, current.end - now) : 0;
  const tooLate = !!current && !opened && left < TOO_LATE;
  const text = (m: Month) =>
    m.kind === "paid"
      ? "Opened"
      : m.kind === "back"
        ? "Not opened"
        : m.end <= now
          ? "On its way back"
          : m === current
            ? "Now"
            : "Later";
  return (
    <Paper night title={app.name} side={current ? `${name(current)} of ${ROUND}` : late ? "Finishing" : "Starting"}>
      <div
        className="timer"
        role="progressbar"
        aria-label="Time left in this month"
        aria-valuemin={0}
        aria-valuemax={app.period}
        aria-valuenow={left}
      >
        <i style={{ width: `${(left / app.period) * 100}%` }} />
      </div>
      <p className="small muted mt-2">
        {current || late ? `${left} seconds left` : `Starts in ${Math.max(1, round[0].start - now)} seconds`}
      </p>
      <Machine
        at={place}
        turn={shown}
        month={place === "you" ? 1 : current ? 1 - left / app.period : 0}
        waiting={round.length - 1 - shown}
        name={name(round[shown])}
        paid={arrived("paid")}
        back={arrived("back")}
        adds={opened || (back && !late) ? app.price : 0}
        empty={false}
      />
      <p className="sayline" aria-live="polite">
        {said}
      </p>
      <button className="btn full mt-6" disabled={!!busy || !current || opened || tooLate} onClick={open}>
        {busy ?? (opened ? "Opened this month" : tooLate ? "Too late for this month" : "Open the app")}
      </button>
      <Hint>{busy ? "Confirm with your fingerprint." : `Opening pays ${price} to the app.`}</Hint>
      <ProblemNotice
        problem={problem}
        check={() => {
          clear();
          check();
        }}
      />
      <div className="mt-5">
        {round.map((m) => (
          <Row
            key={m.start}
            name={name(m)}
            kind={m.kind}
            text={text(m)}
            price={app.price}
            receipt={receipts[m.start]}
          />
        ))}
      </div>
    </Paper>
  );
}

type FinishedProps = {
  app: App;
  address: string;
  /** Receipt of locking the money. */
  locked?: string;
  round: Month[];
  receipts: Record<number, string>;
  nav: React.ReactNode;
  again: () => void;
};
function Finished({ app, address, locked, round, receipts, nav, again }: FinishedProps) {
  const paid = count(round, "paid");
  const back = count(round, "back");
  const receiptOf = (kind: Month["kind"]) =>
    round.map((m) => m.kind === kind && receipts[m.start]).find(Boolean) || undefined;
  const journey = (
    <>
      <section className="white">
        <div className="wrap section">
          <h2>What Stellar just did for you</h2>
          <p className="lead">The links open your own payments.</p>
        </div>
      </section>
      <Journey
        mine={{
          address,
          locked,
          paid: receiptOf("paid"),
          back: receiptOf("back"),
          ways: [...(paid ? (["app"] as const) : []), ...(back ? (["back"] as const) : [])],
        }}
      />
    </>
  );
  return (
    <PublicPage nav={nav} below={journey}>
      <h1>
        You paid for {paid} {paid === 1 ? "month" : "months"} out of {ROUND}
      </h1>
      <p className="lead">{back ? "The rest came back to you." : "Nothing came back. Try skipping a month."}</p>
      <div className="mt-[30px]">
        <Paper title={app.name} side="Finished">
          {round.map((m, i) => (
            <Row
              key={m.start}
              name={`Month ${i + 1}`}
              kind={m.kind}
              text={m.kind === "paid" ? "Opened" : "Not opened"}
              price={app.price}
              receipt={receipts[m.start]}
            />
          ))}
          <Totals paid={paid * app.price} back={back * app.price} />
          <div className="cta">
            <Link className="btn" href="/apps/new">
              Add to your app
            </Link>
            <button className="btn second" onClick={again}>
              Try again
            </button>
          </div>
          <Link className="textlink mt-4 inline-block" href={`/apps/${app.id}`}>
            See what the app maker sees
          </Link>
        </Paper>
      </div>
    </PublicPage>
  );
}
