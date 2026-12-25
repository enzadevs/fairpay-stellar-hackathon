import type { Metadata } from "next";
import { Statement } from "./statement";
import { appId } from "@/lib/app-id";

export const metadata: Metadata = { title: "Statement" };

export default async function Page({ params }: PageProps<"/subscriptions/[app]">) {
  return <Statement id={await appId(params)} />;
}
