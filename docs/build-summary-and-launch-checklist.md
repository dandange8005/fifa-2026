# Build Summary & Launch Checklist

**Project:** Office World Cup 2026 Prediction League
**Status:** Code complete, merged to `main` (`6cbebe0`), ready to deploy
**Date:** 12 June 2026

---

## What was built

A complete, production-ready prediction league web app for 15–50 colleagues:

- **Magic-link sign-in** (Auth.js + Resend, 30-day sessions, optional company-domain allowlist)
- **Score predictions** with server-side kickoff locking (1 pt correct result, 3 pts exact score, based on the 90-minute result)
- **3 joker chips** per player — double points, movable until kickoff, spent at kickoff
- **Bonus picks** — champion (15 pts), Golden Boot (10 pts, ties count), dark horse reaching the quarter-finals (10 pts); lock at submission, close June 27, public reveal after
- **Leaderboard** with tiebreakers (exact scores → correct results), daily movement arrows (Europe/London days), and player profiles that only reveal predictions after kickoff (no copying)
- **Auto-syncing results** from football-data.org every 10 minutes (cron), with manual-override protection
- **Admin page** — result overrides (sync-proof), Golden Boot entry, sync status, player list

**Stack:** Next.js 16 (App Router) · Prisma 7 + Postgres · Auth.js v5 + Resend · Tailwind 4 · Vitest (38 tests) · Vercel + Neon + cron-job.org (all free tiers)

## How it was built

Spec (reviewed by Codex) → 17-task implementation plan → **subagent-driven execution**: ~52 agent dispatches (19 implementers/fixers, 32 spec-compliance + code-quality reviewers, 1 final whole-branch reviewer). Every task was verified with type-checks, tests, lint, builds, and live checks against real tournament data — including a real prediction round-trip, an admin override that scored points and was reverted, and a live sync that pulled actual results (Mexico 2–0 South Africa on opening night).

Key documents:

- Design spec: `docs/superpowers/specs/2026-06-10-world-cup-prediction-league-design.md`
- Implementation plan: `docs/superpowers/plans/2026-06-10-world-cup-prediction-league.md`

## Time & cost

| Phase | When | Active time |
|---|---|---|
| Brainstorm → spec → Codex review | Wed 10 Jun, 21:34–23:03 | ~1.5 h |
| Implementation plan | Thu 11 Jun (committed 06:44) | ~1 h |
| Build: Tasks 1–9 (libs, sync, seed) | Thu 11 Jun, 22:56–23:29 | ~35 min |
| Build: Tasks 10–15 (auth, all pages) | Fri 12 Jun, 08:13–08:41 | ~30 min |
| Build: Task 16, polish, final review, merge | Fri 12 Jun, ~21:45–22:43 | ~1 h |

**Total: ~4–5 hours of active work across three days** (calendar gaps were session-limit pauses).

**Token spend:** subagents reported ~1.93M tokens combined; with orchestration context and two cut-off agents that reported 0, the realistic total is **~2.5M tokens**. (`/usage` in Claude Code gives the authoritative figure.)

---

## Launch checklist

### Now — prerequisites (~30 min + DNS wait)

- [ ] **1. Verify a domain in Resend** *(start first — DNS propagation is the slow step)*
  resend.com/domains → add a domain you own → add the SPF/DKIM records at your DNS provider → wait for green.
  ⚠️ Without this, sign-in emails only deliver to the Resend account owner's address.
- [ ] **2. Create a Neon project** (neon.tech, free) → copy the **pooled** connection string.
- [ ] **3. Push the repo to GitHub** (private is fine):
  `git remote add origin <url> && git push -u origin main`
- [ ] **4. Import the repo in Vercel** and set these Production env vars, then deploy:

| Variable | Value |
|---|---|
| `DATABASE_URL` | Neon pooled connection string |
| `AUTH_SECRET` | fresh: `openssl rand -base64 32` |
| `AUTH_RESEND_KEY` | your Resend API key |
| `EMAIL_FROM` | `World Cup League <worldcup@your-verified-domain>` |
| `ADMIN_EMAILS` | your email(s), comma-separated |
| `ALLOWED_EMAIL_DOMAINS` | company domain, or empty for open signup |
| `FOOTBALL_DATA_TOKEN` | your football-data.org token |
| `SYNC_SECRET` | fresh random string |

  (The build script runs `prisma generate && prisma migrate deploy && next build`, so migrations apply automatically.)

- [ ] **5. Seed fixtures:**
  `curl -H "Authorization: Bearer <SYNC_SECRET>" https://<app>.vercel.app/api/sync`
  → expect `{"upserted":104,...}`
- [ ] **6. Schedule the cron:** cron-job.org → GET that URL every 10 minutes with header `Authorization: Bearer <SYNC_SECRET>` → confirm "Last successful sync" updates on `/admin`.
- [ ] **7. Smoke test yourself:** sign in on the live site with your work email, click the magic link (inbox, not spam), set your display name, make bonus picks, predict a match, confirm `/admin` loads for you.
- [ ] **8. Send the launch email** — draft in the implementation plan (Task 17, Step 7). Bonus picks close **June 27**, so sooner is better.

### During the tournament (light duty)

- [ ] Glance at `/admin` occasionally — if the API gets a result wrong or stalls, enter it manually (overrides are sync-proof).
- [ ] **July 19, after the final:** enter the Golden Boot winner(s) on `/admin` — the only mandatory admin task all tournament.

### Known quirks (accepted, documented)

- Bonus picks close at midnight London on June 27 — ~3 hours before the final group-stage kickoffs (2am London on June 28). Adjust `BONUS_PICK_DEADLINE` in `src/lib/config.ts` if you'd rather align it.
- A near-simultaneous double-click could theoretically spend a 4th joker (worst case: one extra doubled match). Accepted at office stakes; documented in `src/app/api/predictions/route.ts`.
- First deploy: watch the Neon pooled URL + Prisma driver-adapter combination on the seed call — known-fine pattern, but worth the one smoke test.
- `BOOKIES_TOP_10` (dark-horse exclusions) in `src/lib/config.ts` was set from odds on 10 June 2026 — names verified against API team names.
