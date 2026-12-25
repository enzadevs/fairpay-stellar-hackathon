import { after } from "next/server";
import { limiter } from "@/lib/limit";
import { returnEnded } from "@/lib/returns";

const tooMany = limiter(2, 4);

/** Starts the automatic return. Anyone may ask: the contract sends the money only to its subscriber. */
function start(req: Request) {
  if (tooMany(req)) return Response.json({ error: "Too many tries. Wait a minute." }, { status: 429 });
  after(() => returnEnded().catch((e) => console.error("Could not look for ended months.", e)));
  return Response.json({ started: true }, { status: 202 });
}
export const POST = start;
/** Vercel's daily job in vercel.json uses GET. */
export const GET = start;
