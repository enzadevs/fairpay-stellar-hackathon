// Proves that the contract holding the money is the code in this repository. Changes nothing.
// 1. builds contracts/fairpay, 2. asks Stellar what code is live, 3. asks Stellar Registry what our name points to.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { contract, Networks, rpc } from "@stellar/stellar-sdk";
import { FAIRPAY, REGISTRY, RPC_URL } from "../lib/network.ts";

const contracts = new URL("../contracts/", import.meta.url);
const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

function build(): string {
  const done = spawnSync("stellar", ["contract", "build", "--locked", "--package", "fairpay"], {
    cwd: contracts,
    encoding: "utf8",
  });
  if (done.error) return "not built: install Rust and Stellar CLI 30.1.0 first, see README.md";
  if (done.status !== 0) return `not built: ${done.stderr.trim().split("\n").at(-1)}`;
  return sha256(readFileSync(new URL("target/wasm32v1-none/release/fairpay.wasm", contracts)));
}

type Names = contract.Client & {
  fetch_contract_id: (a: { contract_name: string }) => Promise<contract.AssembledTransaction<contract.Result<string>>>;
  fetch_hash: (a: {
    wasm_name: string;
    version: string;
  }) => Promise<contract.AssembledTransaction<contract.Result<Uint8Array>>>;
};
const registry = (await contract.Client.from({
  contractId: REGISTRY.contract,
  rpcUrl: RPC_URL,
  networkPassphrase: Networks.TESTNET,
})) as Names;
const name = REGISTRY.name.split("/")[1];

const [live, named, listed] = await Promise.all([
  new rpc.Server(RPC_URL).getContractWasmByContractId(FAIRPAY).then(sha256),
  registry.fetch_contract_id({ contract_name: name }).then((r) => r.result.unwrap()),
  registry
    .fetch_hash({ wasm_name: name, version: REGISTRY.version })
    .then((r) => Buffer.from(r.result.unwrap()).toString("hex")),
]);
console.log("Building the contract from this repository. The first time takes a minute or two.");
const built = build();

const same = built === live && live === listed && named === FAIRPAY;
console.log(`
Contract in this app      ${FAIRPAY}
Contract in the registry  ${named}

Code in this repository   ${built}
Code that runs on Stellar ${live}
Code in the registry      ${listed}

${same ? "All the same. The code you read here is the code that holds the money." : "NOT PROVEN: the lines above differ."}`);
process.exit(same ? 0 : 1);
