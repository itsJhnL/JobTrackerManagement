"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  fail,
  fromUnknownError,
  fromZodError,
  ok,
  type ActionResult,
} from "@/lib/action-result";
import { requireUserForAction } from "@/lib/auth";
import {
  BUILTIN_LOGOS,
  CELEBRATION_INTENSITIES,
  CELEBRATION_STYLES,
  UI_PREFERENCES_KEY,
  customLogoPath,
  type UiPreferences,
} from "@/lib/ui-preferences";

const schema = z.object({
  logo: z.union([
    z.object({ kind: z.literal("builtin"), id: z.enum(BUILTIN_LOGOS) }),
    z.object({ kind: z.literal("custom"), v: z.number().int().positive() }),
  ]),
  celebration: z.object({
    enabled: z.boolean(),
    style: z.enum(CELEBRATION_STYLES),
    intensity: z.enum(CELEBRATION_INTENSITIES),
    sound: z.boolean(),
    message: z.boolean(),
  }),
});

/**
 * Saves the logo choice and celebration settings to the account
 * (`user_metadata.ui`), then refreshes the session so the new values are in
 * the token this device uses straight away. Other devices pick them up when
 * they sign in or their token renews (within the hour).
 */
export async function updateUiPreferences(
  input: unknown,
): Promise<ActionResult<UiPreferences>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const prefs: UiPreferences = parsed.data;

  try {
    const { user, supabase } = await requireUserForAction();

    if (prefs.logo.kind === "custom") {
      // Only point at an uploaded logo that actually exists.
      const { data: found } = await supabase.storage
        .from("documents")
        .list(`${user.id}/branding`, { search: "logo", limit: 1 });
      if (!found?.some((f) => f.name === "logo"))
        return fail("Upload a logo first, then save.");
    }

    const { error } = await supabase.auth.updateUser({
      data: { [UI_PREFERENCES_KEY]: prefs },
    });
    if (error) return fail(error.message);
    const { error: refreshError } = await supabase.auth.refreshSession();
    if (refreshError) return fail(refreshError.message);

    if (prefs.logo.kind === "builtin") {
      // Best effort: an unused upload is not kept around.
      await supabase.storage.from("documents").remove([customLogoPath(user.id)]);
    }

    revalidatePath("/", "layout");
    return ok(prefs);
  } catch (e) {
    return fromUnknownError(e);
  }
}
