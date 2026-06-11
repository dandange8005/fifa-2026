# World Cup 2026 Office Prediction League — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and launch a mobile-first prediction-league web app for 15–50 colleagues covering the 2026 World Cup, per the spec at `docs/superpowers/specs/2026-06-10-world-cup-prediction-league-design.md`.

**Architecture:** A single Next.js (App Router) app on Vercel. Neon Postgres via Prisma stores users, matches, predictions, and bonus picks. Auth.js sends magic-link emails through Resend. A free external cron (cron-job.org) pings `/api/sync`, which pulls fixtures/results from football-data.org and scores predictions. All game logic (scoring, ranking, locks, bonus, API mapping, sync orchestration) lives in pure, unit-tested modules under `src/lib/`; pages and API routes stay thin.

**Tech Stack:** Next.js 15 (TypeScript, Tailwind), Prisma + Postgres, Auth.js v5 (next-auth@beta) + @auth/prisma-adapter + Resend provider, date-fns-tz, Vitest.

**External accounts needed (user action):** Neon (or local Docker Postgres for dev) in Task 3; Resend API key in Task 10; football-data.org free API key in Task 9 (manual verify step only — tests don't need it); Vercel + cron-job.org in Task 17.

**Spec deviation (intentional):** the spec's `users.isAdmin` column is *not* stored; admin status is computed from the `ADMIN_EMAILS` env var at session time, because the spec's Auth section makes the env var the single source of truth. Storing it too would invite drift.

---

## File structure

```
fifa-2026/
├─ .env.example                  # documented env vars
├─ prisma/schema.prisma          # all models (game + Auth.js adapter)
├─ vitest.config.ts
├─ src/
│  ├─ lib/
│  │  ├─ config.ts               # tournament constants, dark-horse rule, points
│  │  ├─ db.ts                   # Prisma client singleton
│  │  ├─ scoring.ts              # scorePrediction (pure)
│  │  ├─ locks.ts                # isLocked + validatePredictionWrite (pure)
│  │  ├─ leaderboard.ts          # rankPlayers, computeMovement, countsFromPoints (pure)
│  │  ├─ time.ts                 # startOfDayInTz (pure)
│  │  ├─ bonus.ts                # scoreBonusPicks, normalizeName (pure)
│  │  ├─ football-data.ts        # ApiMatch types, mapApiMatch (pure), fetchWorldCupMatches
│  │  ├─ sync.ts                 # SyncDb interface + processSync (pure orchestration)
│  │  ├─ sync-prisma.ts          # Prisma-backed SyncDb + runSync
│  │  ├─ rescore.ts              # rescoreMatch helper for admin overrides
│  │  ├─ auth.ts                 # Auth.js setup (Resend provider, callbacks)
│  │  └─ session.ts              # requireUser / requireAdmin helpers
│  ├─ components/
│  │  ├─ LocalKickoff.tsx        # client: kickoff in viewer's local timezone
│  │  └─ MatchCard.tsx           # client: steppers, joker toggle, save
│  └─ app/
│     ├─ layout.tsx              # nav shell
│     ├─ page.tsx                # Home / Today's matches
│     ├─ fixtures/page.tsx
│     ├─ leaderboard/page.tsx
│     ├─ player/[userId]/page.tsx
│     ├─ bonus/page.tsx
│     ├─ onboarding/page.tsx
│     ├─ login/page.tsx
│     ├─ login/check-email/page.tsx
│     ├─ admin/page.tsx
│     ├─ admin/actions.ts        # server actions: saveResult, saveGoldenBoot, syncNow
│     └─ api/
│        ├─ auth/[...nextauth]/route.ts
│        ├─ predictions/route.ts
│        └─ sync/route.ts
└─ tests/
   ├─ config.test.ts
   ├─ scoring.test.ts
   ├─ locks.test.ts
   ├─ leaderboard.test.ts
   ├─ time.test.ts
   ├─ bonus.test.ts
   ├─ football-data.test.ts
   └─ sync.test.ts
```

Build-order mapping to the spec's day plan: Tasks 1–9 ≈ Day 1–2 core loop, Tasks 10–14 ≈ Day 2–3, Tasks 15–16 ≈ Day 3, Task 17 ≈ Day 4.

---

### Task 1: Scaffold Next.js project + test tooling

**Files:**
- Create: scaffold output (`package.json`, `src/app/*`, `tsconfig.json`, …)
- Create: `vitest.config.ts`
- Create: `.env.example`

- [ ] **Step 1: Scaffold Next.js in place**

Run (from `/Users/nanzhang/Projects/fifa-2026`):

```bash
npx create-next-app@latest . --typescript --eslint --tailwind --src-dir --app --turbopack --import-alias "@/*" --use-npm
```

Expected: scaffold completes. (`docs/`, `.git`, and `.gitignore` are on create-next-app's allowlist of non-conflicting files, so scaffolding in a non-empty dir works.)

- [ ] **Step 2: Install dependencies**

```bash
npm install @prisma/client next-auth@beta @auth/prisma-adapter date-fns date-fns-tz
npm install -D prisma vitest vite-tsconfig-paths
```

Expected: installs without errors.

- [ ] **Step 3: Configure Vitest**

Create `vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: { environment: "node" },
});
```

Add the test script:

```bash
npm pkg set scripts.test="vitest run --passWithNoTests"
```

- [ ] **Step 4: Verify the toolchain**

```bash
npm test
```

Expected: "No test files found, exiting with code 0" (passWithNoTests).

```bash
npm run build
```

Expected: "Compiled successfully".

- [ ] **Step 5: Create `.env.example` and check .gitignore**

Create `.env.example`:

```bash
# Postgres connection string (Neon in prod; docker fallback for dev)
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/postgres"
# Auth.js: generate with `openssl rand -base64 32`
AUTH_SECRET=""
# Resend API key for magic-link emails
AUTH_RESEND_KEY=""
# Sender address. Dev fallback (delivers only to your own Resend account email):
EMAIL_FROM="World Cup League <onboarding@resend.dev>"
# Comma-separated admin emails
ADMIN_EMAILS="nelsonzhang80@gmail.com"
# Optional: restrict signups to these comma-separated domains (empty = open)
ALLOWED_EMAIL_DOMAINS=""
# football-data.org free API key
FOOTBALL_DATA_TOKEN=""
# Shared secret for the /api/sync endpoint
SYNC_SECRET=""
```

Verify `.gitignore` still ignores `.env*` (create-next-app may have rewritten it); ensure these lines exist, adding any that are missing:

```
.env*
!.env.example
.DS_Store
node_modules/
.next/
```

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore: scaffold Next.js app with Vitest and env template"
```

---

### Task 2: Tournament config module

**Files:**
- Create: `src/lib/config.ts`
- Test: `tests/config.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `tests/config.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { BONUS_PICK_DEADLINE, isDarkHorseEligible } from "@/lib/config";

describe("config", () => {
  it("treats non-favourites as dark-horse eligible", () => {
    expect(isDarkHorseEligible("Morocco")).toBe(true);
  });

  it("excludes bookies' top-10 from dark horses", () => {
    expect(isDarkHorseEligible("Brazil")).toBe(false);
  });

  it("bonus deadline is 23:00 UTC on June 27 (midnight into June 28 London, BST)", () => {
    expect(BONUS_PICK_DEADLINE.toISOString()).toBe("2026-06-27T23:00:00.000Z");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/config.test.ts`
Expected: FAIL — cannot resolve `@/lib/config`.

- [ ] **Step 3: Implement the config module**

Create `src/lib/config.ts`:

```ts
import { fromZonedTime } from "date-fns-tz";

export const ORGANISER_TZ = "Europe/London";

// Bonus-pick submissions close at the end of the group stage:
// midnight going into June 28, 2026, London time.
export const BONUS_PICK_DEADLINE = fromZonedTime("2026-06-28T00:00:00", ORGANISER_TZ);

export const JOKER_ALLOWANCE = 3;

export const POINTS = {
  outcome: 1,
  exact: 3,
  champion: 15,
  topScorer: 10,
  darkHorse: 10,
} as const;

// Bookies' top-10 favourites. Source: aggregated outright odds, checked
// 2026-06-10. Names must match football-data.org team names exactly —
// verify against the seeded matches before launch.
export const BOOKIES_TOP_10 = [
  "Spain",
  "France",
  "England",
  "Brazil",
  "Argentina",
  "Germany",
  "Portugal",
  "Netherlands",
  "Belgium",
  "Uruguay",
] as const;

export function isDarkHorseEligible(team: string): boolean {
  return !BOOKIES_TOP_10.includes(team as (typeof BOOKIES_TOP_10)[number]);
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/config.test.ts`
Expected: 3 passed.

- [ ] **Step 5: Commit**

```bash
git add src/lib/config.ts tests/config.test.ts
git commit -m "feat: tournament config (deadline, jokers, points, dark-horse rule)"
```

---

### Task 3: Prisma schema, migration, and DB client

**Files:**
- Create: `prisma/schema.prisma`
- Create: `src/lib/db.ts`

- [ ] **Step 1: Ensure a dev database exists**

If `DATABASE_URL` is not yet set, start a local Postgres:

```bash
docker run --name fifa-pg -e POSTGRES_PASSWORD=postgres -p 5432:5432 -d postgres:16
```

Create `.env` with at least:

```
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/postgres"
```

(If the user prefers Neon from day one, they create the free project and paste its connection string instead. Ask only if Docker is unavailable.)

- [ ] **Step 2: Write the schema**

Create `prisma/schema.prisma`:

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ---------- Game models ----------

enum MatchStatus {
  SCHEDULED
  IN_PLAY
  FINISHED
  POSTPONED
}

model Match {
  id             String       @id @default(cuid())
  externalId     Int          @unique
  stage          String
  group          String?
  kickoffUtc     DateTime
  homeTeam       String?
  awayTeam       String?
  homeCrest      String?
  awayCrest      String?
  homeScore90    Int?
  awayScore90    Int?
  homeScoreEt    Int?
  awayScoreEt    Int?
  homePens       Int?
  awayPens       Int?
  winnerTeam     String?
  status         MatchStatus  @default(SCHEDULED)
  manualOverride Boolean      @default(false)
  predictions    Prediction[]
}

model Prediction {
  id            String   @id @default(cuid())
  userId        String
  matchId       String
  homeScore     Int
  awayScore     Int
  joker         Boolean  @default(false)
  pointsAwarded Int?
  updatedAt     DateTime @updatedAt
  user          User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  match         Match    @relation(fields: [matchId], references: [id], onDelete: Cascade)

  @@unique([userId, matchId])
}

model BonusPick {
  userId      String   @id
  champion    String
  topScorer   String
  darkHorse   String
  submittedAt DateTime @default(now())
  user        User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model TournamentSettings {
  id                Int       @id @default(1)
  goldenBootWinners String[]  @default([])
  lastSyncAt        DateTime?
}

// ---------- Auth.js adapter models ----------

model User {
  id            String       @id @default(cuid())
  email         String       @unique
  emailVerified DateTime?
  name          String?
  image         String?
  displayName   String?
  createdAt     DateTime     @default(now())
  accounts      Account[]
  sessions      Session[]
  predictions   Prediction[]
  bonusPick     BonusPick?
}

model Account {
  userId            String
  type              String
  provider          String
  providerAccountId String
  refresh_token     String?
  access_token      String?
  expires_at        Int?
  token_type        String?
  scope             String?
  id_token          String?
  session_state     String?
  user              User    @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@id([provider, providerAccountId])
}

model Session {
  sessionToken String   @id
  userId       String
  expires      DateTime
  user         User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model VerificationToken {
  identifier String
  token      String
  expires    DateTime

  @@id([identifier, token])
}
```

- [ ] **Step 3: Run the migration**

```bash
npx prisma migrate dev --name init
```

Expected: "Your database is now in sync with your schema" and a generated client.

- [ ] **Step 4: Create the Prisma client singleton**

Create `src/lib/db.ts`:

```ts
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
```

- [ ] **Step 5: Verify and commit**

```bash
npm run build
```

Expected: compiles.

```bash
git add prisma/ src/lib/db.ts
git commit -m "feat: Prisma schema for matches, predictions, bonus picks, auth"
```

---

### Task 4: Scoring engine (pure)

**Files:**
- Create: `src/lib/scoring.ts`
- Test: `tests/scoring.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `tests/scoring.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { scorePrediction } from "@/lib/scoring";

const result = { homeScore90: 2, awayScore90: 1 };

describe("scorePrediction", () => {
  it("awards 3 points for the exact scoreline", () => {
    expect(scorePrediction({ homeScore: 2, awayScore: 1, joker: false }, result)).toBe(3);
  });

  it("awards 1 point for the correct outcome with the wrong score", () => {
    expect(scorePrediction({ homeScore: 1, awayScore: 0, joker: false }, result)).toBe(1);
  });

  it("awards 0 points for the wrong outcome", () => {
    expect(scorePrediction({ homeScore: 0, awayScore: 0, joker: false }, result)).toBe(0);
  });

  it("doubles points when a joker is played", () => {
    expect(scorePrediction({ homeScore: 2, awayScore: 1, joker: true }, result)).toBe(6);
    expect(scorePrediction({ homeScore: 3, awayScore: 1, joker: true }, result)).toBe(2);
    expect(scorePrediction({ homeScore: 1, awayScore: 1, joker: true }, result)).toBe(0);
  });

  it("scores knockout draws after 90 minutes like any other result", () => {
    const draw = { homeScore90: 1, awayScore90: 1 };
    expect(scorePrediction({ homeScore: 1, awayScore: 1, joker: false }, draw)).toBe(3);
    expect(scorePrediction({ homeScore: 2, awayScore: 2, joker: false }, draw)).toBe(1);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/scoring.test.ts`
Expected: FAIL — cannot resolve `@/lib/scoring`.

- [ ] **Step 3: Implement the scoring engine**

Create `src/lib/scoring.ts`:

```ts
import { POINTS } from "@/lib/config";

export interface ScorelinePrediction {
  homeScore: number;
  awayScore: number;
  joker: boolean;
}

export interface NinetyMinuteResult {
  homeScore90: number;
  awayScore90: number;
}

function outcomeOf(home: number, away: number): "HOME" | "DRAW" | "AWAY" {
  if (home > away) return "HOME";
  if (home < away) return "AWAY";
  return "DRAW";
}

export function scorePrediction(p: ScorelinePrediction, r: NinetyMinuteResult): number {
  const exact = p.homeScore === r.homeScore90 && p.awayScore === r.awayScore90;
  const correctOutcome =
    outcomeOf(p.homeScore, p.awayScore) === outcomeOf(r.homeScore90, r.awayScore90);
  const base = exact ? POINTS.exact : correctOutcome ? POINTS.outcome : 0;
  return p.joker ? base * 2 : base;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/scoring.test.ts`
Expected: 5 passed.

- [ ] **Step 5: Commit**

```bash
git add src/lib/scoring.ts tests/scoring.test.ts
git commit -m "feat: prediction scoring engine"
```

---

### Task 5: Kickoff locks and prediction-write validation (pure)

**Files:**
- Create: `src/lib/locks.ts`
- Test: `tests/locks.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `tests/locks.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { isLocked, validatePredictionWrite } from "@/lib/locks";

const kickoff = new Date("2026-06-11T19:00:00Z");

function check(overrides: Partial<Parameters<typeof validatePredictionWrite>[0]> = {}) {
  return validatePredictionWrite({
    homeScore: 2,
    awayScore: 1,
    joker: false,
    now: new Date("2026-06-11T18:00:00Z"),
    kickoffUtc: kickoff,
    jokersUsedOnOtherMatches: 0,
    jokerAllowance: 3,
    ...overrides,
  });
}

describe("isLocked", () => {
  it("locks exactly at kickoff", () => {
    expect(isLocked(kickoff, new Date("2026-06-11T18:59:59.999Z"))).toBe(false);
    expect(isLocked(kickoff, new Date("2026-06-11T19:00:00.000Z"))).toBe(true);
  });
});

describe("validatePredictionWrite", () => {
  it("accepts a valid write before kickoff", () => {
    expect(check()).toBeNull();
  });

  it("rejects writes at or after kickoff", () => {
    expect(check({ now: kickoff })).toMatch(/locked/);
  });

  it("rejects non-integer and out-of-range scores", () => {
    expect(check({ homeScore: 1.5 })).toMatch(/whole numbers/);
    expect(check({ awayScore: -1 })).toMatch(/between 0 and 20/);
    expect(check({ homeScore: 21 })).toMatch(/between 0 and 20/);
  });

  it("rejects a joker when the allowance is used up on other matches", () => {
    expect(check({ joker: true, jokersUsedOnOtherMatches: 3 })).toMatch(/No jokers left/);
  });

  it("allows re-saving a joker on the same match", () => {
    expect(check({ joker: true, jokersUsedOnOtherMatches: 2 })).toBeNull();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/locks.test.ts`
Expected: FAIL — cannot resolve `@/lib/locks`.

- [ ] **Step 3: Implement locks and validation**

Create `src/lib/locks.ts`:

```ts
export function isLocked(kickoffUtc: Date, now: Date): boolean {
  return now.getTime() >= kickoffUtc.getTime();
}

export interface PredictionWriteCheck {
  homeScore: number;
  awayScore: number;
  joker: boolean;
  now: Date;
  kickoffUtc: Date;
  jokersUsedOnOtherMatches: number;
  jokerAllowance: number;
}

/** Returns an error message, or null when the write is allowed. */
export function validatePredictionWrite(c: PredictionWriteCheck): string | null {
  if (isLocked(c.kickoffUtc, c.now)) {
    return "This match has kicked off — predictions are locked.";
  }
  if (!Number.isInteger(c.homeScore) || !Number.isInteger(c.awayScore)) {
    return "Scores must be whole numbers.";
  }
  if (c.homeScore < 0 || c.awayScore < 0 || c.homeScore > 20 || c.awayScore > 20) {
    return "Scores must be between 0 and 20.";
  }
  if (c.joker && c.jokersUsedOnOtherMatches >= c.jokerAllowance) {
    return "No jokers left — you can move one from a match that hasn't kicked off.";
  }
  return null;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/locks.test.ts`
Expected: 6 passed.

- [ ] **Step 5: Commit**

```bash
git add src/lib/locks.ts tests/locks.test.ts
git commit -m "feat: kickoff lock and prediction-write validation"
```

---

### Task 6: Leaderboard ranking, movement, and timezone helper (pure)

**Files:**
- Create: `src/lib/leaderboard.ts`
- Create: `src/lib/time.ts`
- Test: `tests/leaderboard.test.ts`
- Test: `tests/time.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `tests/leaderboard.test.ts`:

```ts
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
```

Create `tests/time.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { startOfDayInTz } from "@/lib/time";

describe("startOfDayInTz", () => {
  it("returns London midnight during BST (UTC+1)", () => {
    expect(
      startOfDayInTz(new Date("2026-06-15T10:00:00Z"), "Europe/London").toISOString()
    ).toBe("2026-06-14T23:00:00.000Z");
  });

  it("treats 23:30 UTC in summer as already the next London day", () => {
    expect(
      startOfDayInTz(new Date("2026-06-14T23:30:00Z"), "Europe/London").toISOString()
    ).toBe("2026-06-14T23:00:00.000Z");
  });

  it("returns UTC midnight in winter (GMT)", () => {
    expect(
      startOfDayInTz(new Date("2026-01-15T10:00:00Z"), "Europe/London").toISOString()
    ).toBe("2026-01-15T00:00:00.000Z");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/leaderboard.test.ts tests/time.test.ts`
Expected: FAIL — cannot resolve `@/lib/leaderboard` and `@/lib/time`.

- [ ] **Step 3: Implement leaderboard and time helpers**

Create `src/lib/leaderboard.ts`:

```ts
export interface PlayerScore {
  userId: string;
  displayName: string;
  points: number;
  exactCount: number;
  outcomeCount: number;
}

export interface RankedPlayer extends PlayerScore {
  rank: number;
}

export function rankPlayers(players: PlayerScore[]): RankedPlayer[] {
  const sorted = [...players].sort(
    (a, b) =>
      b.points - a.points || b.exactCount - a.exactCount || b.outcomeCount - a.outcomeCount
  );
  let rank = 0;
  let prev: PlayerScore | null = null;
  return sorted.map((p, i) => {
    const tied =
      prev !== null &&
      p.points === prev.points &&
      p.exactCount === prev.exactCount &&
      p.outcomeCount === prev.outcomeCount;
    if (!tied) rank = i + 1;
    prev = p;
    return { ...p, rank };
  });
}

/** Positive = climbed since previous ranking; null = not previously ranked. */
export function computeMovement(
  current: RankedPlayer[],
  previous: RankedPlayer[]
): Map<string, number | null> {
  const prevRank = new Map(previous.map((p) => [p.userId, p.rank]));
  return new Map(
    current.map((p) => {
      const before = prevRank.get(p.userId);
      return [p.userId, before === undefined ? null : before - p.rank];
    })
  );
}

/**
 * Tiebreaker counts derived from awarded points. Relies on the point values
 * in config: exact = 3 (6 with joker), outcome = 1 (2 with joker).
 */
export function countsFromPoints(pointsAwarded: number[]): {
  points: number;
  exactCount: number;
  outcomeCount: number;
} {
  let points = 0;
  let exactCount = 0;
  let outcomeCount = 0;
  for (const p of pointsAwarded) {
    points += p;
    if (p === 3 || p === 6) exactCount++;
    if (p > 0) outcomeCount++;
  }
  return { points, exactCount, outcomeCount };
}
```

Create `src/lib/time.ts`:

```ts
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

/** The UTC instant at which "today" began in the given timezone. */
export function startOfDayInTz(now: Date, tz: string): Date {
  const ymd = formatInTimeZone(now, tz, "yyyy-MM-dd");
  return fromZonedTime(`${ymd}T00:00:00`, tz);
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/leaderboard.test.ts tests/time.test.ts`
Expected: 6 passed.

- [ ] **Step 5: Commit**

```bash
git add src/lib/leaderboard.ts src/lib/time.ts tests/leaderboard.test.ts tests/time.test.ts
git commit -m "feat: leaderboard ranking, daily movement, organiser-timezone helper"
```

---

### Task 7: Bonus-pick scoring (pure)

**Files:**
- Create: `src/lib/bonus.ts`
- Test: `tests/bonus.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `tests/bonus.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { normalizeName, scoreBonusPicks } from "@/lib/bonus";

const pick = { champion: "Argentina", topScorer: "Kylian Mbappé", darkHorse: "Morocco" };

describe("normalizeName", () => {
  it("ignores case and extra whitespace", () => {
    expect(normalizeName("  kylian   MBAPPÉ ")).toBe("kylian mbappé");
  });
});

describe("scoreBonusPicks", () => {
  it("scores nothing while outcomes are unknown", () => {
    expect(
      scoreBonusPicks(pick, { champion: null, goldenBootWinners: [], quarterFinalists: [] })
    ).toBe(0);
  });

  it("awards 15 for the champion", () => {
    expect(
      scoreBonusPicks(pick, { champion: "Argentina", goldenBootWinners: [], quarterFinalists: [] })
    ).toBe(15);
  });

  it("awards 10 for any tied Golden Boot winner, matching loosely on name", () => {
    expect(
      scoreBonusPicks(pick, {
        champion: null,
        goldenBootWinners: ["Harry Kane", "KYLIAN MBAPPÉ"],
        quarterFinalists: [],
      })
    ).toBe(10);
  });

  it("awards 10 for an eligible dark horse reaching the quarter-finals", () => {
    expect(
      scoreBonusPicks(pick, {
        champion: null,
        goldenBootWinners: [],
        quarterFinalists: ["Morocco", "Spain"],
      })
    ).toBe(10);
  });

  it("awards nothing for a top-10 favourite picked as dark horse", () => {
    expect(
      scoreBonusPicks(
        { ...pick, darkHorse: "Brazil" },
        { champion: null, goldenBootWinners: [], quarterFinalists: ["Brazil"] }
      )
    ).toBe(0);
  });

  it("sums all three categories", () => {
    expect(
      scoreBonusPicks(pick, {
        champion: "Argentina",
        goldenBootWinners: ["Kylian Mbappé"],
        quarterFinalists: ["Morocco"],
      })
    ).toBe(35);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/bonus.test.ts`
Expected: FAIL — cannot resolve `@/lib/bonus`.

- [ ] **Step 3: Implement bonus scoring**

Create `src/lib/bonus.ts`:

```ts
import { POINTS, isDarkHorseEligible } from "@/lib/config";

export interface BonusPickInput {
  champion: string;
  topScorer: string;
  darkHorse: string;
}

export interface TournamentOutcome {
  champion: string | null;
  goldenBootWinners: string[];
  quarterFinalists: string[];
}

export function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export function scoreBonusPicks(pick: BonusPickInput, outcome: TournamentOutcome): number {
  let points = 0;
  if (outcome.champion !== null && pick.champion === outcome.champion) {
    points += POINTS.champion;
  }
  if (outcome.goldenBootWinners.some((w) => normalizeName(w) === normalizeName(pick.topScorer))) {
    points += POINTS.topScorer;
  }
  if (isDarkHorseEligible(pick.darkHorse) && outcome.quarterFinalists.includes(pick.darkHorse)) {
    points += POINTS.darkHorse;
  }
  return points;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/bonus.test.ts`
Expected: 7 passed.

- [ ] **Step 5: Commit**

```bash
git add src/lib/bonus.ts tests/bonus.test.ts
git commit -m "feat: bonus-pick scoring with Golden Boot ties and dark-horse rule"
```

---

### Task 8: football-data.org types and mapping (pure)

**Files:**
- Create: `src/lib/football-data.ts`
- Test: `tests/football-data.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `tests/football-data.test.ts`:

```ts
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/football-data.test.ts`
Expected: FAIL — cannot resolve `@/lib/football-data`.

- [ ] **Step 3: Implement types, mapping, and fetcher**

Create `src/lib/football-data.ts`:

```ts
import type { MatchStatus } from "@prisma/client";

export interface ApiScorePart {
  home: number | null;
  away: number | null;
}

export interface ApiMatch {
  id: number;
  utcDate: string;
  status: string;
  stage: string;
  group: string | null;
  homeTeam: { name: string | null; crest: string | null };
  awayTeam: { name: string | null; crest: string | null };
  score: {
    winner: "HOME_TEAM" | "AWAY_TEAM" | "DRAW" | null;
    duration: "REGULAR" | "EXTRA_TIME" | "PENALTY_SHOOTOUT";
    fullTime: ApiScorePart;
    regularTime?: ApiScorePart;
    penalties?: ApiScorePart;
  };
}

export interface MatchUpsert {
  externalId: number;
  stage: string;
  group: string | null;
  kickoffUtc: Date;
  homeTeam: string | null;
  awayTeam: string | null;
  homeCrest: string | null;
  awayCrest: string | null;
  homeScore90: number | null;
  awayScore90: number | null;
  homeScoreEt: number | null;
  awayScoreEt: number | null;
  homePens: number | null;
  awayPens: number | null;
  winnerTeam: string | null;
  status: MatchStatus;
}

const STATUS_MAP: Record<string, MatchStatus> = {
  SCHEDULED: "SCHEDULED",
  TIMED: "SCHEDULED",
  IN_PLAY: "IN_PLAY",
  PAUSED: "IN_PLAY",
  FINISHED: "FINISHED",
  AWARDED: "FINISHED",
  POSTPONED: "POSTPONED",
  SUSPENDED: "POSTPONED",
  CANCELLED: "POSTPONED",
};

export function mapApiMatch(m: ApiMatch): MatchUpsert {
  const wentBeyond90 = m.score.duration !== "REGULAR";
  // For matches decided in 90 minutes, fullTime IS the 90-minute score.
  // Beyond 90, football-data puts the 90-minute score in regularTime and the
  // after-extra-time score in fullTime (penalty shootout goals excluded).
  const ninety = wentBeyond90 ? m.score.regularTime : m.score.fullTime;
  const winnerTeam =
    m.score.winner === "HOME_TEAM"
      ? m.homeTeam.name
      : m.score.winner === "AWAY_TEAM"
        ? m.awayTeam.name
        : null;
  return {
    externalId: m.id,
    stage: m.stage,
    group: m.group,
    kickoffUtc: new Date(m.utcDate),
    homeTeam: m.homeTeam.name,
    awayTeam: m.awayTeam.name,
    homeCrest: m.homeTeam.crest,
    awayCrest: m.awayTeam.crest,
    homeScore90: ninety?.home ?? null,
    awayScore90: ninety?.away ?? null,
    homeScoreEt: wentBeyond90 ? m.score.fullTime.home : null,
    awayScoreEt: wentBeyond90 ? m.score.fullTime.away : null,
    homePens: m.score.penalties?.home ?? null,
    awayPens: m.score.penalties?.away ?? null,
    winnerTeam,
    status: STATUS_MAP[m.status] ?? "SCHEDULED",
  };
}

export async function fetchWorldCupMatches(token: string): Promise<ApiMatch[]> {
  const res = await fetch("https://api.football-data.org/v4/competitions/WC/matches", {
    headers: { "X-Auth-Token": token },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`football-data.org responded ${res.status}`);
  const body = (await res.json()) as { matches: ApiMatch[] };
  return body.matches;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/football-data.test.ts`
Expected: 6 passed.

- [ ] **Step 5: Commit**

```bash
git add src/lib/football-data.ts tests/football-data.test.ts
git commit -m "feat: football-data.org API types, result mapping, fetcher"
```

---

### Task 9: Sync engine and /api/sync route

**Files:**
- Create: `src/lib/sync.ts`
- Create: `src/lib/sync-prisma.ts`
- Create: `src/app/api/sync/route.ts`
- Test: `tests/sync.test.ts`

- [ ] **Step 1: Write the failing tests** (this is the spec's required integration test: sync upsert → match finishes → predictions scored)

Create `tests/sync.test.ts`:

```ts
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/sync.test.ts`
Expected: FAIL — cannot resolve `@/lib/sync`.

- [ ] **Step 3: Implement the pure sync orchestration**

Create `src/lib/sync.ts`:

```ts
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/sync.test.ts`
Expected: 3 passed.

- [ ] **Step 5: Implement the Prisma-backed SyncDb and runSync**

Create `src/lib/sync-prisma.ts`:

```ts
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
```

Create `src/app/api/sync/route.ts`:

```ts
import { NextResponse } from "next/server";
import { runSync } from "@/lib/sync-prisma";

export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  if (!process.env.SYNC_SECRET || authHeader !== `Bearer ${process.env.SYNC_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const result = await runSync();
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 502 });
  }
}
```

- [ ] **Step 6: Verify build and optionally seed real fixtures**

```bash
npm run build
```

Expected: compiles.

Optional manual verify (needs a free key from https://www.football-data.org/client/register — user action; also confirms the free tier covers WC 2026, a spec risk): set `FOOTBALL_DATA_TOKEN` and `SYNC_SECRET` in `.env`, run `npm run dev`, then:

```bash
curl -H "Authorization: Bearer $SYNC_SECRET" http://localhost:3000/api/sync
```

Expected: `{"upserted":104,"rescored":0}` (or similar count). If the API returns 403 for WC 2026, record it and fall back to manual admin entry per spec.

- [ ] **Step 7: Commit**

```bash
git add src/lib/sync.ts src/lib/sync-prisma.ts src/app/api/sync/route.ts tests/sync.test.ts
git commit -m "feat: results sync engine with manual-override protection and rescoring"
```

---

### Task 10: Auth (magic links), session helpers, login + onboarding pages

**Files:**
- Create: `src/lib/auth.ts`
- Create: `src/lib/session.ts`
- Create: `src/app/api/auth/[...nextauth]/route.ts`
- Create: `src/app/login/page.tsx`
- Create: `src/app/login/check-email/page.tsx`
- Create: `src/app/onboarding/page.tsx`

No unit tests here — this is configuration of a well-tested library; the spec calls for a manual smoke test (Step 6).

- [ ] **Step 1: Configure Auth.js**

Create `src/lib/auth.ts`:

```ts
import NextAuth, { type DefaultSession } from "next-auth";
import Resend from "next-auth/providers/resend";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/db";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      displayName: string | null;
      isAdmin: boolean;
    } & DefaultSession["user"];
  }
}

function csvEnv(name: string): string[] {
  return (process.env[name] ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  providers: [Resend({ from: process.env.EMAIL_FROM })],
  pages: { signIn: "/login", verifyRequest: "/login/check-email" },
  callbacks: {
    async signIn({ user }) {
      const domains = csvEnv("ALLOWED_EMAIL_DOMAINS");
      if (domains.length === 0) return true;
      const domain = user.email?.split("@")[1]?.toLowerCase();
      return !!domain && domains.includes(domain);
    },
    async session({ session, user }) {
      session.user.id = user.id;
      session.user.displayName =
        (user as { displayName?: string | null }).displayName ?? null;
      session.user.isAdmin = csvEnv("ADMIN_EMAILS").includes(user.email!.toLowerCase());
      return session;
    },
  },
});
```

Notes: the Resend provider reads `AUTH_RESEND_KEY` automatically; database sessions via the Prisma adapter default to 30-day expiry, satisfying the spec.

Create `src/app/api/auth/[...nextauth]/route.ts`:

```ts
import { handlers } from "@/lib/auth";

export const { GET, POST } = handlers;
```

- [ ] **Step 2: Session helpers**

Create `src/lib/session.ts`:

```ts
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

/** For player pages: requires login AND a chosen display name. */
export async function requireUser() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!session.user.displayName) redirect("/onboarding");
  return session.user;
}

export async function requireAdmin() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!session.user.isAdmin) redirect("/");
  return session.user;
}
```

- [ ] **Step 3: Login pages**

Create `src/app/login/page.tsx`:

```tsx
import { signIn } from "@/lib/auth";

export default function LoginPage() {
  async function login(formData: FormData) {
    "use server";
    await signIn("resend", {
      email: formData.get("email") as string,
      redirectTo: "/",
    });
  }

  return (
    <main className="mx-auto max-w-sm p-4">
      <h1 className="mb-2 text-2xl font-bold">⚽ Office World Cup 2026</h1>
      <p className="mb-6 text-sm text-gray-600">
        Enter your work email and we&apos;ll send you a sign-in link.
      </p>
      <form action={login} className="flex flex-col gap-3">
        <input
          name="email"
          type="email"
          required
          placeholder="you@company.com"
          className="rounded border p-2"
        />
        <button className="rounded bg-green-700 p-2 font-semibold text-white">
          Send magic link
        </button>
      </form>
    </main>
  );
}
```

Create `src/app/login/check-email/page.tsx`:

```tsx
export default function CheckEmailPage() {
  return (
    <main className="mx-auto max-w-sm p-4 text-center">
      <h1 className="mb-2 text-xl font-bold">📬 Check your email</h1>
      <p className="text-sm text-gray-600">
        We&apos;ve sent you a sign-in link. It can take a minute — check spam too.
      </p>
    </main>
  );
}
```

- [ ] **Step 4: Onboarding page (display name)**

Create `src/app/onboarding/page.tsx`:

```tsx
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

async function saveName(formData: FormData) {
  "use server";
  const session = await auth();
  if (!session?.user) redirect("/login");
  const displayName = (formData.get("displayName") as string).trim().slice(0, 30);
  if (!displayName) redirect("/onboarding");
  await prisma.user.update({
    where: { id: session.user.id },
    data: { displayName },
  });
  redirect("/bonus");
}

export default async function OnboardingPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.displayName) redirect("/");

  return (
    <main className="mx-auto max-w-sm p-4">
      <h1 className="mb-2 text-xl font-bold">Welcome! 👋</h1>
      <p className="mb-4 text-sm text-gray-600">
        Pick the name your colleagues will see on the leaderboard.
      </p>
      <form action={saveName} className="flex flex-col gap-3">
        <input
          name="displayName"
          required
          maxLength={30}
          placeholder="Your name"
          className="rounded border p-2"
        />
        <button className="rounded bg-green-700 p-2 font-semibold text-white">
          Let&apos;s go
        </button>
      </form>
    </main>
  );
}
```

- [ ] **Step 5: Verify build**

Set in `.env` (user provides the Resend key — https://resend.com, free tier):

```
AUTH_SECRET="<output of: openssl rand -base64 32>"
AUTH_RESEND_KEY="re_..."
EMAIL_FROM="World Cup League <onboarding@resend.dev>"
```

```bash
npm run build
```

Expected: compiles.

- [ ] **Step 6: Manual smoke test (spec launch risk — do this NOW, not during polish)**

1. `npm run dev`, open http://localhost:3000/login.
2. Sign in with the email that owns the Resend account (with `onboarding@resend.dev` as sender, Resend only delivers to that address).
3. Click the emailed link → should land on /onboarding → set a name (it will redirect to /bonus, which 404s until Task 15 — that's expected at this stage).
4. **Flag to the user:** to email colleagues at launch, a custom domain must be verified in Resend (SPF/DKIM records). Start that verification today — DNS can take hours. Once verified, change `EMAIL_FROM` to e.g. `World Cup League <worldcup@yourdomain.com>`.

Expected: magic-link email arrives and login works end-to-end.

- [ ] **Step 7: Commit**

```bash
git add src/lib/auth.ts src/lib/session.ts src/app/api/auth src/app/login src/app/onboarding
git commit -m "feat: magic-link auth, session helpers, login and onboarding pages"
```

---

### Task 11: Predictions API route

**Files:**
- Create: `src/app/api/predictions/route.ts`

The validation logic was already TDD'd in Task 5; this route wires it to the database inside a transaction (spec: server-time lock enforcement in the same transaction as the write). No new unit tests; the route is thin glue.

- [ ] **Step 1: Implement the route**

Create `src/app/api/predictions/route.ts`:

```ts
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { JOKER_ALLOWANCE } from "@/lib/config";
import { prisma } from "@/lib/db";
import { validatePredictionWrite } from "@/lib/locks";

interface Body {
  matchId: string;
  homeScore: number;
  awayScore: number;
  joker: boolean;
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const body = (await req.json()) as Body;

  const result = await prisma.$transaction(async (tx) => {
    const match = await tx.match.findUnique({ where: { id: body.matchId } });
    if (!match) return { status: 404 as const, error: "Match not found." };
    if (!match.homeTeam || !match.awayTeam) {
      return { status: 400 as const, error: "Teams for this match aren't confirmed yet." };
    }
    const jokersUsedOnOtherMatches = await tx.prediction.count({
      where: { userId: session.user.id, joker: true, matchId: { not: match.id } },
    });
    const error = validatePredictionWrite({
      homeScore: body.homeScore,
      awayScore: body.awayScore,
      joker: body.joker,
      now: new Date(),
      kickoffUtc: match.kickoffUtc,
      jokersUsedOnOtherMatches,
      jokerAllowance: JOKER_ALLOWANCE,
    });
    if (error) return { status: 400 as const, error };

    await tx.prediction.upsert({
      where: { userId_matchId: { userId: session.user.id, matchId: match.id } },
      create: {
        userId: session.user.id,
        matchId: match.id,
        homeScore: body.homeScore,
        awayScore: body.awayScore,
        joker: body.joker,
      },
      update: { homeScore: body.homeScore, awayScore: body.awayScore, joker: body.joker },
    });
    return { status: 200 as const, error: null };
  });

  if (result.status !== 200) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 2: Verify build and full test suite**

```bash
npm run build && npm test
```

Expected: compiles; all tests pass.

- [ ] **Step 3: Commit**

```bash
git add src/app/api/predictions/route.ts
git commit -m "feat: predictions API with transactional lock and joker enforcement"
```

---

### Task 12: Layout, match components, and Home page

**Files:**
- Modify: `src/app/layout.tsx` (replace scaffold version)
- Modify: `src/app/page.tsx` (replace scaffold version)
- Create: `src/components/LocalKickoff.tsx`
- Create: `src/components/MatchCard.tsx`

- [ ] **Step 1: Replace the scaffold layout with the app shell**

Replace the contents of `src/app/layout.tsx` with:

```tsx
import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Office World Cup 2026",
  description: "Office prediction league for the 2026 World Cup",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-50 text-gray-900 antialiased">
        <nav className="sticky top-0 z-10 border-b bg-white">
          <div className="mx-auto flex max-w-3xl gap-4 overflow-x-auto p-3 text-sm font-medium">
            <Link href="/">⚽ Today</Link>
            <Link href="/fixtures">Fixtures</Link>
            <Link href="/leaderboard">Leaderboard</Link>
            <Link href="/bonus">Bonus picks</Link>
          </div>
        </nav>
        <div className="mx-auto max-w-3xl p-4">{children}</div>
      </body>
    </html>
  );
}
```

(This intentionally drops the scaffold's Geist font setup — system fonts are fine for an office app.)

- [ ] **Step 2: Local-timezone kickoff component**

Create `src/components/LocalKickoff.tsx`:

```tsx
"use client";

import { useEffect, useState } from "react";

/** Renders after mount so the time is the viewer's local timezone without hydration mismatch. */
export function LocalKickoff({ iso }: { iso: string }) {
  const [text, setText] = useState("");
  useEffect(() => {
    setText(
      new Date(iso).toLocaleString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    );
  }, [iso]);
  return <span suppressHydrationWarning>{text}</span>;
}
```

- [ ] **Step 3: Match card with steppers and joker toggle**

Create `src/components/MatchCard.tsx`:

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LocalKickoff } from "@/components/LocalKickoff";

export interface MatchCardProps {
  matchId: string;
  kickoffIso: string;
  locked: boolean;
  homeTeam: string;
  awayTeam: string;
  homeCrest: string | null;
  awayCrest: string | null;
  initial: { homeScore: number; awayScore: number; joker: boolean } | null;
  jokersLeft: number;
  resultText: string | null;
  pointsAwarded: number | null;
}

function Stepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        disabled={value <= 0}
        onClick={() => onChange(value - 1)}
        className="h-8 w-8 rounded border text-lg disabled:opacity-30"
      >
        −
      </button>
      <span className="w-6 text-center text-lg font-bold">{value}</span>
      <button
        type="button"
        disabled={value >= 20}
        onClick={() => onChange(value + 1)}
        className="h-8 w-8 rounded border text-lg disabled:opacity-30"
      >
        +
      </button>
    </div>
  );
}

function Team({ name, crest }: { name: string; crest: string | null }) {
  return (
    <div className="flex w-24 flex-col items-center gap-1 text-center">
      {crest ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={crest} alt="" className="h-6 w-6 object-contain" />
      ) : null}
      <span className="text-sm font-medium">{name}</span>
    </div>
  );
}

export function MatchCard(p: MatchCardProps) {
  const router = useRouter();
  const [home, setHome] = useState(p.initial?.homeScore ?? 1);
  const [away, setAway] = useState(p.initial?.awayScore ?? 1);
  const [joker, setJoker] = useState(p.initial?.joker ?? false);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [message, setMessage] = useState("");

  async function save() {
    setStatus("saving");
    const res = await fetch("/api/predictions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ matchId: p.matchId, homeScore: home, awayScore: away, joker }),
    });
    if (res.ok) {
      setStatus("saved");
      router.refresh();
    } else {
      setMessage(((await res.json()) as { error: string }).error);
      setStatus("error");
    }
  }

  return (
    <div className="rounded-lg border bg-white p-4 shadow-sm">
      <div className="mb-2 flex items-center justify-between text-xs text-gray-500">
        <LocalKickoff iso={p.kickoffIso} />
        {p.locked ? <span>🔒 locked</span> : null}
        {p.pointsAwarded !== null ? (
          <span className="font-bold text-green-700">+{p.pointsAwarded} pts</span>
        ) : null}
      </div>
      <div className="flex items-center justify-between gap-2">
        <Team name={p.homeTeam} crest={p.homeCrest} />
        {p.locked ? (
          <span className="text-xl font-bold">{p.resultText ?? "vs"}</span>
        ) : (
          <div className="flex items-center gap-3">
            <Stepper value={home} onChange={setHome} />
            <span className="text-gray-400">:</span>
            <Stepper value={away} onChange={setAway} />
          </div>
        )}
        <Team name={p.awayTeam} crest={p.awayCrest} />
      </div>
      {p.locked && p.initial ? (
        <p className="mt-2 text-center text-xs text-gray-500">
          Your prediction: {p.initial.homeScore}–{p.initial.awayScore}
          {p.initial.joker ? " 🃏" : ""}
        </p>
      ) : null}
      {!p.locked ? (
        <div className="mt-3 flex items-center justify-between">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={joker}
              onChange={(e) => setJoker(e.target.checked)}
              disabled={!joker && p.jokersLeft <= 0}
            />
            🃏 Joker — double points{joker ? "" : ` (${p.jokersLeft} left)`}
          </label>
          <button
            onClick={save}
            disabled={status === "saving"}
            className="rounded bg-green-700 px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {status === "saving" ? "Saving…" : status === "saved" ? "Saved ✓" : "Save"}
          </button>
        </div>
      ) : null}
      {status === "error" ? <p className="mt-2 text-xs text-red-600">{message}</p> : null}
    </div>
  );
}
```

- [ ] **Step 4: Home page (today's and tomorrow's matches)**

Replace the contents of `src/app/page.tsx` with:

```tsx
import { JOKER_ALLOWANCE } from "@/lib/config";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { MatchCard } from "@/components/MatchCard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await requireUser();
  const now = new Date();
  const matches = await prisma.match.findMany({
    where: {
      kickoffUtc: {
        gte: new Date(now.getTime() - 6 * 3600_000),
        lte: new Date(now.getTime() + 48 * 3600_000),
      },
      homeTeam: { not: null },
    },
    orderBy: { kickoffUtc: "asc" },
    include: { predictions: { where: { userId: user.id } } },
  });
  const jokersUsed = await prisma.prediction.count({
    where: { userId: user.id, joker: true },
  });

  return (
    <main className="flex flex-col gap-3">
      <h1 className="text-xl font-bold">Today &amp; tomorrow</h1>
      {matches.length === 0 ? (
        <p className="text-gray-500">
          No matches in the next 48 hours. Check <a className="underline" href="/fixtures">all fixtures</a>.
        </p>
      ) : null}
      {matches.map((m) => {
        const mine = m.predictions[0] ?? null;
        const finished = m.status === "FINISHED" && m.homeScore90 !== null;
        return (
          <MatchCard
            key={m.id}
            matchId={m.id}
            kickoffIso={m.kickoffUtc.toISOString()}
            locked={now >= m.kickoffUtc}
            homeTeam={m.homeTeam!}
            awayTeam={m.awayTeam!}
            homeCrest={m.homeCrest}
            awayCrest={m.awayCrest}
            initial={
              mine
                ? { homeScore: mine.homeScore, awayScore: mine.awayScore, joker: mine.joker }
                : null
            }
            jokersLeft={JOKER_ALLOWANCE - jokersUsed}
            resultText={finished ? `${m.homeScore90}–${m.awayScore90}` : null}
            pointsAwarded={mine?.pointsAwarded ?? null}
          />
        );
      })}
    </main>
  );
}
```

- [ ] **Step 5: Verify in the browser**

```bash
npm run dev
```

Sign in, then open http://localhost:3000/. With seeded fixtures (Task 9 Step 6) you should see match cards for the current window; saving a prediction shows "Saved ✓" and survives reload. If fixtures aren't seeded yet, the empty state shows.

- [ ] **Step 6: Commit**

```bash
git add src/app/layout.tsx src/app/page.tsx src/components/
git commit -m "feat: app shell, match card with steppers and jokers, today view"
```

---

### Task 13: All-fixtures page

**Files:**
- Create: `src/app/fixtures/page.tsx`

- [ ] **Step 1: Implement the page**

Create `src/app/fixtures/page.tsx`:

```tsx
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { LocalKickoff } from "@/components/LocalKickoff";

