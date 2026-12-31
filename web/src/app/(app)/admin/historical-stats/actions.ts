"use server"

import { auth } from "@/auth"
import { db } from "@/lib/db"
import { revalidatePath } from "next/cache"

async function checkOrganizer() {
  const session = await auth()
  if (session?.user?.role !== "ORGANIZER") throw new Error("Unauthorized")
}

export type StatRow = {
  playerId: string
  sessionsPlayed: number
  goals: number
  assists: number
  score: number
  points: number
}

export async function saveHistoricalStats(seasonId: string, rows: StatRow[]): Promise<{ ok: true } | { error: string }> {
  await checkOrganizer()

  const season = await db.season.findUnique({ where: { id: seasonId } })
  if (!season) return { error: "Saison nicht gefunden." }

  for (const row of rows) {
    if (row.sessionsPlayed === 0 && row.goals === 0 && row.assists === 0 && row.points === 0) {
      // Delete empty rows
      await db.playerStats.deleteMany({ where: { playerId: row.playerId, seasonId } })
      continue
    }

    const score = row.goals + row.assists

    await db.playerStats.upsert({
      where: { playerId_seasonId: { playerId: row.playerId, seasonId } },
      create: { playerId: row.playerId, seasonId, sessionsPlayed: row.sessionsPlayed, goals: row.goals, assists: row.assists, score, points: row.points },
      update: { sessionsPlayed: row.sessionsPlayed, goals: row.goals, assists: row.assists, score, points: row.points },
    })
  }

  // Rebuild PlayerStatsLifetime for affected players from all seasons
  const playerIds = rows.map((r) => r.playerId)
  for (const playerId of playerIds) {
    const allSeasonStats = await db.playerStats.findMany({ where: { playerId } })
    if (allSeasonStats.length === 0) {
      await db.playerStatsLifetime.deleteMany({ where: { playerId } })
      continue
    }
    const totals = allSeasonStats.reduce(
      (acc, s) => ({
        sessionsPlayed: acc.sessionsPlayed + s.sessionsPlayed,
        matchesPlayed: acc.matchesPlayed + s.matchesPlayed,
        goals: acc.goals + s.goals,
        assists: acc.assists + s.assists,
        score: acc.score + s.score,
        points: acc.points + s.points,
        beers: acc.beers + s.beers,
        responsePoints: acc.responsePoints + s.responsePoints,
      }),
      { sessionsPlayed: 0, matchesPlayed: 0, goals: 0, assists: 0, score: 0, points: 0, beers: 0, responsePoints: 0 }
    )
    await db.playerStatsLifetime.upsert({
      where: { playerId },
      create: { playerId, ...totals },
      update: totals,
    })
  }

  revalidatePath("/leaderboard")
  revalidatePath("/admin/historical-stats")
  return { ok: true }
}
