"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { useAccount } from "@/components/account";
import { useAction, useNow, useRead } from "@/components/hooks";
import { AllReceipts, CantLoad, Notice, Paper, PaperSkeleton, ProblemNotice, Row, Totals } from "@/components/parts";
import { Shell } from "@/components/shell";
import { fairpay, getMonths, getSubscription, type Subscription, waitFor } from "@/lib/chain";
import { describe, monthName, plural, usd } from "@/lib/format";
import { count, currentMonth, lateMonths, type Month } from "@/lib/months";
import { sendUnsigned } from "@/lib/wallet";

const SHOWN = 12;

export const Statement = ({ id }: { id: number }) => (
  <Shell width="medium">{(me) => <Months id={id} address={me.address} />}</Shell>
);

function Months({ id, address }: { id: number; address: string }) {
  const { data, failed, done, reload, set } = useRead(getSubscription, id, address);
  return (
    <>
      <Link className="textlink" href="/subscriptions">
        All subscriptions
      </Link>
      {failed ? (
        <CantLoad title="We can't load this statement" retry={reload} />
      ) : !done ? (
        <div className="mt-20">
          <PaperSkeleton lines={[40, 40, 40, 58, 50]} />
        </div>
      ) : data?.months.length ? (
        <Loaded {...data} {...{ address, reload, set }} />
      ) : (
        <Notice title="You have no subscription to this app.">Nothing was paid.</Notice>
      )}
    </>
  );
}

type LoadedProps = Subscription & { address: string; reload: () => void; set: (now: Subscription) => void };
function Loaded({ app, months, address, reload, set }: LoadedProps) {
  const { act, refresh } = useAccount();
  const { busy, problem, run, clear } = useAction();
  const back = useAction();
  const [cancelled, setCancelled] = useState(0);
  const [all, setAll] = useState(false);
  const ask = useRef<HTMLDialogElement>(null);
  const now = useNow();
  const current = currentMonth(months, now);
  const late = lateMonths(months, now).length;
  const locked = count(months, "lock");
  const shown = all ? months : months.slice(-SHOWN);

  /** Waits until no month that should have come back is locked any more. */
  const settled = async (stillLocked: (list: Month[]) => number, seen?: () => void) => {
    const list = await waitFor(
      () => getMonths(address, app),
      (list) => stillLocked(list) === 0,
    );
    seen?.();
    set({ app, months: list });
    await refresh();
  };
  const cancel = () =>
    run("Cancelling", async () => {
      await act((customer) => fairpay.cancel({ customer, plan: app.id }));
      await settled(
        (list) => count(list, "lock"),
        () => {
          setCancelled(locked * app.price);
          ask.current?.close();
        },
      );
    });
  const getBack = () =>
    back.run("Sending it back", async () => {
      await sendUnsigned(await fairpay.give_back({ customer: address, plan: app.id }));
      await settled((list) => lateMonths(list, now).length);
    });
  const check = () => {
    clear();
    back.clear();
    ask.current?.close();
    reload();
  };

  return (
    <>
      <h1 className="mt-1.5 break-words">{app.name}</h1>
      {cancelled > 0 && <Notice title={`${app.name} is cancelled.`}>{usd(cancelled)} is back in your account.</Notice>}
      <div className="mt-6">
        <Paper title="Statement" side={`${usd(app.price)} a month`}>
          {months.length > shown.length && (
            <button className="textlink" onClick={() => setAll(true)}>
              Show {months.length - shown.length} earlier
            </button>
          )}
          {shown.map((m, i) => (
            <Row key={i} name={monthName(m)} kind={m.kind} text={describe(m, now)} price={app.price} />
          ))}
          {late > 0 && (
            <Notice title={`${usd(late * app.price)} is yours.`}>
              We send it for you, or get it now.
              <div className="cta mt-3.5">
                <button className="btn compact" disabled={!!back.busy} onClick={getBack}>
                  {back.busy ?? `Get my ${usd(late * app.price)} back`}
                </button>
              </div>
            </Notice>
          )}
          <Totals paid={count(months, "paid") * app.price} back={count(months, "back") * app.price} />
          <div className="cta">
            {current && (
              <Link className="btn" href={`/open/${app.id}`}>
                Open the app
              </Link>
            )}
            <Link className={current ? "btn second" : "btn"} href={`/s/${app.id}`}>
              {locked || current ? "Add months" : "Subscribe again"}
            </Link>
            {locked > 0 && (
              <button className="btn second" disabled={!!busy} onClick={() => ask.current?.showModal()}>
                Cancel subscription
              </button>
            )}
          </div>
          <ProblemNotice problem={back.problem} check={check} />
          <AllReceipts address={address} />
        </Paper>
      </div>
      <dialog className="ask" ref={ask} aria-labelledby="ask-title" onClose={clear}>
        <h2 id="ask-title" className="break-words">
          Cancel {app.name}?
        </h2>
        <p className="mt-3.5 mb-[22px]">
          {usd(locked * app.price)} comes back for {plural(locked, "unopened month")}.
        </p>
        <button className="btn danger full" disabled={!!busy} onClick={cancel}>
          {busy ?? `Cancel and get ${usd(locked * app.price)} back`}
        </button>
        <button className="btn second full mt-5" disabled={!!busy} onClick={() => ask.current?.close()}>
          Keep it
        </button>
        <ProblemNotice problem={problem} check={check} />
      </dialog>
    </>
  );
}
