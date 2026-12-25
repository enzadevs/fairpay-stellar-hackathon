import { callOf, chainNow, fairpay, getApp, getSubscribers, syncClock } from "./chain";
import { lateMonths } from "./months";
import { send } from "./relay";

/** The page of the subscriber gets this long to do it first, so it can show the receipt at once. */
const WAIT = 20;
/** How long `watch` stays, in seconds. It has to end before the `maxDuration` of app/api/relay. */
const WATCH = 240;

/** Sends back the money of every month that ended unopened. The contract decides who gets it, not we. */
export async function returnEnded(): Promise<void> {
  await syncClock();
  const total = (await fairpay.plans()).result;
  // shortcut: reads every subscription each time, keep a list of end dates when there are thousands
  for (let id = 1; id <= total; id++) {
    // One app that can't be read must not hold up the money of the others.
    await returnEndedOf(id).catch((e) => console.error("Could not check app", id, e));
  }
}

/**
 * Vercel has no server that stays on, and a job that comes by now and then is late for a month of 30 seconds.
 * So after someone locks money for an app with short months, this looks at that app every 30 seconds for a while.
 */
export async function watch(id: number): Promise<void> {
  await syncClock();
  const app = await getApp(id);
  if (!app || app.period > WATCH) return;
  for (let waited = 0; waited < WATCH; waited += 30) {
    await new Promise((r) => setTimeout(r, 30_000));
    await returnEndedOf(id).catch((e) => console.error("Could not check app", id, e));
  }
}

async function returnEndedOf(id: number): Promise<void> {
  const app = await getApp(id);
  if (!app) return;
  for (const { address, months } of await getSubscribers(app)) {
    if (!lateMonths(months, chainNow() - WAIT).length) continue;
    try {
      await send({ func: callOf(await fairpay.give_back({ customer: address, plan: id })), auth: [] });
    } catch (e) {
      console.error("Could not return the money of", address, "for app", id, e);
    }
  }
}
