import { Address, scValToNative, xdr } from "@stellar/stellar-sdk";
import { ACCOUNT_WASM, FAIRPAY, FAUCET } from "./network";

const CHANNELS = "https://channels.openzeppelin.com/testnet";
export const MAX_BODY = 32_000;

export class RelayError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** We only pay network fees for our own two contracts and for new fingerprint accounts. */
export function checkCall(body: unknown): { func: string; auth: string[] } {
  const { func, auth } = (body ?? {}) as { func?: unknown; auth?: unknown };
  if (typeof func !== "string" || !Array.isArray(auth) || auth.length > 4 || !auth.every((a) => typeof a === "string"))
    throw new RelayError("Send func and auth.", 400);
  let call: xdr.HostFunction;
  try {
    call = xdr.HostFunction.fromXdr(func, "base64");
    for (const a of auth) xdr.SorobanAuthorizationEntry.fromXdr(a, "base64");
  } catch {
    throw new RelayError("This is not a Stellar call.", 400);
  }
  if (call.type === "hostFunctionTypeInvokeContract") {
    const to = call.invokeContract.contractAddress;
    if (to.type === "scAddressTypeContract" && [FAIRPAY, FAUCET].includes(Address.fromScAddress(to).toString()))
      return { func, auth };
  }
  if (call.type === "hostFunctionTypeCreateContractV2") {
    const code = call.createContractV2.executable;
    if (code.type === "contractExecutableWasm" && Buffer.from(code.wasmHash.toBytes()).toString("hex") === ACCOUNT_WASM)
      return { func, auth };
  }
  throw new RelayError("We don't pay the fee for this call.", 403);
}

/** The number of the app that a call locks money for, if that is what the call does. */
export function lockedFor(func: string): number | undefined {
  const call = xdr.HostFunction.fromXdr(func, "base64");
  if (call.type !== "hostFunctionTypeInvokeContract") return;
  const { contractAddress, functionName, args } = call.invokeContract;
  if (Address.fromScAddress(contractAddress).toString() !== FAIRPAY || functionName.toString() !== "subscribe") return;
  return scValToNative(args[1]) as number;
}

// A test network key is free and needs no sign-up, so the app makes its own when none is set.
let key: Promise<string> | undefined;
const apiKey = () =>
  (key ??= process.env.CHANNELS_API_KEY
    ? Promise.resolve(process.env.CHANNELS_API_KEY)
    : fetch(`${CHANNELS}/gen`, { signal: AbortSignal.timeout(15_000) })
        .then((r) => r.json())
        .then((r: { apiKey?: string }) => {
          if (!r.apiKey) throw new Error("no key");
          return r.apiKey;
        })
        .catch((e) => {
          key = undefined;
          throw e;
        }));

type Answer = { success?: boolean; error?: string; data?: { hash?: string; code?: string } };
async function post(call: { func: string; auth: string[] }): Promise<Answer> {
  const res = await fetch(`${CHANNELS}/`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${await apiKey()}` },
    body: JSON.stringify({ params: call }),
    signal: AbortSignal.timeout(60_000),
  });
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${res.status} ${text.slice(0, 300)}`);
  }
}

const neverSent = (e: unknown) =>
  e instanceof Error &&
  ["UND_ERR_CONNECT_TIMEOUT", "ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN"].includes(
    (e.cause as { code?: string } | undefined)?.code ?? "",
  );

async function ask(call: { func: string; auth: string[] }): Promise<Answer> {
  try {
    return await post(call).catch((e) => {
      console.warn("The fee service did not answer.", e);
      // A signed call that was sent may have gone through, and a second one would look like a refusal.
      if (call.auth.length && !neverSent(e)) throw e;
      return post(call);
    });
  } catch {
    throw new RelayError("Stellar did not answer.", 502);
  }
}

/** Sends the call through OpenZeppelin Channels, which pays the network fee. */
export async function send(call: { func: string; auth: string[] }): Promise<{ hash: string }> {
  let answer = await ask(call);
  // Two people paying at the same moment can get in each other's way. A failed payment changes nothing and its
  // signature is still good, so the service prepares it again. If the contract refuses, we now learn why.
  for (let i = 0; i < 2 && answer.data?.code === "ONCHAIN_FAILED"; i++) answer = await ask(call);
  if (!answer.success || !answer.data?.hash) {
    // The service adds a long link for developers. It isn't part of the reason.
    const error = (answer.error ?? "Stellar refused the payment.").split(" Debug in Stellar Lab")[0];
    console.error("relay refused", answer.data?.code, error.slice(0, 1500));
    throw new RelayError(error, 502);
  }
  return { hash: answer.data.hash };
}
