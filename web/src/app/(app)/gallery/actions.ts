"use server"

import { auth } from "@/auth"
import { db } from "@/lib/db"
import { del } from "@vercel/blob"
import { revalidatePath } from "next/cache"

export async function addPhoto(
  albumId: string,
  url: string,
  caption?: string
): Promise<{ ok: true } | { error: string }> {
  const session = await auth()
  if (!session?.user?.id) return { error: "Unauthorized" }

  const album = await db.photoAlbum.findUnique({ where: { id: albumId } })
  if (!album) return { error: "Album nicht gefunden." }

  await db.photo.create({
    data: { albumId, url, caption: caption?.trim() || null, uploadedById: session.user.id },
  })
  revalidatePath(`/gallery/${albumId}`)
  return { ok: true }
}

export async function deletePhoto(photoId: string): Promise<{ ok: true } | { error: string }> {
  const session = await auth()
  if (!session?.user?.id) return { error: "Unauthorized" }

  const photo = await db.photo.findUnique({
    where: { id: photoId },
    include: { album: { select: { id: true } } },
  })
  if (!photo) return { error: "Foto nicht gefunden." }

  const isOrganizer = session.user.role === "ORGANIZER"
  const isOwn = photo.uploadedById === session.user.id
  if (!isOrganizer && !isOwn) return { error: "Keine Berechtigung." }

  try { await del(photo.url) } catch { /* ignore if already gone */ }

  await db.photo.delete({ where: { id: photoId } })
  revalidatePath(`/gallery/${photo.album.id}`)
  return { ok: true }
}

export async function updateCaption(
  photoId: string,
  caption: string
): Promise<{ ok: true } | { error: string }> {
  const session = await auth()
  if (!session?.user?.id) return { error: "Unauthorized" }

  const photo = await db.photo.findUnique({ where: { id: photoId } })
  if (!photo) return { error: "Foto nicht gefunden." }

  const isOrganizer = session.user.role === "ORGANIZER"
  if (!isOrganizer && photo.uploadedById !== session.user.id) return { error: "Keine Berechtigung." }

  await db.photo.update({ where: { id: photoId }, data: { caption: caption.trim() || null } })
  revalidatePath(`/gallery/${photo.albumId}`)
  return { ok: true }
}
