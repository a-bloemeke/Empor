"use client"

import { useState, useRef, useCallback } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { ChevronLeftIcon, Trash2Icon, PencilIcon, PlusIcon, XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { addPhoto, deletePhoto, updateCaption } from "../actions"
import { useTranslations } from "next-intl"

type Photo = {
  id: string
  url: string
  caption: string | null
  uploadedById: string
  uploaderName: string
  createdAt: string
}

type Album = {
  id: string
  title: string
  description: string | null
  event: { id: string; title: string } | null
  photos: Photo[]
}

export function AlbumClient({
  album: initial,
  currentUserId,
  isOrganizer,
  isLoggedIn,
}: {
  album: Album
  currentUserId: string | null
  isOrganizer: boolean
  isLoggedIn: boolean
}) {
  const t = useTranslations("gallery")
  const [photos, setPhotos] = useState(initial.photos)
  const [lightbox, setLightbox] = useState<Photo | null>(null)
  const [editingCaption, setEditingCaption] = useState<string | null>(null)
  const [captionDraft, setCaptionDraft] = useState("")
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      if (!files?.length) return
      setUploading(true)
      let uploaded = 0
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) { toast.error(t("onlyImages", { filename: file.name })); continue }
        if (file.size > 20 * 1024 * 1024) { toast.error(t("fileTooLarge", { filename: file.name })); continue }
        try {
          const buf = await file.arrayBuffer()
          const res = await fetch("/api/upload-photo", {
            method: "POST",
            headers: { "content-type": file.type },
            body: buf,
          })
          if (!res.ok) { const e = await res.json(); toast.error(e.error ?? t("uploadFailed", { filename: file.name })); continue }
          const { url } = await res.json()
          const result = await addPhoto(initial.id, url)
          if ("error" in result) { toast.error(result.error); continue }
          uploaded++
        } catch {
          toast.error(t("uploadFailed", { filename: file.name }))
        }
      }
      setUploading(false)
      if (uploaded > 0) {
        toast.success(t("uploadedCount", { count: uploaded }))
        window.location.reload()
      }
    },
    [initial.id]
  )

  async function handleDelete(photoId: string) {
    const res = await deletePhoto(photoId)
    if ("error" in res) { toast.error(res.error); return }
    setPhotos((prev) => prev.filter((p) => p.id !== photoId))
    if (lightbox?.id === photoId) setLightbox(null)
    toast.success(t("photoDeleted"))
  }

  async function handleSaveCaption(photoId: string) {
    const res = await updateCaption(photoId, captionDraft)
    if ("error" in res) { toast.error(res.error); return }
    setPhotos((prev) => prev.map((p) => p.id === photoId ? { ...p, caption: captionDraft || null } : p))
    if (lightbox?.id === photoId) setLightbox((prev) => prev ? { ...prev, caption: captionDraft || null } : prev)
    setEditingCaption(null)
    toast.success(t("captionSaved"))
  }

  const canEdit = (photo: Photo) => isOrganizer || photo.uploadedById === currentUserId

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/gallery" className="mb-2 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ChevronLeftIcon className="size-4" /> {t("back")}
          </Link>
          <h1 className="text-2xl font-bold">{initial.title}</h1>
          {initial.description && <p className="mt-1 text-muted-foreground">{initial.description}</p>}
          {initial.event && (
            <p className="mt-1 text-sm text-muted-foreground">
              {t("linkedTo")} <Link href={`/events/${initial.event.id}`} className="underline underline-offset-4">{initial.event.title}</Link>
            </p>
          )}
        </div>
        {isLoggedIn && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />
            <Button onClick={() => fileInputRef.current?.click()} disabled={uploading} size="sm">
              <PlusIcon className="mr-1.5 size-4" />
              {uploading ? t("uploading") : t("addPhotosBtn")}
            </Button>
          </>
        )}
      </div>

      {/* Grid */}
      {photos.length === 0 ? (
        <div className="py-16 text-center text-muted-foreground">{t("noPhotosInAlbum")}</div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
          {photos.map((photo) => (
            <div
              key={photo.id}
              className="group relative cursor-pointer overflow-hidden rounded-lg bg-muted"
              onClick={() => setLightbox(photo)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt={photo.caption ?? ""} className="aspect-square w-full object-cover transition-transform group-hover:scale-105" />
              {canEdit(photo) && (
                <button
                  className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white opacity-0 transition-opacity group-hover:opacity-100"
                  onClick={(e) => { e.stopPropagation(); handleDelete(photo.id) }}
                >
                  <Trash2Icon className="size-3.5" />
                </button>
              )}
              {photo.caption && (
                <div className="absolute bottom-0 left-0 right-0 bg-black/50 px-2 py-1 text-xs text-white line-clamp-1">
                  {photo.caption}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => { setLightbox(null); setEditingCaption(null) }}
        >
          <div className="relative max-h-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={lightbox.url} alt={lightbox.caption ?? ""} className="max-h-[80vh] max-w-full rounded object-contain" />
            <button
              className="absolute -right-3 -top-3 rounded-full bg-white/10 p-1.5 text-white hover:bg-white/20"
              onClick={() => { setLightbox(null); setEditingCaption(null) }}
            >
              <XIcon className="size-5" />
            </button>
            <div className="mt-2 text-sm text-white/70">{lightbox.uploaderName}</div>
            {editingCaption === lightbox.id ? (
              <div className="mt-2 flex gap-2" onClick={(e) => e.stopPropagation()}>
                <Input
                  value={captionDraft}
                  onChange={(e) => setCaptionDraft(e.target.value)}
                  className="h-8 bg-white/10 text-white placeholder:text-white/40"
                  placeholder={t("captionPlaceholder")}
                  autoFocus
                  onKeyDown={(e) => { if (e.key === "Enter") handleSaveCaption(lightbox.id); if (e.key === "Escape") setEditingCaption(null) }}
                />
                <Button size="sm" onClick={() => handleSaveCaption(lightbox.id)}>{t("save")}</Button>
                <Button size="sm" variant="ghost" className="text-white" onClick={() => setEditingCaption(null)}>{t("cancel")}</Button>
              </div>
            ) : (
              <div className="mt-1 flex items-center gap-2">
                <span className="text-sm text-white">{lightbox.caption ?? <span className="text-white/40">{t("noCaption")}</span>}</span>
                {canEdit(lightbox) && (
                  <button
                    className="text-white/60 hover:text-white"
                    onClick={() => { setEditingCaption(lightbox.id); setCaptionDraft(lightbox.caption ?? "") }}
                  >
                    <PencilIcon className="size-3.5" />
                  </button>
                )}
                {canEdit(lightbox) && (
                  <button className="ml-auto text-red-400 hover:text-red-300" onClick={() => handleDelete(lightbox.id)}>
                    <Trash2Icon className="size-4" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
