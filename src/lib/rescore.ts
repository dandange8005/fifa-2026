import { prisma } from "@/lib/db";
import { scorePrediction } from "@/lib/scoring";

/** Recomputes pointsAwarded for every prediction on a finished match. */
export async function rescoreMatch(matchId: string): Promise<void> {
  const match = await prisma.match.findUnique({ where: { id: matchId } });
  if (
    !match ||
    match.status !== "FINISHED" ||
    match.homeScore90 === null ||
    match.awayScore90 === null
  ) {
    return;
  }
  const preds = await prisma.prediction.findMany({ where: { matchId } });
  for (const p of preds) {
    const points = scorePrediction(p, {
      homeScore90: match.homeScore90,
      awayScore90: match.awayScore90,
    });
    if (p.pointsAwarded !== points) {
      await prisma.prediction.update({ where: { id: p.id }, data: { pointsAwarded: points } });
    }
  }
}
