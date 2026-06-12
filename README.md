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

Next.js 16 + Prisma 7/Postgres + Auth.js (Resend magic links), results synced
from football-data.org. Design spec and implementation plan live in
`docs/superpowers/`.

## Development

1. `npm install` (postinstall generates the Prisma client)
2. Copy `.env.example` to `.env` and fill it in (see comments).
3. `npx prisma migrate dev`
4. `npm run dev`, then seed fixtures:
   `curl -H "Authorization: Bearer $SYNC_SECRET" http://localhost:3000/api/sync`
5. `npm test` runs the Vitest suite; `npm run lint` must stay clean.

## Production

Vercel + Neon Postgres + Resend (verified domain) + cron-job.org hitting
`/api/sync` every 10 minutes with the `Authorization: Bearer $SYNC_SECRET`
header. The build script applies migrations on every deploy.
