"use server"

import { auth } from "@/auth"
import { db } from "@/lib/db"
import { revalidatePath } from "next/cache"
import { rebuildAllBeerStats, rebuildAllResponseStats, backfillAllMvpStats } from "@/lib/stats"

export async function saveEmailFrom(email: string) {
  const session = await auth()
  if (session?.user?.role !== "ORGANIZER") throw new Error("Unauthorized")

  const trimmed = email.trim()
  if (!trimmed) throw new Error("Email address cannot be empty.")

  await db.appConfig.upsert({
    where: { key: "emailFrom" },
    update: { value: trimmed },
    create: { key: "emailFrom", value: trimmed },
  })

  revalidatePath("/admin/settings")
}

export async function saveRequireApproval(enabled: boolean) {
  const session = await auth()
  if (session?.user?.role !== "ORGANIZER") throw new Error("Unauthorized")

  await db.appConfig.upsert({
    where: { key: "requireApproval" },
    update: { value: enabled ? "true" : "false" },
    create: { key: "requireApproval", value: enabled ? "true" : "false" },
  })

  revalidatePath("/admin/settings")
}

export async function recomputeBeerStats() {
  const session = await auth()
  if (session?.user?.role !== "ORGANIZER") throw new Error("Unauthorized")
  await rebuildAllBeerStats()
  revalidatePath("/leaderboard")
}

export async function recomputeResponseStats() {
  const session = await auth()
  if (session?.user?.role !== "ORGANIZER") throw new Error("Unauthorized")
  await rebuildAllResponseStats()
  revalidatePath("/stats")
}

export async function saveBanners(banners: { id: string; message: string }[]) {
  const session = await auth()
  if (session?.user?.role !== "ORGANIZER") throw new Error("Unauthorized")

  await db.appConfig.upsert({
    where: { key: "banners" },
    update: { value: JSON.stringify(banners) },
    create: { key: "banners", value: JSON.stringify(banners) },
  })

  revalidatePath("/", "layout")
}

export async function recomputeMvpStats() {
  const session = await auth()
  if (session?.user?.role !== "ORGANIZER") throw new Error("Unauthorized")
  await backfillAllMvpStats()
  revalidatePath("/leaderboard")
}
