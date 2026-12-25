import { Errors } from "./contracts/fairpay";

/** Something went wrong, in words for the person using the site. */
export class Problem extends Error {
  constructor(
    readonly title: string,
    readonly text: string,
    /** The payment may still have gone through. */
    readonly unsure = false,
  ) {
    super(title);
  }
}

const CONTRACT: Partial<Record<keyof typeof Errors, [string, string]>> = {
  4: ["That is too many months.", "At most 12 months can be locked at once."],
  5: ["This app isn't here.", "Nothing was paid."],
  6: ["You have no subscription to this app.", "Nothing was paid."],
  7: ["This month has already ended.", "Your money for it comes back."],
  8: ["This month is already open.", "You were not charged again."],
  9: ["There is nothing to send back.", "The money may already be in your account."],
  // The dollar contract also says 10 when there is not enough money, and that is far more common.
  10: ["There is not enough money in your account.", "Add test dollars and try again."],
  11: ["This is your own app.", "Subscribe from another account."],
};

/** Every message in the chain of causes. */
function words(e: unknown): string {
  const out: string[] = [];
  for (let x = e; x instanceof Error && out.length < 6; x = x.cause) out.push(x.name, x.message);
  return out.join(" ") || String(e);
}

export function explain(e: unknown): Problem {
  if (e instanceof Problem) return e;
  const text = words(e);
  console.warn(e);
  if (/NotAllowed|not allowed|AbortError|abort signal|cancel/i.test(text))
    return new Problem("The fingerprint was cancelled.", "Nothing was paid.");
  if (/WebAuthn is not supported|not supported in this browser/i.test(text))
    return new Problem(
      "This browser can't use fingerprints or a device PIN.",
      "Use your phone, or a current Chrome, Safari or Edge.",
    );
  const code = Number(text.match(/Error\(Contract, #(\d+)\)/)?.[1]);
  const known = CONTRACT[code as keyof typeof CONTRACT];
  if (known) return new Problem(...known);
  if (/Too many tries/.test(text)) return new Problem("That was a lot of tries.", "Wait a minute and try again.");
  if (/timed out|did not answer|not visible yet|fetch|network|load failed/i.test(text))
    return new Problem("We lost the connection to Stellar.", "We don't know yet if the payment went through.", true);
  return new Problem("Stellar did not accept this.", "Nothing was paid. Try again.");
}
