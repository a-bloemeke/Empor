import { NextRequest, NextResponse } from "next/server"
import { put } from "@vercel/blob"
import { auth } from "@/auth"
import { db } from "@/lib/db"

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const player = await db.player.findUnique({
    where: { id: session.user.id },
    select: { active: true },
  })
  if (!player?.active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const contentType = req.headers.get("content-type") ?? "image/jpeg"
  if (!contentType.startsWith("image/")) {
    return NextResponse.json({ error: "Only image files are allowed" }, { status: 400 })
  }

  const ext = contentType.split("/")[1]?.replace("jpeg", "jpg") ?? "jpg"
  const filename = `photos/${session.user.id}-${Date.now()}.${ext}`

  const body = await req.arrayBuffer()
  if (body.byteLength > 20 * 1024 * 1024) {
    return NextResponse.json({ error: "File too large (max 20 MB)" }, { status: 400 })
  }

  const blob = await put(filename, body, { access: "public", contentType })

  return NextResponse.json({ url: blob.url })
}
