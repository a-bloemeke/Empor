"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { PlusIcon, Trash2Icon, PencilIcon, ExternalLinkIcon } from "lucide-react"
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
import { createAlbum, updateAlbum, deleteAlbum } from "./actions"

type Album = {
  id: string
  title: string
  description: string | null
  photoCount: number
  event: { id: string; title: string } | null
  createdByName: string
  createdAt: string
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
  const [title, setTitle] = useState(initial?.title ?? "")
  const [description, setDescription] = useState(initial?.description ?? "")
  const [eventId, setEventId] = useState(initial?.eventId ?? "")

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label>Titel</Label>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Albumname" />
      </div>
      <div className="space-y-1.5">
        <Label>Beschreibung (optional)</Label>
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="Kurze Beschreibung…" />
      </div>
      <div className="space-y-1.5">
        <Label>Verknüpftes Event (optional)</Label>
        <select
          value={eventId}
          onChange={(e) => setEventId(e.target.value)}
          className="w-full rounded-md border bg-background px-3 py-2 text-sm"
        >
          <option value="">— Kein Event —</option>
          {events.map((ev) => (
            <option key={ev.id} value={ev.id}>{ev.title}</option>
          ))}
        </select>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>Abbrechen</Button>
        <Button onClick={() => onSubmit(title, description, eventId || null)}>{submitLabel}</Button>
      </div>
    </div>
  )
}

export function GalleryAdminClient({ albums: initial, events }: { albums: Album[]; events: Event[] }) {
  const [albums, setAlbums] = useState(initial)
  const [createOpen, setCreateOpen] = useState(false)
  const [editAlbum, setEditAlbum] = useState<Album | null>(null)
  const [pending, startTransition] = useTransition()

  async function handleCreate(title: string, description: string, eventId: string | null) {
    try {
      const res = await createAlbum(title, description, eventId)
      if ("error" in res) { toast.error(res.error); return }
      toast.success("Album erstellt")
      setCreateOpen(false)
      window.location.reload()
    } catch (e) { toast.error((e as Error).message) }
  }

  async function handleUpdate(title: string, description: string, eventId: string | null) {
    if (!editAlbum) return
    try {
      const res = await updateAlbum(editAlbum.id, title, description, eventId)
      if ("error" in res) { toast.error(res.error); return }
      toast.success("Album aktualisiert")
      setEditAlbum(null)
      window.location.reload()
    } catch (e) { toast.error((e as Error).message) }
  }

  function handleDelete(albumId: string, title: string) {
    if (!confirm(`Album "${title}" und alle darin enthaltenen Fotos wirklich löschen?`)) return
    startTransition(async () => {
      try {
        const res = await deleteAlbum(albumId)
        if ("error" in res) { toast.error(res.error); return }
        setAlbums((prev) => prev.filter((a) => a.id !== albumId))
        toast.success("Album gelöscht")
      } catch (e) { toast.error((e as Error).message) }
    })
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Galerie verwalten</h1>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger>
            <Button size="sm" className="bg-amber-500 hover:bg-amber-600 text-white">
              <PlusIcon className="mr-1.5 size-4" /> Neues Album
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Neues Album erstellen</DialogTitle>
            </DialogHeader>
            <AlbumForm events={events} onSubmit={handleCreate} onCancel={() => setCreateOpen(false)} submitLabel="Erstellen" />
          </DialogContent>
        </Dialog>
      </div>

      {albums.length === 0 ? (
        <p className="text-muted-foreground">Noch keine Alben vorhanden.</p>
      ) : (
        <div className="space-y-3">
          {albums.map((album) => (
            <div key={album.id} className="flex items-center gap-3 rounded-xl border bg-card p-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{album.title}</span>
                  <span className="text-xs text-muted-foreground">({album.photoCount} Fotos)</span>
                  {album.event && (
                    <span className="text-xs rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-2 py-0.5">
                      {album.event.title}
                    </span>
                  )}
                </div>
                {album.description && <p className="mt-0.5 text-sm text-muted-foreground line-clamp-1">{album.description}</p>}
                <p className="mt-0.5 text-xs text-muted-foreground">von {album.createdByName}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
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
            <DialogTitle>Album bearbeiten</DialogTitle>
          </DialogHeader>
          {editAlbum && (
            <AlbumForm
              initial={{ title: editAlbum.title, description: editAlbum.description ?? "", eventId: editAlbum.event?.id ?? "" }}
              events={events}
              onSubmit={handleUpdate}
              onCancel={() => setEditAlbum(null)}
              submitLabel="Speichern"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
