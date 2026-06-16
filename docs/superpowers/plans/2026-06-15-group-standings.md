# Group Stage Standings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restructure the Group stage section of `/fixtures` into a responsive
grid of per-group cards, each showing a standings table (P/W/D/L/GD/Pts, top-2
highlighted) and that group's 6 fixtures/results.

**Architecture:** A new pure module `src/lib/group-standings.ts` (following the
`src/lib/leaderboard.ts` pattern) computes per-group standings and formats
match results/group labels from `Match[]`. Two new presentational components,
`TeamCrest` (crest-or-⚽ fallback) and `GroupStandingsCard` (one group's table +
fixtures), render the cards. `src/app/fixtures/page.tsx` is modified so the
`GROUP_STAGE` section renders the new grid while every other stage keeps its
existing flat list (now using the shared result formatter).

**Tech Stack:** Next.js App Router (server components), TypeScript, Tailwind
v4 with DESIGN.md tokens, Vitest.

**Spec:** `docs/superpowers/specs/2026-06-15-group-standings-design.md`

---

## File structure

```
fifa-2026/
├─ src/
│  ├─ lib/
│  │  └─ group-standings.ts     # NEW: formatMatchResult, formatGroupLabel,
│  │                             #      computeGroupStandings + types
│  ├─ components/
│  │  ├─ TeamCrest.tsx           # NEW: client, crest <img> with ⚽ fallback
│  │  └─ GroupStandingsCard.tsx  # NEW: server, one group's table + fixtures
│  └─ app/fixtures/page.tsx      # MODIFIED: GROUP_STAGE → card grid
└─ tests/
   └─ group-standings.test.ts    # NEW
```

---

### Task 1: `formatMatchResult` and `formatGroupLabel`

**Files:**
- Create: `src/lib/group-standings.ts`
- Test: `tests/group-standings.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `tests/group-standings.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/group-standings.test.ts`
Expected: FAIL — `Cannot find module '@/lib/group-standings'` (or similar
resolution error), since the module doesn't exist yet.

- [ ] **Step 3: Implement the helpers**

Create `src/lib/group-standings.ts`:

```ts
import type { Match } from "@/generated/prisma";

export function formatMatchResult(match: Match): string | null {
  if (match.status !== "FINISHED" || match.homeScore90 === null || match.awayScore90 === null) {
    return null;
  }

  let result = `${match.homeScore90}–${match.awayScore90}`;
  if (match.homePens !== null && match.awayPens !== null) {
    result += ` (${match.homePens}–${match.awayPens} pens)`;
  } else if (match.homeScoreEt !== null && match.awayScoreEt !== null) {
    result += ` (${match.homeScoreEt}–${match.awayScoreEt} aet)`;
  }
  return result;
}

