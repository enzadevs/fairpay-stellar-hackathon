import type { Metadata } from "next";
import { OpenMonth } from "./open";
import { appId } from "@/lib/app-id";

export const metadata: Metadata = { title: "Open an app" };

export default async function Page({ params }: PageProps<"/open/[app]">) {
  return <OpenMonth id={await appId(params)} />;
}
