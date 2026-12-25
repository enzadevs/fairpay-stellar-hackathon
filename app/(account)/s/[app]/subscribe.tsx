"use client";
import Link from "next/link";
import { useState } from "react";
import { useAccount } from "@/components/account";
import { useAction, useNow, useRead } from "@/components/hooks";
import { CantLoad, Hint, Paper, PaperSkeleton, ProblemNotice, PublicPage, Row, Skeleton } from "@/components/parts";
import { type App, getApp, getBalance, getMonths } from "@/lib/chain";
import { describe, monthName, usd } from "@/lib/format";
import type { Month } from "@/lib/months";

const CHOICES = [1, 3, 6, 12];
/** The faucet fills an account up to this. */
const MOST_TEST_MONEY = 100;

export function Subscribe({ id }: { id: number }) {
  const { me, failed, restore } = useAccount();
  const read = useRead(getApp, id);
  const [locked, setLocked] = useState<Month[]>();
  const app = read.data;
  const nav = me && (
    <Link className="btn second compact" href="/money">
      {usd(me.balance)}
    </Link>
  );
  if (read.done && !read.failed && !app)
    return (
      <PublicPage nav={nav}>
        <h1>This app isn&apos;t here</h1>
        <p className="lead">The link may be wrong. Nothing was paid.</p>
        <div className="cta">
          <Link className="btn" href="/">
            Go to the front page
          </Link>
        </div>
      </PublicPage>
    );
  return (
    <PublicPage nav={nav}>
      {!read.failed && (
        <>
          <h1 className="break-words">{app ? `Subscribe to ${app.name}` : <Skeleton w="80%" h="1lh" />}</h1>
          <p className="lead min-h-[2lh]">
            {app ? `${usd(app.price)} for each month you open it. The rest comes back.` : <Skeleton h="1lh" />}
          </p>
        </>
      )}
      <div className="mt-7">
        {read.failed || failed ? (
          <CantLoad
            title="Subscribe"
            retry={() => {
              void restore();
              read.reload();
            }}
          />
        ) : !app || me === undefined ? (
          <PaperSkeleton lines={[52, 60, 50, 72, 48]} />
        ) : locked ? (
          <Done app={app} months={locked} />
        ) : (
          <Pick app={app} done={setLocked} />
        )}
      </div>
    </PublicPage>
  );
}

function Pick({ app, done }: { app: App; done: (months: Month[]) => void }) {
  const { me, create, signIn, topUp, lock } = useAccount();
  const { busy, problem, run, clear } = useAction();
  const [months, setMonths] = useState(3);
  const total = app.price * months;
  const missing = !!me && me.balance < total;
  const tooMuch = total > MOST_TEST_MONEY && (!me || missing);

  if (me?.address === app.owner)
    return (
      <Paper title="This is your own app">
        <p className="mt-4">To test it, open this link in a private window.</p>
        <div className="cta">
          <Link className="btn" href={`/apps/${app.id}`}>
            Go to my app
          </Link>
        </div>
      </Paper>
    );

  const show = (months: Month[]) => done(months.filter((m) => m.kind === "lock"));
  const subscribe = () =>
    run(me ? `Locking ${usd(total)}` : "Making your account", async (say) => {
      const { address } = me ?? (await create(true));
      if ((await getBalance(address)) < total) {
        say("Adding test dollars");
        await topUp(address);
      }
      say(`Locking ${usd(total)}`);
      show((await lock(app, months)).months);
    });
  const check = () => {
    clear();
    if (me) void run("Checking", async () => show(await getMonths(me.address, app)));
  };

  return (
    <Paper title="Months to lock" side={`${usd(app.price)} each`}>
      <div className="choices mt-[18px]" role="group" aria-label="Months to lock">
        {CHOICES.map((n) => (
          <button key={n} aria-pressed={n === months} disabled={!!busy} onClick={() => setMonths(n)}>
            {n}
          </button>
        ))}
      </div>
      <div className="totals pt-[22px]">
        <div>
          <b>{usd(total)}</b>locked now
        </div>
        <div className="r">
          <b>$0</b>paid today
        </div>
      </div>
      {tooMuch ? (
        <button className="btn full mt-[22px]" disabled>
          Choose fewer months
        </button>
      ) : missing ? (
        <button
          className="btn full mt-[22px]"
          disabled={!!busy}
          onClick={() => run("Adding test dollars", () => topUp(me.address))}
        >
          {busy ?? "Add test dollars"}
        </button>
      ) : (
        !problem?.unsure && (
          <button className="btn full mt-[22px]" disabled={!!busy} onClick={subscribe}>
            {busy ?? `Lock ${usd(total)} with my fingerprint`}
          </button>
        )
      )}
      <Hint>
        {busy ? (
          "Confirm with your fingerprint. Each step takes a few seconds."
        ) : tooMuch ? (
          `Test accounts hold up to ${usd(MOST_TEST_MONEY)}.`
        ) : missing ? (
          `You have ${usd(me.balance)} and need ${usd(total)}.`
        ) : me ? (
          `You have ${usd(me.balance)}.`
        ) : (
          <>
            This also makes your account.{" "}
            <button className="textlink" onClick={() => run("Signing you in", signIn)}>
              I have one already
            </button>
          </>
        )}
      </Hint>
      <ProblemNotice problem={problem} check={check} />
      <p className="small muted mt-3.5">Cancel any time. Unopened months come back at once.</p>
    </Paper>
  );
}

function Done({ app, months }: { app: App; months: Month[] }) {
  const now = useNow();
  return (
    <Paper title={app.name} side={`${usd(months.length * app.price)} locked`}>
      {months.map((m) => (
        <Row key={m.start} name={monthName(m)} kind={m.kind} text={describe(m, now)} price={app.price} />
      ))}
      <p className="mt-5">The app gets {usd(app.price)} when you open it.</p>
      <div className="cta">
        <Link className="btn" href={`/open/${app.id}`}>
          Open {app.name.length > 20 ? "the app" : app.name}
        </Link>
        <Link className="btn second" href={`/subscriptions/${app.id}`}>
          See my statement
        </Link>
      </div>
    </Paper>
  );
}
