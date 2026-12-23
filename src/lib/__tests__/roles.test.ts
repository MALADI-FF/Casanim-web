import { describe, expect, it } from "vitest";
import { roleFromAppMetadata, roleFromProfileRole } from "../auth/roles";
import { homeForRole } from "../auth/types";

describe("CASANIM role mapping", () => {
  it("uses the database role enum without collapsing staff and managers", () => {
    expect(roleFromProfileRole("customer")).toBe("customer");
    expect(roleFromProfileRole("partner_manager")).toBe("partner_manager");
    expect(roleFromProfileRole("partner_staff")).toBe("partner_staff");
    expect(roleFromProfileRole("super_admin")).toBe("super_admin");
  });

  it("fails closed for unknown database roles", () => {
    expect(roleFromProfileRole("admin")).toBe("customer");
    expect(roleFromProfileRole("owner")).toBe("customer");
    expect(roleFromProfileRole(null)).toBe("customer");
  });

  it("routes each role to the correct shared-app area", () => {
    expect(homeForRole("customer")).toBe("/account");
    expect(homeForRole("partner_manager")).toBe("/partner");
    expect(homeForRole("partner_staff")).toBe("/partner");
    expect(homeForRole("super_admin")).toBe("/admin");
  });

  it("supports trusted legacy app metadata only as a fallback", () => {
    expect(roleFromAppMetadata({ role: "admin" })).toBe("super_admin");
    expect(roleFromAppMetadata({ role: "partner" })).toBe("partner_manager");
    expect(roleFromAppMetadata({ role: "customer" })).toBe("customer");
    expect(roleFromAppMetadata({ role: "unknown" })).toBe("customer");
  });
});
