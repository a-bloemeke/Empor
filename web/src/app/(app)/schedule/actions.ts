"use server"

import { auth } from "@/auth"
import { db } from "@/lib/db"
import { revalidatePath } from "next/cache"
import { notifyOrganizersSessionRegistration, sendGameDayCancellation, notifyOrganizersCancellation, sendRsvpConfirmation, sendWaitlistConfirmation, sendWaitlistPromotion } from "@/lib/email"
import { buildPlayerNames } from "@/lib/player-names"
import { format } from "date-fns"
import { de } from "date-fns/locale"
import { endSession } from "@/app/(app)/sessions/[id]/actions"
import type { RegistrationStatus } from "@/generated/prisma/enums"

export { endSession }

export async function createSession(dateIso: string, maxPlayers?: number): Promise<{ error: string } | { ok: true }> {
  const session = await auth()
  if (session?.user?.role !== "ORGANIZER") return { error: "Nicht autorisiert." }

  const date = new Date(dateIso)
  if (isNaN(date.getTime())) return { error: "Ungültiges Datum." }

  const sessionDayStart = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
  const closure = await db.hallClosure.findFirst({
    where: { startDate: { lte: date }, endDate: { gte: sessionDayStart } },
  })
  if (closure) {
    const startStr = format(closure.startDate, "d. MMM", { locale: de })
    const endStr = format(closure.endDate, "d. MMM yyyy", { locale: de })
    return {
      error: `Die Halle ist vom ${startStr} bis ${endStr} gesperrt${closure.reason ? ` (${closure.reason})` : ""}.`,
    }
  }

  const year = date.getFullYear()
  const season = await db.season.findUnique({ where: { year } })
  if (!season) return { error: `Für ${year} existiert keine Saison. Lege zuerst unter Admin → Saisons eine an.` }
  if (season.status === "COMPLETED") return { error: `Die Saison ${year} ist bereits abgeschlossen.` }

  const existing = await db.session.findFirst({ where: { date, seasonId: season.id } })
  if (existing) return { error: `Am ${format(date, "d. MMMM yyyy", { locale: de })} gibt es bereits einen Spieltag.` }

  await db.session.create({
    data: {
      date,
      seasonId: season.id,
      organizerId: session.user.id,
      maxPlayers: maxPlayers && maxPlayers > 0 ? maxPlayers : 12,
    },
  })

  revalidatePath("/schedule")
  return { ok: true }
}

export async function cancelSession(sessionId: string) {
  const session = await auth()
  if (session?.user?.role !== "ORGANIZER") throw new Error("Unauthorized")

  const s = await db.session.findUnique({ where: { id: sessionId } })
  if (!s) throw new Error("Session not found.")
  if (s.status !== "SCHEDULED" && s.status !== "IN_PROGRESS") throw new Error("Only scheduled or in-progress sessions can be cancelled.")

  await db.session.update({ where: { id: sessionId }, data: { status: "CANCELLED" } })
  // intentionally no revalidatePath here — caller triggers revalidation after the email dialog
}

export async function revalidateSchedule() {
  const session = await auth()
  if (session?.user?.role !== "ORGANIZER") throw new Error("Unauthorized")
  revalidatePath("/schedule")
}

export async function getCancelEmailDefaults(sessionId: string) {
  const authSession = await auth()
  if (authSession?.user?.role !== "ORGANIZER") throw new Error("Unauthorized")

  const s = await db.session.findUnique({
    where: { id: sessionId },
    include: {
      registrations: {
        include: {
          player: { select: { id: true, firstName: true, lastName: true, nickname: true } },
        },
      },
    },
  })
  if (!s) throw new Error("Session not found.")

  const allPlayers = await db.player.findMany({
    where: { passwordHash: { not: null }, active: true },
    select: { id: true, firstName: true, lastName: true, nickname: true, email: true, emailNotifications: true },
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
  })

  const respondedIds = new Set(s.registrations.map((r) => r.playerId))
  const registered = s.registrations.filter((r) => r.status === "REGISTERED").map((r) => r.player)
  const cancelled = s.registrations.filter((r) => r.status === "CANCELLED").map((r) => r.player)
  const noAnswer = allPlayers.filter((p) => !respondedIds.has(p.id))

  const displayNames = buildPlayerNames(allPlayers)
  const dname = (p: { id: string }) => displayNames.get(p.id) ?? p.id

  const dateStr = format(s.date, "EEEE, d. MMMM yyyy", { locale: de })

  const registeredNames = registered.map(dname).join(", ")
  const cancelledNames = cancelled.map(dname).join(", ")
  const noAnswerNames = noAnswer.map(dname).join(", ")

  const subject = `❌ Spieltag abgesagt – ${dateStr}`

  const body = `Hey Kicker,

leider müssen wir den Spieltag am ${dateStr} absagen.

${registered.length > 0 ? `Ein großes Lob und herzlichen Dank an alle, die sich angemeldet hatten – das zeigt echten Teamgeist! 💪\n✅ Angemeldet: ${registeredNames}\n` : ""}${cancelled.length > 0 ? `\nDanke an alle, die rechtzeitig Bescheid gegeben haben – das hilft uns sehr bei der Planung! 🙏\n❌ Abgesagt: ${cancelledNames}\n` : ""}${noAnswer.length > 0 ? `\nAn alle, die sich bisher nicht gemeldet haben: Bitte denkt daran, dass eine Rückmeldung – egal ob Zu- oder Absage – für die Organisation entscheidend ist. Ohne euer Feedback können wir nicht vernünftig planen. Wir bitten euch, das beim nächsten Mal zu berücksichtigen. ⚠️\nKeine Antwort: ${noAnswerNames}\n` : ""}
Wir melden uns bald mit einem neuen Termin.

Empor Lichtenberg`

  return {
    subject,
    body,
    players: allPlayers.map((p) => ({
      id: p.id,
      name: dname(p),
      email: p.email,
      emailNotifications: p.emailNotifications,
    })),
  }
}

