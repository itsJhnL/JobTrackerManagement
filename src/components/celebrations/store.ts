"use client";

import type { HireEvent } from "@/lib/hire-event";
import type { CelebrationPreferences } from "@/lib/ui-preferences";

/**
 * Milestone celebrations.
 *
 * A celebration is driven by an event, never by state on a page: a server
 * action returns an event only after the change was saved, and the caller
 * passes it to celebrate(). Each event id is shown once, so re-renders,
 * refreshes, reopening a record and retries can never repeat it, and a failed
 * save (which returns no event) never shows it.
 *
 * To add a milestone: add its kind here and its texts in CELEBRATIONS
 * (milestone-celebration.tsx), then return an event from the server action.
 */
export type CelebrationKind = "hired";

export interface CelebrationEvent {
  /** Unique per occurrence; the once-only guard keys on it. */
  id: string;
  kind: CelebrationKind;
  /** e.g. "QA Engineer at Acme". */
  detail?: string;
  /** Settings preview: plays with these settings and skips the once-only guard. */
  preview?: CelebrationPreferences;
}

let current: CelebrationEvent | null = null;
const seen = new Set<string>();
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getCurrent() {
  return current;
}

/** Shows a celebration once. Ignores null (nothing was saved) and repeats. */
export function celebrate(event: CelebrationEvent | null | undefined) {
  if (!event) return;
  if (!event.preview) {
    if (seen.has(event.id)) return;
    seen.add(event.id);
  }
  current = event;
  emit();
}

export function closeCelebration() {
  current = null;
  emit();
}

/** Call with what a server action returned after a change to Hired. */
export function celebrateHire(event: HireEvent | null | undefined) {
  if (!event) return;
  celebrate({
    id: event.id,
    kind: "hired",
    detail: `${event.jobTitle} at ${event.company}`,
  });
}

/** Plays the Hired celebration from Settings with the settings being edited. */
export function previewCelebration(preferences: CelebrationPreferences) {
  celebrate({
    id: `preview:${Date.now()}`,
    kind: "hired",
    detail: "Your next role at your next company",
    preview: preferences,
  });
}
