import type { Metadata } from "next";
import { Try } from "./try";

export const metadata: Metadata = { title: "Try it" };

export default function Page() {
  return <Try />;
}
