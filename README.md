# FairPay

**Pay only for the months you use.**

FairPay is a subscription for apps. When a person opens the app, the app gets paid for that month. When they don't, the money goes back to them by itself.

| | |
|---|---|
| **Try it live** | https://fairpay-stellar-hackathon.vercel.app/try |
| **Watch the video** | https://youtu.be/sjiUcVY72Qs |

It runs on the Stellar **test network**, so no real money is used. It was built during the hackathon: [the contract](https://stellar.expert/explorer/testnet/contract/CAJCVHEB2G4JJ2TVVC63AZYZGDPW34N5VEJC3HB26B5G4EYVQ3SLWOTE) was created on December 24, 2026.

## How to run

You need [Node.js](https://nodejs.org) 22.18 or newer and [pnpm](https://pnpm.io/installation). There is nothing to set up: no keys, no database, no `.env` file.

```
git clone https://github.com/enzadevs/fairpay-stellar-hackathon.git
cd fairpay-stellar-hackathon
pnpm install
pnpm run dev
```

Then open **http://localhost:3000/try** on a computer that has a fingerprint reader, face unlock or a device PIN.

### Try it as a subscriber

1. Press **Start with my fingerprint**. You get an account and free test dollars.
2. $30 is locked for 3 short months of 30 seconds each.
3. Open the app in some months and leave it closed in others.
4. Watch the money: opened months go to the app, the others come back to you.

These are real payments on the test network. The page links to your own receipts at the end.

### Try it as an app maker

1. Choose **Add to your app**, then enter a name, a price and your app's address.
2. Open your new subscribe link in a private window and subscribe with another account.

## Who it is for

New apps that nobody knows yet. People are careful about subscribing to an app they don't know, because they may forget it and pay for nothing.

- **The app maker** gets the full price of every month that is used. The money is locked before the month starts, so no card expires and no bank takes a payment back. FairPay takes no fee.
- **The subscriber** needs only a fingerprint. No password, no wallet, no crypto to buy first. A month they never open costs them $0.

## How it works

1. **Lock.** The subscriber locks the price of 1 to 12 months in a contract on Stellar.
2. **Open.** Their fingerprint opens the app for this month, and the contract pays the app.
3. **Return.** A month that ends unopened goes back. Anyone may start the return, and the money can only go to the subscriber.

The contract has no admin, no fee and no way to change its code. The price of an app can't change after it is added. Cancelling returns every unopened month at once.

**Why is the money locked first?** A payment that is asked for later can fail, because the card expired or the account is empty. Here the money is there before the month starts. The app knows it will be paid if the person comes, and the person knows it comes back if they don't. In exchange, the subscriber sets that money aside.

## Add it to an app

```js
import { openMonth } from "https://<this site>/fairpay.js";

openButton.onclick = async () => {
  const month = await openMonth(7); // the number of your app
  if (month.open) startApp();
};
```

A visitor can change what their own browser says. An app that keeps something valuable should let its own server check:

```js
// on your page
const month = await openMonth(7, { proof: true });
// send month.proof to your server

// on your server
const res = await fetch("https://<this site>/api/check", {
  method: "POST",
  body: JSON.stringify({ app: 7, proof }),
});
const { open, customer, until } = await res.json();
```

The proof is the subscriber's fingerprint under "open this month", for a month that is already paid ([source](lib/proof.ts)). It can't move money, because the contract never opens a month twice. It works for a few minutes and nothing about it is stored. Like a password, it can be handed to a friend, so accept each proof once and keep one account for each `customer`.

## What it uses from Stellar

Without Stellar, this would be a company that promises to give your money back. With it, nobody has to promise.

| Part | What it does here | New in 2026 |
|---|---|---|
| Soroban contract ([source](contracts/fairpay/src/lib.rs)) | Holds the money and decides who gets it | |
| Smart Account Kit, OpenZeppelin Contracts 0.8 | The account is a contract that a fingerprint controls | Yes |
| Protocol 27, address-bound signatures | A signature works for one account only | Yes |
| Protocol 30, muxed contract addresses | A payment carries the number of the app it is for, so an owner of many apps can tell them apart | Yes |
| Stellar Registry | A public name for the contract, and the code it should run | Yes |
| OpenZeppelin Relayer (Channels) | Pays the network fees | |
| Ledger time | Decides when a month is over | |

There is no database. Every page and chart is read from the contract.

## Check it yourself

| Contract | Address |
|---|---|
| FairPay | [`CAJCVHEB…SLWOTE`](https://stellar.expert/explorer/testnet/contract/CAJCVHEB2G4JJ2TVVC63AZYZGDPW34N5VEJC3HB26B5G4EYVQ3SLWOTE) |
| Its page in Stellar Registry | [`unverified/fairpay`](https://testnet.rgstry.xyz/contracts/unverified/fairpay) ("unverified" is the part of the registry where anyone may add a name) |
| Test dollar faucet | [`CBWFNQDN…D3RX7ED`](https://stellar.expert/explorer/testnet/contract/CBWFNQDNMISKPGBVR6DV22VH4UTRMK3UZBRMFZUAPSLWERJPMD3RX7ED) |
| Test dollar | [`CBSEMAYX…PGHZT3`](https://stellar.expert/explorer/testnet/contract/CBSEMAYXKLHOI4U7C43VQMID4MSGBXAMRO4U7XZURK5YKSN7TRPGHZT3) |

| What happened | Transaction |
|---|---|
| A subscriber locks money | [`6258d973…`](https://stellar.expert/explorer/testnet/tx/6258d973ff274e5799fc3d594908540a6c4bd02f6e8bad3bbe4d7e76215bd5e5) |
| A fingerprint pays the app, with the app's number | [`1b493523…`](https://stellar.expert/explorer/testnet/tx/1b49352365ab4c7fba9ce8693196fe4e50372654385723a65c92f476f31913c0) |
| An unopened month goes back | [`c3fe2aa1…`](https://stellar.expert/explorer/testnet/tx/c3fe2aa16091bf3166f2d3122f3b75e63e15df1ddac0c3ac03d7c73df1564e2a) |
| The code is published in Stellar Registry | [`d4056d4a…`](https://stellar.expert/explorer/testnet/tx/d4056d4a0b02085ed7fa49d16d7b273832dcde34fbdd50df89aff129eb6099da) |
| The contract gets its name | [`6bbcf4c6…`](https://stellar.expert/explorer/testnet/tx/6bbcf4c69e9d9b46d422b83cd1cd8b077e92234efc46c9b8b5bed7d1f5fa9172) |

| Command | What it checks |
|---|---|
| `pnpm test` | The site |
| `cargo test` (in `contracts/`) | The contracts. Needs [Rust](https://rustup.rs) |
| `pnpm run verify` | That the code on Stellar and in the registry is the code in this repository. Needs Rust and [Stellar CLI](https://developers.stellar.org/docs/tools/cli) **30.1.0**, because other versions write other bytes |

GitHub runs the first two after every push ([check.yml](.github/workflows/check.yml)).

## What works and what doesn't yet

**Works:** fingerprint accounts, subscribing, opening, automatic returns, cancelling, adding an app, dashboards for both sides, the script for app makers and the check on an app's server.

**Limits:**

- **Test network only.** The dollars are our own test token, and the faucet gives up to $100 to anyone.
- **Not audited.** Smart Account Kit describes itself as unaudited too.
- **Returns can be late.** `pnpm start` on a server that stays on returns ended months every 30 seconds. On Vercel, short test months are watched for 4 minutes after someone locks money. Other months wait for a signed-in visitor, the [scheduled job](.github/workflows/returns.yml) or the daily job, so a return can take up to a day. The subscriber can always press a button to get it.
- **Without `proof: true`**, the answer stays in the subscriber's browser, and they can change it.
- **One key per account.** If a device loses its fingerprint key and the key isn't synced, nobody can open the account.
- **Made for hundreds of subscriptions.** The automatic return reads all of them each time, which is too slow for many thousands.
- `pnpm run verify` was tested on Windows only.

**Mocked:** nothing on the chain. The moving coin at the top of the front page and the calculator are examples.

## Where things are

| Folder | |
|---|---|
| `contracts/` | The FairPay contract, the test dollar faucet, and their tests |
| `lib/` | Talking to Stellar, paying the network fees, automatic returns |
| `app/`, `components/` | The pages |
| `public/fairpay.js` | The script for app makers |
| `scripts/` | `deploy.ts`, `register.ts` and `verify.ts` |
| `design/` | The design that the pages follow |

## License

[MIT](LICENSE)
