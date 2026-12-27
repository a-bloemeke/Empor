"use client"

import { useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { requestPasswordReset } from "./actions"

export default function ForgotPasswordPage() {
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState("")

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError("")
    setLoading(true)
    const email = (new FormData(e.currentTarget).get("email") as string) ?? ""
    const res = await requestPasswordReset(email)
    setLoading(false)
    if ("error" in res) { setError(res.error); return }
    setSubmitted(true)
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-2xl">Empor</CardTitle>
          <CardDescription>Passwort zurücksetzen</CardDescription>
        </CardHeader>
        {submitted ? (
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Falls ein Konto mit dieser E-Mail-Adresse existiert, haben wir dir einen Link zum Zurücksetzen deines Passworts geschickt. Bitte überprüfe dein Postfach.
            </p>
            <Link href="/login" className="text-sm underline underline-offset-4">
              Zurück zur Anmeldung
            </Link>
          </CardContent>
        ) : (
          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Gib deine E-Mail-Adresse ein. Wir schicken dir einen Link, mit dem du dein Passwort zurücksetzen kannst.
              </p>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <div className="space-y-1.5">
                <Label htmlFor="email">E-Mail</Label>
                <Input id="email" name="email" type="email" required autoComplete="email" />
              </div>
            </CardContent>
            <CardFooter className="flex-col gap-3">
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Wird gesendet…" : "Link anfordern"}
              </Button>
              <Link href="/login" className="text-sm text-muted-foreground underline underline-offset-4">
                Zurück zur Anmeldung
              </Link>
            </CardFooter>
          </form>
        )}
      </Card>
    </div>
  )
}
