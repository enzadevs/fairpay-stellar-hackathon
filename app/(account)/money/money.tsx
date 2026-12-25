"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { type Me, useAccount } from "@/components/account";
import { useAction, useRead } from "@/components/hooks";
import { AllReceipts, Notice, Paper, ProblemNotice, Skeleton } from "@/components/parts";
import { Shell } from "@/components/shell";
import { getSubscriptions } from "@/lib/chain";
import { usd } from "@/lib/format";
import { count } from "@/lib/months";

/** The faucet fills an account up to this. */
const FULL = 100;

export const Money = () => <Shell width="slim">{(me) => <Wallet me={me} />}</Shell>;

function Wallet({ me }: { me: Me }) {
  const { topUp, signOut } = useAccount();
  const { busy, problem, run } = useAction();
  const { data } = useRead(getSubscriptions, me.address);
  const [added, setAdded] = useState(0);
  const router = useRouter();
  const missing = FULL - me.balance;
  const add = () =>
    run("Adding test dollars", async () => {
      await topUp(me.address);
      setAdded(missing);
    });
  const leave = () =>
    run("Signing you out", async () => {
      await signOut();
      router.push("/");
    });
  return (
    <>
      <h1>My money</h1>
      <div className="mt-7">
        <Paper title="You can use now" side={usd(me.balance)}>
          {data ? (
            data.map(({ app, months }) => {
              const locked = count(months, "lock") * app.price;
              return (
                locked > 0 && (
                  <div key={app.id} className="row grid-cols-[1fr_auto]">
                    <b>Locked for {app.name}</b>
                    <span className="amount lock">{usd(locked)}</span>
                  </div>
                )
              );
            })
          ) : (
            <div className="row grid-cols-[1fr_auto]">
              <Skeleton w="180px" />
            </div>
          )}
          {added > 0 && <Notice title={`${usd(added)} was added.`} />}
          <button className="btn full mt-[22px]" disabled={!!busy || missing <= 0} onClick={add}>
            {busy ?? (missing > 0 ? `Add ${usd(missing)} in test dollars` : "Your test money is full")}
          </button>
          <ProblemNotice problem={problem} />
          <p className="small muted mt-3">Test dollars have no value.</p>
          <div className="mt-3 flex flex-wrap gap-x-6">
            <AllReceipts address={me.address} />
            <button className="textlink" disabled={!!busy} onClick={leave}>
              Sign out
            </button>
          </div>
        </Paper>
      </div>
    </>
  );
}
