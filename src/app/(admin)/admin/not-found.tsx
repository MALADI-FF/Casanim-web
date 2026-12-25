import Link from "next/link";

export default function AdminNotFound() {
  return (
    <div className="ca-empty"><b>Record not found</b><span>It may have been removed, or you may not have access to it.</span><Link className="ca-link" href="/admin">Back to overview</Link></div>
  );
}
