// Made by `stellar contract bindings typescript` from contracts/fairpay. Don't edit by hand.
import { Buffer } from "buffer";
import { Address } from "@stellar/stellar-sdk";
import {
  AssembledTransaction,
  Client as ContractClient,
  ClientOptions as ContractClientOptions,
  MethodOptions,
  Result,
  Spec as ContractSpec,
} from "@stellar/stellar-sdk/contract";
import type {
  u32,
  i32,
  u64,
  i64,
  u128,
  i128,
  u256,
  i256,
  Option,
  Timepoint,
  Duration,
} from "@stellar/stellar-sdk/contract";
export * from "@stellar/stellar-sdk";
export * as contract from "@stellar/stellar-sdk/contract";
export * as rpc from "@stellar/stellar-sdk/rpc";

if (typeof window !== "undefined") {
  //@ts-ignore Buffer exists
  window.Buffer = window.Buffer || Buffer;
}





/**
 * An app and its price. It never changes, so nobody's price can go up later.
 */
export interface Plan {
  name: string;
  owner: string;
  /**
 * Length of one month in seconds.
 */
period: u64;
  price: i128;
  /**
 * How many people ever subscribed.
 */
subscribers: u32;
  /**
 * Where subscribers go to use the app.
 */
url: string;
}

export const Errors = {
  1: {message:"BadPrice"},
  2: {message:"BadPeriod"},
  3: {message:"BadText"},
  4: {message:"BadMonths"},
  5: {message:"NoPlan"},
  6: {message:"NoSubscription"},
  /**
   * No month is running now, so there is nothing to open.
   */
  7: {message:"NoMonthNow"},
  8: {message:"AlreadyOpened"},
  9: {message:"NothingToReturn"},
  10: {message:"ListFull"},
  11: {message:"OwnApp"}
}


export interface Month {
  /**
 * When it was opened or returned, 0 while locked. A month always takes the same space, because a payment
 * reserves its space beforehand and would fail if a return made the list longer in between.
 */
at: u64;
  start: u64;
  status: Status;
}

export type Status = {tag: "Locked", values: void} | {tag: "Opened", values: void} | {tag: "Returned", values: void};