export const dynamic = "force-dynamic";

const STAGE_LABELS: Record<string, string> = {
  GROUP_STAGE: "Group stage",
  ROUND_OF_32: "Round of 32",
  ROUND_OF_16: "Round of 16",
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
    <main className="flex flex-col gap-6">
      {matches.length === 0 ? <p className="text-gray-500">Fixtures not loaded yet.</p> : null}
      {stages.map((stage) => (
        <section key={stage}>
          <h2 className="mb-2 text-lg font-bold">{STAGE_LABELS[stage] ?? stage}</h2>
          <div className="flex flex-col divide-y rounded-lg border bg-white">
            {matches
              .filter((m) => m.stage === stage)
              .map((m) => {
                const mine = m.predictions[0];
                let result = "";
                if (m.status === "FINISHED" && m.homeScore90 !== null) {
                  result = `${m.homeScore90}–${m.awayScore90}`;
                  if (m.homePens !== null) result += ` (${m.homePens}–${m.awayPens} pens)`;
                  else if (m.homeScoreEt !== null) result += ` (${m.homeScoreEt}–${m.awayScoreEt} aet)`;
                }
                return (
                  <div key={m.id} className="flex items-center justify-between gap-2 p-3 text-sm">
                    <div className="flex-1">
                      <p className="font-medium">
                        {m.homeTeam ?? "TBD"} vs {m.awayTeam ?? "TBD"}
                      </p>
                      <p className="text-xs text-gray-500">
                        {m.group ? `${m.group} · ` : ""}
                        <LocalKickoff iso={m.kickoffUtc.toISOString()} />
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold">{result || "–"}</p>
                      {mine ? (
                        <p className="text-xs text-gray-500">
                          you: {mine.homeScore}–{mine.awayScore}
                          {mine.joker ? " 🃏" : ""}
                          {mine.pointsAwarded !== null ? ` · +${mine.pointsAwarded}` : ""}
                        </p>
                      ) : null}
                    </div>
                  </div>
                );
              })}
          </div>
        </section>
      ))}
    </main>
  );
}
```

- [ ] **Step 2: Verify build**

```bash
npm run build
```

Expected: compiles. In the dev browser, /fixtures lists all stages with your predictions.

- [ ] **Step 3: Commit**

```bash
git add src/app/fixtures/
git commit -m "feat: all-fixtures page grouped by stage with own predictions"
```

---

### Task 14: Leaderboard page and player profile page

**Files:**
- Create: `src/app/leaderboard/page.tsx`
- Create: `src/app/player/[userId]/page.tsx`

Ranking, movement, and bonus maths were TDD'd in Tasks 6–7; these pages are assembly.

- [ ] **Step 1: Implement the leaderboard page**

Create `src/app/leaderboard/page.tsx`:

```tsx
import Link from "next/link";
import { scoreBonusPicks, type TournamentOutcome } from "@/lib/bonus";
import { ORGANISER_TZ } from "@/lib/config";
import { prisma } from "@/lib/db";
import {
  computeMovement,
  countsFromPoints,
  rankPlayers,
  type PlayerScore,
} from "@/lib/leaderboard";
import { requireUser } from "@/lib/session";
import { startOfDayInTz } from "@/lib/time";

