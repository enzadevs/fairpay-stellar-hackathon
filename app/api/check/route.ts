import { limiter, readBody } from "@/lib/limit";
import { checkProof } from "@/lib/proof";

const tooMany = limiter(60, 6000);

/** For an app maker's server: is this proof from a subscriber who paid for the current month of this app? */
export async function POST(req: Request) {
  if (tooMany(req)) return Response.json({ error: "Too many tries. Wait a minute." }, { status: 429 });
  let body: { app?: unknown; proof?: unknown } | null;
  try {
    body = JSON.parse((await readBody(req, 8_000)) ?? "");
  } catch {
    body = null;
  }
  const { app, proof } = body ?? {};
  if (!Number.isSafeInteger(app) || typeof proof !== "string")
    return Response.json({ error: "Send app and proof." }, { status: 400 });
  try {
    const paid = await checkProof(app as number, proof);
    return Response.json(paid ? { open: true, ...paid } : { open: false });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Stellar did not answer. Try again." }, { status: 503 });
  }
}
