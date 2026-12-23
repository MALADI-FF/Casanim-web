"use client";

import { LocateFixed, MapPin, X } from "lucide-react";
import { useState } from "react";
import type { Neighbourhood } from "../../config/cities";
import { useT } from "../../i18n/provider";

type Status = "idle" | "locating" | "denied" | "unsupported";

/**
 * Location for distance sorting. Uses the browser geolocation when permitted; otherwise the customer
 * picks a neighbourhood manually. Coordinates are only placed in this page's query string.
 */
export function LocationControl({
  neighbourhoods,
  near,
  lat,
  lng,
}: {
  neighbourhoods: Neighbourhood[];
  near: string;
  lat: string;
  lng: string;
}) {
  const { t, locale } = useT();
  const [status, setStatus] = useState<Status>("idle");
  const usingGps = Boolean(lat && lng && !near);

  const submit = (el: HTMLElement | null) => {
    const form = el?.closest("form");
    form?.requestSubmit();
  };
  const setField = (form: HTMLFormElement, name: string, value: string) => {
    const input = form.elements.namedItem(name) as HTMLInputElement | null;
    if (input) input.value = value;
  };

  const locateMe = (button: HTMLButtonElement) => {
    const form = button.closest("form");
    if (!form) return;
    if (!("geolocation" in navigator)) {
      setStatus("unsupported");
      return;
    }
    setStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setField(form, "lat", pos.coords.latitude.toFixed(5));
        setField(form, "lng", pos.coords.longitude.toFixed(5));
        setField(form, "near", "");
        setField(form, "sort", "distance");
        setStatus("idle");
        form.requestSubmit();
      },
      () => setStatus("denied"),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  };

  const clear = (button: HTMLButtonElement) => {
    const form = button.closest("form");
    if (!form) return;
    setField(form, "lat", "");
    setField(form, "lng", "");
    setField(form, "near", "");
    setField(form, "sort", "rating");
    form.requestSubmit();
  };

  return (
    <fieldset className="cz-filter-group" style={{ border: 0, margin: 0, padding: 0 }}>
      <legend className="cz-label" style={{ padding: 0, marginBlockEnd: 8 }}>{t("location.title")}</legend>
      <input type="hidden" name="lat" defaultValue={lat} />
      <input type="hidden" name="lng" defaultValue={lng} />

      <button
        type="button"
        className="cz-btn cz-btn--outline cz-btn--sm"
        onClick={(e) => locateMe(e.currentTarget)}
        disabled={status === "locating"}
      >
        <LocateFixed size={16} aria-hidden />
        {status === "locating" ? t("location.locating") : t("location.useMine")}
      </button>

      {(status === "denied" || status === "unsupported") && (
        <p className="cz-notice cz-notice--warning cz-small" role="status">
          {status === "denied" ? t("location.denied") : t("location.unsupported")}
        </p>
      )}

      <label className="cz-field">
        <span className="cz-help">{t("location.choose")}</span>
        <select
          className="cz-select"
          name="near"
          defaultValue={near}
          onChange={(e) => {
            const form = e.currentTarget.form;
            if (form) {
              setField(form, "lat", "");
              setField(form, "lng", "");
              if (e.currentTarget.value) setField(form, "sort", "distance");
            }
            submit(e.currentTarget);
          }}
        >
          <option value="">{t("location.pick")}</option>
          {neighbourhoods.map((n) => (
            <option key={n.id} value={n.id}>
              {n.name[locale]}
            </option>
          ))}
        </select>
      </label>

      {(usingGps || near) && (
        <div className="cz-row cz-row--between">
          <span className="cz-small" style={{ fontWeight: 600, color: "var(--cz-green-2)" }}>
            <MapPin size={14} aria-hidden style={{ verticalAlign: -2 }} />{" "}
            {usingGps
              ? t("location.active")
              : t("location.near", { place: neighbourhoods.find((n) => n.id === near)?.name[locale] ?? near })}
          </span>
          <button type="button" className="cz-btn cz-btn--ghost cz-btn--sm" onClick={(e) => clear(e.currentTarget)}>
            <X size={14} aria-hidden /> {t("location.clear")}
          </button>
        </div>
      )}
    </fieldset>
  );
}
