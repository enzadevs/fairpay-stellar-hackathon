/** Runs once when the server starts. */
export async function register() {
  // Vercel has no server that keeps running. There, app/api/returns does this.
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.VERCEL) return;
  const { returnEnded } = await import("./lib/returns");
  const run = async () => {
    await returnEnded().catch((e) => console.error("Could not look for ended months.", e));
    setTimeout(run, 30_000).unref();
  };
  setTimeout(run, 5_000).unref();
}
