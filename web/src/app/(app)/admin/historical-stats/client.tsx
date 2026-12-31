"use client"

import { useState, useMemo } from "react"
import { toast } from "sonner"
import { saveHistoricalStats, type StatRow } from "./actions"

type Player = { id: string; firstName: string; lastName: string; nickname: string | null }
type Season = { id: string; year: number }
type StatsMap = Map<string, StatRow> // key: `${playerId}-${seasonId}`

type Props = {
  seasons: Season[]
  players: Player[]
  allStats: { playerId: string; seasonId: string; sessionsPlayed: number; goals: number; assists: number; score: number; points: number }[]
  seasonsWithRawData: string[]
}

function playerDisplay(p: Player): string {
  const full = `${p.firstName} ${p.lastName}`
  return p.nickname ? `${full} (${p.nickname})` : full
}

export function HistoricalStatsClient({ seasons, players, allStats, seasonsWithRawData }: Props) {
  const [selectedSeasonId, setSelectedSeasonId] = useState(seasons[0]?.id ?? "")
  const [saving, setSaving] = useState(false)

  const rawDataSet = useMemo(() => new Set(seasonsWithRawData), [seasonsWithRawData])

  // Build a mutable state map: key = playerId, value = row fields
  const initialValues = useMemo(() => {
    const map = new Map<string, StatRow>()
    for (const p of players) {
      const existing = allStats.find((s) => s.playerId === p.id && s.seasonId === selectedSeasonId)
      map.set(p.id, {
        playerId: p.id,
        sessionsPlayed: existing?.sessionsPlayed ?? 0,
        goals: existing?.goals ?? 0,
        assists: existing?.assists ?? 0,
        score: (existing?.goals ?? 0) + (existing?.assists ?? 0),
        points: existing?.points ?? 0,
      })
    }
    return map
  }, [players, allStats, selectedSeasonId])

  const [rows, setRows] = useState<Map<string, StatRow>>(initialValues)

  // Reset rows when season changes
  const handleSeasonChange = (seasonId: string) => {
    setSelectedSeasonId(seasonId)
    const map = new Map<string, StatRow>()
    for (const p of players) {
      const existing = allStats.find((s) => s.playerId === p.id && s.seasonId === seasonId)
      map.set(p.id, {
        playerId: p.id,
        sessionsPlayed: existing?.sessionsPlayed ?? 0,
        goals: existing?.goals ?? 0,
        assists: existing?.assists ?? 0,
        score: (existing?.goals ?? 0) + (existing?.assists ?? 0),
        points: existing?.points ?? 0,
      })
    }
    setRows(map)
  }

  const setField = (playerId: string, field: keyof Omit<StatRow, "playerId" | "score">, value: number) => {
    setRows((prev) => {
      const updated = new Map(prev)
      const row = { ...updated.get(playerId)! }
      row[field] = value
      if (field === "goals" || field === "assists") {
        row.score = (field === "goals" ? value : row.goals) + (field === "assists" ? value : row.assists)
      }
      updated.set(playerId, row)
      return updated
    })
  }

  const maxSessions = useMemo(() => {
    let max = 0
    for (const row of rows.values()) max = Math.max(max, row.sessionsPlayed)
    return max
  }, [rows])

  const handleSave = async () => {
    setSaving(true)
    try {
      const res = await saveHistoricalStats(selectedSeasonId, [...rows.values()])
      if (res && "error" in res) toast.error(res.error)
      else toast.success("Gespeichert!")
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const selectedSeason = seasons.find((s) => s.id === selectedSeasonId)
  const hasRawData = rawDataSet.has(selectedSeasonId)

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold text-amber-900 mb-6">Historische Stats</h1>

      {/* Season selector */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <label className="text-sm font-medium text-gray-700">Saison:</label>
        <select
          value={selectedSeasonId}
          onChange={(e) => handleSeasonChange(e.target.value)}
          className="rounded border border-gray-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
        >
          {seasons.map((s) => (
            <option key={s.id} value={s.id}>
              {s.year}
            </option>
          ))}
        </select>

        {hasRawData && (
          <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
            Live-Daten vorhanden — manuelle Eingabe überschreibt berechnete Stats
          </span>
        )}
        {!hasRawData && (
          <span className="text-xs bg-amber-100 text-amber-800 px-2 py-1 rounded">
            Keine Spieldaten — manuelle Eingabe erforderlich
          </span>
        )}
      </div>

      {maxSessions > 0 && (
        <p className="text-sm text-gray-500 mb-4">
          Spieltage (gesamt): <strong>{maxSessions}</strong> — höchster Teilnahme-Wert dieser Saison
        </p>
      )}

      {/* Table */}
      <div className="overflow-x-auto rounded-lg border border-gray-200 shadow-sm">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-amber-50">
            <tr>
              <th className="px-4 py-3 text-left font-semibold text-amber-900">Spieler</th>
              <th className="px-3 py-3 text-center font-semibold text-amber-900">Spieltage</th>
              <th className="px-3 py-3 text-center font-semibold text-amber-900">Tore</th>
              <th className="px-3 py-3 text-center font-semibold text-amber-900">Assists</th>
              <th className="px-3 py-3 text-center font-semibold text-amber-900">Score</th>
              <th className="px-3 py-3 text-center font-semibold text-amber-900">Punkte</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 bg-white">
            {players.map((player) => {
              const row = rows.get(player.id)!
              const isEmpty = row.sessionsPlayed === 0 && row.goals === 0 && row.assists === 0 && row.points === 0
              return (
                <tr key={player.id} className={isEmpty ? "opacity-50 hover:opacity-100" : ""}>
                  <td className="px-4 py-2 font-medium text-gray-900">{playerDisplay(player)}</td>
                  <td className="px-3 py-2 text-center">
                    <input
                      type="number"
                      min={0}
                      value={row.sessionsPlayed}
                      onChange={(e) => setField(player.id, "sessionsPlayed", Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-16 rounded border border-gray-300 px-2 py-1 text-center text-sm focus:outline-none focus:ring-1 focus:ring-amber-400"
                    />
                  </td>
                  <td className="px-3 py-2 text-center">
                    <input
                      type="number"
                      min={0}
                      value={row.goals}
                      onChange={(e) => setField(player.id, "goals", Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-16 rounded border border-gray-300 px-2 py-1 text-center text-sm focus:outline-none focus:ring-1 focus:ring-amber-400"
                    />
                  </td>
                  <td className="px-3 py-2 text-center">
                    <input
                      type="number"
                      min={0}
                      value={row.assists}
                      onChange={(e) => setField(player.id, "assists", Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-16 rounded border border-gray-300 px-2 py-1 text-center text-sm focus:outline-none focus:ring-1 focus:ring-amber-400"
                    />
                  </td>
                  <td className="px-3 py-2 text-center text-gray-500">
                    {row.score}
                  </td>
                  <td className="px-3 py-2 text-center">
                    <input
                      type="number"
                      min={0}
                      value={row.points}
                      onChange={(e) => setField(player.id, "points", Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-16 rounded border border-gray-300 px-2 py-1 text-center text-sm focus:outline-none focus:ring-1 focus:ring-amber-400"
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex justify-end">
        <button
          onClick={handleSave}
          disabled={saving}
          className="rounded bg-amber-600 px-5 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
        >
          {saving ? "Speichern…" : `Saison ${selectedSeason?.year} speichern`}
        </button>
      </div>
    </div>
  )
}
