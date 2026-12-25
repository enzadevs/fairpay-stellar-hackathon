"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { type Me, useAccount } from "@/components/account";
import { useAction, useNow, useRead } from "@/components/hooks";
import { CantLoad, Notice, PaperSkeleton, ProblemNotice, PublicPage, Receipt, Status } from "@/components/parts";
import { SignIn } from "@/components/shell";
import { type App, fairpay, getMonths, getSubscription, type Subscription, waitFor } from "@/lib/chain";
import { usd, webAddress, when } from "@/lib/format";
import { currentMonth, type Month } from "@/lib/months";

/** The window an app opens once a month. It also works as a normal page. */
export function OpenMonth({ id }: { id: number }) {
  const { me, failed, restore } = useAccount();
  const read = useRead(getSubscription, id, me?.address ?? "");
  return (
    <PublicPage>
      {failed || read.failed ? (
        <CantLoad
          title="Open an app"
          retry={() => {
            void restore();
            read.reload();
          }}
        />
      ) : me === null ? (
        <SignIn />
      ) : !me || !read.done ? (
        <PaperSkeleton lines={[70, 50, 50]} />
      ) : read.data ? (
        <Ask app={read.data.app} me={me} months={read.data.months} reload={read.reload} set={read.set} />
      ) : (
        <>
          <h1>This app isn&apos;t here</h1>
          <p className="lead">The link may be wrong. Nothing was paid.</p>
        </>
      )}
    </PublicPage>
  );
}

type AskProps = Subscription & { me: Me; reload: () => void; set: (now: Subscription) => void };
function Ask({ app, me, months, reload, set }: AskProps) {
  const { act, refresh } = useAccount();
  const { busy, problem, run, clear } = useAction();
  const [receipt, setReceipt] = useState<string>();
  const now = useNow();
  const month = currentMonth(months, now);

  if (month?.kind === "paid") {
    const site = webAddress(app.url);
    if (window.opener && site && new URLSearchParams(location.search).has("proof"))
      return <Confirm app={app} month={month} origin={site.origin} receipt={receipt} />;
    return <IsOpen app={app} month={month} receipt={receipt} />;
  }
  if (!month)
    return (
      <section className="paper">
        <h1>You have no months left</h1>
        <p className="mt-3.5 mb-[22px]">Nothing was paid today.</p>
        <Link className="btn full" href={`/s/${app.id}`}>
          Add months
        </Link>
      </section>
    );

  const pay = () =>
    run("Opening", async () => {
      setReceipt(await act((customer) => fairpay.open({ customer, plan: app.id, month: BigInt(month.start) })));
      const list = await waitFor(
        () => getMonths(me.address, app),
        (list) => list.find((m) => m.start === month.start)?.kind === "paid",
      );
      set({ app, months: list });
      void refresh();
    });
  return (
    <section className="paper">
      <h1 className="break-words">Open {app.name} for this month?</h1>
      <p className="mt-3.5 mb-[22px]">From your locked money. Open until {when(month, month.end)}.</p>
      <button className="btn full" disabled={!!busy || problem?.unsure} onClick={pay}>
        {busy ?? `Pay ${usd(app.price)} and open`}
      </button>
      <NotNow price={app.price} disabled={!!busy} />
      <p className="small muted mt-3.5" role="status">
        {busy ? "Confirming on Stellar." : "Needs your fingerprint."}
      </p>
      <ProblemNotice
        problem={problem}
        check={() => {
          clear();
          reload();
        }}
      />
    </section>
  );
}

function NotNow({ price, disabled }: { price: number; disabled: boolean }) {
  const text = `Not now, keep my ${usd(price)}`;
  if (window.opener)
    return (
      <button className="btn second full mt-5" disabled={disabled} onClick={() => window.close()}>
        {text}
      </button>
    );
  return (
    <Link className="btn second full mt-5" href="/subscriptions">
      {text}
    </Link>
  );
}

/** The app's own server asks for proof that this is the person who paid. */
function Confirm({ app, month, origin, receipt }: { app: App; month: Month; origin: string; receipt?: string }) {
  const { prove } = useAccount();
  const { busy, problem, run } = useAction();
  const confirm = () =>
    run("Confirming", async () => {
      const proof = await prove(app.id, month.start);
      window.opener.postMessage({ fairpay: app.id, until: month.end, proof }, origin);
      window.close();
    });
  return (
    <section className="paper">
      <h1 className="break-words">{app.name} is open</h1>
      <p className="mt-3.5 mb-[18px]">{app.name} asks if you are the one who paid.</p>
      <Status kind="paid">{usd(app.price)} paid</Status>
      <button className="btn full mt-[22px]" disabled={!!busy} onClick={confirm}>
        {busy ?? "Confirm with my fingerprint"}
      </button>
      <p className="small muted mt-3.5" role="status">
        {busy ? "Waiting for your fingerprint." : "You pay nothing for this."}
      </p>
      <ProblemNotice problem={problem} />
      {receipt && <Receipt hash={receipt} />}
    </section>
  );
}

function IsOpen({ app, month, receipt }: { app: App; month: Month; receipt?: string }) {
  const site = webAddress(app.url);
  const { id } = app;
  const { end } = month;
  const origin = site?.origin;
  useEffect(() => {
    // Only a page on the app's own address gets the answer.
    if (window.opener && origin) window.opener.postMessage({ fairpay: id, open: true, until: end }, origin);
  }, [id, end, origin]);
  return (
    <section className="paper">
      <h1 className="break-words">{app.name} is open</h1>
      <p className="mt-3.5 mb-[18px]">Open until {when(month, month.end)}.</p>
      <Status kind="paid">{usd(app.price)} paid</Status>
      <div className="cta">
        {window.opener ? (
          <button className="btn" onClick={() => window.close()}>
            Go back to the app
          </button>
        ) : (
          site && (
            <a className="btn" href={site.href} rel="noreferrer">
              Go to {site.hostname}
            </a>
          )
        )}
        <Link className="btn second" href={`/subscriptions/${app.id}`}>
          See my statement
        </Link>
      </div>
      {!site && <Notice title="This app has no web address.">Open it the way you usually do.</Notice>}
      {receipt && <Receipt hash={receipt} />}
    </section>
  );
}
