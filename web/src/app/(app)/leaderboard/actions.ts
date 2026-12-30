"use server"

import { db } from "@/lib/db"
import { buildPlayerNames } from "@/lib/player-names"

async function getAllPlayerNames() {
  const all = await db.player.findMany({
    where: { passwordHash: { not: null } },
    select: { id: true, firstName: true, lastName: true, nickname: true },
  })
  return buildPlayerNames(all)
}

export async function getSeasonStats(seasonId: string) {
  const [stats, displayNames, mvpSessions] = await Promise.all([
    db.playerStats.findMany({
      where: { seasonId },
      include: { player: { select: { id: true, firstName: true, lastName: true, nickname: true } } },
    }),
    getAllPlayerNames(),
    db.session.findMany({
      where: { seasonId, mvpPlayerId: { not: null }, status: "COMPLETED" },
      select: { mvpPlayerId: true },
    }),
  ])

  const mvpCount = new Map<string, number>()
  for (const s of mvpSessions) {
    if (s.mvpPlayerId) mvpCount.set(s.mvpPlayerId, (mvpCount.get(s.mvpPlayerId) ?? 0) + 1)
  }

  return stats.map((s) => ({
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
    mvpCount: mvpCount.get(s.playerId) ?? 0,
  }))
}

export async function getAggregatedStats(seasonIds: string[]) {
  if (seasonIds.length === 0) return []

  const [stats, displayNames, mvpSessions] = await Promise.all([
    db.playerStats.findMany({
      where: { seasonId: { in: seasonIds } },
      include: { player: { select: { id: true, firstName: true, lastName: true, nickname: true } } },
    }),
    getAllPlayerNames(),
    db.session.findMany({
      where: { seasonId: { in: seasonIds }, mvpPlayerId: { not: null }, status: "COMPLETED" },
      select: { mvpPlayerId: true, season: { select: { year: true } } },
    }),
  ])

  const mvpCount = new Map<string, number>()
  for (const s of mvpSessions) {
    if (s.mvpPlayerId && s.season.year >= 2026) {
      mvpCount.set(s.mvpPlayerId, (mvpCount.get(s.mvpPlayerId) ?? 0) + 1)
    }
  }

  const map = new Map<string, {
    playerId: string; playerName: string
    sessionsPlayed: number; matchesPlayed: number; goals: number; assists: number; score: number; points: number; beers: number; mvpCount: number
  }>()

  for (const s of stats) {
    const playerName = displayNames.get(s.playerId) ?? s.player.firstName
    const existing = map.get(s.playerId)
    if (existing) {
      existing.sessionsPlayed += s.sessionsPlayed
      existing.matchesPlayed += s.matchesPlayed
      existing.goals += s.goals
      existing.assists += s.assists
      existing.score += s.score
      existing.points += s.points
      existing.beers += s.beers
    } else {
      map.set(s.playerId, {
        playerId: s.playerId, playerName,
        sessionsPlayed: s.sessionsPlayed, matchesPlayed: s.matchesPlayed,
        goals: s.goals, assists: s.assists, score: s.score, points: s.points, beers: s.beers,
        mvpCount: 0,
      })
    }
  }

  for (const [playerId, count] of mvpCount) {
    const existing = map.get(playerId)
    if (existing) existing.mvpCount = count
  }

  return [...map.values()]
}
