/* eslint-disable @next/next/no-img-element -- remote photo hosts vary; sizing is controlled by CSS. */
export function PhotoThumb({ path, alt }: { path: string; alt?: string | null }) {
  if (/^https?:\/\//i.test(path)) return <img className="ca-photo" src={path} alt={alt || "Pitch photo"} loading="lazy" decoding="async" />;
  return <div className="ca-photo ca-photo-missing" title={path}>Preview unavailable<small>{path.split("/").pop()}</small></div>;
}
