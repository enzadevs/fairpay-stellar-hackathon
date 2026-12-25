import { after } from "next/server";
import { limiter, readBody } from "@/lib/limit";
import { checkCall, lockedFor, MAX_BODY, RelayError, send } from "@/lib/relay";
import { watch } from "@/lib/returns";

/** Seconds. Long enough for `watch`. */
export const maxDuration = 300;

const tooMany = limiter(20, 120);

export async function POST(req: Request) {
  try {
    if (tooMany(req)) throw new RelayError("Too many tries. Wait a minute.", 429);
    const text = await readBody(req, MAX_BODY);
    if (text === undefined) throw new RelayError("The request is too big.", 413);
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      throw new RelayError("The request is not JSON.", 400);
    }
    const call = checkCall(body);
    const data = await send(call);
    // Elsewhere instrumentation.ts does this.
    const app = process.env.VERCEL ? lockedFor(call.func) : undefined;
    if (app) after(() => watch(app).catch((e) => console.error("Could not watch app", app, e)));
    return Response.json({ success: true, data });
  } catch (e) {
    if (!(e instanceof RelayError)) console.error(e);
    const [error, status] = e instanceof RelayError ? [e.message, e.status] : ["Something broke on our side.", 500];
    return Response.json({ success: false, error }, { status });
  }
}
