// Puts the live contract and its code in Stellar Registry, under the names in lib/network.ts.
// The key in REGISTRY_SECRET owns the names: it can publish a newer version later. It has no power over the contract.
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { Address, Keypair, nativeToScVal, Operation, xdr } from "@stellar/stellar-sdk";
import { FAIRPAY, REGISTRY } from "../lib/network.ts";
import { send, server } from "./send.ts";

if (existsSync(".env")) process.loadEnvFile();
let secret = process.env.REGISTRY_SECRET;
if (!secret) {
  secret = Keypair.random().secret();
  appendFileSync(".env", `\n# Owns our name in Stellar Registry (test network)\nREGISTRY_SECRET=${secret}\n`);
}
const owner = Keypair.fromSecret(secret);
await server.getAccount(owner.publicKey()).catch(() => server.requestAirdrop(owner.publicKey()));

const hash = createHash("sha256")
  .update(await server.getContractWasmByContractId(FAIRPAY))
  .digest();
const name = nativeToScVal(REGISTRY.name.split("/")[1], { type: "string" });
const me = new Address(owner.publicKey()).toScVal();
const call = (fn: string, args: xdr.ScVal[]) =>
  Operation.invokeContractFunction({ contract: REGISTRY.contract, function: fn, args });

const code = await send(
  "registry code",
  owner,
  call("publish_hash", [name, me, xdr.ScVal.scvBytes(hash), nativeToScVal(REGISTRY.version, { type: "string" })]),
);
const named = await send("registry name", owner, call("register_contract", [name, new Address(FAIRPAY).toScVal(), me]));

const file = new URL("../lib/testnet.json", import.meta.url);
const saved = JSON.parse(readFileSync(file, "utf8"));
Object.assign(saved.txs, { "registry code": code.hash, "registry name": named.hash });
writeFileSync(file, JSON.stringify(saved, null, 2) + "\n");
