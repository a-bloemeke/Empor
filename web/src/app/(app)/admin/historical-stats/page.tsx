import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { HistoricalStatsClient } from "./client"

export default async function HistoricalStatsPage() {
  const session = await auth()
  if (session?.user?.role !== "ORGANIZER") redirect("/")

  const seasons = await db.season.findMany({
    orderBy: { year: "desc" },
    select: { id: true, year: true },
  })

  const players = await db.player.findMany({
    where: { active: true },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    select: { id: true, firstName: true, lastName: true, nickname: true },
  })

  // Load all PlayerStats to pre-populate the form
  const allStats = await db.playerStats.findMany({
    select: { playerId: true, seasonId: true, sessionsPlayed: true, goals: true, assists: true, score: true, points: true },
  })

  // Check which seasons have raw session data
  const sessionsWithData = await db.session.groupBy({
    by: ["seasonId"],
    _count: { id: true },
  })
  const seasonsWithRawData = new Set(sessionsWithData.map((s) => s.seasonId))

  return (
    <HistoricalStatsClient
      seasons={seasons}
      players={players}
      allStats={allStats}
      seasonsWithRawData={[...seasonsWithRawData]}
    />
  )
}
