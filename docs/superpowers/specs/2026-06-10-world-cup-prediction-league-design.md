# World Cup 2026 Office Prediction League — Design

**Date:** 2026-06-10
**Status:** Approved (brainstorm complete)
**Author:** Nan Zhang, with Claude

## Purpose

A web-based prediction league so 15–50 colleagues can enjoy the 2026 FIFA World
Cup together. Success = broad participation (including casual fans), a lively
leaderboard for the full six weeks, and minimal admin effort for the organiser.

The tournament runs **June 11 – July 19, 2026** (104 matches, 48 teams).
Launch target: **MVP within 2–4 days**, joining mid-group-stage.

## Game design

### Core game: match predictions

- Players predict the exact scoreline of any upcoming match.
- Predictions can be created/edited freely until that match's kickoff, then lock.
- Scoring is based on the result after 90 minutes + stoppage time (extra time
  and penalties never count; knockout draws are valid predictions).
- For knockout matches, the app stores both the 90-minute score used for
  prediction scoring and the actual advancing/winning team used for bonus picks.

| Outcome | Points |
|---|---|
| Correct result (home win / draw / away win) | 1 |
| Exact scoreline | 3 |
| Joker played on the match | ×2 (so 2 or 6) |

### Jokers

- 3 per player for the whole tournament, max one per match.
- Place or move freely until kickoff; spent at kickoff regardless of outcome
  (a joker on a wrong prediction is still consumed).
- A joker can only be placed on a saved score prediction, so "missing
  prediction" and "joker played" cannot coexist.

### Bonus picks

One-time picks per player. Locked at the moment of submission; submissions
close at the end of the group stage (June 27, 2026).

| Pick | Points | Notes |
|---|---|---|
| Champion | 15 | |
| Top scorer (Golden Boot) | 10 | If the Golden Boot is tied, every player who picked any of the tied players scores |
| Dark horse | 10 | A team from outside the bookies' top-10 favourites that reaches the quarter-finals. The eligible-team list is a hardcoded config in the codebase (no admin UI needed) |

Bonus picks are scored when the tournament ends: champion and dark-horse
outcomes derive automatically from match results already in the database;
the Golden Boot winner(s) are entered by the admin on the admin page (a
comma-separated list/multiselect, once per tournament).

Bonus-pick visibility is controlled by a single `BONUS_PICK_DEADLINE`
constant set to the end of the group stage in the organiser timezone:
June 27, 2026, `Europe/London`. Everyone's picks become public after that
deadline.

### Leaderboard

- Rank by: total points → most exact scores → most correct outcomes → shared rank.
- Shows movement since the previous day, computed by comparing current rank
  against rank using only matches finished before today (no snapshot table).
- "Previous day" is evaluated in the organiser timezone (`Europe/London`) so
  leaderboard movement is consistent for everyone.
- Player profiles show their predictions, but only for matches that have
  already kicked off (no copying picks).

### Other rules

- Missed predictions score 0; no penalty.
- Late joiners start on 0 points; no retroactive predictions.
- Postponed/abandoned matches resolved by admin decision.
- Shared rules and tournament constants live in a small config module:
  organiser timezone, bonus deadline, joker allowance, admin emails,
  allowed email domains, and dark-horse eligible teams. The dark-horse list
  includes a source/date note for the bookies' top-10 baseline.

## Player experience

Mobile-first; people will predict on their phones.

**Pages:**

1. **Home / Today's matches** — today's + tomorrow's fixtures with flags and
   local-timezone kickoff times; inline score steppers (default 1–1); joker
   toggle on each unlocked match.
2. **All fixtures** — full schedule grouped by stage; past predictions with
   points earned per match.
3. **Leaderboard** — as above.
4. **Bonus picks** — submission form; everyone's picks become public after the
   June 27 deadline.
5. **Admin** (admin only) — enter/correct results, trigger manual sync, view
   last-sync status, list players, enter the Golden Boot winner(s) at tournament
   end.

**Onboarding:** open shared link → enter work email → click magic link →
choose display name → make bonus picks (skippable, can return) → Today's
matches. Target under 2 minutes.

## Architecture

