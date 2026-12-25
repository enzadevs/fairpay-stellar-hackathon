import type { Metadata } from "next";
import { LinkAndCode } from "./link-and-code";
import { appId } from "@/lib/app-id";

export const metadata: Metadata = { title: "Link and code" };

export default async function Page({ params }: PageProps<"/apps/[app]/code">) {
  return <LinkAndCode id={await appId(params)} />;
}
