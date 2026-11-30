"use client";

import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { useSidebar } from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/**
 * Header button that collapses or expands the sidebar. The icon is a small
 * drawing of the layout itself: its left panel is wide while the sidebar is
 * open and shrinks to a thin bar when it is collapsed.
 */
export function SidebarToggle({ className }: { className?: string }) {
  const { state, isMobile, openMobile, toggleSidebar } = useSidebar();
  const open = isMobile ? openMobile : state === "expanded";
  const label = open ? "Collapse sidebar" : "Expand sidebar";

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            aria-expanded={open}
            data-sidebar="trigger"
            onClick={toggleSidebar}
            className={cn(
              "group/toggle text-muted-foreground hover:text-foreground",
              className,
            )}
          />
        }
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="size-[18px]"
        >
          <rect x="3" y="4" width="18" height="16" rx="3.5" />
          <rect
            x="6"
            y="7"
            width="5"
            height="10"
            rx="1.25"
            fill="currentColor"
            stroke="none"
            className={cn(
              "origin-left transition-transform duration-200 ease-out [transform-box:fill-box] motion-reduce:transition-none",
              open
                ? "scale-x-100 group-hover/toggle:scale-x-[0.6]"
                : "scale-x-[0.3] group-hover/toggle:scale-x-[0.7]",
            )}
          />
        </svg>
      </TooltipTrigger>
      <TooltipContent className="flex items-center gap-2">
        {label}
        <Kbd className="hidden md:inline-flex">Ctrl B</Kbd>
      </TooltipContent>
    </Tooltip>
  );
}