export function formatGroupLabel(group: string): string {
  return group.replace("GROUP_", "Group ");
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run tests/group-standings.test.ts`
Expected: PASS (6 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/group-standings.ts tests/group-standings.test.ts
git commit -m "feat: add match result and group label formatters"
```

---

### Task 2: `computeGroupStandings`

**Files:**
- Modify: `src/lib/group-standings.ts`
- Test: `tests/group-standings.test.ts`

- [ ] **Step 1: Write the failing tests**

Append to `tests/group-standings.test.ts` (add `computeGroupStandings` to the
existing import from `@/lib/group-standings`):

```ts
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
```

And update the import line at the top of the test file to:

```ts
import { computeGroupStandings, formatGroupLabel, formatMatchResult } from "@/lib/group-standings";
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/group-standings.test.ts`
Expected: FAIL — `computeGroupStandings is not exported` (or `is not a
function`).

- [ ] **Step 3: Implement `computeGroupStandings`**

Append to `src/lib/group-standings.ts`:

```ts
export interface TeamStanding {
  team: string;
  crest: string | null;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  qualifying: boolean;
}

export interface GroupStanding {
  group: string;
  label: string;
  standings: TeamStanding[];
  fixtures: Match[];
}

export function computeGroupStandings(matches: Match[]): GroupStanding[] {
  const byGroup = new Map<string, Match[]>();
  for (const match of matches) {
    if (!match.group) continue;
    const list = byGroup.get(match.group);
    if (list) list.push(match);
    else byGroup.set(match.group, [match]);
  }

  return [...byGroup.keys()].sort().map((group) => {
    const groupMatches = byGroup.get(group)!;
    const teams = new Map<string, TeamStanding>();

    const getTeam = (name: string, crest: string | null): TeamStanding => {
      let team = teams.get(name);
      if (!team) {
        team = {
          team: name,
          crest,
          played: 0,
          won: 0,
          drawn: 0,
          lost: 0,
          goalsFor: 0,
          goalsAgainst: 0,
          goalDifference: 0,
          points: 0,
          qualifying: false,
        };
        teams.set(name, team);
      }
      return team;
    };

    for (const match of groupMatches) {
      if (match.homeTeam) getTeam(match.homeTeam, match.homeCrest);
      if (match.awayTeam) getTeam(match.awayTeam, match.awayCrest);
    }

    for (const match of groupMatches) {
      if (
        match.status !== "FINISHED" ||
        match.homeScore90 === null ||
        match.awayScore90 === null ||
        !match.homeTeam ||
        !match.awayTeam
      ) {
        continue;
      }
      const home = getTeam(match.homeTeam, match.homeCrest);
      const away = getTeam(match.awayTeam, match.awayCrest);

      home.played++;
      away.played++;
      home.goalsFor += match.homeScore90;
      home.goalsAgainst += match.awayScore90;
      away.goalsFor += match.awayScore90;
      away.goalsAgainst += match.homeScore90;

      if (match.homeScore90 > match.awayScore90) {
        home.won++;
        home.points += 3;
        away.lost++;
      } else if (match.homeScore90 < match.awayScore90) {
        away.won++;
        away.points += 3;
        home.lost++;
      } else {
        home.drawn++;
        away.drawn++;
        home.points += 1;
        away.points += 1;
      }
    }

    const standings = [...teams.values()];
    for (const team of standings) {
      team.goalDifference = team.goalsFor - team.goalsAgainst;
    }
    standings.sort(
      (a, b) =>
        b.points - a.points ||
        b.goalDifference - a.goalDifference ||
        b.goalsFor - a.goalsFor ||
        a.team.localeCompare(b.team)
    );

    if (standings.some((team) => team.played > 0)) {
      standings[0].qualifying = true;
      standings[1].qualifying = true;
    }

    const fixtures = [...groupMatches].sort(
      (a, b) => a.kickoffUtc.getTime() - b.kickoffUtc.getTime()
    );

    return { group, label: formatGroupLabel(group), standings, fixtures };
  });
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run tests/group-standings.test.ts`
Expected: PASS (10 tests total)

- [ ] **Step 5: Commit**

```bash
git add src/lib/group-standings.ts tests/group-standings.test.ts
git commit -m "feat: compute per-group standings with qualifying tiebreaks"
```

---

### Task 3: `TeamCrest` component

**Files:**
- Create: `src/components/TeamCrest.tsx`

- [ ] **Step 1: Create the component**

```tsx
"use client";

import { useState } from "react";

export function TeamCrest({ crest, size = 24 }: { crest: string | null; size?: number }) {
  const [errored, setErrored] = useState(false);

  if (!crest || errored) {
    return (
      <div
        className="flex items-center justify-center rounded-full bg-[rgba(22,36,76,0.08)] text-xs"
        style={{ width: size, height: size }}
      >
        ⚽
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={crest}
      alt=""
      className="object-contain"
      style={{ width: size, height: size }}
      onError={() => setErrored(true)}
    />
  );
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit -p tsconfig.json`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/TeamCrest.tsx
git commit -m "feat: add TeamCrest component with broken-image fallback"
```

---

### Task 4: `GroupStandingsCard` component

**Files:**
- Create: `src/components/GroupStandingsCard.tsx`

- [ ] **Step 1: Create the component**

```tsx
import { LocalKickoff } from "@/components/LocalKickoff";
import { TeamCrest } from "@/components/TeamCrest";
import { formatMatchResult, type GroupStanding } from "@/lib/group-standings";

const COLUMNS = ["P", "W", "D", "L", "GD", "Pts"] as const;

export function GroupStandingsCard({ standing }: { standing: GroupStanding }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-[rgba(22,36,76,0.12)] bg-paper shadow-ambient">
      <div className="h-1 w-full bg-navy" />
      <div className="p-4">
        <span className="inline-block rounded-full bg-navy px-3.5 py-1 font-display text-sm font-bold uppercase tracking-[0.06em] text-paper">
          {standing.label}
        </span>

        <table className="mt-3 w-full text-sm">
          <thead>
            <tr>
              <th className="bg-navy py-1.5 pl-2 text-left font-display text-xs font-bold uppercase tracking-[0.06em] text-paper">
                Team
              </th>
              {COLUMNS.map((col) => (
                <th
                  key={col}
                  className="bg-navy py-1.5 text-center font-display text-xs font-bold uppercase tracking-[0.06em] text-paper"
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {standing.standings.map((team) => (
              <tr key={team.team} className={team.qualifying ? "bg-success-soft" : undefined}>
                <td className="flex items-center gap-2 py-1.5 pl-2 font-bold text-navy">
                  <TeamCrest crest={team.crest} size={20} />
                  {team.team}
                </td>
                <td className="text-center tabular-nums text-ink">{team.played}</td>
                <td className="text-center tabular-nums text-ink">{team.won}</td>
                <td className="text-center tabular-nums text-ink">{team.drawn}</td>
                <td className="text-center tabular-nums text-ink">{team.lost}</td>
                <td className="text-center tabular-nums text-ink">
                  {team.goalDifference > 0 ? `+${team.goalDifference}` : team.goalDifference}
                </td>
                <td className="text-center font-display text-base font-extrabold text-gold">
                  {team.points}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-3 divide-y divide-hairline border-t border-hairline">
          {standing.fixtures.map((match) => {
            const result = formatMatchResult(match);
            return (
              <div key={match.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <div className="flex items-center gap-2 font-semibold text-navy">
                  <TeamCrest crest={match.homeCrest} size={18} />
                  <span>{match.homeTeam}</span>
                  <span className="text-ink-faint">vs</span>
                  <TeamCrest crest={match.awayCrest} size={18} />
                  <span>{match.awayTeam}</span>
                </div>
                {result ? (
                  <span className="font-display text-base font-extrabold text-navy">{result}</span>
                ) : (
                  <span className="text-xs font-medium text-ink-faint">
                    <LocalKickoff iso={match.kickoffUtc.toISOString()} />
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit -p tsconfig.json`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/GroupStandingsCard.tsx
git commit -m "feat: add GroupStandingsCard component"
```

---

### Task 5: Restructure the Fixtures page

**Files:**
- Modify: `src/app/fixtures/page.tsx`

- [ ] **Step 1: Replace the file contents**

Replace the full contents of `src/app/fixtures/page.tsx` with:

```tsx
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { LocalKickoff } from "@/components/LocalKickoff";
import { GroupStandingsCard } from "@/components/GroupStandingsCard";
import { computeGroupStandings, formatMatchResult } from "@/lib/group-standings";

export const dynamic = "force-dynamic";

const STAGE_LABELS: Record<string, string> = {
  GROUP_STAGE: "Group stage",
  LAST_32: "Round of 32",
  LAST_16: "Round of 16",
  QUARTER_FINALS: "Quarter-finals",
  SEMI_FINALS: "Semi-finals",
  THIRD_PLACE: "Third place",
  FINAL: "Final",
};

export default async function FixturesPage() {
  const user = await requireUser();
  const matches = await prisma.match.findMany({
    orderBy: { kickoffUtc: "asc" },
    include: { predictions: { where: { userId: user.id } } },
  });
  const stages = [...new Set(matches.map((m) => m.stage))];

  return (
    <main className="flex flex-col gap-7">
      <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight text-navy">
        Fixtures
      </h1>
      {matches.length === 0 ? (
        <p className="rounded-2xl border border-[rgba(22,36,76,0.12)] bg-paper p-5 text-center text-[15px] text-ink-muted shadow-ambient">
          Fixtures not loaded yet.
        </p>
      ) : null}
      {stages.map((stage) => (
        <section key={stage}>
          <h2 className="mb-2.5">
            <span className="inline-block rounded-full bg-navy px-3.5 py-1 font-display text-sm font-bold uppercase tracking-[0.06em] text-paper">
              {STAGE_LABELS[stage] ?? stage}
            </span>
          </h2>
          {stage === "GROUP_STAGE" ? (
            <>
              <p className="mb-2.5 text-xs font-medium text-ink-faint">
                Top 2 in each group advance — highlighted below.
              </p>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {computeGroupStandings(matches.filter((m) => m.stage === "GROUP_STAGE")).map(
                  (standing) => (
                    <GroupStandingsCard key={standing.group} standing={standing} />
                  )
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-col divide-y divide-hairline overflow-hidden rounded-2xl border border-[rgba(22,36,76,0.12)] bg-paper shadow-ambient">
              {matches
                .filter((m) => m.stage === stage)
                .map((m) => {
                  const mine = m.predictions[0];
                  const result = formatMatchResult(m);
                  return (
                    <div key={m.id} className="flex items-center justify-between gap-2 p-3.5">
                      <div className="flex-1">
                        <p className="font-bold text-navy">
                          {m.homeTeam ?? "TBD"} vs {m.awayTeam ?? "TBD"}
                        </p>
                        <p className="text-xs font-medium text-ink-faint">
                          {m.group ? `${m.group} · ` : ""}
                          <LocalKickoff iso={m.kickoffUtc.toISOString()} />
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-display text-lg font-extrabold text-navy">
                          {result ?? "–"}
                        </p>
                        {mine ? (
                          <p className="text-xs font-medium text-ink-faint">
                            you: {mine.homeScore}–{mine.awayScore}
                            {mine.joker ? " 🃏" : ""}
                            {mine.pointsAwarded !== null ? (
                              <span className="font-bold text-gold"> · +{mine.pointsAwarded}</span>
                            ) : null}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </section>
      ))}
    </main>
  );
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit -p tsconfig.json`
Expected: no errors.

- [ ] **Step 3: Run the full test suite**

Run: `npm test`
Expected: all tests pass (existing suites + `group-standings.test.ts`).

- [ ] **Step 4: Commit**

```bash
git add src/app/fixtures/page.tsx
git commit -m "feat: render group-stage fixtures as standings cards"
```

---

### Task 6: Manual verification

**Files:** none (verification only)

- [ ] **Step 1: Start the dev server**

Run: `npm run dev` (leave running)

- [ ] **Step 2: View the Fixtures page**

Open `http://localhost:3000/fixtures` in a browser, signed in as an onboarded
user. Verify:

- The "Group stage" section shows one card per group (A–L), each with a
  standings table (Team/P/W/D/L/GD/Pts) and that group's 6 fixtures below it.
- For groups with at least one `FINISHED` match, the top 2 rows are tinted
  green (`success-soft`).
- For groups with no finished matches, no rows are tinted.
- Finished fixtures show a score (e.g. `2–0`); scheduled fixtures show a local
  kickoff date/time.
- Cards are 1-column on a narrow viewport and 2-column at `md` width
  (≥768px) — resize the window or use devtools device emulation to check
  both.
- Other stage sections (Round of 32 onward) render exactly as before.

- [ ] **Step 3: Stop the dev server**

Stop the `npm run dev` process (Ctrl+C).
