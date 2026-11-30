"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { PartyPopper, RotateCcw, type LucideIcon } from "lucide-react";
import { toast } from "sonner";

import { useUiPreferences } from "@/components/ui-preferences-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { CelebrationEffects, EFFECT_DURATION_MS, playCelebrationSound } from "./effects";
import {
  closeCelebration,
  getCurrent,
  subscribe,
  type CelebrationEvent,
  type CelebrationKind,
} from "./store";

/** Texts per milestone. Add an entry here to support a new one. */
const CELEBRATIONS: Record<
  CelebrationKind,
  { icon: LucideIcon; headline: string; toast: string; messages: string[] }
> = {
  hired: {
    icon: PartyPopper,
    headline: "CONGRATULATIONS! YOU GOT HIRED!",
    toast: "Marked as Hired. Congratulations!",
    messages: [
      "You did it! Your hard work paid off!",
      "A new opportunity awaits!",
      "Another milestone unlocked!",
      "Here's to your next chapter!",
    ],
  },
};

/** The same event always shows the same supporting line (stable across re-renders). */
function messageFor(event: CelebrationEvent) {
  const { messages } = CELEBRATIONS[event.kind];
  let hash = 0;
  for (const ch of event.id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return messages[hash % messages.length];
}

/**
 * Mounted once in the app shell. Plays the celebration for the current event
 * using the account's settings (or the settings being previewed).
 */
export function MilestoneCelebration() {
  const router = useRouter();
  const saved = useUiPreferences().celebration;
  const event = useSyncExternalStore(subscribe, getCurrent, () => null);
  // Each replay remounts the effects, which restarts them.
  const [run, setRun] = useState(0);
  const prefs = event?.preview ?? saved;
  const showEffects = !!event && prefs.enabled;
  const showDialog = showEffects && prefs.message;

  useEffect(() => {
    if (!event) return;
    if (!prefs.enabled) {
      // Celebrations are turned off: plain confirmation only.
      toast.success(CELEBRATIONS[event.kind].toast);
      closeCelebration();
      return;
    }
    if (prefs.sound) playCelebrationSound();
    if (!prefs.message) {
      // Effects only: confirm with a toast and clear when the effects end.
      toast.success(CELEBRATIONS[event.kind].toast);
      const timer = window.setTimeout(closeCelebration, EFFECT_DURATION_MS);
      return () => window.clearTimeout(timer);
    }
    // Deliberately keyed on the event and replay count only: saved settings
    // changing mid-celebration must not replay sound or toasts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event?.id, run]);

  const config = event ? CELEBRATIONS[event.kind] : null;
  const Icon = config?.icon ?? PartyPopper;

  return (
    <>
      {showEffects ? (
        <CelebrationEffects
          key={`${event.id}:${run}`}
          style={prefs.style}
          intensity={prefs.intensity}
        />
      ) : null}
      <Dialog open={showDialog} onOpenChange={(open) => !open && closeCelebration()}>
        <DialogContent className="sm:max-w-md" showCloseButton>
          <DialogHeader className="items-center text-center">
            <div className="relative mb-2 flex size-16 items-center justify-center">
              <span
                key={`ring:${run}`}
                className="celebrate-ring absolute inset-0 rounded-full bg-emerald-500/25"
                aria-hidden
              />
              <span
                key={`icon:${run}`}
                className="celebrate-pop relative flex size-16 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              >
                <Icon className="size-8" />
              </span>
            </div>
            <DialogTitle className="text-center text-xl leading-tight font-bold tracking-tight sm:text-2xl">
              {config?.headline}
            </DialogTitle>
            <DialogDescription className="text-center">
              {event ? (
                <>
                  <span className="block text-base text-foreground">
                    {messageFor(event)}
                  </span>
                  {event.detail ? (
                    <span className="mt-1 block">{event.detail}</span>
                  ) : null}
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:justify-center">
            <Button
              variant="ghost"
              onClick={() => setRun((n) => n + 1)}
              aria-label="Replay celebration"
            >
              <RotateCcw /> Replay
            </Button>
            {event?.preview ? null : (
              <Button
                variant="outline"
                onClick={() => {
                  closeCelebration();
                  router.push("/dashboard");
                }}
              >
                Go to dashboard
              </Button>
            )}
            <Button onClick={closeCelebration} autoFocus>
              {event?.preview ? "Close" : "Continue"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
