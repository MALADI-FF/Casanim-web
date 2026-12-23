import Link from "next/link";

/** CASANIM wordmark: green dot with a red accent, matching the supplied visual direction. */
export function Logo({ label }: { label: string }) {
  return (
    <Link href="/" className="cz-logo" aria-label={label}>
      <span className="cz-logo__dot" aria-hidden />
      CASANIM
    </Link>
  );
}
