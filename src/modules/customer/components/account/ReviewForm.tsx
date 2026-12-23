"use client";

import { useState } from "react";
import { submitReviewAction } from "../../actions/reviews-support";
import { useT } from "../../i18n/provider";
import { ActionForm, SubmitButton } from "../ui/ActionForm";
import { RatingInput } from "../ui/RatingInput";

export interface ReviewFormProps {
  bookingReference: string;
  existing?: { pitchRating: number; facilityRating: number; comment: string; photos: string[] } | null;
}

/** Create or edit the single review a customer may leave per pitch. Reviews publish automatically. */
export function ReviewForm({ bookingReference, existing }: ReviewFormProps) {
  const { t } = useT();
  const [kept, setKept] = useState<string[]>(existing?.photos ?? []);

  return (
    <ActionForm action={submitReviewAction} successKey="reviews.published">
      <input type="hidden" name="bookingReference" value={bookingReference} />
      <div className="cz-form-grid">
        <RatingInput name="pitchRating" label={t("reviews.pitchRating")} defaultValue={existing?.pitchRating ?? 0} />
        <RatingInput name="facilityRating" label={t("reviews.facilityRating")} defaultValue={existing?.facilityRating ?? 0} />
      </div>
      <label className="cz-field">
        <span className="cz-label">{t("reviews.comment")}</span>
        <textarea
          className="cz-textarea"
          name="comment"
          rows={4}
          maxLength={1200}
          defaultValue={existing?.comment ?? ""}
          placeholder={t("reviews.comment.placeholder")}
        />
      </label>
      {kept.length > 0 && (
        <div className="cz-review__photos">
          {kept.map((src) => (
            <label key={src} className="cz-check">
              <input type="hidden" name="keepPhoto" value={src} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" width={96} height={72} />
              <button type="button" className="cz-btn cz-btn--ghost cz-btn--sm" onClick={() => setKept(kept.filter((k) => k !== src))}>
                {t("action.remove")}
              </button>
            </label>
          ))}
        </div>
      )}
      <label className="cz-field">
        <span className="cz-label">{t("reviews.photos")}</span>
        <input className="cz-input" type="file" name="photos" accept="image/*" multiple />
      </label>
      <p className="cz-small cz-muted">{t("reviews.autoPublish")}</p>
      <SubmitButton className="cz-btn">{existing ? t("reviews.update") : t("reviews.submit")}</SubmitButton>
    </ActionForm>
  );
}
