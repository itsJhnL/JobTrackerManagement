import {
  BriefcaseBusiness,
  Compass,
  Rocket,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  type LucideIcon,
} from "lucide-react";

import {
  customLogoUrl,
  type BuiltinLogo,
  type LogoPreference,
} from "@/lib/ui-preferences";
import { cn } from "@/lib/utils";

const BUILTIN: Record<BuiltinLogo, { icon: LucideIcon; className: string }> = {
  briefcase: { icon: BriefcaseBusiness, className: "bg-primary text-primary-foreground" },
  rocket: { icon: Rocket, className: "bg-violet-600 text-white" },
  target: { icon: Target, className: "bg-emerald-600 text-white" },
  compass: { icon: Compass, className: "bg-sky-600 text-white" },
  sparkles: { icon: Sparkles, className: "bg-amber-500 text-white" },
  trophy: { icon: Trophy, className: "bg-rose-600 text-white" },
  chart: { icon: TrendingUp, className: "bg-indigo-600 text-white" },
};

interface BrandLogoProps {
  logo: LogoPreference;
  /** Image source override, used for the live preview of a not-yet-saved upload. */
  src?: string;
  /** Tailwind size classes for the square mark. */
  className?: string;
  iconClassName?: string;
}

/**
 * The app's logo mark. Every place that shows the logo renders this, so a
 * change in Settings applies everywhere. Always a fixed square, whatever the
 * source image, so the surrounding layout never shifts.
 */
export function BrandLogo({
  logo,
  src,
  className = "size-7",
  iconClassName = "size-3.5",
}: BrandLogoProps) {
  if (logo.kind === "custom") {
    return (
      // A tiny, already-resized, per-user private image: next/image adds nothing here.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src ?? customLogoUrl(logo.v)}
        alt=""
        width={56}
        height={56}
        decoding="async"
        data-slot="brand-logo"
        data-logo="custom"
        className={cn("shrink-0 rounded-md bg-muted object-cover", className)}
      />
    );
  }
  const { icon: Icon, className: tone } = BUILTIN[logo.id];
  return (
    <span
      data-slot="brand-logo"
      data-logo={logo.id}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-md",
        tone,
        className,
      )}
    >
      <Icon className={iconClassName} />
    </span>
  );
}
