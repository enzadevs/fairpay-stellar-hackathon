import { notFound } from "next/navigation";

/** Reads the app's number from the address of the page. */
export async function appId(params: Promise<{ app: string }>): Promise<number> {
  const { app } = await params;
  if (!/^[1-9]\d{0,8}$/.test(app)) notFound();
  return Number(app);
}
