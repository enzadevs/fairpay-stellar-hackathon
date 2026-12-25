import { Address, Asset, nativeToScVal, Operation, type xdr } from "@stellar/stellar-sdk";
import { expect, test, vi } from "vitest";
import { ACCOUNT_WASM, DOLLAR, FAIRPAY, FAUCET, PASSPHRASE } from "./network";
import { checkCall, lockedFor, RelayError, send } from "./relay";

const me = new Address(FAIRPAY);
const func = (op: xdr.Operation) => {
  if (op.body.type !== "invokeHostFunction") throw new Error("not a call");
  return op.body.invokeHostFunctionOp.hostFunction.toXdr("base64");
};
const call = (contract: string) =>
  func(Operation.invokeContractFunction({ contract, function: "x", args: [nativeToScVal(1)] }));
const create = (wasmHash: string) =>
  func(Operation.createCustomContract({ address: me, wasmHash: Buffer.from(wasmHash, "hex"), salt: Buffer.alloc(32) }));
const status = (body: unknown) => {
  try {
    checkCall(body);
    return 200;
  } catch (e) {
    return e instanceof RelayError ? e.status : 500;
  }
};

test("pays fees only for our contracts and new fingerprint accounts", () => {
  expect(status({ func: call(FAIRPAY), auth: [] })).toBe(200);
  expect(status({ func: call(FAUCET), auth: [] })).toBe(200);
  expect(status({ func: create(ACCOUNT_WASM), auth: [] })).toBe(200);
  expect(status({ func: call(new Asset(DOLLAR.code, DOLLAR.issuer).contractId(PASSPHRASE)), auth: [] })).toBe(403);
  expect(status({ func: create("ab".repeat(32)), auth: [] })).toBe(403);
  expect(status({ func: func(Operation.uploadContractWasm({ wasm: Buffer.from("x") })), auth: [] })).toBe(403);
});

test("knows which app money was locked for", () => {
  const args = [me.toScVal(), nativeToScVal(7, { type: "u32" }), nativeToScVal(3, { type: "u32" })];
  const named = (contract: string, name: string) =>
    func(Operation.invokeContractFunction({ contract, function: name, args }));
  expect(lockedFor(named(FAIRPAY, "subscribe"))).toBe(7);
  expect(lockedFor(named(FAIRPAY, "cancel"))).toBeUndefined();
  expect(lockedFor(named(FAUCET, "subscribe"))).toBeUndefined();
  expect(lockedFor(create(ACCOUNT_WASM))).toBeUndefined();
});

test("refuses broken requests", () => {
  const ok = call(FAIRPAY);
  for (const body of [
    null,
    "x",
    {},
    { func: ok },
    { func: 1, auth: [] },
    { func: "AAAA", auth: [] },
    { func: ok, auth: [1] },
    { func: ok, auth: ["x"] },
    { func: ok, auth: Array(5).fill("") },
  ])
    expect(status(body)).toBe(400);
});

test("tries again only when the call can't have gone through", async () => {
  process.env.CHANNELS_API_KEY = "test";
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  const lost = (code: string) => new TypeError("fetch failed", { cause: Object.assign(new Error(code), { code }) });
  const ok = () => Response.json({ success: true, data: { hash: "h" } });
  const go = (auth: string[], code: string) => {
    const fetch = vi.fn().mockRejectedValueOnce(lost(code)).mockImplementation(ok);
    vi.stubGlobal("fetch", fetch);
    return send({ func: "f", auth });
  };
  await expect(go(["signed"], "UND_ERR_CONNECT_TIMEOUT")).resolves.toEqual({ hash: "h" });
  await expect(go(["signed"], "ECONNRESET")).rejects.toThrow("did not answer");
  await expect(go([], "ECONNRESET")).resolves.toEqual({ hash: "h" });

  const failed = () =>
    Response.json({ success: false, error: "no. Debug in Stellar Lab x", data: { code: "ONCHAIN_FAILED" } });
  const fetch = vi.fn().mockImplementationOnce(failed).mockImplementation(ok);
  vi.stubGlobal("fetch", fetch);
  await expect(send({ func: "f", auth: ["signed"] })).resolves.toEqual({ hash: "h" });
  fetch.mockReset().mockImplementation(failed);
  await expect(send({ func: "f", auth: ["signed"] })).rejects.toThrow(/^no\.$/);
  expect(fetch).toHaveBeenCalledTimes(3);
  vi.unstubAllGlobals();
});
