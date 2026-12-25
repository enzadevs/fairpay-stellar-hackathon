"use client";
import Link from "next/link";
import { useState } from "react";
import { Meter, MoneyChart, type Names, sum } from "@/components/charts";
import { useNow, useRead } from "@/components/hooks";
import { CantLoad, Icon, Paper, PaperSkeleton, Skeleton, Status } from "@/components/parts";
import { Period } from "@/components/period";
import { Shell } from "@/components/shell";
import { getSubscriptions, type Subscription } from "@/lib/chain";
import { describe, plural, usd, when } from "@/lib/format";
import { columns, currentMonth, laterMonths, unitOf } from "@/lib/months";

const NAMES: Names = { paid: "Paid", back: "Came back", lock: "Locked" };

export const Subscriptions = () => <Shell>{(me) => <List address={me.address} />}</Shell>;

function List({ address }: { address: string }) {
  const { data, failed, reload } = useRead(getSubscriptions, address);
  const [size, setSize] = useState(6);
  const now = useNow();
  const title = (extra?: React.ReactNode) => (
    <div className="title">
      <h1>My subscriptions</h1>
      {extra}
    </div>
  );
  if (failed)
    return (
      <>
        {title()}
        <CantLoad title="We can't load your subscriptions" retry={reload} />
      </>
    );
  if (!data)
    return (
      <>
        {title(<Skeleton w="260px" h={50} />)}
        <div className="dashboard">
          <PaperSkeleton lines={[18, 228]} />
          <PaperSkeleton lines={[56, 18, 28, 96]} />
          <div className="all">
            <PaperSkeleton lines={[56, 56]} />
          </div>
        </div>
      </>
    );
  if (!data.length)
    return (
      <>
        {title()}
        <Paper title="No subscriptions yet">
          <p className="mt-[18px]">Payments will appear here.</p>
          <div className="cta">
            <Link className="btn" href="/try">
              Try it
            </Link>
          </div>
        </Paper>
      </>
    );
  const unit = unitOf(data.map((s) => s.app.period));
  const items = data.flatMap((s) => s.months.map((month) => ({ month, price: s.app.price })));
  const shown = columns(items, size, now, unit);
  return (
    <>
      {title(<Period {...{ size, setSize, unit }} />)}
      <div className="dashboard">
        <MoneyChart title="Where your money went" columns={shown} names={NAMES} />
        <Paper title="You kept" side={plural(size, unit)}>
          <p className="big">{usd(sum(shown, "back"))}</p>
          <p>came back from unopened months.</p>
          <Meter columns={shown} names={NAMES} />
        </Paper>
        <div className="all">
          <Paper title="Your apps" side="Last 6 months">
            {data.toReversed().map((s) => (
              <Item key={s.app.id} {...s} now={now} />
            ))}
          </Paper>
        </div>
      </div>
    </>
  );
}

function Item({ app, months, now }: Subscription & { now: number }) {
  const current = currentMonth(months, now);
  const later = laterMonths(months, now).length;
  const recent = months.filter((m) => m.start <= now).slice(-6);
  const price = usd(app.price);
  return (
    <div className="subscription">
      <div>
        <b>{app.name}</b>
        <p className="muted small">{price} a month</p>
      </div>
      <div className="now">
        {!current ? (
          <p>No month is running</p>
        ) : current.kind === "paid" ? (
          <Status kind="paid">Open until {when(current, current.end)}</Status>
        ) : (
          <Status kind="lock">Open it before {when(current, current.end)}</Status>
        )}
        <p className="muted small">{later ? `${plural(later, "more month")} locked` : "No more months"}</p>
      </div>
      <span
        className="strip"
        role="img"
        aria-label={`${app.name}, last months: ${recent.map((m) => describe(m, now)).join(", ")}`}
      >
        {recent.map((m) => (
          <Icon key={m.start} kind={m.kind} />
        ))}
      </span>
      <div className="acts">
        <Link className="btn compact" href={current ? `/open/${app.id}` : `/s/${app.id}`}>
          {current ? "Open the app" : "Add months"}
        </Link>
        <Link className="btn second compact" href={`/subscriptions/${app.id}`}>
          Statement
        </Link>
      </div>
    </div>
  );
}
