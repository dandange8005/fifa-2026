import { describe, expect, it } from "vitest";
import { MatchStatus, type Match } from "@/generated/prisma";
import { computeGroupStandings, formatGroupLabel, formatMatchResult } from "@/lib/group-standings";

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

describe("computeGroupStandings", () => {
  it("ranks Group A by points then goal difference, marking the top 2 as qualifying", () => {
    const matches = [
      makeMatch({
        group: "GROUP_A",
        homeTeam: "Mexico",
        awayTeam: "South Africa",
        homeCrest: "https://crests.football-data.org/769.svg",
        awayCrest: "https://crests.football-data.org/9396.svg",
        status: MatchStatus.FINISHED,
        homeScore90: 2,
        awayScore90: 0,
        kickoffUtc: new Date("2026-06-11T19:00:00Z"),
      }),
      makeMatch({
        group: "GROUP_A",
        homeTeam: "South Korea",
        awayTeam: "Czechia",
        homeCrest: "https://crests.football-data.org/772.png",
        awayCrest: "https://crests.football-data.org/798.svg",
        status: MatchStatus.FINISHED,
        homeScore90: 2,
        awayScore90: 1,
        kickoffUtc: new Date("2026-06-12T02:00:00Z"),
      }),
      makeMatch({
        group: "GROUP_A",
        homeTeam: "Czechia",
        awayTeam: "South Africa",
        kickoffUtc: new Date("2026-06-18T16:00:00Z"),
      }),
      makeMatch({
        group: "GROUP_A",
        homeTeam: "Mexico",
        awayTeam: "South Korea",
        kickoffUtc: new Date("2026-06-19T01:00:00Z"),
      }),
      makeMatch({
        group: "GROUP_A",
        homeTeam: "Czechia",
        awayTeam: "Mexico",
        kickoffUtc: new Date("2026-06-25T01:00:00Z"),
      }),
      makeMatch({
        group: "GROUP_A",
        homeTeam: "South Africa",
        awayTeam: "South Korea",
        kickoffUtc: new Date("2026-06-25T01:00:00Z"),
      }),
    ];

    const [groupA] = computeGroupStandings(matches);

    expect(groupA.group).toBe("GROUP_A");
    expect(groupA.label).toBe("Group A");
    expect(groupA.standings.map((t) => t.team)).toEqual([
      "Mexico",
      "South Korea",
      "Czechia",
      "South Africa",
    ]);
    expect(groupA.standings[0]).toMatchObject({
      team: "Mexico",
      crest: "https://crests.football-data.org/769.svg",
      played: 1,
      won: 1,
      drawn: 0,
      lost: 0,
      goalsFor: 2,
      goalsAgainst: 0,
      goalDifference: 2,
      points: 3,
      qualifying: true,
    });
    expect(groupA.standings[1]).toMatchObject({
      team: "South Korea",
      points: 3,
      goalDifference: 1,
      qualifying: true,
    });
    expect(groupA.standings[2]).toMatchObject({
      team: "Czechia",
      points: 0,
      goalDifference: -1,
      qualifying: false,
    });
    expect(groupA.standings[3]).toMatchObject({
      team: "South Africa",
      points: 0,
      goalDifference: -2,
      qualifying: false,
    });
    expect(groupA.fixtures.map((m) => `${m.homeTeam} vs ${m.awayTeam}`)).toEqual([
      "Mexico vs South Africa",
      "South Korea vs Czechia",
      "Czechia vs South Africa",
      "Mexico vs South Korea",
      "Czechia vs Mexico",
      "South Africa vs South Korea",
    ]);
  });

  it("falls back to alphabetical order when every team in the group is fully tied", () => {
    const matches = [
      makeMatch({
        group: "GROUP_B",
        homeTeam: "Canada",
        awayTeam: "Bosnia-Herzegovina",
        status: MatchStatus.FINISHED,
        homeScore90: 1,
        awayScore90: 1,
        kickoffUtc: new Date("2026-06-12T19:00:00Z"),
      }),
      makeMatch({
        group: "GROUP_B",
        homeTeam: "Qatar",
        awayTeam: "Switzerland",
        status: MatchStatus.FINISHED,
        homeScore90: 1,
        awayScore90: 1,
        kickoffUtc: new Date("2026-06-13T19:00:00Z"),
      }),
      makeMatch({
        group: "GROUP_B",
        homeTeam: "Switzerland",
        awayTeam: "Bosnia-Herzegovina",
        kickoffUtc: new Date("2026-06-18T19:00:00Z"),
      }),
      makeMatch({
        group: "GROUP_B",
        homeTeam: "Canada",
        awayTeam: "Qatar",
        kickoffUtc: new Date("2026-06-18T22:00:00Z"),
      }),
      makeMatch({
        group: "GROUP_B",
        homeTeam: "Switzerland",
        awayTeam: "Canada",
        kickoffUtc: new Date("2026-06-24T19:00:00Z"),
      }),
      makeMatch({
        group: "GROUP_B",
        homeTeam: "Bosnia-Herzegovina",
        awayTeam: "Qatar",
        kickoffUtc: new Date("2026-06-24T19:00:00Z"),
      }),
    ];

    const [groupB] = computeGroupStandings(matches);

    expect(
      groupB.standings.map((t) => ({ team: t.team, points: t.points, qualifying: t.qualifying }))
    ).toEqual([
      { team: "Bosnia-Herzegovina", points: 1, qualifying: true },
      { team: "Canada", points: 1, qualifying: true },
      { team: "Qatar", points: 1, qualifying: false },
      { team: "Switzerland", points: 1, qualifying: false },
    ]);
  });

  it("marks no one as qualifying until at least one match in the group has finished", () => {
    const matches = [
      makeMatch({ group: "GROUP_C", homeTeam: "Delta", awayTeam: "Alpha" }),
      makeMatch({ group: "GROUP_C", homeTeam: "Bravo", awayTeam: "Charlie" }),
      makeMatch({ group: "GROUP_C", homeTeam: "Alpha", awayTeam: "Charlie" }),
      makeMatch({ group: "GROUP_C", homeTeam: "Bravo", awayTeam: "Delta" }),
      makeMatch({ group: "GROUP_C", homeTeam: "Alpha", awayTeam: "Bravo" }),
      makeMatch({ group: "GROUP_C", homeTeam: "Charlie", awayTeam: "Delta" }),
    ];

    const [groupC] = computeGroupStandings(matches);

    expect(groupC.standings.map((t) => t.team)).toEqual(["Alpha", "Bravo", "Charlie", "Delta"]);
    expect(groupC.standings.every((t) => t.points === 0 && t.played === 0 && !t.qualifying)).toBe(
      true
    );
  });

  it("returns groups sorted alphabetically by group key", () => {
    const matches = [
      makeMatch({ group: "GROUP_B", homeTeam: "X", awayTeam: "Y" }),
      makeMatch({ group: "GROUP_A", homeTeam: "X", awayTeam: "Y" }),
    ];

    const groups = computeGroupStandings(matches);

    expect(groups.map((g) => g.group)).toEqual(["GROUP_A", "GROUP_B"]);
  });
});
