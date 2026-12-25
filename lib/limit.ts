/**
 * Counts requests per minute, for each visitor and for everybody together.
 * The second number also keeps the list of visitors small.
 */
// shortcut: counted in memory per server, move to a shared store if there is ever more than one server
export function limiter(perVisitor: number, total: number) {
  let until = 0;
  let all = 0;
  let seen = new Map<string, number>();
  return function tooMany(req: Request): boolean {
    const now = Date.now();
    if (now >= until) {
      until = now + 60_000;
      all = 0;
      seen = new Map();
    }
    // Our own proxy adds the last address. The ones before it can be made up by the visitor.
    const visitor = req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "local";
    const count = (seen.get(visitor) ?? 0) + 1;
    // A refused request doesn't count, or one visitor could use up the limit of everybody.
    if (count > perVisitor || all >= total) return true;
    all++;
    seen.set(visitor, count);
    return false;
  };
}

/** Reads a request body, but gives up as soon as it is bigger than `max` bytes. */
export async function readBody(req: Request, max: number): Promise<string | undefined> {
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for await (const chunk of req.body ?? []) {
    size += chunk.byteLength;
    if (size > max) return undefined;
    text += decoder.decode(chunk, { stream: true });
  }
  return text + decoder.decode();
}