export async function sendCancelEmail(
  sessionId: string,
  subject: string,
  body: string,
  recipientIds: string[],
): Promise<{ error: string } | { ok: true; count: number }> {
  const authSession = await auth()
  if (authSession?.user?.role !== "ORGANIZER") return { error: "Nicht autorisiert." }

  const s = await db.session.findUnique({ where: { id: sessionId } })
  if (!s) return { error: "Spieltag nicht gefunden." }
  if (s.status !== "CANCELLED") return { error: "Spieltag ist nicht abgesagt." }

  const players = await db.player.findMany({
    where: { id: { in: recipientIds }, emailNotifications: true },
    select: { email: true },
  })
  const emails = players.map((p) => p.email).filter(Boolean) as string[]
  const finalSubject = s.subjectPrefix ? `${s.subjectPrefix}... | ${subject}` : subject

  try {
    const count = await sendGameDayCancellation({ id: s.id, date: s.date }, finalSubject, body, emails)
    return { ok: true, count }
  } catch (e) {
    return { error: (e as Error).message }
  }
}

export async function reopenCancelledSession(sessionId: string) {
  const authSession = await auth()
  if (authSession?.user?.role !== "ORGANIZER") throw new Error("Unauthorized")

  const s = await db.session.findUnique({ where: { id: sessionId } })
  if (!s) throw new Error("Session not found.")
  if (s.status !== "CANCELLED") throw new Error("Only cancelled sessions can be reopened this way.")

  await db.session.update({ where: { id: sessionId }, data: { status: "SCHEDULED" } })
  revalidatePath("/schedule")
}

export async function deleteSession(sessionId: string): Promise<{ error: string } | { ok: true }> {
  const authSession = await auth()
  if (authSession?.user?.role !== "ORGANIZER") return { error: "Nicht autorisiert." }

  const s = await db.session.findUnique({ where: { id: sessionId }, select: { status: true } })
  if (!s) return { error: "Spieltag nicht gefunden." }
  if (s.status === "IN_PROGRESS" || s.status === "COMPLETED") {
    return { error: "Laufende oder abgeschlossene Spieltage können nicht gelöscht werden. Sag den Spieltag stattdessen ab." }
  }

  // Hard delete: remove all dependent rows (no cascade in schema except comments) then the session.
  await db.$transaction(async (tx) => {
    const teamIds = (await tx.team.findMany({ where: { sessionId }, select: { id: true } })).map((t) => t.id)
    await tx.goal.deleteMany({ where: { match: { sessionId } } })
    await tx.match.deleteMany({ where: { sessionId } })
    if (teamIds.length) await tx.teamPlayer.deleteMany({ where: { teamId: { in: teamIds } } })
    await tx.team.deleteMany({ where: { sessionId } })
    await tx.sessionRegistration.deleteMany({ where: { sessionId } })
    await tx.sessionComment.deleteMany({ where: { sessionId } })
    await tx.session.delete({ where: { id: sessionId } })
  })

  revalidatePath("/schedule")
  return { ok: true }
}

