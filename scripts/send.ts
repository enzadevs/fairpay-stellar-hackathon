import {
  BASE_FEE,
  type Keypair,
  Networks,
  rpc,
  scValToNative,
  TransactionBuilder,
  type xdr,
} from "@stellar/stellar-sdk";

export const server = new rpc.Server("https://soroban-testnet.stellar.org");

/** Sends one operation to the test network and waits until it is final. */
export async function send(label: string, signer: Keypair, op: xdr.Operation) {
  const account = await server.getAccount(signer.publicKey());
  let tx = new TransactionBuilder(account, { fee: String(Number(BASE_FEE) * 100), networkPassphrase: Networks.TESTNET })
    .addOperation(op)
    .setTimeout(60)
    .build();
  if (op.body.type === "invokeHostFunction") tx = await server.prepareTransaction(tx);
  tx.sign(signer);
  const sent = await server.sendTransaction(tx);
  if (sent.status === "ERROR") throw new Error(`${label}: ${JSON.stringify(sent.errorResult)}`);
  const done = await server.pollTransaction(sent.hash, { attempts: 30 });
  if (done.status !== "SUCCESS") throw new Error(`${label}: ${done.status} ${sent.hash}`);
  console.log(label, sent.hash);
  return { hash: sent.hash, value: done.returnValue ? scValToNative(done.returnValue) : undefined };
}
