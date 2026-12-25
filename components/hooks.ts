import { useCallback, useEffect, useReducer, useState, useSyncExternalStore } from "react";
import { chainNow } from "@/lib/chain";
import { explain, type Problem } from "@/lib/problem";

/** The last answers, so a page that was open before shows at once and then updates. */
const seen = new Map<unknown, Map<string, unknown>>();
function keep(read: unknown, key: string, data: unknown) {
  if (!seen.has(read)) seen.set(read, new Map());
  seen.get(read)!.set(key, data);
}

/** Reads something from Stellar. Keeps showing the last answer while it reads again. */
export function useRead<A extends (string | number)[], T>(read: (...args: A) => Promise<T>, ...args: A) {
  const key = JSON.stringify(args);
  const [round, reload] = useReducer((n: number) => n + 1, 0);
  const [answer, setAnswer] = useState<{ key: string; data?: T; failed?: boolean }>();
  useEffect(() => {
    let live = true;
    read(...(JSON.parse(key) as A)).then(
      (data) => {
        keep(read, key, data);
        if (live) setAnswer({ key, data });
      },
      (e) => {
        console.warn(e);
        if (live) setAnswer((old) => ({ key, data: old?.key === key ? old.data : undefined, failed: true }));
      },
    );
    return () => {
      live = false;
    };
  }, [read, key, round]);
  /**
   * After a payment, shows what `waitFor` saw. Another Stellar server may still give the old answer.
   * It keeps the newest key, because the account can be made while the button is working.
   */
  const set = useCallback(
    (data: T) =>
      setAnswer((old) => {
        keep(read, old?.key ?? key, data);
        return { key: old?.key ?? key, data };
      }),
    [read, key],
  );
  const before = seen.get(read);
  const current: typeof answer =
    answer?.key === key ? answer : before?.has(key) ? { key, data: before.get(key) as T } : undefined;
  return { data: current?.data, failed: !!current?.failed && current.data === undefined, done: !!current, reload, set };
}

/** One button press: what it is doing now, and what went wrong. */
export function useAction() {
  const [busy, setBusy] = useState<string>();
  const [problem, setProblem] = useState<Problem>();
  const run = useCallback(async (label: string, work: (say: (label: string) => void) => Promise<unknown>) => {
    setBusy(label);
    setProblem(undefined);
    try {
      await work(setBusy);
    } catch (e) {
      setProblem(explain(e));
    }
    setBusy(undefined);
  }, []);
  return { busy, problem, run, clear: () => setProblem(undefined) };
}

const everySecond = (tick: () => void) => {
  const timer = setInterval(tick, 1000);
  return () => clearInterval(timer);
};
/** The network's time in seconds, ticking. */
export const useNow = () => useSyncExternalStore(everySecond, chainNow, () => 0);
