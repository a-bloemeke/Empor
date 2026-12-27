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

export function GalleryClient({
  albums,
  isLoggedIn,
  isOrganizer,
}: {
  albums: Album[]
  isLoggedIn: boolean
  isOrganizer: boolean
}) {
  if (albums.length === 0) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center">
        <ImageIcon className="mx-auto mb-4 size-12 text-muted-foreground/40" />
        <p className="text-muted-foreground">Noch keine Fotoalben vorhanden.</p>
        {isOrganizer && (
          <Link
            href="/admin/gallery"
            className="inline-flex items-center rounded-md bg-amber-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-600"
          >
            Erstes Album anlegen
          </Link>
        )}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Galerie</h1>
        <div className="flex items-center gap-2">
          {isLoggedIn && (
            <p className="text-sm text-muted-foreground">
              Album öffnen, um Fotos hochzuladen
            </p>
          )}
          {isOrganizer && (
            <Link
              href="/admin/gallery"
              className="inline-flex items-center rounded-md bg-amber-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-600"
            >
              Alben verwalten
            </Link>
          )}
        </div>
      </div>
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
                <div className="flex size-full flex-col items-center justify-center gap-1 text-muted-foreground/40">
                  <ImageIcon className="size-10" />
                  {isLoggedIn && <span className="text-xs">Fotos hinzufügen →</span>}
                </div>
              )}
            </div>
            <div className="p-3">
              <p className="font-medium leading-tight line-clamp-1">{album.title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {album.photoCount === 0
                  ? "Noch keine Fotos"
                  : `${album.photoCount} ${album.photoCount === 1 ? "Foto" : "Fotos"}`}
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
