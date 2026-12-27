"use server"

import { db } from "@/lib/db"
import { sendPasswordResetEmail } from "@/lib/email"
import { hash } from "bcryptjs"
import crypto from "crypto"

export async function requestPasswordReset(email: string): Promise<{ ok: true } | { error: string }> {
  if (!email?.trim()) return { error: "Bitte gib deine E-Mail-Adresse ein." }

  const player = await db.player.findUnique({ where: { email: email.trim().toLowerCase() } })

  // Always return ok — don't reveal whether the email exists
  if (!player || !player.passwordHash || !player.active) return { ok: true }

  // Delete any existing tokens for this player
  await db.passwordResetToken.deleteMany({ where: { playerId: player.id } })

  const token = crypto.randomBytes(32).toString("hex")
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000) // 1 hour

  await db.passwordResetToken.create({
    data: { playerId: player.id, token, expiresAt },
  })

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://empor-lichtenberg.vercel.app"
  const resetLink = `${appUrl}/reset-password?token=${token}`

  await sendPasswordResetEmail(player.email, player.firstName, resetLink)

  return { ok: true }
}

export async function resetPassword(token: string, newPassword: string): Promise<{ ok: true } | { error: string }> {
  if (!token) return { error: "Ungültiger Link." }
  if (!newPassword || newPassword.length < 8) return { error: "Das Passwort muss mindestens 8 Zeichen lang sein." }

  const record = await db.passwordResetToken.findUnique({
    where: { token },
    include: { player: { select: { id: true, active: true } } },
  })

  if (!record || record.usedAt) return { error: "Dieser Link ist ungültig oder wurde bereits verwendet." }
  if (record.expiresAt < new Date()) return { error: "Dieser Link ist abgelaufen. Bitte fordere einen neuen an." }
  if (!record.player.active) return { error: "Dein Konto ist inaktiv." }

  const passwordHash = await hash(newPassword, 12)

  await db.$transaction([
    db.player.update({ where: { id: record.playerId }, data: { passwordHash } }),
    db.passwordResetToken.update({ where: { token }, data: { usedAt: new Date() } }),
  ])

  return { ok: true }
}
