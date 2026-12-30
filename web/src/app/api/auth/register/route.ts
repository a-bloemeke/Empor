import { NextRequest, NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import { db } from "@/lib/db"
import { notifyOrganizersNewPlayer } from "@/lib/email"

export async function POST(req: NextRequest) {
  const { firstName, lastName, email, password } = await req.json()

  if (!firstName || !lastName || !email || !password) {
    return NextResponse.json({ error: "All fields are required." }, { status: 400 })
  }

  if (firstName.length > 100 || lastName.length > 100) {
    return NextResponse.json({ error: "Name too long." }, { status: 400 })
  }
  if (email.length > 254) {
    return NextResponse.json({ error: "Email too long." }, { status: 400 })
  }
  if (password.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 })
  }
  if (password.length > 128) {
    return NextResponse.json({ error: "Password too long." }, { status: 400 })
  }

  const existing = await db.player.findUnique({ where: { email } })
  if (existing) {
    return NextResponse.json({ error: "Email already in use." }, { status: 409 })
  }

  const passwordHash = await bcrypt.hash(password, 12)
  const requireApproval = await db.appConfig.findUnique({ where: { key: "requireApproval" } })
  const active = requireApproval?.value === "false"

  await db.player.create({
    data: { firstName, lastName, email, passwordHash, active },
  })

  await notifyOrganizersNewPlayer({ firstName, lastName, email })

  return NextResponse.json({ ok: true }, { status: 201 })
}
