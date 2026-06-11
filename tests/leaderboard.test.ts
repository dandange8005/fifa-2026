import { describe, expect, it } from "vitest";
import {
  computeMovement,
  countsFromPoints,
  rankPlayers,
  type PlayerScore,
} from "@/lib/leaderboard";

function player(userId: string, points: number, exactCount = 0, outcomeCount = 0): PlayerScore {
  return { userId, displayName: userId, points, exactCount, outcomeCount };
}

describe("rankPlayers", () => {
  it("ranks by points, then exact scores, then correct outcomes", () => {
    const ranked = rankPlayers([
      player("low", 5, 1, 3),
      player("top", 9, 2, 5),
      player("midByExact", 5, 2, 1),
    ]);
    expect(ranked.map((r) => r.userId)).toEqual(["top", "midByExact", "low"]);
    expect(ranked.map((r) => r.rank)).toEqual([1, 2, 3]);
  });

  it("gives fully tied players a shared rank and skips the next rank", () => {
    const ranked = rankPlayers([player("a", 5, 1, 2), player("b", 5, 1, 2), player("c", 3)]);
    expect(ranked.map((r) => r.rank)).toEqual([1, 1, 3]);
  });
});

describe("computeMovement", () => {
  it("reports climbs as positive, drops as negative, new players as null", () => {
    const previous = rankPlayers([player("a", 5), player("b", 3)]);
    const current = rankPlayers([player("b", 9), player("a", 5), player("new", 4)]);
    const movement = computeMovement(current, previous);
    expect(movement.get("b")).toBe(1);
    expect(movement.get("a")).toBe(-1);
    expect(movement.get("new")).toBeNull();
  });
});

describe("countsFromPoints", () => {
  it("derives totals and tiebreaker counts from awarded points", () => {
    // 3 = exact, 6 = exact + joker, 1 = outcome, 2 = outcome + joker, 0 = miss
    expect(countsFromPoints([3, 6, 1, 2, 0])).toEqual({
      points: 12,
      exactCount: 2,
      outcomeCount: 4,
    });
  });
});
