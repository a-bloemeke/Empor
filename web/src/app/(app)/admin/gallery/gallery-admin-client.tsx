"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { PlusIcon, Trash2Icon, PencilIcon, ExternalLinkIcon, ChevronUpIcon, ChevronDownIcon, StarIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { createAlbum, updateAlbum, deleteAlbum, moveAlbum, setAlbumSpotlight } from "./actions"
import { useTranslations } from "next-intl"

type Album = {
  id: string
  title: string
  description: string | null
  photoCount: number
  event: { id: string; title: string } | null
  createdByName: string
  createdAt: string
  sortOrder: number
  spotlighted: boolean
}
type Event = { id: string; title: string }

function AlbumForm({
  initial,
  events,
  onSubmit,
  onCancel,
  submitLabel,
}: {
  initial?: { title: string; description: string; eventId: string }
  events: Event[]
  onSubmit: (title: string, description: string, eventId: string | null) => void
  onCancel: () => void
  submitLabel: string
}) {
  const t = useTranslations("gallery.admin")
  const [title, setTitle] = useState(initial?.title ?? "")
  const [description, setDescription] = useState(initial?.description ?? "")
  const [eventId, setEventId] = useState(initial?.eventId ?? "")

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label>{t("titleLabel")}</Label>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("titlePlaceholder")} />
      </div>
      <div className="space-y-1.5">
        <Label>{t("descriptionLabel")}</Label>
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder={t("descriptionPlaceholder")} />
      </div>
      <div className="space-y-1.5">
        <Label>{t("eventLabel")}</Label>
        <select
          value={eventId}
          onChange={(e) => setEventId(e.target.value)}
          className="w-full rounded-md border bg-background px-3 py-2 text-sm"
        >
          <option value="">{t("noEvent")}</option>
          {events.map((ev) => (
            <option key={ev.id} value={ev.id}>{ev.title}</option>
          ))}
        </select>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>{t("cancelBtn")}</Button>
        <Button onClick={() => onSubmit(title, description, eventId || null)}>{submitLabel}</Button>
      </div>
    </div>
  )
}