export async function registerSelf(sessionId: string) {
  const authSession = await auth()
  if (!authSession?.user?.id) throw new Error("Unauthorized")

  const s = await db.session.findUnique({ where: { id: sessionId } })
  if (!s) throw new Error("Session not found.")
  if (s.status !== "SCHEDULED") throw new Error("Registration is closed for this session.")

  const self = await db.player.findUnique({ where: { id: authSession.user.id }, select: { active: true } })
  if (!self?.active) throw new Error("Dein Konto ist derzeit inaktiv. Bitte wende dich an den Organisator.")

  const existing = await db.sessionRegistration.findUnique({
    where: { sessionId_playerId: { sessionId, playerId: authSession.user.id } },
  })

  if (existing) {
    if (existing.status === "REGISTERED") throw new Error("Already registered.")
    if (existing.status === "WAITLISTED") throw new Error("Du stehst bereits auf der Warteliste.")

    // Check capacity before re-registering
    const cap1 = s.maxPlayers ?? 12
    let newStatus: RegistrationStatus = "REGISTERED"
    {
      const registeredCount = await db.sessionRegistration.count({
        where: { sessionId, status: "REGISTERED" },
      })
      if (registeredCount >= cap1) {
        newStatus = "WAITLISTED"
      }
    }

    await db.sessionRegistration.update({
      where: { id: existing.id },
      data: { status: newStatus, registeredAt: new Date(), cancelledAt: null },
    })

    if (newStatus === "WAITLISTED") {
      const player = await db.player.findUnique({
        where: { id: authSession.user.id },
        select: { firstName: true, lastName: true, email: true, emailNotifications: true },
      })
      if (player?.emailNotifications && player.email) {
        await sendWaitlistConfirmation(s, player)
      }
      revalidatePath("/schedule")
      return
    }
  } else {
    const requireApproval = await db.appConfig.findUnique({ where: { key: "requireApproval" } })
    let status: RegistrationStatus = requireApproval?.value === "true" ? "PENDING" : "REGISTERED"

    // Check capacity if not already going to PENDING
    const cap2 = s.maxPlayers ?? 12
    if (status === "REGISTERED") {
      const registeredCount = await db.sessionRegistration.count({
        where: { sessionId, status: "REGISTERED" },
      })
      if (registeredCount >= cap2) {
        status = "WAITLISTED"
      }
    }

    await db.sessionRegistration.create({
      data: {
        sessionId,
        playerId: authSession.user.id,
        registeredById: authSession.user.id,
        status,
      },
    })
    if (status === "PENDING") {
      revalidatePath("/schedule")
      return
    }
    if (status === "WAITLISTED") {
      const player = await db.player.findUnique({
        where: { id: authSession.user.id },
        select: { firstName: true, lastName: true, email: true, emailNotifications: true },
      })
      if (player?.emailNotifications && player.email) {
        await sendWaitlistConfirmation(s, player)
      }
      revalidatePath("/schedule")
      return
    }
  }

  const player = await db.player.findUnique({
    where: { id: authSession.user.id },
    select: { firstName: true, lastName: true, email: true, emailNotifications: true },
  })
  if (player) {
    await notifyOrganizersSessionRegistration(s, player)
    if (player.emailNotifications && player.email) {
      await sendRsvpConfirmation(s, player)
    }
  }

  revalidatePath("/schedule")
}

export async function maybeSelf(sessionId: string) {
  const authSession = await auth()
  if (!authSession?.user?.id) throw new Error("Unauthorized")

  const s = await db.session.findUnique({ where: { id: sessionId } })
  if (!s) throw new Error("Session not found.")
  if (s.status !== "SCHEDULED") throw new Error("Registration is closed for this session.")

  const self = await db.player.findUnique({ where: { id: authSession.user.id }, select: { active: true } })
  if (!self?.active) throw new Error("Dein Konto ist derzeit inaktiv.")

  const existing = await db.sessionRegistration.findUnique({
    where: { sessionId_playerId: { sessionId, playerId: authSession.user.id } },
  })

  if (existing) {
    if (existing.status === "MAYBE") throw new Error("Du hast bereits mit 'Vielleicht' geantwortet.")
    await db.sessionRegistration.update({
      where: { id: existing.id },
      data: { status: "MAYBE", cancelledAt: null, beerBringer: false },
    })
  } else {
    await db.sessionRegistration.create({
      data: {
        sessionId,
        playerId: authSession.user.id,
        registeredById: authSession.user.id,
        status: "MAYBE",
      },
    })
  }

  revalidatePath("/schedule")
}

