"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Play, RotateCcw, Upload } from "lucide-react";
import { toast } from "sonner";

import { updateUiPreferences } from "@/actions/appearance";
import { BrandLogo } from "@/components/branding/brand-logo";
import { previewCelebration } from "@/components/celebrations/store";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  BUILTIN_LOGOS,
  BUILTIN_LOGO_LABELS,
  CELEBRATION_INTENSITIES,
  CELEBRATION_INTENSITY_LABELS,
  CELEBRATION_STYLES,
  CELEBRATION_STYLE_LABELS,
  DEFAULT_LOGO,
  LOGO_MAX_BYTES,
  type CelebrationIntensity,
  type CelebrationStyle,
  type LogoPreference,
  type UiPreferences,
} from "@/lib/ui-preferences";
import { cn } from "@/lib/utils";

/** Largest source image accepted before it is resized in the browser. */
const MAX_SOURCE_BYTES = 8 * 1024 * 1024;
const ACCEPTED = ["image/png", "image/jpeg", "image/webp"];
const LOGO_SIZE = 256;

/**
 * Resizes the chosen image to a 256 px square PNG in the browser. The upload
 * is then small and always the same format, and re-encoding drops anything
 * that is not pixels (metadata, scripts in malformed files).
 */
async function toLogoPng(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = LOGO_SIZE;
  canvas.height = LOGO_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not read that image.");
  // Centre-crop to a square so any picture fills the logo space.
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    LOGO_SIZE,
    LOGO_SIZE,
  );
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) throw new Error("Could not read that image.");
  if (blob.size > LOGO_MAX_BYTES)
    throw new Error("That image is too detailed. Try a simpler one.");
  return blob;
}

