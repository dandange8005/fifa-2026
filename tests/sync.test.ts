import { describe, expect, it } from "vitest";
import type { MatchUpsert } from "@/lib/football-data";
import {
  processSync,
  type FinishedMatch,
  type PredictionRow,
  type SyncDb,
} from "@/lib/sync";

function upsert(externalId: number, overrides: Partial<MatchUpsert> = {}): MatchUpsert {
  return {
    externalId,
    stage: "GROUP_STAGE",
    group: "Group A",
    kickoffUtc: new Date("2026-06-11T19:00:00Z"),
    homeTeam: "Mexico",
    awayTeam: "South Africa",
    homeCrest: null,
    awayCrest: null,
    homeScore90: null,
    awayScore90: null,
    homeScoreEt: null,
    awayScoreEt: null,
    homePens: null,
    awayPens: null,
    winnerTeam: null,
    status: "SCHEDULED",
    ...overrides,
  };
}

class InMemorySyncDb implements SyncDb {
  matches = new Map<number, MatchUpsert>();
  overrides = new Set<number>();
  predictions = new Map<string, PredictionRow[]>(); // keyed by matchId = String(externalId)
  lastSyncAt: Date | null = null;

  async manualOverrideExternalIds() {
    return [...this.overrides];
  }
  async upsertMatch(m: MatchUpsert) {
    this.matches.set(m.externalId, m);
  }
  async finishedMatchesWithScores(): Promise<FinishedMatch[]> {
    return [...this.matches.values()]
      .filter((m) => m.status === "FINISHED" && m.homeScore90 !== null)
      .map((m) => ({
        id: String(m.externalId),
        homeScore90: m.homeScore90!,
        awayScore90: m.awayScore90!,
      }));
  }
  async predictionsForMatch(matchId: string) {
    return this.predictions.get(matchId) ?? [];
  }
  async setPredictionPoints(id: string, points: number) {
    for (const rows of this.predictions.values()) {
      const row = rows.find((r) => r.id === id);
      if (row) row.pointsAwarded = points;
    }
  }
  async setLastSyncAt(at: Date) {
    this.lastSyncAt = at;
  }
}

describe("processSync", () => {
  it("upserts matches and scores predictions when a match finishes", async () => {
    const db = new InMemorySyncDb();
    db.predictions.set("1", [
      { id: "p1", homeScore: 2, awayScore: 1, joker: false, pointsAwarded: null },
      { id: "p2", homeScore: 1, awayScore: 0, joker: true, pointsAwarded: null },
      { id: "p3", homeScore: 0, awayScore: 3, joker: false, pointsAwarded: null },
    ]);
    const finished = upsert(1, {
      status: "FINISHED",
      homeScore90: 2,
      awayScore90: 1,
      winnerTeam: "Mexico",
    });
    const result = await processSync([finished, upsert(2)], db, new Date("2026-06-11T22:00:00Z"));
    expect(result).toEqual({ upserted: 2, rescored: 3 });
    const rows = db.predictions.get("1")!;
    // exact = 3, outcome with joker = 2, wrong = 0
    expect(rows.map((r) => r.pointsAwarded)).toEqual([3, 2, 0]);
    expect(db.lastSyncAt?.toISOString()).toBe("2026-06-11T22:00:00.000Z");
  });

  it("is idempotent — a second run rescores nothing", async () => {
    const db = new InMemorySyncDb();
    db.predictions.set("1", [
      { id: "p1", homeScore: 2, awayScore: 1, joker: false, pointsAwarded: null },
    ]);
    const finished = upsert(1, { status: "FINISHED", homeScore90: 2, awayScore90: 1 });
    await processSync([finished], db, new Date());
    const second = await processSync([finished], db, new Date());
    expect(second.rescored).toBe(0);
  });

  it("never overwrites manually overridden matches", async () => {
    const db = new InMemorySyncDb();
    db.overrides.add(1);
    db.matches.set(1, upsert(1, { status: "FINISHED", homeScore90: 5, awayScore90: 0 }));
    await processSync(
      [upsert(1, { status: "FINISHED", homeScore90: 2, awayScore90: 1 })],
      db,
      new Date()
    );
    expect(db.matches.get(1)!.homeScore90).toBe(5);
  });
});
