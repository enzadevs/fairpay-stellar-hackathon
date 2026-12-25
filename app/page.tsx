import Link from "next/link";
import { Calculator } from "@/components/calculator";
import { CoinDemo } from "@/components/coin-demo";
import { Journey } from "@/components/journey/journey";
import { Footer, PublicNav } from "@/components/parts";
import { Snippet } from "@/components/snippet";

const Step = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <li>
    <h3>{title}</h3>
    <p>{children}</p>
  </li>
);

export default function Home() {
  return (
    <>
      <PublicNav>
        <Link className="link hide" href="#how">
          How it works
        </Link>
        <Link className="link" href="/try">
          Try it
        </Link>
        <Link className="btn second compact" href="/signin">
          Sign in
        </Link>
      </PublicNav>
      <main>
        <div className="wrap hero">
          <div>
            <h1 className="xl">Subscriptions without the risk.</h1>
            <p className="lead">When people open your app, you get paid. When they don&apos;t, their money goes back to them.</p>
            <div className="cta">
              <Link className="btn" href="/apps/new">
                Add to your app
              </Link>
              <Link className="btn second" href="/try">
                Try it
              </Link>
            </div>
          </div>
          <div>
            <CoinDemo />
            <p className="small mt-3.5">Only an example. No money moves.</p>
          </div>
        </div>
        <div className="drift" />
        <section className="white" id="how">
          <div className="wrap section">
            <h2>Follow $10 through Stellar</h2>
            <p className="lead">Stellar is the public payment network behind FairPay.</p>
          </div>
        </section>
        <Journey />
        <section className="band">
          <div className="wrap section">
            <h2>You keep the whole price</h2>
            <Calculator />
          </div>
        </section>
        <section>
          <div className="wrap section split">
            <div>
              <h2 className="mb-6">Add it to your app</h2>
              <Link className="btn" href="/apps/new">
                Add to your app
              </Link>
            </div>
            <Snippet app={7} />
          </div>
        </section>
        <section className="white">
          <div className="wrap section split">
            <h2>Why new apps need it</h2>
            <ul className="steps">
              <Step title="The money is already there">It&apos;s locked before the month starts, so no payment fails.</Step>
              <Step title="Strangers can say yes">A month they don&apos;t use costs nothing.</Step>
            </ul>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
