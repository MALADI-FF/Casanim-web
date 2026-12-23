import { describe, expect, it } from "vitest";
import { parseSearchParams, toQueryString } from "../lib/search-params";

describe("parseSearchParams", () => {
  it("falls back to safe defaults for garbage input", () => {
    const { params, form } = parseSearchParams({ date: "nope", time: "99:99", sort: "hax", city: "atlantis", price: "abc" });
    expect(form.date).toBe("");
    expect(form.time).toBe("");
    expect(params.cityId).toBe("casablanca");
    expect(params.priceMax).toBeUndefined();
  });
  it("ignores unknown amenities and disabled cities", () => {
    const { form } = parseSearchParams({ amenity: ["parking", "jetpack"], city: "rabat" });
    expect(form.amenities).toEqual(["parking"]);
    expect(form.city).toBe("casablanca");
  });
  it("round-trips through a query string", () => {
    const parsed = parseSearchParams({ q: "anfa", date: "2030-06-15", time: "19:00", sort: "price" });
    const qs = toQueryString(parsed.form);
    expect(qs).toContain("q=anfa");
    expect(qs).toContain("date=2030-06-15");
  });
});
