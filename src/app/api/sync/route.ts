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
    const message = err instanceof Error ? err.message : "sync failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
