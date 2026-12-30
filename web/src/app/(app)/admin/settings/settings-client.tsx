"use client"

import { useState, useTransition } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { saveEmailFrom, saveRequireApproval, recomputeBeerStats, recomputeResponseStats, saveBanners, recomputeMvpStats } from "./actions"
import { toast } from "sonner"
import { useTranslations } from "next-intl"

export function SettingsClient({ emailFrom, requireApproval, banners: initialBanners }: { emailFrom: string; requireApproval: boolean; banners: { id: string; message: string }[] }) {
  const t = useTranslations("admin.settings")
  const [value, setValue] = useState(emailFrom)
  const [approvalEnabled, setApprovalEnabled] = useState(requireApproval)
  const [banners, setBanners] = useState(initialBanners)
  const [newBanner, setNewBanner] = useState("")
  const [pending, startTransition] = useTransition()

  function handleSave() {
    startTransition(async () => {
      try {
        await saveEmailFrom(value)
        toast.success(t("saved"))
      } catch (e) {
        toast.error((e as Error).message)
      }
    })
  }

  function handleToggleApproval(enabled: boolean) {
    setApprovalEnabled(enabled)
    startTransition(async () => {
      try {
        await saveRequireApproval(enabled)
        toast.success(enabled ? t("approvalEnabled") : t("approvalDisabled"))
      } catch (e) {
        toast.error((e as Error).message)
      }
    })
  }

  function handleAddBanner() {
    const msg = newBanner.trim()
    if (!msg) return
    const next = [...banners, { id: crypto.randomUUID(), message: msg }]
    setNewBanner("")
    setBanners(next)
    startTransition(async () => {
      try {
        await saveBanners(next)
        toast.success("Banner gespeichert.")
      } catch (e) { toast.error((e as Error).message) }
    })
  }

  function handleRemoveBanner(id: string) {
    const next = banners.filter((b) => b.id !== id)
    setBanners(next)
    startTransition(async () => {
      try {
        await saveBanners(next)
        toast.success("Banner entfernt.")
      } catch (e) { toast.error((e as Error).message) }
    })
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold mb-1">{t("title")}</h1>
        <p className="text-muted-foreground text-sm">{t("subtitle")}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("emailSection")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="emailFrom">{t("emailFrom")}</Label>
            <p className="text-xs text-muted-foreground">{t("emailFromHint")}</p>
            <div className="flex gap-2 max-w-sm">
              <Input
                id="emailFrom"
                type="email"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="noreply@yourdomain.com"
              />
              <Button onClick={handleSave} disabled={pending || !value.trim()}>
                {pending ? t("saving") : t("save")}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("approvalsSection")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium">{t("approvalTitle")}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{t("approvalDesc")}</p>
            </div>
            <button
              onClick={() => handleToggleApproval(!approvalEnabled)}
              disabled={pending}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors disabled:opacity-50 ${
                approvalEnabled ? "bg-amber-500" : "bg-muted"
              }`}
            >
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                approvalEnabled ? "translate-x-6" : "translate-x-1"
              }`} />
            </button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">🍺 Bierstatistiken</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium">Bierstatistiken neu berechnen</p>
              <p className="text-xs text-muted-foreground mt-0.5">Berechnet die Bier-Punkte aller Spieler aus allen abgeschlossenen Spieltagen neu. Verwenden, wenn Bierbringer nachträglich geändert wurden.</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={pending}
              onClick={() => startTransition(async () => {
                try {
                  await recomputeBeerStats()
                  toast.success("Bierstatistiken neu berechnet.")
                } catch (e) {
                  toast.error((e as Error).message)
                }
              })}
            >
              {pending ? "Berechne..." : "Neu berechnen"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">⚡ Reaktionsstatistiken</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium">Reaktionspunkte neu berechnen</p>
              <p className="text-xs text-muted-foreground mt-0.5">Berechnet die Reaktionspunkte aller Spieler aus allen abgeschlossenen Spieltagen neu. Verwenden, wenn historische Daten fehlen.</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={pending}
              onClick={() => startTransition(async () => {
                try {
                  await recomputeResponseStats()
                  toast.success("Reaktionspunkte neu berechnet.")
                } catch (e) {
                  toast.error((e as Error).message)
                }
              })}
            >
              {pending ? "Berechne..." : "Neu berechnen"}
            </Button>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">👑 MVP-Statistiken</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium">MVP-Daten neu berechnen</p>
              <p className="text-xs text-muted-foreground mt-0.5">Berechnet den MVP (höchste Tore + Vorlagen) für alle abgeschlossenen Spieltage ohne MVP-Eintrag nach.</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={pending}
              onClick={() => startTransition(async () => {
                try {
                  await recomputeMvpStats()
                  toast.success("MVP-Daten neu berechnet.")
                } catch (e) { toast.error((e as Error).message) }
              })}
            >
              {pending ? "Berechne..." : "Neu berechnen"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">📢 Laufband-Nachrichten</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">Nachrichten, die als scrollendes Laufband auf allen Seiten angezeigt werden.</p>
          {banners.length > 0 && (
            <ul className="space-y-1.5">
              {banners.map((b) => (
                <li key={b.id} className="flex items-center gap-2 text-sm bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded px-3 py-1.5">
                  <span className="flex-1">{b.message}</span>
                  <button
                    onClick={() => handleRemoveBanner(b.id)}
                    disabled={pending}
                    className="text-muted-foreground hover:text-destructive shrink-0"
                    title="Entfernen"
                  >×</button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <Input
              value={newBanner}
              onChange={(e) => setNewBanner(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") handleAddBanner() }}
              placeholder="Neue Nachricht eingeben…"
              className="max-w-sm"
            />
            <Button onClick={handleAddBanner} disabled={pending || !newBanner.trim()}>
              Hinzufügen
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
