import { NextRequest, NextResponse } from "next/server";
import { supabaseService } from "@/lib/supabaseService";
import { getMessRequestUser } from "@/lib/mess-room/auth";
import { detectAvatarImageFormat } from "@/lib/mess-room/validation";
import { checkRateLimit } from "@/lib/rate-limit";

const BUCKET = "mess-avatars";
const MAX_BYTES = 2 * 1024 * 1024; // 2 MB

const cleanupUserAvatars = async (userId: string, keepPath?: string) => {
  const { data: files } = await supabaseService.storage.from(BUCKET).list(userId, { limit: 20 });
  const pathsToRemove = (files ?? [])
    .map((f) => `${userId}/${f.name}`)
    .filter((p) => p !== keepPath);
  if (pathsToRemove.length > 0) {
    await supabaseService.storage.from(BUCKET).remove(pathsToRemove);
  }
};

export async function POST(req: NextRequest) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Please sign in to upload a profile photo." }, { status: 401 });
  }

  if (!checkRateLimit(`mess-avatar:${user.id}`, 10, 15 * 60 * 1000)) {
    return NextResponse.json(
      { error: "Too many photo uploads in a short time. Please wait a few minutes." },
      { status: 429 }
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart form upload." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Please choose an image file." }, { status: 400 });
  }

  if (file.size === 0 || file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Profile photo must be under 2 MB." },
      { status: 400 }
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  const detected = detectAvatarImageFormat(bytes);
  if (!detected) {
    return NextResponse.json(
      { error: "Only JPEG, PNG, or WebP images are supported." },
      { status: 400 }
    );
  }

  const objectPath = `${user.id}/avatar-${Date.now()}.${detected.ext}`;
  const { error: uploadError } = await supabaseService.storage
    .from(BUCKET)
    .upload(objectPath, bytes, {
      contentType: detected.mime,
      cacheControl: "31536000",
      upsert: true,
    });

  if (uploadError) {
    console.error("[MessRoom] Avatar upload failed:", uploadError);
    return NextResponse.json({ error: "Could not upload profile photo." }, { status: 500 });
  }

  const { data: pub } = supabaseService.storage.from(BUCKET).getPublicUrl(objectPath);
  const avatarUrl = pub.publicUrl;

  // Clean up previous avatar files for this user
  await cleanupUserAvatars(user.id, objectPath);

  // Sync to mess_profiles if profile already exists
  await supabaseService
    .from("mess_profiles")
    .update({ avatar_url: avatarUrl, updated_at: new Date().toISOString() })
    .eq("user_id", user.id);

  return NextResponse.json({ avatar_url: avatarUrl });
}

export async function DELETE(req: NextRequest) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await cleanupUserAvatars(user.id);
  await supabaseService
    .from("mess_profiles")
    .update({ avatar_url: null, updated_at: new Date().toISOString() })
    .eq("user_id", user.id);

  return NextResponse.json({ avatar_url: null });
}