Approach chosen: **Next.js all-in-one** (familiar stack, one codebase, $0).

```
[Browser] ── Next.js app on Vercel (hobby tier)
              ├─ pages: home, fixtures, leaderboard, bonus picks, admin
              ├─ API routes: auth, predictions, sync, admin
              └─ Neon Postgres (free tier) via Prisma

[cron-job.org] ─every 10 min─> /api/sync (secret token)
                  └─> football-data.org v4 (WC fixtures + results)
[Resend free tier] <─ magic-link emails (Auth.js email provider)
```

### Data model

- `users` — id, email (unique), displayName, isAdmin, createdAt
- `matches` — id, externalId, stage, group, kickoffUtc, homeTeam, awayTeam,
  homeScore90, awayScore90, homeScoreEt, awayScoreEt, homePens, awayPens,
  winnerTeam, status (scheduled/in_play/finished/postponed), manualOverride
  (bool)
- `predictions` — id, userId, matchId (unique pair), homeScore, awayScore,
  joker (bool), pointsAwarded (nullable), updatedAt
- `bonus_picks` — userId, champion, topScorer, darkHorse, submittedAt
- Static constants (bonus deadline/timezone, dark-horse eligibility list,
  joker allowance) live in the code config module; runtime-mutable state
  (Golden Boot winner(s), last successful sync timestamp) lives in a small
  `tournament_settings` DB table

Points are written to `predictions.pointsAwarded` when a match finishes;
leaderboard is an aggregate query. Admin corrections re-run scoring for that
match. Prediction scoring reads only the 90-minute score fields; champion and
dark-horse scoring read the actual winner/advancement fields.

### Auth

- Auth.js (NextAuth) email provider via Resend; 30-day session cookies, so
  Resend's 100-emails/day free limit is ample for ≤50 players.
- Admin = email listed in `ADMIN_EMAILS` env var.
- Optional signup restriction via `ALLOWED_EMAIL_DOMAINS` env var.
- Launch risk: verify the sending domain and SPF/DKIM early, then smoke-test
  magic-link delivery before UI polish.

### Results sync

- `/api/sync`, secured by `SYNC_SECRET` token, pinged every 10 minutes by
  cron-job.org.
- Pulls 2026 World Cup fixtures/results from football-data.org (free tier);
  upserts `matches`; on transition to `finished`, scores all predictions for
  that match.
- The same endpoint seeds the initial 104 fixtures on first run.
- **Risk:** football-data.org's free tier includes World Cup coverage but may
  delay scores/schedules rather than provide live updates. The leaderboard can
  tolerate delayed syncs; if live freshness matters, use the paid live-score
  tier, API-Football, or manual admin entry for key matches.

### Error handling

- Prediction/joker writes rejected server-side once database/server time is
  `>= kickoffUtc`, ideally inside the same transaction as the write.
- API outage: results stay pending; admin page shows last successful sync;
  manual entry as escape hatch.
- `manualOverride = true` protects admin-entered results from being
  overwritten by subsequent syncs.
- One account per email (unique constraint).

## Testing

- **Scoring engine as pure functions** with Vitest unit tests: outcome/exact
  scoring, joker doubling, bonus-pick scoring (incl. Golden Boot ties),
  leaderboard tiebreakers. This is the highest-stakes logic.
- Lock-time logic tests (especially the `now === kickoffUtc` boundary).
- Bonus-pick visibility tests before/after the June 27, 2026 deadline in
  `Europe/London`.
- One integration test: sync upsert → match finishes → predictions scored.
- Manual smoke test for magic-link auth flow.

## Build order (2–4 days)

1. **Day 1–2 — core loop:** project setup, tournament config, auth and
   magic-link smoke test, fixture seed/sync, predictions UI, scoring engine,
   leaderboard.
2. **Day 3:** jokers, bonus picks, admin page.
3. **Day 4:** polish (flags, mobile layout, movement arrows), deploy checks,
   launch email to colleagues.

## Out of scope (possible later)

- Fun awards & badges (Crystal Ball, streaks, Wooden Spoon watch)
- Sweepstake overlay
- Slack/Teams reminders
- Head-to-head mini-leagues
