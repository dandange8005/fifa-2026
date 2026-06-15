# Deployment & Launch Status — Office World Cup 2026

**Date:** 14 June 2026
**Status:** ✅ Deployed to production · sign-in send verified · cron + launch email remaining

This doc records the live deployment session. It complements the original
[`build-summary-and-launch-checklist.md`](./build-summary-and-launch-checklist.md)
(which describes *what was built*); this one describes *what was actually deployed and how*.

---

## Production at a glance

| Thing | Value |
|---|---|
| **Live URL (stable alias)** | https://fifa-2026-orcin.vercel.app |
| Vercel deployment URL | `fifa-2026-mxbzzszgn-nan-zhangs-projects.vercel.app` |
| Vercel project | `fifa-2026` (team "Nan Zhang's projects", Hobby plan) |
| GitHub repo | https://github.com/dandange8005/fifa-2026 (**private**) |
| Production branch | `main` — pushes auto-deploy |
| Database | **Neon**, AWS US East 1 (N. Virginia), Postgres 18, free plan |
| DB connection mode | **Direct** (non-pooled) string used for `DATABASE_URL` |
| Email | **Resend**, verified domain `contant.nanzhang.me` |
| Sender | `World Cup League <worldcup@contant.nanzhang.me>` |
| Results source | football-data.org |
| Live deployment commit | `30d9a25` |

> **Region note:** Neon was kept in US East to co-locate with Vercel's default
> serverless function region (US East / `iad1`) — minimises query latency. If
> Vercel functions are ever moved to an EU region, move Neon to match.

> **Domain note:** the verified Resend domain is literally `contant.nanzhang.me`
> (the "contant" typo is baked into the registered domain; intended was "contact").
> `EMAIL_FROM` must match it exactly or sends fail silently.

---

## What was done this session (14 Jun 2026)

1. **Resend domain** `contant.nanzhang.me` verified (DNS at Namecheap). *(done by user)*
2. **GitHub** — created private repo `dandange8005/fifa-2026` and pushed `main`.
   Verified `.env` is gitignored (only `.env.example` is tracked) before pushing.
3. **Neon** — created the project; used the **direct** (non-`-pooler`) connection
   string for `DATABASE_URL`. Rationale: `prisma migrate deploy` (run by the build)
   uses session-level advisory locks that the pooled PgBouncer endpoint breaks;
   direct also avoids double-pooling and is fine at 15–50 users. No code change.
4. **Vercel** — imported the repo, auto-detected Next.js, set 8 Production env vars,
   deployed. The `ALLOWED_EMAIL_DOMAINS` row was **removed** (open signup; the app
   treats unset and empty identically, so an empty value wasn't accepted by Vercel).
5. **Build fix (`30d9a25`)** — first build failed:
   `Module '"@prisma/client"' has no exported member 'PrismaClient'` in
   `src/lib/auth.ts`. Cause: the client is generated to `src/generated/prisma`
   (Prisma 7 custom output), so the default `@prisma/client` package exports no
   `PrismaClient`; a fresh install (Vercel) has no masking artifact. Fix: drop the
   import and cast to `PrismaAdapter`'s own param type
   (`prisma as unknown as Parameters<typeof PrismaAdapter>[0]`). 38/38 tests pass.
   Re-deploy succeeded; `prisma migrate deploy` applied the schema to Neon.
6. **Seed (step 5)** — `GET /api/sync` with the sync bearer token returned
   `{"upserted":104,"rescored":0}` (HTTP 200). 104 fixtures loaded.
7. **Sign-in live test (step 7, partial)** — triggered the magic-link flow against
   the live Auth.js endpoints (`POST /api/auth/signin/resend`), which returned
   `302 → /api/auth/verify-request` (Auth.js success path). Confirms Resend
   accepted the send via the verified domain. Magic link sent to
   `zhangn@cardiff.ac.uk`; **inbox delivery + link click + onboarding still to be
   confirmed by the user.**

---

## Environment variables (Vercel → Production)

Values live in **Vercel env vars (source of truth)** and local `.env` (dev only).
Raw secret values are intentionally **not** stored in this doc.

| Variable | Notes |
|---|---|
| `DATABASE_URL` | Neon **direct** connection string |
| `AUTH_SECRET` | fresh production secret, generated 14 Jun 2026 |
| `AUTH_RESEND_KEY` | Resend API key |
| `EMAIL_FROM` | `World Cup League <worldcup@contant.nanzhang.me>` |
| `ADMIN_EMAILS` | `nelsonzhang80@gmail.com` |
| `ALLOWED_EMAIL_DOMAINS` | **not set** → open signup |
| `FOOTBALL_DATA_TOKEN` | football-data.org API token |
| `SYNC_SECRET` | fresh production secret, generated 14 Jun 2026; also used as the cron Bearer token |

---

## Launch checklist status

- [x] **1.** Resend domain verified
- [x] **2.** Repo pushed to GitHub
- [x] **3.** Neon project created
- [x] **4.** Vercel import + env vars + deploy (build fix applied)
- [x] **5.** Fixtures seeded (`{"upserted":104}`)
- [ ] **6.** Cron scheduled (cron-job.org) — *in progress*
- [~] **7.** Smoke test — magic-link **send** verified; awaiting inbox click + onboarding; admin flow not yet tested
- [ ] **8.** Launch email sent

---

## Remaining steps

### Step 6 — Cron (cron-job.org)
Create a job: `GET https://fifa-2026-orcin.vercel.app/api/sync`, **every 10 minutes**,
with header `Authorization: Bearer <SYNC_SECRET>` (copy the value from Vercel env
vars). After the first run, `/admin` "Last successful sync" should update. Within
football-data.org's free rate limit.

### Step 7 — Finish smoke test
- Click the magic link in the `zhangn@cardiff.ac.uk` inbox (check spam — first send
  from a new domain may land there), set a display name, make bonus picks, predict a match.
- Test **admin**: `/admin` is gated to `ADMIN_EMAILS` (`nelsonzhang80@gmail.com`).
  Sign in with that Gmail to verify `/admin`, **or** add `zhangn@cardiff.ac.uk` to
  `ADMIN_EMAILS` in Vercel.

### Step 8 — Launch email
Announce to colleagues with the sign-in URL `https://fifa-2026-orcin.vercel.app`.
**Bonus picks close 27 June** — send soon.

### During / after the tournament
- Glance at `/admin` occasionally; enter results manually if the API is wrong/stalls (overrides are sync-proof).
- **After the final (≈19 July):** enter the Golden Boot winner(s) on `/admin`.

---

## Known quirks (accepted)

- **Bonus deadline** is midnight London 27 Jun — ~3h before the final group-stage
  kickoffs. Adjust `BONUS_PICK_DEADLINE` in `src/lib/config.ts` to change.
- **Joker double-spend race:** a near-simultaneous double-click could spend a 4th
  joker (worst case one extra doubled match). Accepted at office stakes.
- **Direct DB connection:** if "too many connections" ever appears under match-time
  load (unlikely at this scale), switch `DATABASE_URL` to the Neon **pooled**
  (`-pooler`) endpoint — a ~2-minute change.
- **Domain typo** `contant` is permanent in the verified domain / sender address.