export function GalleryAdminClient({ albums: initial, events }: { albums: Album[]; events: Event[] }) {
  const t = useTranslations("gallery.admin")
  const [albums, setAlbums] = useState(initial)
  const [createOpen, setCreateOpen] = useState(false)
  const [editAlbum, setEditAlbum] = useState<Album | null>(null)
  const [pending, startTransition] = useTransition()

  async function handleCreate(title: string, description: string, eventId: string | null) {
    try {
      const res = await createAlbum(title, description, eventId)
      if ("error" in res) { toast.error(res.error); return }
      toast.success(t("albumCreated"))
      setCreateOpen(false)
      window.location.reload()
    } catch (e) { toast.error((e as Error).message) }
  }

  async function handleUpdate(title: string, description: string, eventId: string | null) {
    if (!editAlbum) return
    try {
      const res = await updateAlbum(editAlbum.id, title, description, eventId)
      if ("error" in res) { toast.error(res.error); return }
      toast.success(t("albumUpdated"))
      setEditAlbum(null)
      window.location.reload()
    } catch (e) { toast.error((e as Error).message) }
  }

  function handleDelete(albumId: string, title: string) {
    if (!confirm(t("confirmDelete", { title }))) return
    startTransition(async () => {
      try {
        const res = await deleteAlbum(albumId)
        if ("error" in res) { toast.error(res.error); return }
        setAlbums((prev) => prev.filter((a) => a.id !== albumId))
        toast.success(t("albumDeleted"))
      } catch (e) { toast.error((e as Error).message) }
    })
  }

  function handleMove(albumId: string, direction: "up" | "down") {
    startTransition(async () => {
      try {
        const res = await moveAlbum(albumId, direction)
        if ("error" in res) { toast.error(res.error); return }
        setAlbums((prev) => {
          const arr = [...prev]
          const idx = arr.findIndex((a) => a.id === albumId)
          const swapIdx = direction === "up" ? idx - 1 : idx + 1
          if (swapIdx < 0 || swapIdx >= arr.length) return arr
          ;[arr[idx], arr[swapIdx]] = [arr[swapIdx], arr[idx]]
          return arr
        })
      } catch (e) { toast.error((e as Error).message) }
    })
  }

  function handleSpotlight(albumId: string, currentlySpotlighted: boolean) {
    startTransition(async () => {
      try {
        const res = await setAlbumSpotlight(currentlySpotlighted ? null : albumId)
        if ("error" in res) { toast.error(res.error); return }
        setAlbums((prev) => prev.map((a) => ({ ...a, spotlighted: !currentlySpotlighted && a.id === albumId })))
        toast.success(currentlySpotlighted ? "Spotlight entfernt." : "Album als Spotlight gesetzt.")
      } catch (e) { toast.error((e as Error).message) }
    })
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger>
            <Button size="sm" className="bg-amber-500 hover:bg-amber-600 text-white">
              <PlusIcon className="mr-1.5 size-4" /> {t("newAlbum")}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("createAlbumTitle")}</DialogTitle>
            </DialogHeader>
            <AlbumForm events={events} onSubmit={handleCreate} onCancel={() => setCreateOpen(false)} submitLabel={t("createBtn")} />
          </DialogContent>
        </Dialog>
      </div>

      {albums.length === 0 ? (
        <p className="text-muted-foreground">{t("noAlbums")}</p>
      ) : (
        <div className="space-y-3">
          {albums.map((album) => (
            <div key={album.id} className="flex items-center gap-3 rounded-xl border bg-card p-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{album.title}</span>
                  <span className="text-xs text-muted-foreground">{t("photoCount", { count: album.photoCount })}</span>
                  {album.event && (
                    <span className="text-xs rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-2 py-0.5">
                      {album.event.title}
                    </span>
                  )}
                </div>
                {album.description && <p className="mt-0.5 text-sm text-muted-foreground line-clamp-1">{album.description}</p>}
                <p className="mt-0.5 text-xs text-muted-foreground">{t("createdBy", { name: album.createdByName })}</p>
              </div>
        <div className="flex shrink-0 items-center gap-1">
                <div className="flex flex-col">
                  <button
                    className="p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-30"
                    title="Nach oben"
                    disabled={pending || albums.indexOf(album) === 0}
                    onClick={() => handleMove(album.id, "up")}
                  ><ChevronUpIcon className="size-4" /></button>
                  <button
                    className="p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-30"
                    title="Nach unten"
                    disabled={pending || albums.indexOf(album) === albums.length - 1}
                    onClick={() => handleMove(album.id, "down")}
                  ><ChevronDownIcon className="size-4" /></button>
                </div>
                <button
                  className={`p-1.5 rounded hover:bg-muted ${album.spotlighted ? "text-amber-500" : "text-muted-foreground"}`}
                  title={album.spotlighted ? "Spotlight entfernen" : "Als Spotlight setzen"}
                  disabled={pending}
                  onClick={() => handleSpotlight(album.id, album.spotlighted)}
                ><StarIcon className={`size-4 ${album.spotlighted ? "fill-amber-500" : ""}`} /></button>
                <Button variant="ghost" size="sm" onClick={() => window.open(`/gallery/${album.id}`, "_blank")}>
                  <ExternalLinkIcon className="size-4" />
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setEditAlbum(album)}>
                  <PencilIcon className="size-4" />
                </Button>
                <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => handleDelete(album.id, album.title)} disabled={pending}>
                  <Trash2Icon className="size-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit dialog */}
      <Dialog open={!!editAlbum} onOpenChange={(o) => { if (!o) setEditAlbum(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("editAlbumTitle")}</DialogTitle>
          </DialogHeader>
          {editAlbum && (
            <AlbumForm
              initial={{ title: editAlbum.title, description: editAlbum.description ?? "", eventId: editAlbum.event?.id ?? "" }}
              events={events}
              onSubmit={handleUpdate}
              onCancel={() => setEditAlbum(null)}
              submitLabel={t("saveBtn")}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
