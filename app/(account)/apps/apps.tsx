"use client";
import Link from "next/link";
import { Dashboard } from "@/components/dashboard";
import { Shell } from "@/components/shell";

export const MyApps = () => (
  <Shell>
    {(me) =>
      me.owned.length ? (
        <Dashboard id={me.owned.at(-1)!} me={me} />
      ) : (
        <>
          <h1>Get paid by your subscribers</h1>
          <p className="lead">Add a name and a price. Get a link to share.</p>
          <div className="cta">
            <Link className="btn" href="/apps/new">
              Add my app
            </Link>
          </div>
        </>
      )
    }
  </Shell>
);
