import type { Metadata } from "next";
import { MyApps } from "./apps";

export const metadata: Metadata = { title: "My apps" };

export default function Page() {
  return <MyApps />;
}
