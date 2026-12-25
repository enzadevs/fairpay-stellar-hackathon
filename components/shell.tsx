"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { usd } from "@/lib/format";
import { type Me, useAccount } from "./account";
import { useAction } from "./hooks";
import { Brand, Footer, Hint, PaperSkeleton, ProblemNotice, PublicPage, Skeleton, TitleSkeleton } from "./parts";

/** The menu shows only what this person has: subscriptions, apps, or both. */
function Menu({ me }: { me: Me }) {
  const path = usePathname();
  const makesApps = me.owned.length > 0 || (!me.joined.length && path.startsWith("/apps"));
  const items = [
    ...(me.joined.length || !makesApps ? [["/subscriptions", "My subscriptions"]] : []),
    ...(makesApps ? [["/apps", "My apps"]] : []),
    ["/money", "My money"],
  ];
  return (
    <nav className="side">
      <Brand />
      {items.map(([href, name]) => (
        <Link key={href} className="item" href={href} aria-current={path.startsWith(href) ? "page" : undefined}>
          {name}
          {href === "/money" && <b>{usd(me.balance)}</b>}
        </Link>
      ))}
    </nav>
  );
}

type ShellProps = { width?: "medium" | "slim" | ""; children: (me: Me) => React.ReactNode };
/** A signed-in page. People who are signed out see the sign-in box in its place. */
export function Shell({ width = "", children }: ShellProps) {
  const { me, failed, restore } = useAccount();
  if (failed)
    return (
      <PublicPage>
        <h1>Stellar did not answer</h1>
        <p className="lead">Your money is safe.</p>
        <div className="cta">
          <button className="btn" onClick={() => void restore()}>
            Try again
          </button>
        </div>
      </PublicPage>
    );
  if (me === null)
    return (
      <PublicPage>
        <SignIn />
      </PublicPage>
    );
  return (
    <div className="shell">
      {me ? (
        <Menu me={me} />
      ) : (
        <nav className="side">
          <Brand />
          {["70%", "50%"].map((w) => (
            <span key={w} className="item opacity-30">
              <Skeleton w={w} />
            </span>
          ))}
        </nav>
      )}
      <div className="col">
        <main className="main">
          <div className={`wrap ${width}`}>
            {me ? (
              children(me)
            ) : (
              <>
                <TitleSkeleton />
                <PaperSkeleton lines={[52, 228, 120, 96]} />
              </>
            )}
          </div>
        </main>
        <Footer />
      </div>
    </div>
  );
}

export const FINGERPRINT = "Fingerprint, face or device PIN.";

export function SignIn() {
  const { signIn, create } = useAccount();
  const { busy, problem, run } = useAction();
  return (
    <section className="paper">
      <h1>Sign in to FairPay</h1>
      <p className="mt-4 mb-6">No password needed.</p>
      <button className="btn full" disabled={!!busy} onClick={() => run("Signing you in", signIn)}>
        {busy === "Signing you in" ? busy : "Continue with fingerprint"}
      </button>
      <button
        className="btn second full mt-5"
        disabled={!!busy}
        onClick={() => run("Making your account", () => create())}
      >
        {busy === "Making your account" ? busy : "Make a new account"}
      </button>
      <Hint>{busy ? "Confirm with your fingerprint." : FINGERPRINT}</Hint>
      <ProblemNotice problem={problem} />
    </section>
  );
}
