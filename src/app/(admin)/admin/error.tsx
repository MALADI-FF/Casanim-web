"use client";

export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="ca-error" role="alert">
      <b>Something went wrong while loading this page.</b>
      <span>{error.digest ? `Reference ${error.digest}. ` : ""}Your data was not changed.</span>
      <button type="button" className="ca-btn ca-btn-primary" onClick={reset}>Try again</button>
    </div>
  );
}
