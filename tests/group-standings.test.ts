import { describe, expect, it } from "vitest";
import { MatchStatus, type Match } from "@/generated/prisma";
import { formatGroupLabel, formatMatchResult } from "@/lib/group-standings";

let nextId = 1;

function makeMatch(overrides: Partial<Match> = {}): Match {
  const id = nextId++;
  return {
    id: `m${id}`,
    externalId: id,
    stage: "GROUP_STAGE",
    group: "GROUP_A",
    kickoffUtc: new Date("2026-06-11T19:00:00Z"),
    homeTeam: "Home",
    awayTeam: "Away",
    homeCrest: null,
    awayCrest: null,
    homeScore90: null,
    awayScore90: null,
    homeScoreEt: null,
    awayScoreEt: null,
    homePens: null,
    awayPens: null,
    winnerTeam: null,
    status: MatchStatus.SCHEDULED,
    manualOverride: false,
    ...overrides,
  };
}

describe("formatMatchResult", () => {
  it("formats a finished match's 90-minute score", () => {
    const match = makeMatch({ status: MatchStatus.FINISHED, homeScore90: 2, awayScore90: 0 });
    expect(formatMatchResult(match)).toBe("2–0");
  });

  it("appends a penalty shootout score", () => {
    const match = makeMatch({
      status: MatchStatus.FINISHED,
      homeScore90: 1,
      awayScore90: 1,
      homePens: 4,
      awayPens: 3,
    });
    expect(formatMatchResult(match)).toBe("1–1 (4–3 pens)");
  });

  it("appends the extra-time score", () => {
    const match = makeMatch({
      status: MatchStatus.FINISHED,
      homeScore90: 1,
      awayScore90: 1,
      homeScoreEt: 2,
      awayScoreEt: 1,
    });
    expect(formatMatchResult(match)).toBe("1–1 (2–1 aet)");
  });

  it("returns null for a match that hasn't finished", () => {
    const match = makeMatch({ status: MatchStatus.SCHEDULED });
    expect(formatMatchResult(match)).toBeNull();
  });
});

describe("formatGroupLabel", () => {
  it("turns GROUP_A into Group A", () => {
    expect(formatGroupLabel("GROUP_A")).toBe("Group A");
  });

  it("turns GROUP_L into Group L", () => {
    expect(formatGroupLabel("GROUP_L")).toBe("Group L");
  });
});
