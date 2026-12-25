import { expect, test } from "vitest";
import { StrKey } from "@stellar/stellar-sdk";
import { FAIRPAY, FAUCET } from "./network";
import { readProof, unsignedProof } from "./proof";

const CUSTOMER = FAUCET; // any contract address will do

test("reads who signed, for which app and month", () => {
  expect(readProof(7, unsignedProof(CUSTOMER, 7, 1_800_000_000))).toMatchObject({
    customer: CUSTOMER,
    month: 1_800_000_000,
    expires: 0,
  });
});

test("refuses a proof for another app, another contract, or nonsense", () => {
  const proof = unsignedProof(CUSTOMER, 7, 1_800_000_000);
  expect(readProof(8, proof)).toBeUndefined();
  // the same words for a contract that isn't ours
  const bytes = Buffer.from(proof, "base64");
  const at = bytes.indexOf(Buffer.from(StrKey.decodeContract(FAIRPAY)));
  bytes[at] ^= 1;
  expect(at).toBeGreaterThan(0);
  expect(readProof(7, bytes.toString("base64"))).toBeUndefined();
  for (const bad of ["", "nonsense", "AAAA", proof.slice(0, -8)]) expect(readProof(7, bad)).toBeUndefined();
});
