import { rpc } from "@stellar/stellar-sdk";
import { afterEach, expect, test, vi } from "vitest";
import { accountAddress, findAccount } from "./accounts";

const HEX = "e164a25e0c11a411c9ccb81ca5624f00635cca1cd9bb2619e93e65c680113389";
const tx = "ab".repeat(32);
afterEach(() => vi.restoreAllMocks());

function world(events: { txHash: string; ledger: number }[], index: unknown) {
  vi.spyOn(rpc.Server.prototype, "_getTransaction").mockResolvedValue({ latestLedger: 50_000 } as never);
  vi.spyOn(rpc.Server.prototype, "getEvents").mockResolvedValue({ events } as never);
  vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
    index === null ? Promise.reject(new Error("down")) : Response.json(index),
  );
}

// Seen on the test network: this key really made this account.
test("a fingerprint key gives the same address the network gave", () => {
  expect(accountAddress(Buffer.from(HEX, "hex"))).toBe("CBDWXOHVJOGJD24KPWYVYQE7AGPZ7W64KKXM2Z6HGIEU6XMTMMXE27NX");
});

test("finds new accounts by event, even when the public index is down", async () => {
  world([{ txHash: tx, ledger: 49_000 }], null);
  expect((await findAccount(HEX)).contracts[0]).toMatchObject({
    creation_transaction_hash: tx,
    creation_ledger: 49_000,
  });
});

test("finds older accounts in the public index and ignores other people's", async () => {
  const c = {
    contract_id: accountAddress(Buffer.from(HEX, "hex")),
    creation_transaction_hash: tx,
    creation_ledger: "120",
  };
  world([], { contracts: [{ ...c, contract_id: "other" }, c] });
  expect((await findAccount(HEX)).contracts[0]).toMatchObject({ creation_transaction_hash: tx, creation_ledger: 120 });
  world([], { contracts: [{ ...c, contract_id: "other" }] });
  expect((await findAccount(HEX)).count).toBe(0);
});

test("says it failed instead of saying there is no account", async () => {
  world([], null);
  await expect(findAccount(HEX)).rejects.toThrow();
});
