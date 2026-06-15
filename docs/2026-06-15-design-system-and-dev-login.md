# Design System Adoption & Dev Login — Session Summary

**Date:** 15 June 2026
**Branch:** `feat/fifa-2026-design-system` (off `main`)
**PR:** [#1 — "FIFA 2026 design system + dev login"](https://github.com/dandange8005/fifa-2026/pull/1) — **open**, not yet merged
**Status:** ✅ Code complete, tested, pushed · awaiting review/merge decision · one follow-up (branded sign-in email) still proposed-but-not-built

This session started from two complaints after the [14 Jun production deploy](./deployment-and-launch-status.md):
1. Both test sign-in emails landed in **junk/spam**.
2. The UI looked "boring and plain".

---

## 1. UI redesign

### Direction-finding
- Ran a local preview first (per request) before changing anything.
- Because the interesting pages (Today/Fixtures/Leaderboard/Bonus) sit behind magic-link
  auth, redesign started with the **login page** only, using a "Playful & fun" direction
  (rounded cards, soft gradients, colourful badges).
- User then shared the **official FIFA World Cup 2026 poster** (navy/red/gold/cream, USA
  · Canada · Mexico, bold condensed type, trophy) and asked to adopt that vibe instead —
  discarding the playful direction entirely.

### `DESIGN.md` (new, project root)
Extracted a full 9-section design spec from the poster screenshot (Visual Theme,
Color Palette, Typography, Components, Layout, Elevation, Do's/Don'ts, Responsive
Behaviour, Agent Prompt Guide). Core tokens:

| Token | Value | Use |
|---|---|---|
| `navy` / `navy-700` / `navy-900` | `#16244C` / `#21356C` / `#101B3A` | primary surfaces, headers, CTAs |
| `red` / `red-700` | `#E11530` / `#C0102A` | locked/alert accents |
| `gold` / `gold-light` | `#C69A3A` / `#E6CD86` | scores, points, highlights |
| `cream` / `paper` | `#F4EEDE` / `#FFFDF8` | page background / card surfaces |
| `ink` / `ink-muted` / `ink-faint` | `#16244C` / `#43507A` / `#8089A0` | text hierarchy |
| `hairline` | `#E7DFC9` | dividers/borders |
| `success` / `warning` (+ `-soft`) | `#1E8E5A` / `#B57E12` | status accents |

Fonts: **Barlow Condensed** (display/headings/buttons, uppercase) + **Barlow** (body),
loaded via Google Fonts in `layout.tsx`. Four shadow levels (`ambient`/`standard`/
`elevated`/`deep`), tabular numerals for scores, "never pure white / never mix red+gold
adjacency / always uppercase H1–H3 + buttons" rules.

`AGENTS.md` was updated with a **Design** section pointing every future change at
`DESIGN.md` and the `@theme` tokens in `globals.css`.

### Site-wide application
All 18 changed files (1089 insertions / 248 deletions) — every page now follows the
poster theme:

- **`globals.css`** — full `@theme` token set, fonts, shadow tokens, `pop-in` /
  `ball-bounce` motion (reduced-motion safe), `.bg-dots` halftone texture.
- **`layout.tsx`** + new **`AppChrome.tsx`** — Google Fonts links, cream/ink body,
  sticky nav with "OFFICE·CUP" logo + pill links; nav is hidden on `/login*` for a
  full-bleed auth screen.
- **`login/page.tsx`** + **`login/check-email/page.tsx`** — poster lockup ("OFFICE /
  WORLD CUP / 2026"), navy header band with 🇺🇸🇨🇦🇲🇽, dot-texture cream background,
  amber spam-folder callout.
- **`page.tsx`** (Today), **`fixtures/page.tsx`**, **`leaderboard/page.tsx`**,
  **`bonus/page.tsx`**, **`onboarding/page.tsx`**, **`player/[userId]/page.tsx`**,
  **`admin/page.tsx`** — restyled to navy/cream/gold/paper with hairline dividers,
  condensed-uppercase headings, gold point badges.
- **`MatchCard.tsx`** — accent bar colour now reflects state: gold once scored, red
  once locked, navy otherwise; navy steppers, red joker control, navy Save button.
- New **`SubmitButton.tsx`** — `useFormStatus()`-aware submit button with a ball icon
  that bounces while pending.

### Cursor fix
Tailwind v4 Preflight leaves native `<button>`s on the default arrow cursor. Added a
`@layer base` rule in `globals.css` restoring `cursor: pointer` on non-disabled
buttons, `role="button"`, checkboxes/radios, selects, and checkbox labels. Verified via
browser `evaluate_script` (`getComputedStyle(...).cursor === "pointer"`).

---

## 2. Localhost-only dev login

New **`src/app/dev-login/page.tsx`** (404s when `NODE_ENV==="production"`):

- `devSignIn` server action — `upsert`s a `User` by email (sets `emailVerified` on
  create), creates a `Session` row, sets the `authjs.session-token` cookie (30-day
  expiry), redirects to `/` or `/onboarding`.
- `devSignOut` server action — deletes the matching `Session` row and clears the
  cookie.
- UI lists existing users (admins flagged with a gold badge) for one-click sign-in,
  styled to match the new design system, with a red "localhost only" badge.

This unblocks verifying the auth-gated pages without waiting on magic-link emails.

---

## 3. Email deliverability (`EMAIL_FROM`) investigation

Checked the junk-mail report against the production config:

- `EMAIL_FROM="World Cup League <worldcup@contant.nanzhang.me>"` — **correctly
  configured**.
- DNS verified: valid DKIM (`resend._domainkey.contant.nanzhang.me`), SPF
  (`send.contant.nanzhang.me` → `v=spf1 include:amazonses.com ~all` + SES MX), and
  DMARC (`nanzhang.me` → `v=DMARC1; p=none`).
- The `contant` domain is **intentional** (matches the 14 Jun deployment doc), not a
  typo.

**Conclusion:** the junk-folder placement is not a config error — most likely causes
are sender-reputation on a brand-new domain and/or the bare default NextAuth/Resend
verification-request template.

**Proposed but not implemented:** a custom branded HTML + plaintext
`sendVerificationRequest` for the Resend provider, matching the new navy/cream/gold
design — flagged as the highest-leverage next step for deliverability, pending user
go-ahead.

---

## 4. Local dev DB isolation (incident + fix)

While testing `/dev-login`, a sign-in created a real `User` + `Session` row in the
**production Neon DB** — because local `.env` was pointed at the prod connection
string (no separate dev DB existed). This row would have shown up on the live
leaderboard.

**Remediation:**
1. Deleted the stray row via `psql` (`DELETE FROM "User" WHERE email=... AND
   "displayName"='Nelson (admin)'` — cascades to `Session`). Verified prod is back to
   its original 2 users.
2. Repointed local **`.env`** `DATABASE_URL` to a **local Postgres** instance
   (`postgresql://nanzhang@localhost:5432/fifa2026`, Homebrew `postgresql@17`, trust
   auth) — already migrated, already seeded with the 104 fixtures. The prod Neon URL
   is kept commented in `.env` as reference (also lives in Vercel env).
3. Restarted the dev server (Turbopack reads env at startup).

Result: `npm run dev` and `/dev-login` now only ever touch the local DB. Recorded in
memory as `dev-db-equals-prod` (resolved).

---

## 5. Verification

- `npm test` → **38/38 pass**
- `tsc --noEmit` → clean
- Live browser screenshots of every redesigned page (login, check-email, Today/
  MatchCard accent-bar states, fixtures, leaderboard, bonus form, onboarding, admin)
  — all matching `DESIGN.md`.
- `.env` confirmed gitignored (no secrets committed).

---

## 6. Git / PR

Pushed as `feat/fifa-2026-design-system` (not directly to `main`, since `main`
auto-deploys to the live tournament site and a sweeping redesign mid-tournament
warrants a deliberate merge):

| Commit | Summary |
|---|---|
| `524e22d` | `feat(ui): adopt FIFA 2026 design system site-wide` |
| `7b1ae6b` | `feat(dev): add localhost-only dev login` |
| `ab2767b` | `docs: record production deployment & launch status` |

**PR #1** (open): https://github.com/dandange8005/fifa-2026/pull/1

---

## Outstanding items

- **Decide on PR #1** — merge to deploy the redesign + dev-login to production, or
  hold for further review.
- **Branded sign-in email** — custom `sendVerificationRequest` (Resend provider) in
  the new design system; proposed for the junk-mail issue, not yet built.
- From the [14 Jun deployment doc](./deployment-and-launch-status.md) (pre-existing,
  unrelated to this session's UI work): cron job (cron-job.org), finish smoke test
  (magic-link click + onboarding + admin), send launch email — bonus picks close
  **27 June**.
