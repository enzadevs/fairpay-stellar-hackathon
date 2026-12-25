"use client";
import { useEffect } from "react";
import { PublicPage } from "@/components/parts";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <PublicPage>
      <h1>This page stopped working</h1>
      <p className="lead">It&apos;s our fault. Your money is safe.</p>
      <div className="cta">
        <button className="btn" onClick={retry}>
          Load it again
        </button>
      </div>
    </PublicPage>
  );
}
