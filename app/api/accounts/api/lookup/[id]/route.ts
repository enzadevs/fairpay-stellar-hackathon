import { findAccount } from "@/lib/accounts";
import { limiter } from "@/lib/limit";

const tooMany = limiter(20, 120);

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (tooMany(req)) return Response.json({ error: "Too many tries. Wait a minute." }, { status: 429 });
  const id = (await params).id.toLowerCase();
  // A fingerprint key id is 1 to 1023 bytes, written in hex.
  if (!/^([0-9a-f]{2}){1,1023}$/.test(id)) return Response.json({ error: "Bad id." }, { status: 400 });
  try {
    return Response.json(await findAccount(id));
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Stellar did not answer." }, { status: 502 });
  }
}
