import type { MatchUpsert } from "@/lib/football-data";
import { scorePrediction } from "@/lib/scoring";

export interface FinishedMatch {
  id: string;
  homeScore90: number;
  awayScore90: number;
}

export interface PredictionRow {
  id: string;
  homeScore: number;
  awayScore: number;
  joker: boolean;
  pointsAwarded: number | null;
}

export interface SyncDb {
  manualOverrideExternalIds(): Promise<number[]>;
  upsertMatch(m: MatchUpsert): Promise<void>;
  finishedMatchesWithScores(): Promise<FinishedMatch[]>;
  predictionsForMatch(matchId: string): Promise<PredictionRow[]>;
  setPredictionPoints(predictionId: string, points: number): Promise<void>;
  setLastSyncAt(at: Date): Promise<void>;
}

export async function processSync(
  apiMatches: MatchUpsert[],
  db: SyncDb,
  now: Date
): Promise<{ upserted: number; rescored: number }> {
  const skip = new Set(await db.manualOverrideExternalIds());
  let upserted = 0;
  for (const m of apiMatches) {
    if (skip.has(m.externalId)) continue;
    await db.upsertMatch(m);
    upserted++;
  }

  let rescored = 0;
  for (const match of await db.finishedMatchesWithScores()) {
    for (const p of await db.predictionsForMatch(match.id)) {
      const points = scorePrediction(p, match);
      if (p.pointsAwarded !== points) {
        await db.setPredictionPoints(p.id, points);
        rescored++;
      }
    }
  }

  await db.setLastSyncAt(now);
  return { upserted, rescored };
}
