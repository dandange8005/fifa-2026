import { describe, expect, it } from "vitest";
import { mapApiMatch, type ApiMatch } from "@/lib/football-data";

function apiMatch(overrides: Partial<ApiMatch>): ApiMatch {
  return {
    id: 1,
    utcDate: "2026-06-11T19:00:00Z",
    status: "TIMED",
    stage: "GROUP_STAGE",
    group: "Group A",
    homeTeam: { name: "Mexico", crest: "https://crests.football-data.org/mex.png" },
    awayTeam: { name: "South Africa", crest: "https://crests.football-data.org/rsa.png" },
    score: { winner: null, duration: "REGULAR", fullTime: { home: null, away: null } },
    ...overrides,
  };
}

describe("mapApiMatch", () => {
  it("maps a scheduled match with no result", () => {
    const m = mapApiMatch(apiMatch({}));
    expect(m.status).toBe("SCHEDULED");
    expect(m.homeScore90).toBeNull();
    expect(m.winnerTeam).toBeNull();
    expect(m.kickoffUtc.toISOString()).toBe("2026-06-11T19:00:00.000Z");
  });

  it("uses fullTime as the 90-minute score for a regular finish", () => {
    const m = mapApiMatch(
      apiMatch({
        status: "FINISHED",
        score: { winner: "HOME_TEAM", duration: "REGULAR", fullTime: { home: 2, away: 1 } },
      })
    );
    expect(m).toMatchObject({
      homeScore90: 2,
      awayScore90: 1,
      homeScoreEt: null,
      homePens: null,
      winnerTeam: "Mexico",
      status: "FINISHED",
    });
  });

  it("uses regularTime for the 90-minute score when a match went to extra time", () => {
    const m = mapApiMatch(
      apiMatch({
        status: "FINISHED",
        score: {
          winner: "AWAY_TEAM",
          duration: "EXTRA_TIME",
          fullTime: { home: 1, away: 2 },
          regularTime: { home: 1, away: 1 },
        },
      })
    );
    expect(m).toMatchObject({
      homeScore90: 1,
      awayScore90: 1,
      homeScoreEt: 1,
      awayScoreEt: 2,
      winnerTeam: "South Africa",
    });
  });

  it("captures penalties and winner for a shootout", () => {
    const m = mapApiMatch(
      apiMatch({
        status: "FINISHED",
        score: {
          winner: "HOME_TEAM",
          duration: "PENALTY_SHOOTOUT",
          fullTime: { home: 1, away: 1 },
          regularTime: { home: 1, away: 1 },
          penalties: { home: 4, away: 2 },
        },
      })
    );
    expect(m).toMatchObject({
      homeScore90: 1,
      awayScore90: 1,
      homePens: 4,
      awayPens: 2,
      winnerTeam: "Mexico",
    });
  });

  it("handles knockout placeholders with unknown teams", () => {
    const m = mapApiMatch(
      apiMatch({
        homeTeam: { name: null, crest: null },
        awayTeam: { name: null, crest: null },
        stage: "ROUND_OF_32",
        group: null,
      })
    );
    expect(m.homeTeam).toBeNull();
    expect(m.winnerTeam).toBeNull();
  });

  it("maps live statuses to IN_PLAY and unknown statuses to SCHEDULED", () => {
    expect(mapApiMatch(apiMatch({ status: "IN_PLAY" })).status).toBe("IN_PLAY");
    expect(mapApiMatch(apiMatch({ status: "WEIRD" })).status).toBe("SCHEDULED");
  });
});
