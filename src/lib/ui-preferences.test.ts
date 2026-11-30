import { describe, expect, it } from "vitest";

import {
  DEFAULT_UI_PREFERENCES,
  customLogoPath,
  customLogoUrl,
  parseUiPreferences,
  sniffImageType,
} from "./ui-preferences";

describe("parseUiPreferences", () => {
  it("returns the defaults for a new account", () => {
    expect(parseUiPreferences({})).toEqual(DEFAULT_UI_PREFERENCES);
    expect(parseUiPreferences(null)).toEqual(DEFAULT_UI_PREFERENCES);
    expect(DEFAULT_UI_PREFERENCES.celebration).toEqual({
      enabled: true,
      style: "confetti_fireworks",
      intensity: "normal",
      sound: false,
      message: true,
    });
  });

  it("reads saved values", () => {
    const p = parseUiPreferences({
      ui: {
        logo: { kind: "builtin", id: "rocket" },
        celebration: {
          enabled: false,
          style: "fireworks",
          intensity: "festive",
          sound: true,
          message: false,
        },
      },
    });
    expect(p.logo).toEqual({ kind: "builtin", id: "rocket" });
    expect(p.celebration).toEqual({
      enabled: false,
      style: "fireworks",
      intensity: "festive",
      sound: true,
      message: false,
    });
  });

  it("reads a custom logo and its version", () => {
    expect(
      parseUiPreferences({ ui: { logo: { kind: "custom", v: 1764500000000 } } }).logo,
    ).toEqual({
      kind: "custom",
      v: 1764500000000,
    });
  });

  it("never trusts malformed metadata", () => {
    const p = parseUiPreferences({
      ui: {
        logo: { kind: "custom", v: "https://evil.example/x.png" },
        celebration: { enabled: "yes", style: "lasers", intensity: 11, sound: 1 },
      },
    });
    expect(p).toEqual(DEFAULT_UI_PREFERENCES);
    expect(parseUiPreferences({ ui: "nope" })).toEqual(DEFAULT_UI_PREFERENCES);
    expect(
      parseUiPreferences({ ui: { logo: { kind: "builtin", id: "<script>" } } }).logo,
    ).toEqual({
      kind: "builtin",
      id: "briefcase",
    });
  });
});

describe("logo files", () => {
  it("keeps each user's logo in their own folder", () => {
    expect(customLogoPath("user-1")).toBe("user-1/branding/logo");
    expect(customLogoUrl(42)).toBe("/api/branding/logo?v=42");
  });

  it("recognises images by their bytes, not their name", () => {
    expect(
      sniffImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    ).toBe("image/png");
    expect(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffImageType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(
      sniffImageType(new TextEncoder().encode("<!doctype html><script>")),
    ).toBeNull();
    expect(sniffImageType(new Uint8Array([]))).toBeNull();
  });
});
