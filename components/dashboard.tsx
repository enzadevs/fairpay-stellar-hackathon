"use client";
import Link from "next/link";
import { useState } from "react";
import { type App, getApp, getApps, getSubscribers, type Subscriber } from "@/lib/chain";
import { describe, plural, usd } from "@/lib/format";
import { columns, currentMonth, openCurve, unitOf } from "@/lib/months";
import type { Me } from "./account";
import { Meter, MoneyChart, type Names, OpenCurve, sum } from "./charts";
import { useNow, useRead } from "./hooks";
import { CantLoad, Notice, Paper, PaperSkeleton, Row, Skeleton, TitleSkeleton } from "./parts";
import { Period } from "./period";

const NAMES: Names = { paid: "Paid", back: "Went back", lock: "Locked" };
const PAGE = 20;

async function readPayments(id: number) {
  const app = await getApp(id);
  return app && { app, subscribers: await getSubscribers(app) };
}

/** What an app earned. Payments on Stellar are public, so anybody may look. Only the owner gets the buttons. */
export function Dashboard({ id, me }: { id: number; me: Me }) {
  const { data, failed, done, reload } = useRead(readPayments, id);
  if (failed) return <CantLoad title="We can't load these payments" retry={reload} />;
  if (!done)
    return (
      <>
        <TitleSkeleton>
          <Skeleton w="260px" h={50} />
        </TitleSkeleton>
        <div className="dashboard">
          <PaperSkeleton lines={[260]} />
          <PaperSkeleton lines={[56, 18, 28, 96]} />
          <PaperSkeleton lines={[260]} />
          <PaperSkeleton lines={[56, 18, 28, 96]} />
        </div>
      </>
    );
  if (!data) return <Notice title="This app isn't here.">The link may be wrong.</Notice>;
  return <Payments {...data} me={me} />;
}

function Payments({ app, subscribers, me }: { app: App; subscribers: Subscriber[]; me: Me }) {
  const [size, setSize] = useState(6);
  const now = useNow();
  const mine = me.owned.includes(app.id);
  const unit = unitOf([app.period]);
  const title = (
    <div className="title">
      <h1 className="break-words">{app.name}</h1>
      <div>
        {subscribers.length > 0 && <Period {...{ size, setSize, unit }} />}
        {mine && (
          <>
            <Link className="btn second" href={`/apps/${app.id}/code`}>
              Link and code
            </Link>
            <Link className="btn" href="/apps/new">
              Add an app
            </Link>
          </>
        )}
      </div>
    </div>
  );
  const others = mine && me.owned.length > 1 && <OtherApps ids={me.owned.filter((id) => id !== app.id)} />;
  if (!subscribers.length)
    return (
      <>
        {title}
        {others}
        <Paper title="No subscribers yet">
          <p className="mt-[18px]">{mine ? "Share your link to get the first one." : "Payments will appear here."}</p>
          {mine && (
            <div className="cta">
              <Link className="btn" href={`/apps/${app.id}/code`}>
                Get my link
              </Link>
            </div>
          )}
        </Paper>
      </>
    );

  const months = subscribers.flatMap((s) => s.months);
  const shown = columns(
    months.map((month) => ({ month, price: app.price })),
    size,
    now,
    unit,
  );
  const running = subscribers.flatMap((s) => currentMonth(s.months, now) ?? []);
  const opened = running.filter((m) => m.kind === "paid").length;
  const waiting = running.length - opened;
  const shares = openCurve(months, now);
  const step = app.period / 30;
  const label = (n: number) => (unit === "minute" ? `${n * step} s` : `Day ${Math.round((n * step) / 86_400)}`);
  return (
    <>
      {title}
      {others}
      <div className="dashboard">
        <MoneyChart title={`Payments by ${unit}`} columns={shown} names={NAMES} />
        <Paper title="Paid to the app" side={plural(size, unit)}>
          <p className="big">{usd(sum(shown, "paid"))}</p>
          <Meter columns={shown} names={NAMES} />
        </Paper>
        <Paper title="How soon people open it" side="Share of subscribers">
          {shares.length ? (
            <OpenCurve shares={shares} label={label} />
          ) : (
            <p className="mt-[18px]">Starts one day after the first subscriber.</p>
          )}
        </Paper>
        <Paper title="Running now" side={plural(running.length, "subscriber")}>
          <p className="big">
            {opened} of {running.length}
          </p>
          <p>opened it this month.</p>
          {running.length > 0 && (
            <div className="meter" role="img" aria-label={`${opened} opened, ${waiting} not opened yet`}>
              {opened > 0 && <span className="part paid" style={{ flex: opened }} />}
              {waiting > 0 && <span className="part lock" style={{ flex: waiting }} />}
            </div>
          )}
          <p className="legend">
            <span>
              <i className="key paid" />
              Opened
            </span>
            <span>
              <i className="key lock" />
              Not yet
            </span>
          </p>
          {waiting > 0 && <p className="mt-4">{usd(waiting * app.price)} may still go back.</p>}
        </Paper>
        <div className="all">
          <Latest subscribers={subscribers} price={app.price} now={now} />
        </div>
      </div>
    </>
  );
}

function OtherApps({ ids }: { ids: number[] }) {
  const { data } = useRead(readApps, ids.join());
  return (
    <p className="mb-5 flex min-h-11 flex-wrap items-center gap-x-5">
      Other apps:
      {data?.map((a) => (
        <Link key={a.id} className="textlink" href={`/apps/${a.id}`}>
          {a.name}
        </Link>
      ))}
    </p>
  );
}
const readApps = (ids: string) => getApps(ids.split(",").map(Number));

function Latest({ subscribers, price, now }: { subscribers: Subscriber[]; price: number; now: number }) {
  const [limit, setLimit] = useState(4);
  const newest = subscribers.map((s, i) => ({ ...s, number: i + 1 })).reverse();
  const hidden = Math.min(PAGE, newest.length - limit);
  return (
    <Paper title="Subscribers" side={newest.length}>
      {newest.slice(0, limit).map(({ address, number, months }) => {
        const month = currentMonth(months, now) ?? months[months.length - 1];
        return (
          <Row
            key={address}
            name={`Subscriber ${number}`}
            kind={month.kind}
            text={describe(month, now)}
            price={price}
          />
        );
      })}
      {hidden > 0 && (
        <div className="cta">
          <button className="btn second compact" onClick={() => setLimit(limit + PAGE)}>
            Show {hidden} more
          </button>
        </div>
      )}
    </Paper>
  );
}
