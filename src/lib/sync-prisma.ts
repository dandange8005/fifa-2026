import { prisma } from "@/lib/db";
import { fetchWorldCupMatches, mapApiMatch, type MatchUpsert } from "@/lib/football-data";
import { processSync, type SyncDb } from "@/lib/sync";

export const prismaSyncDb: SyncDb = {
  async manualOverrideExternalIds() {
    const rows = await prisma.match.findMany({
      where: { manualOverride: true },
      select: { externalId: true },
    });
    return rows.map((r) => r.externalId);
  },
  async upsertMatch(m: MatchUpsert) {
    const { externalId, ...data } = m;
    await prisma.match.upsert({
      where: { externalId },
      create: { externalId, ...data },
      update: data,
    });
  },
  async finishedMatchesWithScores() {
    const rows = await prisma.match.findMany({
      where: { status: "FINISHED", homeScore90: { not: null }, awayScore90: { not: null } },
      select: { id: true, homeScore90: true, awayScore90: true },
    });
    return rows.map((r) => ({
      id: r.id,
      homeScore90: r.homeScore90!,
      awayScore90: r.awayScore90!,
    }));
  },
  async predictionsForMatch(matchId) {
    return prisma.prediction.findMany({
      where: { matchId },
      select: { id: true, homeScore: true, awayScore: true, joker: true, pointsAwarded: true },
    });
  },
  async setPredictionPoints(id, points) {
    await prisma.prediction.update({ where: { id }, data: { pointsAwarded: points } });
  },
  async setLastSyncAt(at) {
    await prisma.tournamentSettings.upsert({
      where: { id: 1 },
      create: { id: 1, lastSyncAt: at },
      update: { lastSyncAt: at },
    });
  },
};

export async function runSync(): Promise<{ upserted: number; rescored: number }> {
  const token = process.env.FOOTBALL_DATA_TOKEN;
  if (!token) throw new Error("FOOTBALL_DATA_TOKEN is not set");
  const apiMatches = await fetchWorldCupMatches(token);
  return processSync(apiMatches.map(mapApiMatch), prismaSyncDb, new Date());
}
