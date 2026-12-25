import type { Metadata } from "next";
import { AppPage } from "./app-page";
import { appId } from "@/lib/app-id";

export const metadata: Metadata = { title: "App payments" };

export default async function Page({ params }: PageProps<"/apps/[app]">) {
  return <AppPage id={await appId(params)} />;
}
