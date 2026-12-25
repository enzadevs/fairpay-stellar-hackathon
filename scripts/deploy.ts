// Puts a fresh copy of FairPay on the Stellar test network and saves its addresses in lib/testnet.json.
// Build the contracts first: cd contracts && stellar contract build --locked
import { readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { Address, Asset, Keypair, nativeToScVal, Operation, type xdr } from "@stellar/stellar-sdk";
import { send, server } from "./send.ts";

const txs: Record<string, string> = {};
const wasm = (name: string) =>
  readFileSync(new URL(`../contracts/target/wasm32v1-none/release/${name}.wasm`, import.meta.url));

async function run(label: string, signer: Keypair, op: xdr.Operation) {
  const { hash, value } = await send(label, signer, op);
  txs[label] = hash;
  return value;
}

// Both keys are used once and thrown away.
const [deployer, issuer] = [Keypair.random(), Keypair.random()];
await Promise.all([deployer, issuer].map((k) => server.requestAirdrop(k.publicKey())));

const asset = new Asset("TESTUSD", issuer.publicKey());
const token: string = await run("token", deployer, Operation.createStellarAssetContract({ asset }));
const create = async (name: string): Promise<string> => {
  const wasmHash = await run(`${name} code`, deployer, Operation.uploadContractWasm({ wasm: wasm(name) }));
  return run(
    name,
    deployer,
    Operation.createCustomContract({
      address: new Address(deployer.publicKey()),
      wasmHash,
      salt: randomBytes(32),
      constructorArgs: [new Address(token).toScVal()],
    }),
  );
};
const faucet = await create("faucet");
const fairpay = await create("fairpay");
await run(
  "faucet is token admin",
  issuer,
  Operation.invokeContractFunction({
    contract: token,
    function: "set_admin",
    args: [nativeToScVal(faucet, { type: "address" })],
  }),
);
// The demo app of the "Try it" page: $10 a month, and a month lasts 30 seconds.
await run("demo app can hold dollars", deployer, Operation.changeTrust({ asset }));
const text = (v: string) => nativeToScVal(v, { type: "string" });
const demo: number = await run(
  "demo app",
  deployer,
  Operation.invokeContractFunction({
    contract: fairpay,
    function: "create_plan",
    args: [
      new Address(deployer.publicKey()).toScVal(),
      text("Demo app"),
      text("https://stellar.org"),
      nativeToScVal(10_0000000n, { type: "i128" }),
      nativeToScVal(30n, { type: "u64" }),
    ],
  }),
);
// The issuer key could still print test dollars, so it is switched off for good.
await run("issuer locked", issuer, Operation.setOptions({ masterWeight: 0 }));

writeFileSync(
  new URL("../lib/testnet.json", import.meta.url),
  JSON.stringify({ fairpay, faucet, token, demo, issuer: issuer.publicKey(), txs }, null, 2) + "\n",
);
console.log({ fairpay, faucet, token, demo });
