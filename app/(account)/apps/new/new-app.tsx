"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { type Me, useAccount } from "@/components/account";
import { useAction } from "@/components/hooks";
import { ProblemNotice } from "@/components/parts";
import { Shell } from "@/components/shell";
import { fairpay, getApps, waitFor } from "@/lib/chain";
import { usd, webAddress } from "@/lib/format";

const MONTH = 30 * 86_400;
const TEST_MONTH = 30;
const bytes = (text: string) => new TextEncoder().encode(text).length;

export const NewApp = () => <Shell>{(me) => <Form me={me} />}</Shell>;

function Form({ me }: { me: Me }) {
  const { act, refresh } = useAccount();
  const { busy, problem, run, clear } = useAction();
  const router = useRouter();
  const [form, setForm] = useState({ name: "", price: "10", url: "" });
  const [period, setPeriod] = useState(MONTH);
  const [checked, setChecked] = useState(false);
  const name = form.name.trim();
  const url = form.url.trim();
  // Two decimals at most, so the number of cents is exact.
  const price = /^\d{1,3}(\.\d{1,2})?$/.test(form.price.trim()) ? Number(form.price) : 0;
  // The contract checks the same limits again.
  const wrong = {
    name: name && bytes(name) <= 60 ? "" : "Use 1 to 60 letters.",
    price: price >= 1 && price <= 500 ? "" : "Use $1 to $500.",
    url: webAddress(url) && bytes(url) <= 200 ? "" : "Must start with https://",
  };
  const field = (key: keyof typeof form) => ({
    value: form[key],
    "aria-invalid": checked && !!wrong[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value }),
  });
  const error = (key: keyof typeof form) => checked && wrong[key] && <span className="err">{wrong[key]}</span>;
  const style = (key: keyof typeof form) => (checked && wrong[key] ? "field bad" : "field");

  const newest = async () => (await fairpay.owned({ owner: me.address })).result;
  const create = (e: React.FormEvent) => {
    e.preventDefault();
    setChecked(true);
    if (wrong.name || wrong.price || wrong.url) return;
    void run("Creating on Stellar", async () => {
      await act((owner) =>
        fairpay.create_plan({
          owner,
          name,
          url,
          price: BigInt(Math.round(price * 100)) * 100_000n,
          period: BigInt(period),
        }),
      );
      const ids = await waitFor(newest, (list) => list.length > me.owned.length);
      await refresh();
      router.push(`/apps/${ids.at(-1)}/code`);
    });
  };
  const check = () => {
    clear();
    void run("Checking", async () => {
      const last = (await getApps((await newest()).slice(-1)))[0];
      await refresh();
      if (last?.name === name && last.url === url) router.push(`/apps/${last.id}/code`);
    });
  };

  return (
    <>
      <h1>Add your app</h1>
      <div className="mt-7 grid grid-cols-[repeat(auto-fit,minmax(min(100%,340px),1fr))] items-start gap-8">
        <form className="paper" onSubmit={create} noValidate>
          <label className={`${style("name")} mt-0`}>
            App name
            <input maxLength={60} {...field("name")} />
            {error("name")}
          </label>
          <label className={style("price")}>
            Dollars per month
            <input inputMode="decimal" {...field("price")} />
            {error("price")}
          </label>
          <label className={style("url")}>
            Your app&apos;s address
            <input inputMode="url" placeholder="https://" {...field("url")} />
            {error("url")}
          </label>
          <div className="field">
            Length of a month
            <div className="choices grid-cols-2" role="group" aria-label="Length of a month">
              {[MONTH, TEST_MONTH].map((p) => (
                <button key={p} type="button" aria-pressed={p === period} onClick={() => setPeriod(p)}>
                  {p === MONTH ? "30 days" : "30 seconds, to test"}
                </button>
              ))}
            </div>
          </div>
          <button className="btn full mt-[26px]" disabled={!!busy || problem?.unsure}>
            {busy ?? "Create with my fingerprint"}
          </button>
          <ProblemNotice problem={problem} check={check} />
        </form>
        <div>
          <h3>What subscribers see</h3>
          <section className="paper mt-6">
            <h2 className="break-words">Subscribe to {name || "your app"}</h2>
            <p className="mt-3">{usd(price)} for each month you open it. The rest comes back.</p>
          </section>
          <p className="small muted mt-3.5">Name and price can&apos;t change later.</p>
        </div>
      </div>
    </>
  );
}
