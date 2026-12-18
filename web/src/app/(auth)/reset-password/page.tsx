"use client"

import { useState } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { resetPassword } from "../forgot-password/actions"

export default function ResetPasswordPage() {
  const router = useRouter()
  const params = useSearchParams()
  const token = params.get("token") ?? ""
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError("")
    const form = new FormData(e.currentTarget)
    const password = form.get("password") as string
    const confirm = form.get("confirm") as string
    if (password !== confirm) { setError("Die Passwörter stimmen nicht überein."); return }
    setLoading(true)
    const res = await resetPassword(token, password)
    setLoading(false)
    if ("error" in res) { setError(res.error); return }
    router.push("/login?reset=1")
  }

  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <Card className="w-full max-w-sm">
          <CardContent className="pt-6 space-y-3">
            <p className="text-sm text-destructive">Ungültiger oder fehlender Link.</p>
            <Link href="/forgot-password" className="text-sm underline underline-offset-4">Neuen Link anfordern</Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-2xl">Empor</CardTitle>
          <CardDescription>Neues Passwort setzen</CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            {error && <p className="text-sm text-destructive">{error}</p>}
            <div className="space-y-1.5">
              <Label htmlFor="password">Neues Passwort</Label>
              <Input id="password" name="password" type="password" required autoComplete="new-password" minLength={8} />
              <p className="text-xs text-muted-foreground">Mindestens 8 Zeichen</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirm">Passwort bestätigen</Label>
              <Input id="confirm" name="confirm" type="password" required autoComplete="new-password" minLength={8} />
            </div>
          </CardContent>
          <CardFooter className="flex-col gap-3">
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Wird gespeichert…" : "Passwort speichern"}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  )
}