export async function cancelSelf(sessionId: string) {
  const authSession = await auth()
  if (!authSession?.user?.id) throw new Error("Unauthorized")

  const s = await db.session.findUnique({ where: { id: sessionId } })
  if (!s) throw new Error("Session not found.")
  if (s.status !== "SCHEDULED") throw new Error("Registration is closed for this session.")

  const cutoff = new Date(s.date.getTime() - 60 * 60 * 1000)
  if (new Date() >= cutoff) {
    throw new Error("Absagen ist nicht mehr möglich (weniger als 1 Stunde vor Spielbeginn).")
  }

  const reg = await db.sessionRegistration.findUnique({
    where: { sessionId_playerId: { sessionId, playerId: authSession.user.id } },
  })

  const wasRegistered = reg?.status === "REGISTERED"

  if (reg) {
    if (reg.status === "CANCELLED") throw new Error("Du hast bereits abgesagt.")
    await db.sessionRegistration.update({
      where: { id: reg.id },
      data: { status: "CANCELLED", cancelledAt: new Date(), beerBringer: false },
    })
  } else {
    await db.sessionRegistration.create({
      data: {
        sessionId,
        playerId: authSession.user.id,
        registeredById: authSession.user.id,
        status: "CANCELLED",
        cancelledAt: new Date(),
      },
    })
  }

  const player = await db.player.findUnique({
    where: { id: authSession.user.id },
    select: { firstName: true, lastName: true, email: true },
  })
  if (player) {
    await notifyOrganizersCancellation(s, player, wasRegistered)
  }

  // Auto-promote first waitlisted player if a REGISTERED slot freed up
  if (wasRegistered) {
    const firstWaitlisted = await db.sessionRegistration.findFirst({
      where: { sessionId, status: "WAITLISTED" },
      orderBy: { registeredAt: "asc" },
      include: { player: { select: { id: true, email: true, firstName: true, emailNotifications: true } } },
    })
    if (firstWaitlisted) {
      await db.sessionRegistration.update({
        where: { id: firstWaitlisted.id },
        data: { status: "REGISTERED", registeredAt: new Date() },
      })
      const p = firstWaitlisted.player
      if (p.emailNotifications && p.email) {
        await sendWaitlistPromotion(s, p)
      }
    }
  }

  revalidatePath("/schedule")
}

export async function toggleBeer(sessionId: string): Promise<{ error: string } | { ok: true }> {
  const authSession = await auth()
  if (!authSession?.user?.id) return { error: "Nicht autorisiert." }

  const s = await db.session.findUnique({ where: { id: sessionId } })
  if (!s) return { error: "Spieltag nicht gefunden." }
  if (s.status !== "SCHEDULED") return { error: "Anmeldung für diesen Spieltag ist geschlossen." }

  const myReg = await db.sessionRegistration.findUnique({
    where: { sessionId_playerId: { sessionId, playerId: authSession.user.id } },
  })
  if (!myReg || myReg.status !== "REGISTERED") {
    return { error: "Du musst angemeldet sein, um Bier mitzubringen." }
  }

  if (myReg.beerBringer) {
    // Toggle own beer flag off
    await db.sessionRegistration.update({
      where: { id: myReg.id },
      data: { beerBringer: false },
    })
  } else {
    // Only claim the beer slot if nobody else already brings beer.
    // Players cannot override another player's assignment — only an organizer can reassign.
    const existing = await db.sessionRegistration.findFirst({
      where: { sessionId, beerBringer: true },
    })
    if (existing) {
      return { error: "Es bringt bereits jemand Bier mit. Bitte wende dich an den Organisator, um das zu ändern." }
    }
    await db.sessionRegistration.update({
      where: { id: myReg.id },
      data: { beerBringer: true },
    })
  }

  revalidatePath("/schedule")
  return { ok: true }
}

type BannerItem = { id: string; message: string; createdAt: string }

async function getBanners(): Promise<BannerItem[]> {
  const cfg = await db.appConfig.findUnique({ where: { key: "banners" } })
  if (!cfg) return []
  try { return JSON.parse(cfg.value) } catch { return [] }
}

export async function addBanner(message: string): Promise<{ ok: true } | { error: string }> {
  const authSession = await auth()
  if (authSession?.user?.role !== "ORGANIZER") return { error: "Nicht autorisiert." }
  if (!message.trim()) return { error: "Nachricht darf nicht leer sein." }

  const banners = await getBanners()
  banners.push({ id: crypto.randomUUID(), message: message.trim(), createdAt: new Date().toISOString() })
  await db.appConfig.upsert({
    where: { key: "banners" },
    create: { key: "banners", value: JSON.stringify(banners) },
    update: { value: JSON.stringify(banners) },
  })
  revalidatePath("/schedule")
  return { ok: true }
}

export async function removeBanner(id: string): Promise<{ ok: true } | { error: string }> {
  const authSession = await auth()
  if (authSession?.user?.role !== "ORGANIZER") return { error: "Nicht autorisiert." }

  const banners = (await getBanners()).filter((b) => b.id !== id)
  await db.appConfig.upsert({
    where: { key: "banners" },
    create: { key: "banners", value: JSON.stringify(banners) },
    update: { value: JSON.stringify(banners) },
  })
  revalidatePath("/schedule")
  return { ok: true }
}
