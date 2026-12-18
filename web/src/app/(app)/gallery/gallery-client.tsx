"use client"

import Link from "next/link"
import { ImageIcon } from "lucide-react"

type Album = {
  id: string
  title: string
  description: string | null
  photoCount: number
  coverUrl: string | null
  event: { id: string; title: string } | null
  createdAt: string
}

export function GalleryClient({ albums }: { albums: Album[] }) {
  if (albums.length === 0) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center">
        <ImageIcon className="mx-auto mb-4 size-12 text-muted-foreground/40" />
        <p className="text-muted-foreground">Noch keine Fotoalben vorhanden.</p>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold">Galerie</h1>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
        {albums.map((album) => (
          <Link
            key={album.id}
            href={`/gallery/${album.id}`}
            className="group overflow-hidden rounded-xl border bg-card shadow-sm transition-shadow hover:shadow-md"
          >
            <div className="relative aspect-square overflow-hidden bg-muted">
              {album.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={album.coverUrl}
                  alt={album.title}
                  className="size-full object-cover transition-transform group-hover:scale-105"
                />
              ) : (
                <div className="flex size-full items-center justify-center">
                  <ImageIcon className="size-10 text-muted-foreground/30" />
                </div>
              )}
            </div>
            <div className="p-3">
              <p className="font-medium leading-tight line-clamp-1">{album.title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {album.photoCount} {album.photoCount === 1 ? "Foto" : "Fotos"}
              </p>
              {album.event && (
                <p className="mt-0.5 text-xs text-muted-foreground line-clamp-1">
                  📅 {album.event.title}
                </p>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