export function AppearanceSection({ preferences }: { preferences: UiPreferences }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [logo, setLogo] = useState<LogoPreference>(preferences.logo);
  const [celebration, setCelebration] = useState(preferences.celebration);
  /** A chosen but not yet saved upload: shown in the preview, sent on Save. */
  const [upload, setUpload] = useState<{ blob: Blob; url: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => () => void (upload && URL.revokeObjectURL(upload.url)), [upload]);

  const dirty =
    !!upload ||
    JSON.stringify(logo) !== JSON.stringify(preferences.logo) ||
    JSON.stringify(celebration) !== JSON.stringify(preferences.celebration);

  const chooseBuiltin = (next: LogoPreference) => {
    setUpload(null);
    setLogo(next);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (!ACCEPTED.includes(file.type)) {
      toast.error("Choose a PNG, JPEG or WebP image.");
      return;
    }
    if (file.size > MAX_SOURCE_BYTES) {
      toast.error("That image is larger than 8 MB. Choose a smaller one.");
      return;
    }
    try {
      const blob = await toLogoPng(file);
      setUpload({ blob, url: URL.createObjectURL(blob) });
      // Placeholder version until the upload returns the real one on Save.
      setLogo({ kind: "custom", v: 1 });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not read that image.");
    }
  };

  const save = () =>
    start(async () => {
      let nextLogo = logo;
      if (upload) {
        const body = new FormData();
        body.append("file", upload.blob, "logo.png");
        const res = await fetch("/api/branding/logo", { method: "POST", body });
        const json = (await res.json().catch(() => null)) as {
          v?: number;
          error?: string;
        } | null;
        if (!res.ok || !json?.v) {
          toast.error(json?.error ?? "The logo could not be uploaded.");
          return;
        }
        nextLogo = { kind: "custom", v: json.v };
      }
      const r = await updateUiPreferences({ logo: nextLogo, celebration });
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      setLogo(r.data.logo);
      setUpload(null);
      toast.success("Appearance saved");
      // The settings travel in the session token, which this save just renewed:
      // a fresh request is needed for the app shell to read it.
      router.refresh();
    });

  const previewSrc = upload?.url;

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Logo</CardTitle>
          <CardDescription>
            Shown in the sidebar and wherever the app&apos;s logo appears. It follows your
            account to every device you sign in on.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-4">
            <div
              data-testid="logo-preview"
              className="flex h-14 w-56 items-center gap-2.5 rounded-lg border bg-sidebar px-3"
            >
              <BrandLogo logo={logo} src={previewSrc} />
              <span className="truncate font-heading text-sm font-semibold tracking-tight">
                Job Tracker
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Live preview. Nothing changes until you save.
            </p>
          </div>

          <div
            role="radiogroup"
            aria-label="Built-in logos"
            className="flex flex-wrap gap-2"
          >
            {BUILTIN_LOGOS.map((id) => {
              const selected = logo.kind === "builtin" && logo.id === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={BUILTIN_LOGO_LABELS[id]}
                  title={BUILTIN_LOGO_LABELS[id]}
                  onClick={() => chooseBuiltin({ kind: "builtin", id })}
                  className={cn(
                    "rounded-lg border p-2 transition-[border-color,box-shadow,transform] duration-150 outline-none hover:border-foreground/30 focus-visible:ring-2 focus-visible:ring-ring active:scale-95",
                    selected && "border-primary ring-2 ring-primary/30",
                  )}
                >
                  <BrandLogo
                    logo={{ kind: "builtin", id }}
                    className="size-9"
                    iconClassName="size-4.5"
                  />
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInput}
              type="file"
              accept={ACCEPTED.join(",")}
              className="sr-only"
              aria-label="Upload a logo image"
              onChange={(e) => {
                void onFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInput.current?.click()}
            >
              <Upload /> Upload your own
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => chooseBuiltin(DEFAULT_LOGO)}
              disabled={logo.kind === "builtin" && logo.id === "briefcase" && !upload}
            >
              <RotateCcw /> Restore default
            </Button>
            <span className="text-xs text-muted-foreground">
              PNG, JPEG or WebP. It is cropped to a square and resized for you.
            </span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Celebrations</CardTitle>
          <CardDescription>
            What happens when you mark a job as Hired. Effects are skipped automatically
            when your device asks for reduced motion.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <Field orientation="horizontal">
            <Switch
              id="celebration-enabled"
              checked={celebration.enabled}
              onCheckedChange={(v) => setCelebration((c) => ({ ...c, enabled: !!v }))}
            />
            <FieldLabel htmlFor="celebration-enabled">Hired celebration</FieldLabel>
          </Field>

          <div
            className={cn(
              "grid gap-4 md:grid-cols-2",
              !celebration.enabled && "pointer-events-none opacity-50",
            )}
            aria-disabled={!celebration.enabled}
          >
            <Field>
              <FieldLabel>Style</FieldLabel>
              <Select
                items={CELEBRATION_STYLES.map((s) => ({
                  value: s,
                  label: CELEBRATION_STYLE_LABELS[s],
                }))}
                value={celebration.style}
                onValueChange={(v) =>
                  v && setCelebration((c) => ({ ...c, style: v as CelebrationStyle }))
                }
              >
                <SelectTrigger className="w-full" aria-label="Celebration style">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CELEBRATION_STYLES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {CELEBRATION_STYLE_LABELS[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel>Intensity</FieldLabel>
              <Select
                items={CELEBRATION_INTENSITIES.map((s) => ({
                  value: s,
                  label: CELEBRATION_INTENSITY_LABELS[s],
                }))}
                value={celebration.intensity}
                onValueChange={(v) =>
                  v &&
                  setCelebration((c) => ({ ...c, intensity: v as CelebrationIntensity }))
                }
              >
                <SelectTrigger className="w-full" aria-label="Animation intensity">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CELEBRATION_INTENSITIES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {CELEBRATION_INTENSITY_LABELS[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field orientation="horizontal">
              <Switch
                id="celebration-message"
                checked={celebration.message}
                onCheckedChange={(v) => setCelebration((c) => ({ ...c, message: !!v }))}
              />
              <div>
                <FieldLabel htmlFor="celebration-message">
                  Congratulations message
                </FieldLabel>
                <FieldDescription>
                  When off, only the effects play, with a short confirmation.
                </FieldDescription>
              </div>
            </Field>
            <Field orientation="horizontal">
              <Switch
                id="celebration-sound"
                checked={celebration.sound}
                onCheckedChange={(v) => setCelebration((c) => ({ ...c, sound: !!v }))}
              />
              <div>
                <FieldLabel htmlFor="celebration-sound">Sound effect</FieldLabel>
                <FieldDescription>A short, soft chime.</FieldDescription>
              </div>
            </Field>
          </div>

          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => previewCelebration({ ...celebration, enabled: true })}
            >
              <Play /> Preview celebration
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="button" onClick={save} disabled={pending || !dirty}>
          {pending ? "Saving…" : "Save appearance"}
        </Button>
      </div>
    </div>
  );
}
