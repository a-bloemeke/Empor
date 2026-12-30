import { db } from "@/lib/db"
import { GalleryAdminClient } from "./gallery-admin-client"

export const dynamic = "force-dynamic"

export default async function AdminGalleryPage() {
  const [albums, events] = await Promise.all([
    db.photoAlbum.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      include: {
        _count: { select: { photos: true } },
        event: { select: { id: true, title: true } },
        createdBy: { select: { firstName: true, lastName: true, nickname: true } },
      },
    }),
    db.event.findMany({
      where: { status: { not: "DRAFT" } },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true },
    }),
  ])

  const serializedAlbums = albums.map((a) => ({
    id: a.id,
    title: a.title,
    description: a.description,
    photoCount: a._count.photos,
    event: a.event ? { id: a.event.id, title: a.event.title } : null,
    createdByName: a.createdBy.nickname ?? `${a.createdBy.firstName} ${a.createdBy.lastName}`.trim(),
    createdAt: a.createdAt.toISOString(),
    sortOrder: a.sortOrder,
    spotlighted: a.spotlighted,
  }))

  return <GalleryAdminClient albums={serializedAlbums} events={events} />
}
