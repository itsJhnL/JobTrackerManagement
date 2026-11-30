import { cache } from "react";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

/** The signed-in user, as stated by their verified access token. */
export interface AuthUser {
  id: string;
  email?: string;
  /** Supabase user_metadata: small per-user settings that follow the account. */
  user_metadata: Record<string, unknown>;
}

/**
 * Reads the user from the access token after verifying its signature locally
 * (the project signs tokens with an asymmetric key, so no auth-server round
 * trip is needed; supabase-js falls back to one if the key type ever changes).
 * Never uses getSession() alone, which does not verify anything.
 *
 * Trade-off: a session revoked elsewhere stays usable until its token expires
 * (one hour at most). Every data read and write still goes through Row Level
 * Security in the database with that same token.
 */
async function readUser(): Promise<AuthUser | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return null;
  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : undefined,
    user_metadata: (claims.user_metadata as Record<string, unknown> | undefined) ?? {},
  };
}

/**
 * Returns the authenticated user or null. Memoised per request so layouts,
 * pages and data helpers in the same render share one lookup.
 */
export const getCurrentUser = cache(readUser);

/** Redirects to /login when there is no session. Use in protected layouts and pages. */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/**
 * For server actions and route handlers: returns the user and a client, or throws.
 * Throwing (instead of redirecting) keeps action results serialisable.
 */
export async function requireUserForAction() {
  const [supabase, user] = await Promise.all([createClient(), getCurrentUser()]);
  if (!user) throw new UnauthorizedError();
  return { user, supabase };
}

export class UnauthorizedError extends Error {
  constructor() {
    super("You need to be signed in to do that.");
    this.name = "UnauthorizedError";
  }
}
