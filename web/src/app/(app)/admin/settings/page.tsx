import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { SettingsClient } from "./settings-client"

export default async function SettingsPage() {
  const session = await auth()
  if (session?.user?.role !== "ORGANIZER") redirect("/schedule")

  const [emailFrom, requireApproval, bannersConfig] = await Promise.all([
    db.appConfig.findUnique({ where: { key: "emailFrom" } }),
    db.appConfig.findUnique({ where: { key: "requireApproval" } }),
    db.appConfig.findUnique({ where: { key: "banners" } }),
  ])

  let banners: { id: string; message: string }[] = []
  try { banners = bannersConfig ? JSON.parse(bannersConfig.value) : [] } catch { banners = [] }

  return (
    <SettingsClient
      emailFrom={emailFrom?.value ?? ""}
      requireApproval={requireApproval?.value === "true"}
      banners={banners}
    />
  )
}
