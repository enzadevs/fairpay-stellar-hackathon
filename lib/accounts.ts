import { Address, hash, Keypair, rpc, StrKey, xdr } from "@stellar/stellar-sdk";
import { latestLedger } from "./ledger";
import { ACCOUNT_WASM, PASSPHRASE, RPC_URL } from "./network";

const MERCURY = "https://testnet.mercurydata.app/rest/smart-account-indexer/api/lookup";
/** Smart Account Kit's public deployer. It only fixes the address and cannot touch any account. */
const DEPLOYER = Keypair.fromRawEd25519Seed(
  hash(new TextEncoder().encode("openzeppelin-smart-account-kit")),
).publicKey();
const HASH = /^[0-9a-f]{64}$/;
const server = new rpc.Server(RPC_URL);

type Birth = { hash: string; ledger: number };

/** A fingerprint key always gives the same account address. */
export function accountAddress(credentialId: Uint8Array): string {
  const contractIdPreimage = xdr.ContractIdPreimage.contractIdPreimageFromAddress(
    new xdr.ContractIdPreimageFromAddress({ address: new Address(DEPLOYER).toScAddress(), salt: hash(credentialId) }),
  );
  const id = xdr.HashIdPreimage.envelopeTypeContractId(
    new xdr.HashIdPreimageContractId({ networkId: hash(new TextEncoder().encode(PASSPHRASE)), contractIdPreimage }),
  );
  return StrKey.encodeContract(hash(id.toXdr()));
}

/** New accounts: the account's own first event, which Stellar servers keep for a while. */
async function fromEvents(address: string, latest: number): Promise<Birth | undefined> {
  const { events } = await server.getEvents({
    startLedger: Math.max(1, latest - 9_000),
    filters: [{ type: "contract", contractIds: [address] }],
    limit: 1,
  });
  return events[0] && { hash: events[0].txHash, ledger: events[0].ledger };
}

/** Older accounts: a public index, which can be some minutes behind. */
async function fromIndex(address: string, hex: string): Promise<Birth | undefined> {
  const res = await fetch(`${MERCURY}/${hex}`, { signal: AbortSignal.timeout(8_000) });
  const { contracts } = (await res.json()) as {
    contracts?: { contract_id?: string; creation_transaction_hash?: string; creation_ledger?: number | string }[];
  };
  const c = contracts?.find((x) => x.contract_id === address);
  const ledger = Number(c?.creation_ledger);
  return c && HASH.test(c.creation_transaction_hash ?? "") && ledger > 0
    ? { hash: c.creation_transaction_hash!, ledger }
    : undefined;
}

/**
 * Finds the account of a fingerprint key, in the format Smart Account Kit asks for.
 * These are only hints: the kit checks the creation transaction and the owner's key itself.
 */
export async function findAccount(hex: string) {
  const address = accountAddress(Buffer.from(hex, "hex"));
  const latest = (await latestLedger(server)).sequence;
  const found = await Promise.allSettled([fromEvents(address, latest), fromIndex(address, hex)]);
  const birth = found.map((f) => (f.status === "fulfilled" ? f.value : undefined)).find(Boolean);
  if (!birth && found.some((f) => f.status === "rejected")) throw new Error("Could not look for the account.");
  const contracts = birth
    ? [
        {
          contract_id: address,
          birth_wasm_hash: ACCOUNT_WASM,
          current_wasm_hash: ACCOUNT_WASM,
          creation_transaction_hash: birth.hash,
          creation_ledger: birth.ledger,
          derived_address: true,
          collision: false,
          incomplete: false,
          context_rule_count: 1,
          external_signer_count: 1,
          delegated_signer_count: 0,
          native_signer_count: 0,
          first_seen_ledger: birth.ledger,
          last_seen_ledger: birth.ledger,
          context_rule_ids: [0],
        },
      ]
    : [];
  // The kit rejects an answer older than its own ledger, and a ledger may close while it asks.
  const now = (await latestLedger(server)).sequence;
  return {
    schema: 2,
    complete: true,
    indexed_through_ledger: Math.max(latest, now),
    credentialId: hex,
    contracts,
    count: contracts.length,
  };
}
