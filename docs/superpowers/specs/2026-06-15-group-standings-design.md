# Group Stage Standings — Design

**Date:** 2026-06-15
**Status:** Approved (brainstorm complete)
**Author:** Nan Zhang, with Claude

## Purpose

The Fixtures page currently lists group-stage matches as one long chronological
list per stage, with no sense of how each group is shaping up. Players want to
see, at a glance, each group's table (points, W-D-L, GD) and which two teams
are currently in qualifying position, alongside that group's fixtures/results.

This redesigns the **Group stage** section of `/fixtures` into a grid of
per-group cards. The Round of 32 through Final sections are unchanged.

## Standings computation (`src/lib/group-standings.ts`)

New pure module, following the `leaderboard.ts` pattern (no DB access — takes
data, returns computed view models).

`computeGroupStandings(matches: Match[]): GroupStanding[]`

- Input: all matches with `stage === "GROUP_STAGE"` (the page filters before
  calling).
- Groups matches by `match.group` (e.g. `"GROUP_A"`), sorted alphabetically
  A→L (safe to sort the raw strings since the suffix is a single letter).
- For each group, derives the 4 participating teams from the union of
  `homeTeam`/`awayTeam` across that group's 6 matches (so all 4 teams appear
  even before any match finishes), capturing each team's crest URL the first
  time it's seen.
- Aggregates `played`/`won`/`drawn`/`lost`/`goalsFor`/`goalsAgainst`/
  `goalDifference`/`points` from `FINISHED` matches only, using
  `homeScore90`/`awayScore90` (win = 3 pts, draw = 1 pt each, loss = 0).
- Sorts each group's 4 teams by `points desc → goalDifference desc →
  goalsFor desc → team name asc` (the last is an explicit, documented
  simplification — real FIFA tiebreakers like head-to-head and fair-play
  points are out of scope for an office league).
- Marks the top 2 as `qualifying: true`, **unless no match in the group has
  finished yet** (`played === 0` for all 4 teams), in which case nothing is
  marked — an all-zero table sorted alphabetically shouldn't imply a "current
  situation."
- Returns `{ group, label, standings, fixtures }` per group, where `label` is
  the human-readable name (`"GROUP_A"` → `"Group A"`, via a small
  `formatGroupLabel` helper) and `fixtures` is that group's 6 matches, already
  in kickoff order (input is pre-sorted by the page's
  `orderBy: { kickoffUtc: "asc" }`).

Also extracts the existing result-string logic (`"2–0"`, `"2–0 (4–3 pens)"`,
`"2–0 (aet)"`) from `fixtures/page.tsx` into a small shared
`formatMatchResult(match): string | null` pure function in the same module,
so both the new group cards and the unchanged stage lists use one
implementation.

### Types

```ts
interface TeamStanding {
  team: string;
  crest: string | null;
  played: number; won: number; drawn: number; lost: number;
  goalsFor: number; goalsAgainst: number; goalDifference: number;
  points: number;
  qualifying: boolean;
}

interface GroupStanding {
  group: string;   // "GROUP_A"
  label: string;   // "Group A"
  standings: TeamStanding[]; // 4, sorted
  fixtures: Match[]; // 6, kickoff-ascending
}
```

## Components

### `TeamCrest` (`src/components/TeamCrest.tsx`, new, client component)

Extracts and generalizes the crest-or-⚽ pattern currently inlined as `Team`
in `MatchCard.tsx`. Props: `crest: string | null`, `size?: number` (px,
default 24). Renders an `<img>` if `crest` is set; on `onError` (broken URL)
or if `crest` is null, falls back to the existing ⚽-in-a-circle placeholder.
Needs to be a client component because the `onError` fallback requires state.

### `GroupStandingsCard` (`src/components/GroupStandingsCard.tsx`, new, server component)

Renders one `GroupStanding`. Per DESIGN.md card conventions: paper
background, hairline border, `rounded-2xl`, `shadow-ambient`, 4px navy top
accent bar, with a navy "Group A"-style pill (reusing the existing stage-pill
styling from `fixtures/page.tsx`).

Body has two parts:

1. **Standings table** — columns Team (crest + name) · P · W · D · L · GD ·
   Pts, navy uppercase-condensed header row, `tabular-nums`, Pts in
   gold/display-bold. Rows where `qualifying === true` get a `bg-success-soft`
   tint.
2. **Fixtures list** — the group's 6 matches, each showing both teams (crest +
   name) and either the result (via `formatMatchResult`) or the kickoff time
   (via the existing `LocalKickoff` component), separated by hairline
   dividers — visually consistent with the current flat fixtures list.

## Fixtures page restructuring (`src/app/fixtures/page.tsx`)

- Matches are fetched exactly as today (`orderBy: { kickoffUtc: "asc" }`, with
  the user's predictions included) — predictions aren't shown on the group
  cards, but the fetch doesn't need to change.
- The `stages` loop is unchanged for every stage except `"GROUP_STAGE"`.
- For `"GROUP_STAGE"`: instead of the current flat `divide-y` match list,
  render a short legend line ("Top 2 in each group advance — highlighted
  below") followed by a responsive grid of `GroupStandingsCard`s, one per
  group A–L, computed via
  `computeGroupStandings(matches.filter(m => m.stage === "GROUP_STAGE"))`.
- Grid: `grid-cols-1 md:grid-cols-2 gap-4` — single column on small screens,
  two columns from `md` up (per your feedback on the mockup).
- All other stages (`LAST_32` … `FINAL`) keep their current rendering
  untouched, just now calling the shared `formatMatchResult` helper instead
  of the inline result-string logic.

## Styling

Everything follows DESIGN.md: navy/cream/gold/paper tokens already defined in
`globals.css`, Barlow Condensed for headers/pills/points, Barlow for body
text, `success-soft` for qualifying rows (existing token, already used for
"+pts" badges elsewhere), hairline dividers, `shadow-ambient` + `rounded-2xl`
cards matching `MatchCard`/fixtures-list styling. No new tokens needed.

## Edge cases

- **Group with zero `FINISHED` matches**: all 4 teams show 0s, alphabetical
  order, no green tint (see "qualifying" rule above).
- **Broken/missing crest URL**: `TeamCrest` falls back to the ⚽ placeholder,
  both in the standings table and the fixtures list.
- **Ties beyond points/GD/GF**: resolved alphabetically by team name;
  documented as a known simplification (no head-to-head/fair-play/lots).

## Testing

- Unit tests (Vitest) for `computeGroupStandings`: aggregation correctness
  (W/D/L/GF/GA/GD/Pts) from a small fixed set of matches, sort/tiebreak
  ordering, the "no qualifying highlight until a match finishes" rule, and
  group label formatting.
- Unit test for `formatMatchResult`: normal score, penalties, extra time,
  not-yet-played (returns `null`).
- Manual check on `/fixtures` against the dev DB's real data (12 groups, mixed
  finished/scheduled) at both grid breakpoints.

## Out of scope

- Knockout-stage bracket visualization.
- Real FIFA tiebreaker rules (head-to-head, fair play, drawing of lots).
- A `Team`/`GroupStanding` database model — standings stay computed on the fly
  from `Match` rows.
