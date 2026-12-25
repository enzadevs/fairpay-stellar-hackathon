"use client";
import { createContext, use, useCallback, useEffect, useMemo, useState } from "react";
import { type contract, rpc } from "@stellar/stellar-sdk";
import type { SmartAccountKit } from "smart-account-kit";
import { type App, fairpay, faucet, getBalance, getMonths, syncClock, waitFor } from "@/lib/chain";
import type { Month } from "@/lib/months";
import { Problem } from "@/lib/problem";
import { unsignedProof } from "@/lib/proof";
import { lastAddress, makeKit, sendUnsigned } from "@/lib/wallet";

/** `owned` and `joined` are app numbers. They decide what the menu shows. */
export type Me = { address: string; balance: number; owned: number[]; joined: number[] };

type Account = {
  /** undefined while we look, null when nobody is signed in. */
  me: Me | null | undefined;
  failed: boolean;
  restore: () => Promise<void>;
  signIn: () => Promise<Me>;
  /** Makes an account. With `money`, test dollars are sent at the same time. */
  create: (money?: boolean) => Promise<Me>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  /** Asks for the fingerprint, sends the call and returns the receipt number. */
  act: (build: (address: string) => Promise<contract.AssembledTransaction<unknown>>) => Promise<string>;
  /** Signs a proof for an app's server that this person paid for the month. It pays nothing. */
  prove: (app: number, month: number) => Promise<string>;
  /** Fills the account up to $100 of test money. */
  topUp: (address: string) => Promise<void>;
  /** Locks months of an app and returns all its months and the receipt number. */
  lock: (app: App, months: number) => Promise<{ months: Month[]; receipt: string }>;
};
const Context = createContext<Account | null>(null);
export function useAccount(): Account {
  const account = use(Context);
  if (!account) throw new Error("useAccount needs AccountProvider.");
  return account;
}

let kit: SmartAccountKit | undefined;
const getKit = () => (kit ??= makeKit());
/** Signing waits for this. */
let connecting: Promise<unknown> = Promise.resolve();

async function readMe(address: string): Promise<Me> {
  const [balance, owned, joined] = await Promise.all([
    getBalance(address),
    fairpay.owned({ owner: address }),
    fairpay.joined({ customer: address }),
  ]);
  return { address, balance, owned: owned.result, joined: joined.result };
}

export function AccountProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>();
  const [failed, setFailed] = useState(false);

  const restore = useCallback(async () => {
    try {
      const connected = getKit().connectWallet();
      connecting = connected.catch(() => {});
      const last = await lastAddress();
      const [before] = await Promise.all([last && readMe(last), syncClock()]);
      if (before) setMe(before);
      const found = await connected;
      if (!found) setMe(null);
      else if (found.contractId !== last) setMe(await readMe(found.contractId));
      setFailed(false);
      // Ended months of everybody go back when someone uses the site, also on a host without a running server.
      if (found) void fetch("/api/returns", { method: "POST" }).catch(() => {});
    } catch (e) {
      console.warn(e);
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the state is set after the network answers
    void restore();
  }, [restore]);

  const account = useMemo<Account>(() => {
    const enter = async (address: string) => {
      const next = await readMe(address);
      setMe(next);
      setFailed(false);
      return next;
    };
    const address = () => {
      const id = getKit().contractId;
      if (!id) throw new Problem("You are signed out.", "Sign in and try again.");
      return id;
    };
    const act: Account["act"] = async (build) => {
      await connecting;
      const tx = await build(address());
      if (tx.simulation && rpc.Api.isSimulationError(tx.simulation)) throw new Error(tx.simulation.error);
      const sent = await getKit().signAndSubmit(tx);
      if (!sent.success) throw sent.error ?? new Error("Stellar did not answer.");
      return sent.hash;
    };
    const refresh = async () => {
      const id = address();
      setMe(await readMe(id));
      // Some Stellar servers are a few seconds behind, so look once more.
      setTimeout(() => {
        if (getKit().contractId === id) readMe(id).then(setMe, () => {});
      }, 6000);
    };
    return {
      me,
      failed,
      restore,
      act,
      refresh,
      prove: async (app, month) => {
        await connecting;
        const { sequence } = await getKit().rpc.getLatestLedger().catch(() => {
          throw new Problem("Stellar did not answer.", "Nothing was paid. Try again.");
        });
        // about 5 minutes
        const rules = { expiration: sequence + 60, contextRuleIds: [0] };
        return getKit().signAuthEntry(unsignedProof(address(), app, month), rules);
      },
      signIn: async () => {
        const found = await getKit().connectWallet({ prompt: true });
        if (!found) throw new Problem("We found no account.", "Make a new account to continue.");
        return enter(found.contractId);
      },
      create: async (money) => {
        let claim: Promise<unknown> | undefined;
        const stop = getKit().events.on("credentialCreated", ({ credential }) => {
          // The address is known before the account exists. If this fails, the page adds the money later.
          if (money) claim = faucet.claim({ to: credential.contractId }).then(sendUnsigned).catch(console.warn);
        });
        const name = `FairPay, ${new Date().toLocaleDateString("en-GB")}`;
        const made = await getKit().createWallet("FairPay", name, { autoSubmit: true }).finally(stop);
        await claim;
        if (made.submitResult && !made.submitResult.success)
          throw made.submitResult.error ?? new Error("Stellar did not answer.");
        return enter(made.contractId);
      },
      signOut: async () => {
        // The check from the page load may still be running, and it would sign the visitor in again.
        await connecting;
        await getKit().disconnect();
        setMe(null);
      },
      topUp: async (to) => {
        const before = await getBalance(to);
        await sendUnsigned(await faucet.claim({ to }));
        await waitFor(
          () => getBalance(to),
          (now) => now > before,
        );
        await refresh();
      },
      lock: async (app, months) => {
        await connecting;
        const customer = address();
        const before = (await getMonths(customer, app)).length;
        const receipt = await act(() => fairpay.subscribe({ customer, plan: app.id, months }));
        const list = await waitFor(
          () => getMonths(customer, app),
          (list) => list.length > before,
        );
        await syncClock();
        void refresh();
        return { months: list, receipt };
      },
    };
  }, [me, failed, restore]);
  return <Context value={account}>{children}</Context>;
}
