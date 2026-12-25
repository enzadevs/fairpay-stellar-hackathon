import { Asset, contract, rpc } from "@stellar/stellar-sdk";
import { Client as FairPay } from "./contracts/fairpay";
import { Client as Faucet } from "./contracts/faucet";
import { latestLedger } from "./ledger";
import { DOLLAR, FAIRPAY, FAUCET, PASSPHRASE, RPC_URL } from "./network";
import { toDollars } from "./format";
import { type Month, toMonth } from "./months";

const options = { rpcUrl: RPC_URL, networkPassphrase: PASSPHRASE };
export const fairpay = new FairPay({ ...options, contractId: FAIRPAY });
export const faucet = new Faucet({ ...options, contractId: FAUCET });
const server = new rpc.Server(RPC_URL);
const dollar = new Asset(DOLLAR.code, DOLLAR.issuer);

export type App = {
  id: number;
  owner: string;
  name: string;
  url: string;
  price: number;
  /** Seconds in one month. */
  period: number;
  subscribers: number;
};
export type Subscription = { app: App; months: Month[] };
export type Subscriber = { address: string; months: Month[] };

export async function getApp(id: number): Promise<App | undefined> {
  const p = (await fairpay.plan({ plan: id })).result;
  return p ? { ...p, id, price: toDollars(p.price), period: Number(p.period) } : undefined;
}

export const getApps = async (ids: readonly number[]) =>
  (await Promise.all(ids.map(getApp))).filter((a) => a !== undefined);

const readMonths = async (customer: string, plan: number) => (await fairpay.months({ customer, plan })).result;

export async function getMonths(customer: string, app: App): Promise<Month[]> {
  return (await readMonths(customer, app.id)).map((m) => toMonth(m, BigInt(app.period)));
}

/** An app and this person's months in it, which may be none. */
export async function getSubscription(id: number, customer: string): Promise<Subscription | undefined> {
  const [app, months] = await Promise.all([getApp(id), customer ? readMonths(customer, id) : []]);
  return app && { app, months: months.map((m) => toMonth(m, BigInt(app.period))) };
}

export async function getSubscriptions(customer: string): Promise<Subscription[]> {
  const { result } = await fairpay.joined({ customer });
  return (await Promise.all(result.map((id) => getSubscription(id, customer)))).filter((s) => s !== undefined);
}

const PAGE = 50; // the contract's own page size

export async function getSubscribers(app: App): Promise<Subscriber[]> {
  const pages = Array.from({ length: Math.ceil(app.subscribers / PAGE) }, (_, i) =>
    fairpay.subscribers({ plan: app.id, from: i * PAGE }),
  );
  return (await Promise.all(pages)).flatMap((page) =>
    page.result.map(([address, months]) => ({ address, months: months.map((m) => toMonth(m, BigInt(app.period))) })),
  );
}

export async function getBalance(address: string): Promise<number> {
  const { balanceEntry } = await server.getSACBalance(address, dollar, PASSPHRASE);
  return toDollars(BigInt(balanceEntry?.amount ?? 0));
}

// Months follow the network's clock. A computer's own clock can be a minute off.
let offset = 0;
export async function syncClock(): Promise<void> {
  const { closeTime } = await latestLedger(server);
  offset = closeTime - Date.now() / 1000;
}
export const chainNow = () => Math.floor(Date.now() / 1000 + offset);

/** The bare contract call, which is what our relay sends for us. */
export function callOf(tx: contract.AssembledTransaction<unknown>): string {
  const op = tx.built?.operations[0];
  if (op?.type !== "invokeHostFunction") throw new Error("Not a contract call.");
  return op.func.toXdr("base64");
}

/** The network needs a moment until a finished payment shows up in every reading. */
export async function waitFor<T>(read: () => Promise<T>, done: (value: T) => boolean): Promise<T> {
  for (let i = 0; i < 20; i++) {
    const value = await read();
    if (done(value)) return value;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("The payment is not visible yet.");
}
