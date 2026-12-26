import { describe, expect, it } from "vitest";
import { canRegisterOfflinePages } from "./offlinePages";

describe("offline page registration safety", () => {
  it("allows the published cashier app and custom domains", () => {
    for (const host of ["parts-pal-hub.lovable.app", "shop.example.com", "preview-v2--shop.example.com"]) {
      expect(canRegisterOfflinePages(true, host, false, "")).toBe(true);
    }
  });
  it("never registers in development, iframe previews, or when switched off", () => {
    expect(canRegisterOfflinePages(false, "localhost", false, "")).toBe(false);
    expect(canRegisterOfflinePages(true, "parts-pal-hub.lovable.app", true, "")).toBe(false);
    expect(canRegisterOfflinePages(true, "parts-pal-hub.lovable.app", false, "?sw=off")).toBe(false);
    expect(canRegisterOfflinePages(true, "", false, "", "file:")).toBe(false);
  });
  it.each([
    "id-preview--065993c9-7550-4c31-bf9e-75a52b05c182.lovable.app",
    "preview-v2--shop.lovable.app", "id-preview-3--shop.gpt-eng.com",
    "preview--shop.gptengineer.run", "project--shop-dev.lovable.app",
    "project--shop-dev.gpt-eng.com", "lovableproject.com", "shop.lovableproject.com",
    "lovableproject-dev.com", "shop.lovableproject-dev.com", "beta.lovable.dev",
    "shop.beta.lovable.dev", "ID-PREVIEW--SHOP.LOVABLE.APP",
  ])("refuses production-built preview host %s", (hostname) => {
    expect(canRegisterOfflinePages(true, hostname, false, "")).toBe(false);
  });
});