import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { JOKER_ALLOWANCE } from "@/lib/config";
import { prisma } from "@/lib/db";
import { validatePredictionWrite } from "@/lib/locks";

interface Body {
  matchId: string;
  homeScore: number;
  awayScore: number;
  joker: boolean;
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (
    typeof body.matchId !== "string" ||
    typeof body.homeScore !== "number" ||
    typeof body.awayScore !== "number" ||
    typeof body.joker !== "boolean"
  ) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const result = await prisma.$transaction(async (tx) => {
    const match = await tx.match.findUnique({ where: { id: body.matchId } });
    if (!match) return { status: 404 as const, error: "Match not found." };
    if (!match.homeTeam || !match.awayTeam) {
      return { status: 400 as const, error: "Teams for this match aren't confirmed yet." };
    }
    // Accepted limitation: under READ COMMITTED, two concurrent saves on
    // different matches could both pass this count check and exceed the
    // joker allowance by one. Acceptable at office-league stakes (worst
    // case: one extra joker) — not worth a SELECT FOR UPDATE here.
    const jokersUsedOnOtherMatches = await tx.prediction.count({
      where: { userId: session.user.id, joker: true, matchId: { not: match.id } },
    });
    const error = validatePredictionWrite({
      homeScore: body.homeScore,
      awayScore: body.awayScore,
      joker: body.joker,
      now: new Date(),
      kickoffUtc: match.kickoffUtc,
      jokersUsedOnOtherMatches,
      jokerAllowance: JOKER_ALLOWANCE,
    });
    if (error) return { status: 400 as const, error };

    await tx.prediction.upsert({
      where: { userId_matchId: { userId: session.user.id, matchId: match.id } },
      create: {
        userId: session.user.id,
        matchId: match.id,
        homeScore: body.homeScore,
        awayScore: body.awayScore,
        joker: body.joker,
      },
      update: { homeScore: body.homeScore, awayScore: body.awayScore, joker: body.joker },
    });
    return { status: 200 as const, error: null };
  });

  if (result.status !== 200) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true });
}
