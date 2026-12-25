import { Account, Address, BASE_FEE, Operation, rpc, scValToNative, StrKey, TransactionBuilder, xdr } from "@stellar/stellar-sdk";
import { getApp } from "./chain";
import { FAIRPAY, PASSPHRASE, RPC_URL } from "./network";

/** A proof works for at most this many ledgers, about 10 minutes. */
const FRESH = 120;
const server = new rpc.Server(RPC_URL);
/** Nothing is sent, so the sender can be an account that doesn't exist. */
const NOBODY = StrKey.encodeEd25519PublicKey(new Uint8Array(32));

/**
 * What the subscriber signs to prove who they are: "open this month", for a month that is already open.
 * It can't move money, because the contract never opens a month twice.
 */
export function unsignedProof(customer: string, app: number, month: number): string {
  const contractFn = new xdr.InvokeContractArgs({
    contractAddress: new Address(FAIRPAY).toScAddress(),
    functionName: "open",
    args: [new Address(customer).toScVal(), xdr.ScVal.scvU32(app), xdr.ScVal.scvU64(BigInt(month))],
  });
  return new xdr.SorobanAuthorizationEntry({
    credentials: xdr.SorobanCredentials.sorobanCredentialsAddressV2(
      new xdr.SorobanAddressCredentials({
        address: new Address(customer).toScAddress(),
        nonce: crypto.getRandomValues(new BigInt64Array(1))[0],
        signatureExpirationLedger: 0,
        signature: xdr.ScVal.scvVoid(),
      }),
    ),
    rootInvocation: new xdr.SorobanAuthorizedInvocation({
      function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(contractFn),
      subInvocations: [],
    }),
  }).toXdr("base64");
}

/** Reads a proof without trusting it. */
export function readProof(app: number, proof: string) {
  try {
    const entry = xdr.SorobanAuthorizationEntry.fromXdr(proof, "base64");
    const { credentials, rootInvocation } = entry;
    if (credentials.type !== "sorobanCredentialsAddressV2") return;
    if (rootInvocation.function.type !== "sorobanAuthorizedFunctionTypeContractFn") return;
    const call = rootInvocation.function.contractFn;
    const [customer, plan, month] = call.args.map((a): unknown => scValToNative(a));
    if (Address.fromScAddress(call.contractAddress).toString() !== FAIRPAY || call.functionName.toString() !== "open") return;
    if (typeof customer !== "string" || plan !== app || typeof month !== "bigint") return;
    return { entry, call, customer, month: Number(month), expires: credentials.addressV2.signatureExpirationLedger };
  } catch {
    return;
  }
}

/**
 * Asks the contract, without sending anything. It checks the signature first, then that this month is running,
 * and only then says "already opened". So that one answer means: this is the subscriber, and the app was paid.
 */
export async function checkProof(app: number, proof: string): Promise<{ customer: string; until: number } | undefined> {
  const read = readProof(app, proof);
  if (!read) return;
  const tx = new TransactionBuilder(new Account(NOBODY, "0"), { fee: BASE_FEE, networkPassphrase: PASSPHRASE })
    .addOperation(
      Operation.invokeHostFunction({ func: xdr.HostFunction.hostFunctionTypeInvokeContract(read.call), auth: [read.entry] }),
    )
    .setTimeout(60)
    .build();
  const answer = await server.simulateTransaction(tx, undefined, "enforce");
  if (!rpc.Api.isSimulationError(answer) || !answer.error.startsWith("HostError: Error(Contract, #8)")) return;
  if (read.expires > answer.latestLedger + FRESH) return;
  const plan = await getApp(app);
  return plan && { customer: read.customer, until: read.month + plan.period };
}
