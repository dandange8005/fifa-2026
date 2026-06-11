import { NextResponse } from "next/server";
import { runSync } from "@/lib/sync-prisma";

export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  if (!process.env.SYNC_SECRET || authHeader !== `Bearer ${process.env.SYNC_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const result = await runSync();
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 502 });
  }
}
