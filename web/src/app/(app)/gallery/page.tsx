import { db } from "@/lib/db"
import { GalleryClient } from "./gallery-client"

export const dynamic = "force-dynamic"

export default async function GalleryPage() {
  const albums = await db.photoAlbum.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { photos: true } },
      photos: { orderBy: { createdAt: "asc" }, take: 1, select: { url: true } },
      event: { select: { id: true, title: true } },
    },
  })

  const serialized = albums.map((a) => ({
    id: a.id,
    title: a.title,
    description: a.description,
    photoCount: a._count.photos,
    coverUrl: a.photos[0]?.url ?? null,
    event: a.event ? { id: a.event.id, title: a.event.title } : null,
    createdAt: a.createdAt.toISOString(),
  }))

  return <GalleryClient albums={serialized} />
}
