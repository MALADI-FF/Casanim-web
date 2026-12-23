/* eslint-disable @next/next/no-img-element -- pitch photos come from Supabase Storage / local SVG illustrations; sizing is controlled by CSS. */
import type { PitchImage as PitchImageData } from "../../domain/types";

export function PitchImage({
  image,
  priority = false,
  sizes,
}: {
  image: PitchImageData | undefined;
  priority?: boolean;
  sizes?: string;
}) {
  if (!image) return <div className="cz-skeleton" style={{ width: "100%", height: "100%" }} aria-hidden />;
  return (
    <img
      src={image.url}
      alt={image.alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      sizes={sizes}
      width={1200}
      height={800}
    />
  );
}
