"use client"

import Link from "next/link"
import { ImageIcon } from "lucide-react"
import { useTranslations } from "next-intl"

type Album = {
  id: string
  title: string
  description: string | null
  photoCount: number
  coverUrl: string | null
  event: { id: string; title: string } | null
  createdAt: string
  spotlighted: boolean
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
  const t = useTranslations("gallery")
  const spotlight = albums.find((a) => a.spotlighted) ?? null
  const grid = albums.filter((a) => !a.spotlighted)
  if (albums.length === 0) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center">
        <ImageIcon className="mx-auto mb-4 size-12 text-muted-foreground/40" />
        <p className="text-muted-foreground">{t("noAlbums")}</p>
        {isOrganizer && (
          <Link
            href="/admin/gallery"
            className="inline-flex items-center rounded-md bg-amber-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-600"
          >
            {t("createFirst")}
          </Link>
        )}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <div className="flex items-center gap-2">
          {isLoggedIn && (
            <p className="text-sm text-muted-foreground">
              {t("openToUpload")}
            </p>
          )}
          {isOrganizer && (
            <Link
              href="/admin/gallery"
              className="inline-flex items-center rounded-md bg-amber-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-600"
            >
              {t("manageAlbums")}
            </Link>
          )}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
        {spotlight && (
          <Link
            key={spotlight.id}
            href={`/gallery/${spotlight.id}`}
            className="group col-span-2 sm:col-span-3 md:col-span-4 overflow-hidden rounded-xl border-2 border-amber-400 bg-card shadow-md transition-shadow hover:shadow-lg"
          >
            <div className="relative aspect-[3/1] overflow-hidden bg-muted">
              {spotlight.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={spotlight.coverUrl} alt={spotlight.title} className="size-full object-cover transition-transform group-hover:scale-105" />
              ) : (
                <div className="flex size-full items-center justify-center text-muted-foreground/40">
                  <ImageIcon className="size-16" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
              <div className="absolute bottom-0 left-0 p-4 text-white">
                <span className="mb-1 inline-block text-xs font-semibold uppercase tracking-wide text-amber-300">★ Spotlight</span>
                <p className="text-xl font-bold leading-tight">{spotlight.title}</p>
                {spotlight.description && <p className="mt-0.5 text-sm opacity-80 line-clamp-1">{spotlight.description}</p>}
                <p className="mt-1 text-xs opacity-70">
                  {spotlight.photoCount === 0 ? t("noPhotos") : t("photoCount", { count: spotlight.photoCount })}
                </p>
              </div>
            </div>
          </Link>
        )}
        {grid.map((album) => (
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
                  {isLoggedIn && <span className="text-xs">{t("addPhotosHint")}</span>}
                </div>
              )}
            </div>
            <div className="p-3">
              <p className="font-medium leading-tight line-clamp-1">{album.title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {album.photoCount === 0
                  ? t("noPhotos")
                  : t("photoCount", { count: album.photoCount })}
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
