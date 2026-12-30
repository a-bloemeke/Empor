import { db } from "@/lib/db"
import { LeaderboardClient } from "./leaderboard-client"
import { buildPlayerNames } from "@/lib/player-names"
import { auth } from "@/auth"

export default async function LeaderboardPage() {
  const session = await auth()
  const isLoggedIn = !!session?.user
  const seasons = await db.season.findMany({ orderBy: { year: "desc" } })
  const currentSeason = seasons.find((s) => s.status === "ACTIVE") ?? seasons[0]

  const seasonStats = currentSeason
    ? await db.playerStats.findMany({
        where: { seasonId: currentSeason.id },
        include: { player: { select: { id: true, firstName: true, lastName: true, nickname: true } } },
      })
    : []

  // Aggregate lifetime stats across all seasons directly from PlayerStats
  const allStats = await db.playerStats.findMany({
    include: { player: { select: { id: true, firstName: true, lastName: true, nickname: true } } },
  })

  const lifetimeMap = new Map<string, {
    player: { id: string; firstName: string; lastName: string; nickname: string | null }
    sessionsPlayed: number; matchesPlayed: number; goals: number; assists: number; score: number; points: number; beers: number
  }>()

  for (const s of allStats) {
    const existing = lifetimeMap.get(s.playerId)
    if (existing) {
      existing.sessionsPlayed += s.sessionsPlayed
      existing.matchesPlayed += s.matchesPlayed
      existing.goals += s.goals
      existing.assists += s.assists
      existing.score += s.score
      existing.points += s.points
      existing.beers += s.beers
    } else {
      lifetimeMap.set(s.playerId, {
        player: s.player,
        sessionsPlayed: s.sessionsPlayed,
        matchesPlayed: s.matchesPlayed,
        goals: s.goals,
        assists: s.assists,
        score: s.score,
        points: s.points,
        beers: s.beers,
      })
    }
  }

  // Build display names with conflict detection across ALL known players
  const allPlayers = [...new Map(allStats.map((s) => [s.player.id, s.player])).values()]
  const displayNames = buildPlayerNames(allPlayers)

  // MVP counts (since 2026)
  const mvpSessions = await db.session.findMany({
    where: { mvpPlayerId: { not: null }, status: "COMPLETED" },
    select: { mvpPlayerId: true, seasonId: true },
  })
  const seasonById = new Map(seasons.map((s) => [s.id, s]))
  const mvpCountByPlayer = new Map<string, number>()
  const mvpCountCurrentByPlayer = new Map<string, number>()
  for (const s of mvpSessions) {
    if (!s.mvpPlayerId) continue
    const yr = seasonById.get(s.seasonId)?.year ?? 0
    if (yr >= 2026) {
      mvpCountByPlayer.set(s.mvpPlayerId, (mvpCountByPlayer.get(s.mvpPlayerId) ?? 0) + 1)
      if (currentSeason && s.seasonId === currentSeason.id) {
        mvpCountCurrentByPlayer.set(s.mvpPlayerId, (mvpCountCurrentByPlayer.get(s.mvpPlayerId) ?? 0) + 1)
      }
    }
  }

  return (
    <LeaderboardClient
      isLoggedIn={isLoggedIn}
      seasons={seasons.map((s) => ({ id: s.id, year: s.year, status: s.status as string }))}
      currentSeasonId={currentSeason?.id ?? null}
      initialSeasonStats={seasonStats.map((s) => ({
        playerId: s.playerId,
        playerName: displayNames.get(s.playerId) ?? s.player.firstName,
        sessionsPlayed: s.sessionsPlayed,
        matchesPlayed: s.matchesPlayed,
        goals: s.goals,
        assists: s.assists,
        score: s.score,
        points: s.points,
        beers: s.beers,
        seasonId: s.seasonId,
        mvpCount: mvpCountCurrentByPlayer.get(s.playerId) ?? 0,
      }))}
      lifetimeStats={[...lifetimeMap.values()].map((s) => ({
        playerId: s.player.id,
        playerName: displayNames.get(s.player.id) ?? s.player.firstName,
        sessionsPlayed: s.sessionsPlayed,
        matchesPlayed: s.matchesPlayed,
        goals: s.goals,
        assists: s.assists,
        score: s.score,
        points: s.points,
        beers: s.beers,
        mvpCount: mvpCountByPlayer.get(s.player.id) ?? 0,
      }))}
    />
  )
}
