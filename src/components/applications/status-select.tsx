"use client";

import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";

import { updateApplicationStatus } from "@/actions/applications";
import { celebrateHire } from "@/components/celebrations/store";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  APPLICATION_STATUSES,
  APPLICATION_STATUS_COLORS,
  APPLICATION_STATUS_LABELS,
  APPLICATION_STATUS_STYLES,
  type ApplicationStatus,
} from "@/lib/constants";
import { cn } from "@/lib/utils";

interface StatusSelectProps {
  id: string;
  status: ApplicationStatus;
  size?: "sm" | "default";
  className?: string;
}

/** Inline status changer. Optimistic: the badge updates immediately and reverts on failure. */
export function StatusSelect({ id, status, size = "sm", className }: StatusSelectProps) {
  const [pending, start] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(status);

  return (
    <Select
      items={APPLICATION_STATUSES.map((s) => ({
        value: s,
        label: APPLICATION_STATUS_LABELS[s],
      }))}
      value={optimistic}
      onValueChange={(value) => {
        if (!value || value === optimistic) return;
        const next = value as ApplicationStatus;
        start(async () => {
          setOptimistic(next);
          const r = await updateApplicationStatus({ id, status: next });
          if (!r.ok) toast.error(r.error);
          else {
            // Only a saved change to Hired returns an event; a failed save never celebrates.
            if (r.data.celebrate) celebrateHire(r.data.celebrate);
            else toast.success(`Moved to ${APPLICATION_STATUS_LABELS[next]}`);
          }
        });
      }}
      disabled={pending}
    >
      <SelectTrigger
        size={size}
        aria-label="Change status"
        className={cn(
          "h-6 gap-1 rounded-4xl border-transparent px-2 text-xs font-medium [&_svg]:size-3",
          APPLICATION_STATUS_STYLES[optimistic],
          className,
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <span
          className="size-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: APPLICATION_STATUS_COLORS[optimistic] }}
        />
        <SelectValue />
      </SelectTrigger>
      {/* The menu renders in a portal, but React still bubbles its clicks to the
          table row, whose click opens the job. Stop them here so choosing a
          status changes the status and nothing else. */}
      <SelectContent
        align="start"
        alignItemWithTrigger={false}
        onClick={(e) => e.stopPropagation()}
      >
        {APPLICATION_STATUSES.map((s) => (
          <SelectItem key={s} value={s}>
            <span
              className="size-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: APPLICATION_STATUS_COLORS[s] }}
            />
            {APPLICATION_STATUS_LABELS[s]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
