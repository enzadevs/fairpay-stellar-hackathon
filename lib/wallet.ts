import { IndexedDBStorage, SmartAccountKit } from "smart-account-kit";
import type { contract } from "@stellar/stellar-sdk";
import { callOf } from "./chain";
import { latestLedger } from "./ledger";
import { ACCOUNT_WASM, FINGERPRINT_CHECKER, PASSPHRASE, RPC_URL } from "./network";

const storage = () => new IndexedDBStorage();
/** The account this browser used last. Anybody may read an account, so it can be shown before its key is checked. */
export const lastAddress = async () => (await storage().getSession())?.contractId;

/** The fingerprint account lives in the browser. Fees are paid through our /api/relay. */
export function makeKit() {
  const kit = new SmartAccountKit({
    rpcUrl: RPC_URL,
    networkPassphrase: PASSPHRASE,
    accountWasmHash: ACCOUNT_WASM,
    webauthnVerifierAddress: FINGERPRINT_CHECKER,
    relayerUrl: `${location.origin}/api/relay`,
    indexerUrl: `${location.origin}/api/accounts`,
    rpName: "FairPay",
    storage: storage(),
  });
  // The kit only reads the ledger number, and it asks twice for each payment.
  kit.rpc.getLatestLedger = (() => latestLedger(kit.rpc)) as unknown as typeof kit.rpc.getLatestLedger;
  return kit;
}

/** Sends a call that needs nobody's permission, such as returning the money of an ended month. */
export async function sendUnsigned(tx: contract.AssembledTransaction<unknown>): Promise<string> {
  const res = await fetch("/api/relay", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ func: callOf(tx), auth: [] }),
  });
  const answer: { data?: { hash: string }; error?: string } = await res.json();
  if (!answer.data) throw new Error(answer.error ?? "Stellar did not answer.");
  return answer.data.hash;
}
