"use client";
import { useState, useSyncExternalStore } from "react";

/** The address of this site, so that copied links and code work as they are. */
export const useSite = () =>
  useSyncExternalStore(
    () => () => {},
    () => location.origin,
    () => "",
  );

export function CopyButton({ text, second }: { text: string; second?: boolean }) {
  const [said, setSaid] = useState("Copy");
  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => setSaid("Copied"),
      () => setSaid("Select it and copy"),
    );
  return (
    <button className={`btn compact ${second ? "second" : ""}`} onClick={copy}>
      {said}
    </button>
  );
}

export function Snippet({ app, copy }: { app: number; copy?: boolean }) {
  return (
    <Code
      copy={copy}
      code={`import { openMonth } from "${useSite()}/fairpay.js";

openButton.onclick = async () => {
  const month = await openMonth(${app});
  if (month.open) startApp();
};`}
    />
  );
}

/** For an app maker whose own server must know that the visitor paid. */
export function ProofSnippet({ app }: { app: number }) {
  return (
    <Code
      copy
      code={`// On your page
const month = await openMonth(${app}, { proof: true });
// Send month.proof to your server

// On your server
const res = await fetch("${useSite()}/api/check", {
  method: "POST",
  body: JSON.stringify({ app: ${app}, proof }),
});
const { open, customer, until } = await res.json();`}
    />
  );
}

function Code({ code, copy }: { code: string; copy?: boolean }) {
  return (
    <>
      <pre>{code}</pre>
      {copy && (
        <div className="cta">
          <CopyButton text={code} second />
        </div>
      )}
    </>
  );
}