export interface Client {
  /**
   * Construct and simulate a open transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * The subscriber opens the app: the month that started at `month` is paid to it. Returns when it ends.
   * Naming the month means a slow payment can never pay for the next one.
   */
  open: ({customer, plan, month}: {customer: string, plan: u32, month: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Result<u64>>>

  /**
   * Construct and simulate a plan transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  plan: ({plan}: {plan: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Option<Plan>>>

  /**
   * Construct and simulate a owned transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Numbers of the apps this person added.
   */
  owned: ({owner}: {owner: string}, options?: MethodOptions) => Promise<AssembledTransaction<Array<u32>>>

  /**
   * Construct and simulate a plans transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * How many apps there are. They are numbered from 1.
   */
  plans: (options?: MethodOptions) => Promise<AssembledTransaction<u32>>

  /**
   * Construct and simulate a token transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  token: (options?: MethodOptions) => Promise<AssembledTransaction<string>>

  /**
   * Construct and simulate a cancel transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * The subscriber stops: every unopened month comes back at once, the current one included.
   */
  cancel: ({customer, plan}: {customer: string, plan: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Result<i128>>>

  /**
   * Construct and simulate a joined transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Numbers of the apps this person subscribed to.
   */
  joined: ({customer}: {customer: string}, options?: MethodOptions) => Promise<AssembledTransaction<Array<u32>>>

  /**
   * Construct and simulate a months transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  months: ({customer, plan}: {customer: string, plan: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Array<Month>>>

  /**
   * Construct and simulate a give_back transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Sends the money of every ended, unopened month back to its subscriber.
   * Anyone can call it, because the money can only go to the subscriber.
   */
  give_back: ({customer, plan}: {customer: string, plan: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Result<i128>>>

  /**
   * Construct and simulate a subscribe transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Locks the price of `months` months. They start now, or after the months already waiting.
   */
  subscribe: ({customer, plan, months}: {customer: string, plan: u32, months: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a create_plan transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Adds an app and returns its number.
   */
  create_plan: ({owner, name, url, price, period}: {owner: string, name: string, url: string, price: i128, period: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Result<u32>>>

  /**
   * Construct and simulate a subscribers transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Up to 50 subscribers of an app with their months, in the order they joined.
   */
  subscribers: ({plan, from}: {plan: u32, from: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Array<readonly [string, Array<Month>]>>>

}
export class Client extends ContractClient {
  static async deploy<T = Client>(
        /** Constructor/Initialization Args for the contract's `__constructor` method */
        {token}: {token: string},
    /** Options for initializing a Client as well as for calling a method, with extras specific to deploying. */
    options: MethodOptions &
      Omit<ContractClientOptions, "contractId"> & {
        /** The hash of the Wasm blob, which must already be installed on-chain. */
        wasmHash: Buffer | string;
        /** Salt used to generate the contract's ID. Passed through to {@link Operation.createCustomContract}. Default: random. */
        salt?: Buffer | Uint8Array;
        /** The format used to decode `wasmHash`, if it's provided as a string. */
        format?: "hex" | "base64";
      }
  ): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy({token}, options)
  }
  constructor(public readonly options: ContractClientOptions) {
    super(
      new ContractSpec([ "AAAAAQAAAEpBbiBhcHAgYW5kIGl0cyBwcmljZS4gSXQgbmV2ZXIgY2hhbmdlcywgc28gbm9ib2R5J3MgcHJpY2UgY2FuIGdvIHVwIGxhdGVyLgAAAAAAAAAAAARQbGFuAAAABgAAAAAAAAAEbmFtZQAAABAAAAAAAAAABW93bmVyAAAAAAAAEwAAAB9MZW5ndGggb2Ygb25lIG1vbnRoIGluIHNlY29uZHMuAAAAAAZwZXJpb2QAAAAAAAYAAAAAAAAABXByaWNlAAAAAAAACwAAACBIb3cgbWFueSBwZW9wbGUgZXZlciBzdWJzY3JpYmVkLgAAAAtzdWJzY3JpYmVycwAAAAAEAAAAJFdoZXJlIHN1YnNjcmliZXJzIGdvIHRvIHVzZSB0aGUgYXBwLgAAAAN1cmwAAAAAEA==",
        "AAAABAAAAAAAAAAAAAAABUVycm9yAAAAAAAACwAAAAAAAAAIQmFkUHJpY2UAAAABAAAAAAAAAAlCYWRQZXJpb2QAAAAAAAACAAAAAAAAAAdCYWRUZXh0AAAAAAMAAAAAAAAACUJhZE1vbnRocwAAAAAAAAQAAAAAAAAABk5vUGxhbgAAAAAABQAAAAAAAAAOTm9TdWJzY3JpcHRpb24AAAAAAAYAAAA1Tm8gbW9udGggaXMgcnVubmluZyBub3csIHNvIHRoZXJlIGlzIG5vdGhpbmcgdG8gb3Blbi4AAAAAAAAKTm9Nb250aE5vdwAAAAAABwAAAAAAAAANQWxyZWFkeU9wZW5lZAAAAAAAAAgAAAAAAAAAD05vdGhpbmdUb1JldHVybgAAAAAJAAAAAAAAAAhMaXN0RnVsbAAAAAoAAAAAAAAABk93bkFwcAAAAAAACw==",
        "AAAAAQAAAAAAAAAAAAAABU1vbnRoAAAAAAAAAwAAAMBXaGVuIGl0IHdhcyBvcGVuZWQgb3IgcmV0dXJuZWQsIDAgd2hpbGUgbG9ja2VkLiBBIG1vbnRoIGFsd2F5cyB0YWtlcyB0aGUgc2FtZSBzcGFjZSwgYmVjYXVzZSBhIHBheW1lbnQKcmVzZXJ2ZXMgaXRzIHNwYWNlIGJlZm9yZWhhbmQgYW5kIHdvdWxkIGZhaWwgaWYgYSByZXR1cm4gbWFkZSB0aGUgbGlzdCBsb25nZXIgaW4gYmV0d2Vlbi4AAAACYXQAAAAAAAYAAAAAAAAABXN0YXJ0AAAAAAAABgAAAAAAAAAGc3RhdHVzAAAAAAfQAAAABlN0YXR1cwAA",
        "AAAAAgAAAAAAAAAAAAAABlN0YXR1cwAAAAAAAwAAAAAAAAAAAAAABkxvY2tlZAAAAAAAAAAAABFUaGUgYXBwIHdhcyBwYWlkLgAAAAAAAAZPcGVuZWQAAAAAAAAAAAAmVGhlIG1vbmV5IHdlbnQgYmFjayB0byB0aGUgc3Vic2NyaWJlci4AAAAAAAhSZXR1cm5lZA==",
        "AAAABQAAAAAAAAAAAAAABk9wZW5lZAAAAAAAAQAAAAZvcGVuZWQAAAAAAAQAAAAAAAAABHBsYW4AAAAEAAAAAQAAAAAAAAAIY3VzdG9tZXIAAAATAAAAAQAAAAAAAAAFbW9udGgAAAAAAAAGAAAAAAAAAAAAAAAGYW1vdW50AAAAAAALAAAAAAAAAAI=",
        "AAAABQAAAAAAAAAAAAAACFJldHVybmVkAAAAAQAAAAhyZXR1cm5lZAAAAAQAAAAAAAAABHBsYW4AAAAEAAAAAQAAAAAAAAAIY3VzdG9tZXIAAAATAAAAAQAAAAAAAAAGbW9udGhzAAAAAAAEAAAAAAAAAAAAAAAGYW1vdW50AAAAAAALAAAAAAAAAAI=",
        "AAAABQAAAAAAAAAAAAAAClN1YnNjcmliZWQAAAAAAAEAAAAKc3Vic2NyaWJlZAAAAAAAAwAAAAAAAAAEcGxhbgAAAAQAAAABAAAAAAAAAAhjdXN0b21lcgAAABMAAAABAAAAAAAAAAZtb250aHMAAAAAAAQAAAAAAAAAAg==",
        "AAAAAAAAAKpUaGUgc3Vic2NyaWJlciBvcGVucyB0aGUgYXBwOiB0aGUgbW9udGggdGhhdCBzdGFydGVkIGF0IGBtb250aGAgaXMgcGFpZCB0byBpdC4gUmV0dXJucyB3aGVuIGl0IGVuZHMuCk5hbWluZyB0aGUgbW9udGggbWVhbnMgYSBzbG93IHBheW1lbnQgY2FuIG5ldmVyIHBheSBmb3IgdGhlIG5leHQgb25lLgAAAAAABG9wZW4AAAADAAAAAAAAAAhjdXN0b21lcgAAABMAAAAAAAAABHBsYW4AAAAEAAAAAAAAAAVtb250aAAAAAAAAAYAAAABAAAD6QAAAAYAAAfQAAAABUVycm9yAAAA",
        "AAAAAAAAAAAAAAAEcGxhbgAAAAEAAAAAAAAABHBsYW4AAAAEAAAAAQAAA+gAAAfQAAAABFBsYW4=",
        "AAAAAAAAACZOdW1iZXJzIG9mIHRoZSBhcHBzIHRoaXMgcGVyc29uIGFkZGVkLgAAAAAABW93bmVkAAAAAAAAAQAAAAAAAAAFb3duZXIAAAAAAAATAAAAAQAAA+oAAAAE",
        "AAAAAAAAADJIb3cgbWFueSBhcHBzIHRoZXJlIGFyZS4gVGhleSBhcmUgbnVtYmVyZWQgZnJvbSAxLgAAAAAABXBsYW5zAAAAAAAAAAAAAAEAAAAE",
        "AAAAAAAAAAAAAAAFdG9rZW4AAAAAAAAAAAAAAQAAABM=",
        "AAAAAAAAAFhUaGUgc3Vic2NyaWJlciBzdG9wczogZXZlcnkgdW5vcGVuZWQgbW9udGggY29tZXMgYmFjayBhdCBvbmNlLCB0aGUgY3VycmVudCBvbmUgaW5jbHVkZWQuAAAABmNhbmNlbAAAAAAAAgAAAAAAAAAIY3VzdG9tZXIAAAATAAAAAAAAAARwbGFuAAAABAAAAAEAAAPpAAAACwAAB9AAAAAFRXJyb3IAAAA=",
        "AAAAAAAAAC5OdW1iZXJzIG9mIHRoZSBhcHBzIHRoaXMgcGVyc29uIHN1YnNjcmliZWQgdG8uAAAAAAAGam9pbmVkAAAAAAABAAAAAAAAAAhjdXN0b21lcgAAABMAAAABAAAD6gAAAAQ=",
        "AAAAAAAAAAAAAAAGbW9udGhzAAAAAAACAAAAAAAAAAhjdXN0b21lcgAAABMAAAAAAAAABHBsYW4AAAAEAAAAAQAAA+oAAAfQAAAABU1vbnRoAAAA",
        "AAAAAAAAAItTZW5kcyB0aGUgbW9uZXkgb2YgZXZlcnkgZW5kZWQsIHVub3BlbmVkIG1vbnRoIGJhY2sgdG8gaXRzIHN1YnNjcmliZXIuCkFueW9uZSBjYW4gY2FsbCBpdCwgYmVjYXVzZSB0aGUgbW9uZXkgY2FuIG9ubHkgZ28gdG8gdGhlIHN1YnNjcmliZXIuAAAAAAlnaXZlX2JhY2sAAAAAAAACAAAAAAAAAAhjdXN0b21lcgAAABMAAAAAAAAABHBsYW4AAAAEAAAAAQAAA+kAAAALAAAH0AAAAAVFcnJvcgAAAA==",
        "AAAAAAAAAFhMb2NrcyB0aGUgcHJpY2Ugb2YgYG1vbnRoc2AgbW9udGhzLiBUaGV5IHN0YXJ0IG5vdywgb3IgYWZ0ZXIgdGhlIG1vbnRocyBhbHJlYWR5IHdhaXRpbmcuAAAACXN1YnNjcmliZQAAAAAAAAMAAAAAAAAACGN1c3RvbWVyAAAAEwAAAAAAAAAEcGxhbgAAAAQAAAAAAAAABm1vbnRocwAAAAAABAAAAAEAAAPpAAAAAgAAB9AAAAAFRXJyb3IAAAA=",
        "AAAAAAAAACNBZGRzIGFuIGFwcCBhbmQgcmV0dXJucyBpdHMgbnVtYmVyLgAAAAALY3JlYXRlX3BsYW4AAAAABQAAAAAAAAAFb3duZXIAAAAAAAATAAAAAAAAAARuYW1lAAAAEAAAAAAAAAADdXJsAAAAABAAAAAAAAAABXByaWNlAAAAAAAACwAAAAAAAAAGcGVyaW9kAAAAAAAGAAAAAQAAA+kAAAAEAAAH0AAAAAVFcnJvcgAAAA==",
        "AAAAAAAAAEtVcCB0byA1MCBzdWJzY3JpYmVycyBvZiBhbiBhcHAgd2l0aCB0aGVpciBtb250aHMsIGluIHRoZSBvcmRlciB0aGV5IGpvaW5lZC4AAAAAC3N1YnNjcmliZXJzAAAAAAIAAAAAAAAABHBsYW4AAAAEAAAAAAAAAARmcm9tAAAABAAAAAEAAAPqAAAD7QAAAAIAAAATAAAD6gAAB9AAAAAFTW9udGgAAAA=",
        "AAAAAAAAADFgdG9rZW5gIGlzIHRoZSBvbmx5IGRvbGxhciB0aGlzIGNvbnRyYWN0IGFjY2VwdHMuAAAAAAAADV9fY29uc3RydWN0b3IAAAAAAAABAAAAAAAAAAV0b2tlbgAAAAAAABMAAAAA" ]),
      options
    )
  }
  public readonly fromJSON = {
    open: this.txFromJSON<Result<u64>>,
        plan: this.txFromJSON<Option<Plan>>,
        owned: this.txFromJSON<Array<u32>>,
        plans: this.txFromJSON<u32>,
        token: this.txFromJSON<string>,
        cancel: this.txFromJSON<Result<i128>>,
        joined: this.txFromJSON<Array<u32>>,
        months: this.txFromJSON<Array<Month>>,
        give_back: this.txFromJSON<Result<i128>>,
        subscribe: this.txFromJSON<Result<void>>,
        create_plan: this.txFromJSON<Result<u32>>,
        subscribers: this.txFromJSON<Array<readonly [string, Array<Month>]>>
  }
}