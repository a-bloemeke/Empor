"use server"

import { auth } from "@/auth"
import { db } from "@/lib/db"
import { del } from "@vercel/blob"
import { revalidatePath } from "next/cache"

async function checkOrganizer() {
  const session = await auth()
  if (session?.user?.role !== "ORGANIZER") throw new Error("Unauthorized")
  return session.user.id
}

export async function createAlbum(
  title: string,
  description: string,
  eventId: string | null
): Promise<{ ok: true; id: string } | { error: string }> {
  if (!title.trim()) return { error: "Titel darf nicht leer sein." }
  const userId = await checkOrganizer()
  const album = await db.photoAlbum.create({
    data: { title: title.trim(), description: description.trim() || null, eventId: eventId || null, createdById: userId },
  })
  revalidatePath("/gallery")
  revalidatePath("/admin/gallery")
  return { ok: true, id: album.id }
}

export async function updateAlbum(
  albumId: string,
  title: string,
  description: string,
  eventId: string | null
): Promise<{ ok: true } | { error: string }> {
  if (!title.trim()) return { error: "Titel darf nicht leer sein." }
  await checkOrganizer()
  await db.photoAlbum.update({
    where: { id: albumId },
    data: { title: title.trim(), description: description.trim() || null, eventId: eventId || null },
  })
  revalidatePath("/gallery")
  revalidatePath("/admin/gallery")
  return { ok: true }
}

export async function deleteAlbum(albumId: string): Promise<{ ok: true } | { error: string }> {
  await checkOrganizer()
  const photos = await db.photo.findMany({ where: { albumId }, select: { url: true } })
  await Promise.allSettled(photos.map((p) => del(p.url)))
  await db.photoAlbum.delete({ where: { id: albumId } })
  revalidatePath("/gallery")
  revalidatePath("/admin/gallery")
  return { ok: true }
}
