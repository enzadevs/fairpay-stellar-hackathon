import deployed from "./testnet.json" with { type: "json" };

/** Everything here is public. FairPay only runs on the Stellar test network. */
export const RPC_URL = "https://soroban-testnet.stellar.org";
export const PASSPHRASE = "Test SDF Network ; September 2015";

export const FAIRPAY = deployed.fairpay;
export const FAUCET = deployed.faucet;
/** The test dollar. */
export const DOLLAR = { code: "TESTUSD", issuer: deployed.issuer };
/** The app of the "Try it" page. Its months last 30 seconds. */
export const DEMO = deployed.demo;

/** OpenZeppelin smart account 0.8.0 and its fingerprint checker, both already on the test network. */
export const ACCOUNT_WASM = "c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1";
export const FINGERPRINT_CHECKER = "CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F";

/** Stellar Registry, the public list of contract names. Anyone may add a name to its "unverified" part. */
export const REGISTRY = {
  contract: "CDBL7MNO7UI5OAAIC67UIWKQ4P3S6RVQSFCQXUHUW6TOFCXSYRPNHY4S",
  name: "unverified/fairpay",
  version: "1.0.0",
  page: "https://testnet.rgstry.xyz/contracts/unverified/fairpay",
};
/** Real payments that the front page links to. */
export const EXAMPLE = {
  locked: "6258d973ff274e5799fc3d594908540a6c4bd02f6e8bad3bbe4d7e76215bd5e5",
  paid: "1b49352365ab4c7fba9ce8693196fe4e50372654385723a65c92f476f31913c0",
  back: "c3fe2aa16091bf3166f2d3122f3b75e63e15df1ddac0c3ac03d7c73df1564e2a",
};

const EXPLORER = "https://stellar.expert/explorer/testnet";
export const receiptUrl = (hash: string) => `${EXPLORER}/tx/${hash}`;
export const accountUrl = (address: string) => `${EXPLORER}/contract/${address}`;
