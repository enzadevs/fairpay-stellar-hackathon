import Image from "next/image";
import Link from "next/link";
import { accountUrl, receiptUrl } from "@/lib/network";
import type { Kind } from "@/lib/months";
import { usd } from "@/lib/format";
import type { Problem } from "@/lib/problem";
import { SnowSwitch } from "./snow";

const ICONS: Record<Kind, React.ReactNode> = {
  lock: (
    <>
      <rect x="2" y="2" width="20" height="20" rx="5" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="12" cy="12" r="5" fill="var(--coin)" />
    </>
  ),
  paid: (
    <>
      <circle cx="12" cy="12" r="10.5" fill="var(--c-paid)" />
      <path d="M7 12.5l3.4 3.4L17 9" fill="none" stroke="#fff" strokeWidth="2.6" />
    </>
  ),
  back: (
    <>
      <circle cx="12" cy="12" r="10.5" fill="var(--c-back)" />
      <path d="M8 9.5h6a3.2 3.2 0 010 6.5H9M10.8 6.3L7.6 9.5l3.2 3.2" fill="none" stroke="#fff" strokeWidth="2.2" />
    </>
  ),
};
export const Icon = ({ kind }: { kind: Kind }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {ICONS[kind]}
  </svg>
);
export const Status = ({ kind, children }: { kind: Kind; children: React.ReactNode }) => (
  <span className="status">
    <Icon kind={kind} />
    {children}
  </span>
);

const WORD: Record<Kind, string> = { paid: "paid", back: "back", lock: "locked" };
export const Amount = ({ kind, price }: { kind: Kind; price: number }) => (
  <span className={`amount ${kind}`}>
    {usd(price)} {WORD[kind]}
  </span>
);

type RowProps = { name: string; kind: Kind; text: string; price: number; receipt?: string };
/** One month: when it is, what happened to it and where its money is. */
export const Row = ({ name, kind, text, price, receipt }: RowProps) => (
  <div className="row">
    <b>{name}</b>
    <Amount kind={kind} price={price} />
    <Status kind={kind}>{text}</Status>
    {receipt && <Receipt hash={receipt} />}
  </div>
);
export const Receipt = ({ hash }: { hash: string }) => (
  <a className="textlink" href={receiptUrl(hash)} target="_blank" rel="noreferrer">
    Receipt
  </a>
);
export const AllReceipts = ({ address }: { address: string }) => (
  <a className="textlink" href={accountUrl(address)} target="_blank" rel="noreferrer">
    See it on Stellar
  </a>
);

type PaperProps = { title: React.ReactNode; side?: React.ReactNode; night?: boolean; children: React.ReactNode };
export const Paper = ({ title, side, night, children }: PaperProps) => (
  <section className={night ? "paper night" : "paper"}>
    <div className="head">
      <span>{title}</span>
      <span>{side}</span>
    </div>
    {children}
  </section>
);

export const Totals = ({ paid, back }: { paid: number; back: number }) => (
  <div className="totals">
    <div>
      <b>{usd(paid)}</b>paid to the app
    </div>
    <div className="r">
      <b>{usd(back)}</b>back to you
    </div>
  </div>
);

type NoticeProps = { title: string; bad?: boolean; children?: React.ReactNode };
export const Notice = ({ title, bad, children }: NoticeProps) => (
  <div className={bad ? "notice bad" : "notice"} role={bad ? "alert" : "status"}>
    <b>{title}</b>
    {children}
  </div>
);

/** The line under a button. It keeps its place, so nothing moves when the text changes. */
export const Hint = ({ children }: { children: React.ReactNode }) => (
  <p className="hint" role="status">
    {children}
  </p>
);

/** When we can't tell whether a payment went through, checking comes before trying again. */
export const ProblemNotice = ({ problem, check }: { problem?: Problem; check?: () => void }) =>
  problem && (
    <Notice bad title={problem.title}>
      {problem.text}
      {problem.unsure && check && (
        <button className="btn full mt-5" onClick={check}>
          Check again
        </button>
      )}
    </Notice>
  );

export const CantLoad = ({ title, retry }: { title: string; retry: () => void }) => (
  <Paper title={title}>
    <Notice bad title="Stellar did not answer.">
      Your money is safe.
    </Notice>
    <div className="cta">
      <button className="btn" onClick={retry}>
        Try again
      </button>
    </div>
  </Paper>
);

export const Skeleton = ({ w = "100%", h = 18 }: { w?: string; h?: number | string }) => (
  <span className="skeleton" style={{ width: w, height: h }} />
);
export const PaperSkeleton = ({ lines }: { lines: number[] }) => (
  <Paper title={<Skeleton w="150px" h={22} />} side={<Skeleton w="80px" />}>
    <div className="mt-5 grid gap-[18px]">
      {lines.map((h, i) => (
        <Skeleton key={i} h={h} />
      ))}
    </div>
  </Paper>
);

/** The heading of a page that is still loading. */
export const TitleSkeleton = ({ children }: { children?: React.ReactNode }) => (
  <div className="title">
    <h1>
      <Skeleton w="260px" h="1lh" />
    </h1>
    {children}
  </div>
);

export const Brand = () => (
  <Link className="brand" href="/">
    <Image src="/logo.png" alt="" width={36} height={36} unoptimized />
    FairPay
  </Link>
);

export const Footer = () => (
  <footer className="footer">
    <div className="wrap flex flex-wrap items-center gap-x-6">
      <span className="py-2">Stellar test network. No real money.</span>
      <Link className="link underline" href="/apps/new">
        Add your app
      </Link>
      <SnowSwitch />
    </div>
  </footer>
);

/** The top bar of pages that anybody can open. */
export const PublicNav = ({ children }: { children?: React.ReactNode }) => (
  <div className="wrap">
    <nav className="nav">
      <Brand />
      {children}
    </nav>
  </div>
);

type PublicPageProps = { nav?: React.ReactNode; children: React.ReactNode; below?: React.ReactNode };
/** A public page with one narrow column. `below` is as wide as the screen. */
export const PublicPage = ({ nav, children, below }: PublicPageProps) => (
  <>
    <PublicNav>{nav}</PublicNav>
    <main className="main">
      <div className="wrap slim">{children}</div>
    </main>
    {below}
    <Footer />
  </>
);
