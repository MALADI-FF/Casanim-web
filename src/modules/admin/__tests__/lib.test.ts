import { describe, expect, it } from "vitest";
import { cleanSearch, isUuid, isoDate, oneOf, pageParam, param, withParams } from "../lib/params";
import { casablancaDayRange, fmtMoney, relativeTime } from "../lib/format";

describe("admin params", () => {
  it("reads first non-empty value and trims", () => {
    expect(param({ q: " abc " }, "q")).toBe("abc");
    expect(param({ q: ["x", "y"] }, "q")).toBe("x");
    expect(param({ q: "  " }, "q")).toBeUndefined();
  });
  it("sanitises page numbers", () => {
    expect(pageParam({})).toBe(1);
    expect(pageParam({ page: "-4" })).toBe(1);
    expect(pageParam({ page: "abc" })).toBe(1);
    expect(pageParam({ page: "7" })).toBe(7);
  });
  it("only accepts allowed option values", () => {
    expect(oneOf("approved", ["approved", "rejected"] as const)).toBe("approved");
    expect(oneOf("drop table", ["approved"] as const)).toBeUndefined();
  });
  it("validates uuids and dates", () => {
    expect(isUuid("50415223-55fb-4fa4-b4c0-9d457d741594")).toBe(true);
    expect(isUuid("1; drop")).toBe(false);
    expect(isoDate("2026-12-24")).toBe("2026-12-24");
    expect(isoDate("24/12/2026")).toBeUndefined();
  });
  it("removes PostgREST control characters from search text", () => {
    expect(cleanSearch("a,b)or(c.eq.1")).not.toMatch(/[,()]/);
    expect(cleanSearch(undefined)).toBe("");
  });
  it("builds query strings with overrides", () => {
    expect(withParams({ q: "x", page: "2" }, { page: "3" })).toBe("?q=x&page=3");
    expect(withParams({ q: "x", page: "2" }, { page: undefined })).toBe("?q=x");
  });
});

describe("admin format", () => {
  it("formats MAD", () => {
    expect(fmtMoney(1234.5)).toBe("1,234.5 DH");
    expect(fmtMoney("x")).toBe("—");
  });
  it("computes a 24h Casablanca day range", () => {
    const r = casablancaDayRange(new Date("2026-12-24T10:00:00Z"));
    expect(r.day).toBe("2026-12-24");
    expect(new Date(r.end).valueOf() - new Date(r.start).valueOf()).toBe(86_400_000);
  });
  it("describes relative times", () => {
    const now = Date.parse("2026-12-24T12:00:00Z");
    expect(relativeTime("2026-12-24T11:00:00Z", now)).toBe("1h ago");
    expect(relativeTime(null, now)).toBe("—");
  });
});
