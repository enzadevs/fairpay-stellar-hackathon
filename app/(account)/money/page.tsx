import type { Metadata } from "next";
import { Money } from "./money";

export const metadata: Metadata = { title: "My money" };

export default function Page() {
  return <Money />;
}