export const dynamic = "force-dynamic";

async function tournamentOutcome(): Promise<TournamentOutcome> {
  const [settings, finalMatch, qf] = await Promise.all([
    prisma.tournamentSettings.findUnique({ where: { id: 1 } }),
    prisma.match.findFirst({ where: { stage: "FINAL" } }),
    prisma.match.findMany({ where: { stage: "QUARTER_FINALS" } }),
  ]);
  return {
    champion: finalMatch?.winnerTeam ?? null,
    goldenBootWinners: settings?.goldenBootWinners ?? [],
    quarterFinalists: qf
      .flatMap((m) => [m.homeTeam, m.awayTeam])
      .filter((t): t is string => t !== null),
  };
}

export default async function LeaderboardPage() {
  const me = await requireUser();
  const outcome = await tournamentOutcome();
  const startOfToday = startOfDayInTz(new Date(), ORGANISER_TZ);
  const users = await prisma.user.findMany({
    where: { displayName: { not: null } },
    include: {
      bonusPick: true,
      predictions: {
        where: { pointsAwarded: { not: null } },
        select: { pointsAwarded: true, match: { select: { kickoffUtc: true } } },
      },
    },
  });

  // Movement compares against the ranking using only matches that kicked off
  // before today (organiser timezone) — see spec. Bonus points are identical
  // on both sides, so they never distort movement.
  const build = (cutoff: Date | null): PlayerScore[] =>
    users.map((u) => {
      const preds = u.predictions.filter(
        (p) => cutoff === null || p.match.kickoffUtc < cutoff
      );
      const counts = countsFromPoints(preds.map((p) => p.pointsAwarded!));
      const bonus = u.bonusPick ? scoreBonusPicks(u.bonusPick, outcome) : 0;
      return {
        userId: u.id,
        displayName: u.displayName!,
        exactCount: counts.exactCount,
        outcomeCount: counts.outcomeCount,
        points: counts.points + bonus,
      };
    });

  const current = rankPlayers(build(null));
  const movement = computeMovement(current, rankPlayers(build(startOfToday)));

  return (
    <main>
      <h1 className="mb-4 text-xl font-bold">Leaderboard</h1>
      <table className="w-full rounded border bg-white text-sm">
        <thead>
          <tr className="border-b text-left">
            <th className="p-2">#</th>
            <th className="p-2">Player</th>
            <th className="p-2 text-right">Exact</th>
            <th className="p-2 text-right">Points</th>
          </tr>
        </thead>
        <tbody>
          {current.map((p) => {
            const move = movement.get(p.userId);
            const arrow =
              move == null || move === 0 ? "·" : move > 0 ? `▲${move}` : `▼${-move}`;
            const colour =
              move && move > 0 ? "text-green-600" : move && move < 0 ? "text-red-500" : "text-gray-400";
            return (
              <tr key={p.userId} className={`border-b ${p.userId === me.id ? "bg-green-50" : ""}`}>
                <td className="p-2">
                  {p.rank} <span className={colour}>{arrow}</span>
                </td>
                <td className="p-2">
                  <Link className="underline" href={`/player/${p.userId}`}>
                    {p.displayName}
                  </Link>
                </td>
                <td className="p-2 text-right">{p.exactCount}</td>
                <td className="p-2 text-right font-bold">{p.points}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </main>
  );
}
```

- [ ] **Step 2: Implement the player profile page** (spec: only kicked-off predictions are visible — no copying picks)

Create `src/app/player/[userId]/page.tsx`:

```tsx
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { LocalKickoff } from "@/components/LocalKickoff";

export const dynamic = "force-dynamic";

export default async function PlayerPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  await requireUser();
  const { userId } = await params;
  const player = await prisma.user.findUnique({ where: { id: userId } });
  if (!player?.displayName) notFound();

  // Server-side filter: only predictions whose match has kicked off.
  const preds = await prisma.prediction.findMany({
    where: { userId, match: { kickoffUtc: { lte: new Date() } } },
    include: { match: true },
    orderBy: { match: { kickoffUtc: "desc" } },
  });

  return (
    <main>
      <h1 className="mb-1 text-xl font-bold">{player.displayName}&apos;s predictions</h1>
      <p className="mb-3 text-xs text-gray-500">
        Only predictions for matches that have kicked off are shown.
      </p>
      <div className="flex flex-col divide-y rounded border bg-white text-sm">
        {preds.length === 0 ? <p className="p-3 text-gray-500">Nothing to show yet.</p> : null}
        {preds.map((p) => (
          <div key={p.id} className="flex items-center justify-between p-3">
            <div>
              <p className="font-medium">
                {p.match.homeTeam} vs {p.match.awayTeam}
              </p>
              <p className="text-xs text-gray-500">
                <LocalKickoff iso={p.match.kickoffUtc.toISOString()} />
              </p>
            </div>
            <div className="text-right">
              <p>
                predicted {p.homeScore}–{p.awayScore}
                {p.joker ? " 🃏" : ""}
              </p>
              <p className="text-xs text-gray-500">
                {p.match.homeScore90 !== null
                  ? `actual ${p.match.homeScore90}–${p.match.awayScore90}`
                  : "result pending"}
                {p.pointsAwarded !== null ? ` · +${p.pointsAwarded}` : ""}
              </p>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
```

- [ ] **Step 3: Verify build and tests**

```bash
npm run build && npm test
```

Expected: compiles; all tests pass.

- [ ] **Step 4: Commit**

```bash
git add src/app/leaderboard/ src/app/player/
git commit -m "feat: leaderboard with daily movement and kicked-off-only player profiles"
```

---

### Task 15: Bonus picks page

**Files:**
- Create: `src/app/bonus/page.tsx`

Deadline and eligibility maths were TDD'd in Tasks 2 and 7. The page enforces: one submission per player, locked at submission, closed at `BONUS_PICK_DEADLINE`, everyone's picks public after the deadline.

- [ ] **Step 1: Implement the page with its server action**

Create `src/app/bonus/page.tsx`:

```tsx
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { BONUS_PICK_DEADLINE, isDarkHorseEligible } from "@/lib/config";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

async function submitPicks(formData: FormData) {
  "use server";
  const session = await auth();
  if (!session?.user) redirect("/login");
  // Server-side re-checks: deadline, no existing pick, eligible dark horse.
  if (new Date() >= BONUS_PICK_DEADLINE) redirect("/bonus");
  const existing = await prisma.bonusPick.findUnique({ where: { userId: session.user.id } });
  if (existing) redirect("/bonus");
  const champion = (formData.get("champion") as string).trim();
  const topScorer = (formData.get("topScorer") as string).trim();
  const darkHorse = (formData.get("darkHorse") as string).trim();
  if (!champion || !topScorer || !darkHorse || !isDarkHorseEligible(darkHorse)) {
    redirect("/bonus");
  }
  await prisma.bonusPick.create({
    data: { userId: session.user.id, champion, topScorer, darkHorse },
  });
  redirect("/bonus");
}

export default async function BonusPage() {
  const user = await requireUser();
  const deadlinePassed = new Date() >= BONUS_PICK_DEADLINE;
  const myPick = await prisma.bonusPick.findUnique({ where: { userId: user.id } });

  if (deadlinePassed) {
    const all = await prisma.bonusPick.findMany({
      include: { user: true },
      orderBy: { submittedAt: "asc" },
    });
    return (
      <main>
        <h1 className="mb-4 text-xl font-bold">Everyone&apos;s bonus picks</h1>
        <table className="w-full rounded border bg-white text-sm">
          <thead>
            <tr className="border-b text-left">
              <th className="p-2">Player</th>
              <th className="p-2">Champion</th>
              <th className="p-2">Top scorer</th>
              <th className="p-2">Dark horse</th>
            </tr>
          </thead>
          <tbody>
            {all.map((b) => (
              <tr key={b.userId} className="border-b">
                <td className="p-2">{b.user.displayName}</td>
                <td className="p-2">{b.champion}</td>
                <td className="p-2">{b.topScorer}</td>
                <td className="p-2">{b.darkHorse}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </main>
    );
  }

  if (myPick) {
    return (
      <main>
        <h1 className="mb-4 text-xl font-bold">Your bonus picks 🔒</h1>
        <ul className="flex flex-col gap-2 rounded border bg-white p-4 text-sm">
          <li><strong>Champion (15 pts):</strong> {myPick.champion}</li>
          <li><strong>Top scorer (10 pts):</strong> {myPick.topScorer}</li>
          <li><strong>Dark horse (10 pts):</strong> {myPick.darkHorse}</li>
        </ul>
        <p className="mt-3 text-sm text-gray-600">
          Picks are locked. Everyone&apos;s picks are revealed after June 27.
        </p>
      </main>
    );
  }

  const matchTeams = await prisma.match.findMany({
    where: { homeTeam: { not: null } },
    select: { homeTeam: true, awayTeam: true },
  });
  const teams = [
    ...new Set(
      matchTeams.flatMap((m) => [m.homeTeam, m.awayTeam]).filter((t): t is string => !!t)
    ),
  ].sort();
  const darkHorses = teams.filter(isDarkHorseEligible);

  return (
    <main className="max-w-md">
      <h1 className="mb-1 text-xl font-bold">Bonus picks</h1>
      <p className="mb-4 text-sm text-gray-600">
        One shot — picks lock as soon as you submit, and close for everyone on June 27.
      </p>
      <form action={submitPicks} className="flex flex-col gap-3 text-sm">
        <label>
          Champion (15 pts)
          <select name="champion" required className="mt-1 w-full rounded border p-2">
            <option value="">Pick a team…</option>
            {teams.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Top scorer (10 pts)
          <input
            name="topScorer"
            required
            placeholder="e.g. Kylian Mbappé"
            className="mt-1 w-full rounded border p-2"
          />
        </label>
        <label>
          Dark horse (10 pts if they reach the quarter-finals)
          <select name="darkHorse" required className="mt-1 w-full rounded border p-2">
            <option value="">Pick a team…</option>
            {darkHorses.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </label>
        <button className="rounded bg-green-700 p-2 font-semibold text-white">
          Lock in my picks
        </button>
      </form>
    </main>
  );
}
```

- [ ] **Step 2: Verify in the browser**

With seeded fixtures: submit picks as your dev user → page flips to the locked view; reloading keeps it locked. (The deadline branch can be eyeballed by temporarily setting `BONUS_PICK_DEADLINE` to a past date and reverting — do not commit that change.)

- [ ] **Step 3: Commit**

```bash
git add src/app/bonus/
git commit -m "feat: bonus picks with submission lock, deadline, and public reveal"
```

---

### Task 16: Admin page (results override, Golden Boot, sync status, players)

**Files:**
- Create: `src/lib/rescore.ts`
- Create: `src/app/admin/actions.ts`
- Create: `src/app/admin/page.tsx`

- [ ] **Step 1: Rescore helper for admin overrides**

Create `src/lib/rescore.ts`:

```ts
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
```

- [ ] **Step 2: Admin server actions**

Create `src/app/admin/actions.ts`:

```ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { rescoreMatch } from "@/lib/rescore";
import { requireAdmin } from "@/lib/session";
import { runSync } from "@/lib/sync-prisma";

function intOrNull(v: FormDataEntryValue | null): number | null {
  if (v === null || v === "") return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

export async function saveResult(formData: FormData): Promise<void> {
  await requireAdmin();
  const matchId = formData.get("matchId") as string;
  const homeScore90 = intOrNull(formData.get("homeScore90"));
  const awayScore90 = intOrNull(formData.get("awayScore90"));
  if (homeScore90 === null || awayScore90 === null) return;
  const winnerField = (formData.get("winnerTeam") as string) || null;
  await prisma.match.update({
    where: { id: matchId },
    data: {
      homeScore90,
      awayScore90,
      homeScoreEt: intOrNull(formData.get("homeScoreEt")),
      awayScoreEt: intOrNull(formData.get("awayScoreEt")),
      homePens: intOrNull(formData.get("homePens")),
      awayPens: intOrNull(formData.get("awayPens")),
      winnerTeam: winnerField,
      status: "FINISHED",
      manualOverride: true,
    },
  });
  await rescoreMatch(matchId);
  revalidatePath("/admin");
}

export async function saveGoldenBoot(formData: FormData): Promise<void> {
  await requireAdmin();
  const winners = (formData.get("winners") as string)
    .split(",")
    .map((w) => w.trim())
    .filter(Boolean);
  await prisma.tournamentSettings.upsert({
    where: { id: 1 },
    create: { id: 1, goldenBootWinners: winners },
    update: { goldenBootWinners: winners },
  });
  revalidatePath("/admin");
}

export async function syncNow(): Promise<void> {
  await requireAdmin();
  await runSync();
  revalidatePath("/admin");
}
```

- [ ] **Step 3: Admin page**

Create `src/app/admin/page.tsx`:

```tsx
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { saveGoldenBoot, saveResult, syncNow } from "@/app/admin/actions";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  await requireAdmin();
  const [settings, players, matches] = await Promise.all([
    prisma.tournamentSettings.findUnique({ where: { id: 1 } }),
    prisma.user.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.match.findMany({
      where: { homeTeam: { not: null } },
      orderBy: { kickoffUtc: "desc" },
    }),
  ]);

  return (
    <main className="flex flex-col gap-8">
      <section>
        <h1 className="text-xl font-bold">Admin</h1>
        <p className="text-sm text-gray-600">
          Last successful sync:{" "}
          {settings?.lastSyncAt ? settings.lastSyncAt.toISOString() : "never"}
        </p>
        <form action={syncNow}>
          <button className="mt-2 rounded bg-green-700 px-4 py-1.5 text-sm font-semibold text-white">
            Sync now
          </button>
        </form>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-bold">Golden Boot winner(s)</h2>
        <p className="mb-1 text-xs text-gray-500">
          Comma-separated if tied. Enter once, at tournament end.
        </p>
        <form action={saveGoldenBoot} className="flex gap-2">
          <input
            name="winners"
            defaultValue={(settings?.goldenBootWinners ?? []).join(", ")}
            placeholder="e.g. Kylian Mbappé, Harry Kane"
            className="flex-1 rounded border p-2 text-sm"
          />
          <button className="rounded bg-green-700 px-4 text-sm font-semibold text-white">
            Save
          </button>
        </form>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-bold">Players ({players.length})</h2>
        <ul className="rounded border bg-white p-3 text-sm">
          {players.map((p) => (
            <li key={p.id}>
              {p.displayName ?? "(no name yet)"} — {p.email}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-bold">Results (manual override)</h2>
        <p className="mb-2 text-xs text-gray-500">
          Saving marks the match FINISHED with manualOverride — the API sync will never
          overwrite it. 90-minute scores drive prediction points; the winner field drives
          champion/dark-horse bonuses in knockouts.
        </p>
        <div className="flex flex-col gap-2">
          {matches.map((m) => (
            <form
              key={m.id}
              action={saveResult}
              className="flex flex-wrap items-center gap-2 rounded border bg-white p-2 text-sm"
            >
              <input type="hidden" name="matchId" value={m.id} />
              <span className="w-56">
                {m.homeTeam} vs {m.awayTeam}{" "}
                <em className="text-xs text-gray-400">
                  {m.status}
                  {m.manualOverride ? " · manual" : ""}
                </em>
              </span>
              <input name="homeScore90" defaultValue={m.homeScore90 ?? ""} placeholder="H90" className="w-14 rounded border p-1" />
              <input name="awayScore90" defaultValue={m.awayScore90 ?? ""} placeholder="A90" className="w-14 rounded border p-1" />
              <input name="homeScoreEt" defaultValue={m.homeScoreEt ?? ""} placeholder="H aet" className="w-14 rounded border p-1" />
              <input name="awayScoreEt" defaultValue={m.awayScoreEt ?? ""} placeholder="A aet" className="w-14 rounded border p-1" />
              <input name="homePens" defaultValue={m.homePens ?? ""} placeholder="H pen" className="w-14 rounded border p-1" />
              <input name="awayPens" defaultValue={m.awayPens ?? ""} placeholder="A pen" className="w-14 rounded border p-1" />
              <select name="winnerTeam" defaultValue={m.winnerTeam ?? ""} className="rounded border p-1">
                <option value="">No winner / draw</option>
                {m.homeTeam ? <option value={m.homeTeam}>{m.homeTeam}</option> : null}
                {m.awayTeam ? <option value={m.awayTeam}>{m.awayTeam}</option> : null}
              </select>
              <button className="rounded bg-green-700 px-3 py-1 font-semibold text-white">
                Save
              </button>
            </form>
          ))}
        </div>
      </section>
    </main>
  );
}
```

- [ ] **Step 4: Verify the override flow end-to-end**

In the dev browser as the admin user: enter a result for a kicked-off match → leaderboard updates; press "Sync now" → the overridden match keeps the manual score (manualOverride protection from Task 9).

- [ ] **Step 5: Run everything**

```bash
npm run build && npm test
```

Expected: compiles; all tests pass.

- [ ] **Step 6: Commit**

```bash
git add src/lib/rescore.ts src/app/admin/
git commit -m "feat: admin page with result override, Golden Boot entry, sync status"
```

---

### Task 17: Deploy and launch

**Files:**
- Modify: `package.json` (build script)
- Create: `README.md` (replace scaffold README)

Almost everything here is user-account work; the executor prepares code/config and gives the user exact instructions.

- [ ] **Step 1: Production build script for Vercel**

```bash
npm pkg set scripts.build="prisma generate && prisma migrate deploy && next build"
```

This makes every Vercel deploy generate the client and apply pending migrations.

- [ ] **Step 2: Replace `README.md`**

Replace the scaffold `README.md` with:

```markdown
# Office World Cup 2026 Prediction League

A prediction league for colleagues: predict scorelines, play jokers, pick your
champion — top of the leaderboard after the final wins.

## Rules

- Predict the exact score of any match before kickoff. Correct result = 1 pt,
  exact score = 3 pts. Scores count after 90 minutes + stoppage (never extra
  time or penalties — knockout draws are valid predictions).
- You have **3 jokers**: double points on a match. Move them freely until
  kickoff; once the match starts they're spent.
- **Bonus picks** (once, before June 27): champion (15 pts), Golden Boot
  (10 pts, ties count), dark horse — a non-favourite reaching the
  quarter-finals (10 pts).
- Tiebreakers: most exact scores, then most correct results.
- Results sync automatically (possibly delayed a few minutes — free data tier).

## Stack

Next.js 15 + Prisma/Postgres + Auth.js (Resend magic links), synced from
football-data.org. See `docs/superpowers/specs/` for the design.

## Development

1. `npm install`
2. Copy `.env.example` to `.env` and fill it in (see comments).
3. `npx prisma migrate dev`
4. `npm run dev`, then seed fixtures:
   `curl -H "Authorization: Bearer $SYNC_SECRET" http://localhost:3000/api/sync`
5. `npm test` runs the Vitest suite.

## Production

Vercel + Neon Postgres + Resend + cron-job.org hitting `/api/sync` every
10 minutes with the `Authorization: Bearer $SYNC_SECRET` header.
```

- [ ] **Step 3: Commit**

```bash
git add package.json README.md
git commit -m "chore: production build script and README"
```

- [ ] **Step 4: Provision production services (user actions — give these as a checklist)**

1. **Neon** (https://neon.tech): create free project → copy the pooled connection string.
2. **Resend** (https://resend.com): create API key; add the sending domain and set the SPF/DKIM DNS records it shows (verification was started in Task 10 — confirm it's green); pick the production `EMAIL_FROM`.
3. **football-data.org**: free API key (done in Task 9 if the optional step ran).
4. **Vercel** (https://vercel.com): import the repo (push it to GitHub first if not already). Set env vars for Production: `DATABASE_URL` (Neon), `AUTH_SECRET` (fresh `openssl rand -base64 32`), `AUTH_RESEND_KEY`, `EMAIL_FROM`, `ADMIN_EMAILS`, `ALLOWED_EMAIL_DOMAINS` (set to the company domain, or leave empty), `FOOTBALL_DATA_TOKEN`, `SYNC_SECRET` (fresh random string). Deploy.

- [ ] **Step 5: Seed and smoke-test production**

```bash
curl -H "Authorization: Bearer <SYNC_SECRET>" https://<app>.vercel.app/api/sync
```

Expected: `{"upserted":104,...}`.

Then on the live site, in order: sign in with your work email (magic link must arrive in the work inbox — not spam; if it's in spam, fix DNS before launch) → set display name → submit bonus picks → predict an upcoming match → check /leaderboard and /admin.

- [ ] **Step 6: Schedule the cron**

On https://cron-job.org (free): new job → URL `https://<app>.vercel.app/api/sync` → every 10 minutes → add request header `Authorization: Bearer <SYNC_SECRET>` → enable. Verify the admin page's "Last successful sync" updates within 10 minutes.

- [ ] **Step 7: Launch email to colleagues (user sends)**

Draft for the user (replace `<APP_URL>`):

> **Subject: ⚽ Office World Cup predictions — join in 2 minutes**
>
> The World Cup is on! We're running an office prediction league: predict
> scores, play your jokers, pick your champion. 30 seconds per matchday,
> bragging rights for six weeks.
>
> 👉 Join here: `<APP_URL>`
>
> Sign in with your work email, pick a name, make your bonus picks (they close
> June 27), and predict tonight's matches. Late joiners welcome — 90+ matches
> to go!

- [ ] **Step 8: Final commit and tag**

```bash
git add -A
git commit -m "chore: launch prep" --allow-empty
git tag launch
```

---

## Self-review (completed)

**Spec coverage:** every spec requirement maps to a task — scoring rules (T4), 90-minute basis + winner fields (T3/T8), jokers incl. requires-saved-prediction (T5/T11, enforced by the joker living on the prediction row), bonus picks with submission lock + deadline + reveal + Golden Boot ties + dark-horse config (T2/T7/T15), leaderboard tiebreakers + London-timezone movement + kicked-off-only profiles (T6/T14), all five pages (T12–T16), onboarding flow (T10), magic links + 30-day sessions + domain allowlist + early SPF/DKIM smoke test (T10), sync with manual-override protection + last-sync timestamp + delayed-score tolerance (T9), admin override + Golden Boot entry + players list (T16), server-time transactional lock (T11), build order (header note), deploy + cron + launch (T17). The spec's "bonus-pick visibility before/after deadline in Europe/London" test is covered by the deadline-constant test in T2 plus the trivial page branch in T15 — noted as an accepted simplification. The `users.isAdmin` deviation is documented in the header.

**Placeholder scan:** no TBDs; every code step contains complete code; `<APP_URL>`/`<SYNC_SECRET>` appear only in user-facing instructions where real values exist at execution time.

**Type consistency:** `scorePrediction(p, r)` consumes `{homeScore, awayScore, joker}` + `{homeScore90, awayScore90}` everywhere (T4, T9, T16); `MatchUpsert` is defined once in football-data.ts and reused by sync.ts/sync-prisma.ts; `PlayerScore`/`RankedPlayer` field names match between leaderboard.ts and the page; `TournamentOutcome` matches between bonus.ts and the leaderboard page; route body fields match MatchCard's fetch payload.
