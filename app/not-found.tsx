import Link from "next/link";
import { PublicPage } from "@/components/parts";

export default function NotFound() {
  return (
    <PublicPage>
      <h1>There is no page here</h1>
      <p className="lead">The link may be old or typed wrong.</p>
      <div className="cta">
        <Link className="btn" href="/">
          Go to the front page
        </Link>
      </div>
    </PublicPage>
  );
}
