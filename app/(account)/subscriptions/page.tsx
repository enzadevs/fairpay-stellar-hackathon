import type { Metadata } from "next";
import { Subscriptions } from "./subscriptions";

export const metadata: Metadata = { title: "My subscriptions" };

export default function Page() {
  return <Subscriptions />;
}
