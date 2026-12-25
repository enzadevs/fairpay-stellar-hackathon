"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAccount } from "@/components/account";
import { Shell } from "@/components/shell";

/** App makers land on their apps, everybody else on their subscriptions. */
export function SignInPage() {
  const { me } = useAccount();
  const router = useRouter();
  const home = me && (me.owned.length && !me.joined.length ? "/apps" : "/subscriptions");
  useEffect(() => {
    if (home) router.replace(home);
  }, [home, router]);
  return <Shell>{() => null}</Shell>;
}
