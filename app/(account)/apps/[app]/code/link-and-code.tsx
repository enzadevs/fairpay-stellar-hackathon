"use client";
import Link from "next/link";
import { useRead } from "@/components/hooks";
import { CantLoad, Notice, Paper, PaperSkeleton } from "@/components/parts";
import { Shell } from "@/components/shell";
import { CopyButton, ProofSnippet, Snippet, useSite } from "@/components/snippet";
import { getApp } from "@/lib/chain";
import { webAddress } from "@/lib/format";

export const LinkAndCode = ({ id }: { id: number }) => <Shell width="medium">{() => <Ready id={id} />}</Shell>;

function Ready({ id }: { id: number }) {
  const { data: app, failed, done, reload } = useRead(getApp, id);
  const link = `${useSite()}/s/${id}`;
  if (failed) return <CantLoad title="We can't load this app" retry={reload} />;
  if (!done) return <PaperSkeleton lines={[40, 52, 180]} />;
  if (!app) return <Notice title="This app isn't here.">The link may be wrong.</Notice>;
  return (
    <>
      <h1 className="break-words">{app.name} is ready</h1>
      <div className="mt-7">
        <Paper title="Your subscribe link">
          <p className="mt-4">Share it with people.</p>
          <div className="copy items-center">
            <code>{link}</code>
            <CopyButton text={link} />
          </div>
        </Paper>
        <Paper title="Code for your app">
          <p className="mt-4 mb-3.5">
            Run it from your open button. It only works on {webAddress(app.url)?.host ?? "your own site"}.
          </p>
          <Snippet app={id} copy />
        </Paper>
        <Paper title="Check it on your server" side="Optional">
          <p className="mt-4 mb-3.5">
            Do you keep something valuable, like files or paid videos? A visitor can change what their own browser says.
            A proof can&apos;t be faked.
          </p>
          <ProofSnippet app={id} />
          <p className="small muted mt-3.5">Check it within 5 minutes and accept it once. Keep one account for each customer.</p>
        </Paper>
        <Paper title="Test it">
          <p className="mt-4">Open your link in a private window and subscribe with test dollars.</p>
          <div className="cta">
            <Link className="btn" href={`/apps/${id}`}>
              Go to my app
            </Link>
          </div>
        </Paper>
      </div>
    </>
  );
}
