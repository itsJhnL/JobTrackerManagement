/**
 * Personalisation that follows the account: the app logo and how milestone
 * celebrations behave.
 *
 * Stored in the Supabase Auth user's `user_metadata.ui`. That needs no schema
 * change, is only writable by the signed-in user, and travels inside the
 * session token, so the app shell can read it without a database query on
 * every page. Keep it small (a few hundred bytes): never put image data here.
 * Pure and unit tested.
 */

export const BUILTIN_LOGOS = [
  "briefcase",
  "rocket",
  "target",
  "compass",
  "sparkles",
  "trophy",
  "chart",
] as const;
export type BuiltinLogo = (typeof BUILTIN_LOGOS)[number];

export const BUILTIN_LOGO_LABELS: Record<BuiltinLogo, string> = {
  briefcase: "Briefcase (default)",
  rocket: "Rocket",
  target: "Target",
  compass: "Compass",
  sparkles: "Sparkles",
  trophy: "Trophy",
  chart: "Growth",
};

export type LogoPreference =
  | { kind: "builtin"; id: BuiltinLogo }
  /** An uploaded image in the user's private storage folder; `v` busts caches. */
  | { kind: "custom"; v: number };

export const CELEBRATION_STYLES = [
  "confetti_fireworks",
  "confetti",
  "fireworks",
] as const;
export type CelebrationStyle = (typeof CELEBRATION_STYLES)[number];
export const CELEBRATION_STYLE_LABELS: Record<CelebrationStyle, string> = {
  confetti_fireworks: "Confetti + fireworks",
  confetti: "Confetti only",
  fireworks: "Fireworks only",
};

export const CELEBRATION_INTENSITIES = ["subtle", "normal", "festive"] as const;
export type CelebrationIntensity = (typeof CELEBRATION_INTENSITIES)[number];
export const CELEBRATION_INTENSITY_LABELS: Record<CelebrationIntensity, string> = {
  subtle: "Subtle",
  normal: "Normal",
  festive: "Festive",
};

export interface CelebrationPreferences {
  enabled: boolean;
  style: CelebrationStyle;
  intensity: CelebrationIntensity;
  sound: boolean;
  /** Show the congratulations dialog; when off only the effects play. */
  message: boolean;
}

export interface UiPreferences {
  logo: LogoPreference;
  celebration: CelebrationPreferences;
}

export const DEFAULT_LOGO: LogoPreference = { kind: "builtin", id: "briefcase" };

export const DEFAULT_UI_PREFERENCES: UiPreferences = {
  logo: DEFAULT_LOGO,
  celebration: {
    enabled: true,
    style: "confetti_fireworks",
    intensity: "normal",
    sound: false,
    message: true,
  },
};

/** Key under `user_metadata`. */
export const UI_PREFERENCES_KEY = "ui";

function oneOf<T extends string>(values: readonly T[], value: unknown, fallback: T): T {
  return typeof value === "string" && (values as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function bool(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

/**
 * Reads preferences from `user_metadata`, tolerating anything missing or
 * malformed (metadata is user-writable, so it is never trusted as-is).
 */
export function parseUiPreferences(
  userMetadata: Record<string, unknown> | null | undefined,
): UiPreferences {
  const raw = (userMetadata?.[UI_PREFERENCES_KEY] ?? {}) as Record<string, unknown>;
  const logoRaw = (raw.logo ?? {}) as Record<string, unknown>;
  const c = (raw.celebration ?? {}) as Record<string, unknown>;
  const d = DEFAULT_UI_PREFERENCES.celebration;

  let logo: LogoPreference = DEFAULT_LOGO;
  if (logoRaw.kind === "custom" && typeof logoRaw.v === "number" && logoRaw.v > 0)
    logo = { kind: "custom", v: Math.floor(logoRaw.v) };
  else if (logoRaw.kind === "builtin")
    logo = { kind: "builtin", id: oneOf(BUILTIN_LOGOS, logoRaw.id, "briefcase") };

  return {
    logo,
    celebration: {
      enabled: bool(c.enabled, d.enabled),
      style: oneOf(CELEBRATION_STYLES, c.style, d.style),
      intensity: oneOf(CELEBRATION_INTENSITIES, c.intensity, d.intensity),
      sound: bool(c.sound, d.sound),
      message: bool(c.message, d.message),
    },
  };
}

/** Where the uploaded logo lives in the private `documents` bucket. */
export function customLogoPath(userId: string) {
  return `${userId}/branding/logo`;
}

/** URL the app shell uses for an uploaded logo (served to its owner only). */
export function customLogoUrl(v: number) {
  return `/api/branding/logo?v=${v}`;
}

export const LOGO_MAX_BYTES = 512 * 1024;

/** Detects PNG, JPEG or WebP from the file's first bytes (never the file name). */
export function sniffImageType(
  bytes: Uint8Array,
): "image/png" | "image/jpeg" | "image/webp" | null {
  const b = bytes;
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47)
    return "image/png";
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)
    return "image/jpeg";
  if (
    b.length >= 12 &&
    b[0] === 0x52 &&
    b[1] === 0x49 &&
    b[2] === 0x46 &&
    b[3] === 0x46 &&
    b[8] === 0x57 &&
    b[9] === 0x45 &&
    b[10] === 0x42 &&
    b[11] === 0x50
  )
    return "image/webp";
  return null;
}
