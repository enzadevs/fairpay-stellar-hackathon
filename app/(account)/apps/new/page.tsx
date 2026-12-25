import type { Metadata } from "next";
import { NewApp } from "./new-app";

export const metadata: Metadata = { title: "Add your app" };

export default function Page() {
  return <NewApp />;
}
