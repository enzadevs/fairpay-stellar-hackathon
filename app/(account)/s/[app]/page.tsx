import type { Metadata } from "next";
import { Subscribe } from "./subscribe";
import { appId } from "@/lib/app-id";

export const metadata: Metadata = { title: "Subscribe" };

export default async function Page({ params }: PageProps<"/s/[app]">) {
  return <Subscribe id={await appId(params)} />;
}
