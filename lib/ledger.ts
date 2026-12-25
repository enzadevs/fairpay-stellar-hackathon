import type { rpc } from "@stellar/stellar-sdk";

const NO_SUCH_PAYMENT = "0".repeat(64);

/**
 * The newest ledger and when it closed. Stellar's own question for this sends the whole ledger, half a megabyte.
 * Asking about a payment that doesn't exist tells the same in 300 bytes.
 */
export async function latestLedger(server: rpc.Server): Promise<{ sequence: number; closeTime: number }> {
  const answer = await server._getTransaction(NO_SUCH_PAYMENT);
  return { sequence: answer.latestLedger, closeTime: Number(answer.latestLedgerCloseTime) };
}
