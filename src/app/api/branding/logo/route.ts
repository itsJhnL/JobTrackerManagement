import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { LOGO_MAX_BYTES, customLogoPath, sniffImageType } from "@/lib/ui-preferences";

const BUCKET = "documents";

/**
 * GET /api/branding/logo?v=<n>: the signed-in user's uploaded logo.
 * The file stays in the private bucket (folder-per-user storage policies);
 * it is read with the user's own session, never the service-role key.
 * The URL carries a version, so the browser may cache it for a long time.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new NextResponse(null, { status: 401 });
  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .download(customLogoPath(user.id));
  if (error || !data) return new NextResponse(null, { status: 404 });
  const bytes = new Uint8Array(await data.arrayBuffer());
  const type = sniffImageType(bytes);
  if (type !== "image/png" && type !== "image/jpeg")
    return new NextResponse(null, { status: 404 });
  return new NextResponse(bytes, {
    headers: {
      "Content-Type": type,
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}

/**
 * POST /api/branding/logo (multipart, field "file"): stores a new logo.
 * Accepts PNG or JPEG only, judged by the file's bytes rather than its name
 * or declared type, up to 512 KB. The browser resizes to 256 px before upload.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  let file: FormDataEntryValue | null = null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return NextResponse.json({ error: "Upload a PNG or JPEG image." }, { status: 400 });
  }
  if (!(file instanceof Blob))
    return NextResponse.json({ error: "Upload a PNG or JPEG image." }, { status: 400 });
  if (file.size === 0 || file.size > LOGO_MAX_BYTES)
    return NextResponse.json(
      { error: "The logo must be smaller than 512 KB." },
      { status: 413 },
    );
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImageType(bytes);
  if (type !== "image/png" && type !== "image/jpeg")
    return NextResponse.json(
      { error: "Only PNG or JPEG images can be used as a logo." },
      { status: 415 },
    );

  const supabase = await createClient();
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(customLogoPath(user.id), bytes, { contentType: type, upsert: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 502 });
  return NextResponse.json({ ok: true, v: Date.now() });
}
