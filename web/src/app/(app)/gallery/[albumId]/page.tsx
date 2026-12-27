import { db } from "@/lib/db"
import { auth } from "@/auth"
import { notFound } from "next/navigation"
import { AlbumClient } from "./album-client"

export const dynamic = "force-dynamic"

export default async function AlbumPage({ params }: { params: Promise<{ albumId: string }> }) {
  const { albumId } = await params
  const session = await auth()

  const album = await db.photoAlbum.findUnique({
    where: { id: albumId },
    include: {
      event: { select: { id: true, title: true } },
      photos: {
        orderBy: { createdAt: "asc" },
        include: { uploadedBy: { select: { id: true, firstName: true, lastName: true, nickname: true } } },
      },
    },
  })
  if (!album) notFound()

  const serialized = {
    id: album.id,
    title: album.title,
    description: album.description,
    event: album.event ? { id: album.event.id, title: album.event.title } : null,
    photos: album.photos.map((p) => ({
      id: p.id,
      url: p.url,
      caption: p.caption,
      uploadedById: p.uploadedById,
      uploaderName: p.uploadedBy.nickname ?? `${p.uploadedBy.firstName} ${p.uploadedBy.lastName}`.trim(),
      createdAt: p.createdAt.toISOString(),
    })),
  }

  return (
    <AlbumClient
      album={serialized}
      currentUserId={session?.user?.id ?? null}
      isOrganizer={session?.user?.role === "ORGANIZER"}
      isLoggedIn={!!session?.user}
    />
  )
}
