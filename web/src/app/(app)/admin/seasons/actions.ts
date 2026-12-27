"use server"

import { auth } from "@/auth"
import { db } from "@/lib/db"
import { revalidatePath } from "next/cache"

type ActionResult = { ok: true } | { error: string }

async function checkOrganizer() {
  const session = await auth()
  if (session?.user?.role !== "ORGANIZER") throw new Error("Unauthorized")
}

export async function startSeason(year: number): Promise<ActionResult> {
  await checkOrganizer()

  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    return { error: "Ungültiges Jahr." }
  }

  const existing = await db.season.findUnique({ where: { year } })
  if (existing) return { error: `Saison ${year} existiert bereits.` }

  await db.season.create({ data: { year } })
  revalidatePath("/admin/seasons")
  return { ok: true }
}

export async function closeSeason(seasonId: string): Promise<ActionResult> {
  await checkOrganizer()

  const season = await db.season.findUnique({
    where: { id: seasonId },
    include: {
      _count: {
        select: {
          sessions: { where: { status: { in: ["SCHEDULED", "IN_PROGRESS"] } } },
        },
      },
    },
  })

  if (!season) return { error: "Saison nicht gefunden." }
  if (season.status === "COMPLETED") return { error: "Saison ist bereits abgeschlossen." }
  if (season._count.sessions > 0) {
    return { error: `Nicht möglich: ${season._count.sessions} Spieltag/e noch geplant oder aktiv.` }
  }

  await db.season.update({ where: { id: seasonId }, data: { status: "COMPLETED" } })
  revalidatePath("/admin/seasons")
  return { ok: true }
}

export async function reopenSeason(seasonId: string): Promise<ActionResult> {
  await checkOrganizer()

  const season = await db.season.findUnique({ where: { id: seasonId } })
  if (!season) return { error: "Saison nicht gefunden." }
  if (season.status === "ACTIVE") return { error: "Saison ist bereits aktiv." }

  await db.season.update({ where: { id: seasonId }, data: { status: "ACTIVE" } })
  revalidatePath("/admin/seasons")
  return { ok: true }
}
