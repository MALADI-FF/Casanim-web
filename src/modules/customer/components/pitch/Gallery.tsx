"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { PitchImage as PitchImageData } from "../../domain/types";
import { useT } from "../../i18n/provider";
import { PitchImage } from "../ui/PitchImage";

/** Accessible photo gallery: arrows, thumbnails, and a live label for the current photo. */
export function Gallery({ images, demoNote }: { images: PitchImageData[]; demoNote?: boolean }) {
  const { t } = useT();
  const [index, setIndex] = useState(0);
  const total = images.length;
  const current = images[index];

  if (total === 0) {
    return <div className="cz-gallery__main" role="img" aria-label={t("pitch.gallery.label")} />;
  }

  const go = (next: number) => setIndex((next + total) % total);

  return (
    <section className="cz-gallery" aria-label={t("pitch.gallery.label")}>
      <div className="cz-gallery__main" style={{ position: "relative" }}>
        <PitchImage image={current} priority sizes="(max-width: 1000px) 100vw, 760px" />
        {total > 1 && (
          <>
            <button
              type="button"
              className="cz-iconbtn"
              style={{ position: "absolute", insetInlineStart: 12, insetBlockStart: "50%", transform: "translateY(-50%)" }}
              onClick={() => go(index - 1)}
              aria-label={t("pitch.gallery.prev")}
            >
              <ChevronLeft size={20} aria-hidden className="cz-flip" />
            </button>
            <button
              type="button"
              className="cz-iconbtn"
              style={{ position: "absolute", insetInlineEnd: 12, insetBlockStart: "50%", transform: "translateY(-50%)" }}
              onClick={() => go(index + 1)}
              aria-label={t("pitch.gallery.next")}
            >
              <ChevronRight size={20} aria-hidden className="cz-flip" />
            </button>
          </>
        )}
      </div>
      <p className="cz-small cz-muted" aria-live="polite">
        {t("pitch.gallery.photo", { n: index + 1, total })}
        {demoNote ? ` · ${t("pitch.gallery.demoNote")}` : ""}
      </p>
      {total > 1 && (
        <div className="cz-gallery__thumbs">
          {images.map((img, i) => (
            <button
              key={img.url}
              type="button"
              aria-current={i === index}
              aria-label={t("pitch.gallery.photo", { n: i + 1, total })}
              onClick={() => setIndex(i)}
            >
              <PitchImage image={img} sizes="160px" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
