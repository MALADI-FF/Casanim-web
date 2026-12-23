import { describe, expect, it } from "vitest";
import { haversineKm } from "../geo";
import { formatMoney } from "../i18n/format";
import { safeNext } from "../auth/types";
import { roleFromAppMetadata } from "../auth/roles";

describe("geo", () => {
  it("computes realistic distances", () => {
    const casa = { latitude: 33.5731, longitude: -7.5898 };
    const rabat = { latitude: 34.0209, longitude: -6.8416 };
    const d = haversineKm(casa, rabat);
    expect(d).toBeGreaterThan(80);
    expect(d).toBeLessThan(95);
    expect(haversineKm(casa, casa)).toBe(0);
  });
});

describe("money", () => {
  it("always uses the Moroccan dirham", () => {
    expect(formatMoney(120, "fr")).toMatch(/DH/);
    expect(formatMoney(120, "en")).toMatch(/DH/);
    expect(formatMoney(120, "ar")).toMatch(/د\.م\./);
  });
});

describe("auth helpers", () => {
  it("only accepts same-site relative redirect targets", () => {
    expect(safeNext("/account/bookings")).toBe("/account/bookings");
    expect(safeNext("//evil.com")).toBe("/account");
    expect(safeNext("https://evil.com")).toBe("/account");
    expect(safeNext("/\\evil.com")).toBe("/account");
    expect(safeNext(null)).toBe("/account");
  });
  it("maps trusted legacy roles into the database role enum", () => {
    expect(roleFromAppMetadata({ role: "admin" })).toBe("super_admin");
    expect(roleFromAppMetadata({ role: "partner" })).toBe("partner_manager");
    expect(roleFromAppMetadata({ role: "root" })).toBe("customer");
    expect(roleFromAppMetadata(undefined)).toBe("customer");
  });
});
